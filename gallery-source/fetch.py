"""Downloads the Poly Haven (CC0) textures and models the gallery is built from into gallery-source/raw.

Run: python gallery-source/fetch.py
"""
import json, pathlib, urllib.request

RAW = pathlib.Path(__file__).parent / "raw"
API = "https://api.polyhaven.com/files/"
TEXTURES = ["plastered_wall_04", "laminate_floor_02", "herringbone_parquet", "marble_01", "white_oak_veneer",
            "walnut_veneer", "black_oak_veneer", "brown_leather"]
MODELS = ["modern_arm_chair_01", "potted_plant_01", "potted_plant_02", "horse_statue_01"]
MAPS = {"Diffuse": "color", "Rough": "rough", "nor_gl": "normal"}


def get(url):
    request = urllib.request.Request(url, headers={"User-Agent": "asset-fetch/1.0"})
    return urllib.request.urlopen(request, timeout=120).read()


def save(url, path):
    if path.exists():
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(get(url))
    print(path.relative_to(RAW), path.stat().st_size // 1024, "KB")


for name in TEXTURES:
    files = json.loads(get(API + name))
    for source, target in MAPS.items():
        if source in files:
            save(files[source]["1k"]["jpg"]["url"], RAW / name / f"{target}.jpg")
        else:
            print(name, "has no", source, list(files))

for name in MODELS:
    gltf = json.loads(get(API + name))["gltf"]["1k"]["gltf"]
    save(gltf["url"], RAW / name / f"{name}.gltf")
    for path, file in gltf["include"].items():
        save(file["url"], RAW / name / path)
