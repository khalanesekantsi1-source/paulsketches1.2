# Where the gallery's materials and models come from

## Materials and furniture

These are from [Poly Haven](https://polyhaven.com), released under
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

## People

The six visitors and their movements are from [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox),
© 2020 Microsoft, under the MIT licence, whose text is kept beside them in `public/gallery/people/LICENSE.txt`.
`people_fetch.py` downloads the originals into `raw/people`, which is not committed. `people.py` (run in Blender) gives each
person their movements and shrinks their pictures. Then, for each one:

`pnpm dlx @gltf-transform/cli meshopt work/NAME.glb ../public/gallery/people/NAME.glb --level medium`

| File | Rocketbox name | Does |
| --- | --- | --- |
| walker-1 | Male_Adult_12 | Strolls and stops to look |
| walker-2 | Female_Party_02 | Strolls and stops to look |
| sitter-1 | Male_Adult_04 | Sits with a phone |
| sitter-2 | Business_Female_01 | Sits with a phone |
| viewer-1 | Business_Male_05 | Looks at a piece |
| viewer-2 | Female_Adult_11 | Talks about it |

## Music

Both are made quiet in the files themselves (about -29 LUFS), because phones ignore the volume a page asks for.

| File | Piece | Terms |
| --- | --- | --- |
| gymnopedie.m4a | Satie, Gymnopédie No. 1, played by Robin Alciatore, from Musopen by way of [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Erik_Satie_-_gymnopedies_-_la_1_ere._lent_et_douloureux.ogg) | Public domain |
| juni.m4a | [Juni](https://opengameart.org/content/juni) by Kistol | CC0 |

The outlines of Lesotho and Africa on the loading screen are from [Natural Earth](https://www.naturalearthdata.com), public domain.

## Landing stills

`public/gallery/entrance-wide.webp` (2592 × 1080) and `entrance-tall.webp` (1200 × 1600) show when the 3D is slow or
cannot be drawn. They are pictures of the finished scene without artworks or people and with the doors open, taken from `landingEye()` in `lib/gallery/walker.ts` with the same field of
view. Take them again whenever the entrance, the corridor or that view changes, or the picture will jump.
