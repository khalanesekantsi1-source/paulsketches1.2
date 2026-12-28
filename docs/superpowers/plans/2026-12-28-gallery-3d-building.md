# 3D Gallery, Steps 3 and 4: The Building and Its Dressing

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Replace the grey model with a believable daylit museum that is clearly deeper and warmer than the pale landing page.

**Architecture:** One Blender script builds the fixed building to the same measurements as `lib/gallery/plan.ts`, bakes daylight into one light image per module (entrance, corridor section, rotunda, room) and exports plain models. The app loads each module once, repeats the corridor section, and gives surfaces shared materials by name. There are no live lights: surfaces use the baked light, and furniture and frames are lit by reflections captured from the finished space.

**Tech stack:** Blender 5.3 (command line, Cycles), Poly Haven CC0 textures and models, three 0.187, React Three Fiber 9.

**Spec:** `docs/superpowers/specs/2026-12-28-gallery-3d-overhaul-design.md`

## Global constraints

- Floor plan, sizes and walking stay exactly as approved, except that furniture blocks the way.
- Artwork images keep their exact colours: never lit, never tone mapped.
- Outside and landing page pale; inside walls mid to deep tones. No wall reads as white.
- Corridor sections are identical and join without a visible seam.
- 5 MB or less to enter, 15 MB or less in all. 30 frames a second or more at 1080p on the Radeon 610M.
- Blender source, asset list and licences live in `gallery-source/`; only finished files go in `public/gallery/`. Raw downloads are not committed.
- Pages other than `/` and `/gallery` never download any of this.

## Review focus

1. A model or light image fails to load: "The gallery didn't load" with Try again, not a half-drawn building.
2. Tapping the floor on the far side of a bench or the plinth: the visitor walks round it.
3. A corridor of 3 and of 7 sections: no seam, gap or lighting jump.
4. An artwork with an unknown category or a very wide shape: still framed properly and clear of its neighbours.
5. Entering before the building has loaded: the progress bar, then the walk in.

## Tasks

- [ ] **1. Header and decisions.** `components/site/header-surface.tsx`, `SiteHeader overEntrance`. Clear over the entrance until 30% of a screen is scrolled.
- [ ] **2. Source files.** `gallery-source/fetch.py` downloads the listed textures and models at 1K. `gallery-source/ASSETS.md` lists source and licence.
- [ ] **3. Building.** `gallery-source/build.py`: modules `entrance`, `section`, `rotunda`, `room`; material slots `wall`, `ceiling`, `outside`, `oak`, `parquet`, `stone`, `trim`, `glow`; first UV set in metres, second for the baked light. Skylight strip along the vault, round skylight in the rotunda with a patch of sun, skylights in rooms, skirting, oak door linings, one litema relief band in the rotunda.
- [ ] **4. Baked light.** Quick quality first (64 samples, denoised). Light only, without surface colour, so wall colours can change without rebaking.
- [ ] **5. In the app.** `components/gallery/scene/building.tsx` draws the modules; `materials.ts` holds the palette. Measurements are checked against `plan.ts` by a test that reads the exported models.
- [ ] **6. Artworks.** Frames and mats by category, a soft shadow behind and a gentle wash of light on the wall. `frameFor(category)` tested.
- [ ] **7. Furniture and walking.** Benches, plinth and horse, planters, armchairs. `plan.ts` gains obstacles; `canStand`, `nearestStand` and `route` respect them, tested.
- [ ] **8. Check.** Seams at 3 and 7 sections, colours of artworks, frames a second, download size, phone and laptop views.
