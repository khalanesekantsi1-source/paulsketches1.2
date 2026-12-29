"""Turns the baked light and the downloaded textures into the small files the site loads.

Needs OpenCV, kept out of the way of everything else:
  python -m venv gallery-source/work/venv
  gallery-source/work/venv/Scripts/python -m pip install opencv-python-headless numpy
Run from the repo root after build.py:
  gallery-source/work/venv/Scripts/python gallery-source/prepare.py
"""
import pathlib
import cv2
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parent
RAW, WORK, OUT = ROOT / "raw", ROOT / "work", ROOT.parent / "public" / "gallery"
# The brightest light an image can hold. Must match LIGHT_RANGE in components/gallery/scene/materials.ts.
LIGHT_RANGE = 4.0
# Light picks up colour each time it bounces. This much of that is kept, so tints stay close to the ones chosen.
WARMTH = 0.55


def to_srgb(x):
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(np.clip(x, 1e-9, None), 1 / 2.4) - 0.055)


def to_linear(x):
    return np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)


def write(path, image, quality):
    OUT.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(path), image, [cv2.IMWRITE_WEBP_QUALITY, quality])
    print(path.name, path.stat().st_size // 1024, "KB")


noise = np.random.default_rng(1)
for source in sorted(WORK.glob("*-light.npy")):
    light = np.load(source)[..., :3].astype(np.float32)
    light = np.clip(light, 0, None)
    grey = light @ np.float32([0.2126, 0.7152, 0.0722])
    light = grey[..., None] * (1 - WARMTH) + light * WARMTH
    coded = to_srgb(np.clip(light / LIGHT_RANGE, 0, 1)) * 255
    # A trace of noise stops soft gradients from showing steps.
    coded += noise.uniform(-0.5, 0.5, coded.shape[:2])[..., None]
    picture = np.clip(coded.round(), 0, 255).astype(np.uint8)[..., ::-1]
    write(OUT / f"{source.stem}.webp", picture, 98)
    # Phones have less memory to spare.
    if picture.shape[0] > 1024:
        write(OUT / f"{source.stem}-small.webp", cv2.resize(picture, (1024, 1024), interpolation=cv2.INTER_AREA), 98)

# Colour textures are evened out to the same average, so the site can tint each to an exact colour.
AVERAGE = 0.5
for name, contrast in {"plastered_wall_04": 0.55, "laminate_floor_02": 1, "herringbone_parquet": 0.8, "marble_01": 0.8,
                       "white_oak_veneer": 1, "walnut_veneer": 1, "black_oak_veneer": 1, "brown_leather": 1}.items():
    image = to_linear(cv2.imread(str(RAW / name / "color.jpg")).astype(np.float32) / 255)
    even = image / image.mean((0, 1), keepdims=True)
    even = 1 + (even - 1) * contrast
    if name.startswith("plaster"):  # Only light and dark, so squeezing the file leaves no blotches of colour.
        even[:] = even.mean(2, keepdims=True)
    write(OUT / f"{name}.webp", (np.clip(to_srgb(np.clip(even * AVERAGE, 0, 1)), 0, 1) * 255).round().astype(np.uint8), 82)
for name in ("laminate_floor_02", "herringbone_parquet", "marble_01"):
    rough = cv2.resize(cv2.imread(str(RAW / name / "rough.jpg"), cv2.IMREAD_GRAYSCALE), (512, 512), interpolation=cv2.INTER_AREA)
    write(OUT / f"{name}-rough.webp", rough, 80)


def litema(size=512):
    """One square of the litema pattern: ploughed lines turning in four directions, lit from above."""
    half = size // 2
    y, x = np.mgrid[0:half, 0:half].astype(np.float32) / half
    lines = 7
    across, down = y * lines, x * lines
    slant = np.abs(x - y) * lines
    quarter = {"across": across, "down": down, "slant": slant, "corner": np.abs(1 - x - y) * lines}
    square = np.vstack([np.hstack([quarter["across"], quarter["down"]]), np.hstack([quarter["corner"], quarter["slant"]])])
    furrow = 0.5 + 0.5 * np.cos(square * 2 * np.pi)
    height = cv2.GaussianBlur(np.clip(furrow * 1.7 - 0.35, 0, 1), (0, 0), 2.2, borderType=cv2.BORDER_REFLECT)
    slope = np.gradient(height, axis=0) * size * 0.012
    side = np.gradient(height, axis=1) * size * 0.005
    shade = 0.86 + 0.14 * height - 0.55 * slope - 0.2 * side
    return np.clip(shade * AVERAGE, 0.05, 1)


pattern = to_srgb(litema())
write(OUT / "litema.webp", (np.repeat(pattern[..., None], 3, 2) * 255).round().astype(np.uint8), 88)
