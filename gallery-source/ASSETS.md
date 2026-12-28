# Where the gallery's materials and models come from

Everything below is from [Poly Haven](https://polyhaven.com), released under
[CC0](https://creativecommons.org/publicdomain/zero/1.0/): free for any use, no credit required.
`fetch.py` downloads the originals at 1K into `raw/`, which is not committed.

| Asset | By | Used for |
| --- | --- | --- |
| [Plastered Wall 04](https://polyhaven.com/a/plastered_wall_04) | Rob Tuytel | Walls, ceilings and the front |
| [Laminate Floor 02](https://polyhaven.com/a/laminate_floor_02) | Dario Barresi, Charlotte Baglioni | Corridor floor |
| [Herringbone Parquet](https://polyhaven.com/a/herringbone_parquet) | Jenelle van Heerden, Sergej Majboroda | Room floors |
| [Marble 01](https://polyhaven.com/a/marble_01) | Rob Tuytel | Rotunda floor and plinth |
| [White Oak Veneer](https://polyhaven.com/a/white_oak_veneer) | Jenelle van Heerden | Frames |
| [Walnut Veneer](https://polyhaven.com/a/walnut_veneer) | Jenelle van Heerden | Frames, benches |
| [Black Oak Veneer](https://polyhaven.com/a/black_oak_veneer) | Jenelle van Heerden | Skirting, doorways, frames |
| [Brown Leather](https://polyhaven.com/a/brown_leather) | Rob Tuytel | Bench seats |
| [Modern Arm Chair 01](https://polyhaven.com/a/modern_arm_chair_01) | Vibrant Nordic | Room I |
| [Potted Plant 01](https://polyhaven.com/a/potted_plant_01) | Rico Cilliers | Rotunda |
| [Potted Plant 02](https://polyhaven.com/a/potted_plant_02) | Rico Cilliers | Room II |
| [Horse Statue 01](https://polyhaven.com/a/horse_statue_01) | Rico Cilliers | Rotunda plinth |

The building (`build.py`) and the litema pattern (`prepare.py`) are our own.

## Landing stills

`public/gallery/entrance-wide.webp` (2592 × 1080) and `entrance-tall.webp` (1200 × 1600) show while the 3D loads. They are
pictures of the finished scene without artworks, taken from `landingEye()` in `lib/gallery/walker.ts` with the same field of
view. Take them again whenever the entrance, the corridor or that view changes, or the picture will jump.
