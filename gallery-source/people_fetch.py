"""Downloads the people and their movements from Microsoft Rocketbox (MIT) into raw/people, which is not committed.

  python gallery-source/people_fetch.py
"""
import concurrent.futures, json, pathlib, urllib.request

RAW = pathlib.Path(__file__).resolve().parent / "raw" / "people"
FROM = "https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/"
LIST = "https://api.github.com/repos/microsoft/Microsoft-Rocketbox/git/trees/master?recursive=1"
PEOPLE = {
    "Adults/Male_Adult_12", "Adults/Male_Adult_04", "Adults/Female_Adult_11", "Adults/Female_Party_02",
    "Professions/Business_Female_01", "Professions/Business_Male_05",
}
MOVES = """m_walk_stroll_01 m_walk_neutral m_idle_neutral_01 m_idle_neutral_02 m_cell_phone_textmessage m_sit_chair_idle_neutral_01
m_gestic_listen_relaxed_01 f_walk_stroll_01 f_walk_neutral f_idle_neutral_01 f_idle_neutral_02 f_cell_phone_textmessage
f_sit_chair_idle_neutral_01 f_gestic_talk_relaxed_01""".split()


def fetch(path):
    to = RAW / path.split("/")[-1]
    if not to.exists():
        with urllib.request.urlopen(urllib.request.Request(FROM + path, headers={"User-Agent": "asset-fetch"})) as answer:
            to.write_bytes(answer.read())
    return to.name


RAW.mkdir(parents=True, exist_ok=True)
with urllib.request.urlopen(urllib.request.Request(LIST, headers={"User-Agent": "asset-fetch"})) as answer:
    paths = [entry["path"] for entry in json.load(answer)["tree"]]
wanted = [p for p in paths if any(p.startswith(f"Assets/Avatars/{who}/") for who in PEOPLE)
          and (p.endswith(("_color.tga", "_normal.tga")) or (p.endswith(".fbx") and "facial" not in p))]
seen = set()
for p in paths:
    name = p.split("/")[-1].removesuffix(".max.fbx")
    if p.startswith("Assets/Animations") and name in MOVES and name not in seen:
        seen.add(name)
        wanted.append(p)
print("missing", set(MOVES) - seen)
with concurrent.futures.ThreadPoolExecutor(6) as pool:
    print(*sorted(pool.map(fetch, wanted)), sep="\n")
