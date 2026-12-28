# 3D gallery overhaul: design

Status: approved 28 December 2026, with the growing corridor and development rooms added at approval. "Decided" means the site owner chose it. Everything else is our call, approved with the design.

## Decided after walking the grey model

- Corridor length, artwork size, walking speed, the way in and out, and the room layout are approved as built (decided).
- The gallery must contrast with the landing page, and the walls must not read as white (decided). The landing page and the outside of the building stay pale paper. Inside is deeper and warmer, so the change happens at the doorway.
- The landing page header blends into the 3D view instead of sitting on it as a bar (decided).
- The building's look comes before the panels: steps 3 and 4 are done together, then step 2.

## Why

The 3D gallery is the main thing that sets Paulssketches apart, but it looks generic and artificial, and it sits inside a box on a page. Visitors are expected to be high-end buyers on good phones. The space should make the work feel worth buying.

### Goals

- A believable, refined contemporary museum in daylight (decided).
- A landing page that moves into a full-screen gallery and back without a cut (decided).
- The corridor and three rooms stay (decided).
- Every published artwork is easy to reach, view closely and enquire about.
- Fix known gallery bugs as part of the rebuild (decided).

### Not in this project

- Litema-led architecture, evening lighting, sound, avatars, multiplayer, VR, payments.
- Changes to Studio or Admin, apart from links into the gallery and opening commission files in Admin.
- Final file-size tuning beyond the limits below. The look comes first, then optimisation (decided).

### This fails if

- The building draws more attention than the art.
- Artwork colours look tinted, dim or stretched.
- Someone who has never played a game can't work out how to reach a piece.
- Entering shows a blank screen, a page reload or a spinner on black.

## What is there today

- `/` redirects to `/gallery`, which embeds `public/gallery-experience.html` in an iframe. There is no landing page.
- All 9 published works hang in the corridor. Rooms I to III have none.
- The corridor is about 140 m long with at least 52 frames, so most say "Open slot". The database allows 20 works in the corridor and 24 per room.
- Works are drawn at three times real size, with frame shape taken from the entered size rather than the image.
- 4 of the 9 works have no size entered.
- "Request to buy" and "Ask about this piece" saved enquiries with kinds the schema rejects, and left out the artist. Fixed in the current gallery ahead of this project; the rebuild must keep the corrected behaviour.
- Commission sketches and photos upload to a `references` storage bucket that no migration in this repo creates.

## Approaches considered

| | Option | Trade-off |
|---|---|---|
| **A (chosen)** | Rebuild in the Next app with React Three Fiber; daylight pre-calculated in Blender | Most realistic and light to run. Moving fixed objects means recalculating the light. |
| B | Rebuild in the Next app with live lighting | Easier to rearrange. Less realistic and heavier on phones. |
| C | Improve the existing HTML file | Least work. The iframe makes a continuous transition hard, and it stays on a 2021 engine. |

## The space

```
                         [ Room II ]
                             |
  Entrance                   |
  doorway ==\            (       )
             \\==========( Rotunda )---- [ Room III ]
        curved corridor  (       )
                             |
                             |
                         [ Room I ]
```

Changes to the current plan (approved):

1. **The rooms are joined up.** The rotunda moves to the far end of the corridor and the three rooms open off it. Today the rotunda and rooms are separate places you jump to through a fade.
2. **A corridor that grows with the work.** See "The growing corridor".
3. **No empty frames.** Only real works hang, evenly spaced.
4. **A room with no work is closed.** Its door is shut and the plaque says "Room II, opening soon". It opens by itself when a work is published there.

### The growing corridor

The corridor is built from identical curved sections, each 7 m long and turning about 9 degrees, with room for one work on each side. Because every section is the same, its pre-calculated lighting can be reused however many there are. The rotunda and rooms move as one piece to sit at the end.

| Works in the corridor | Sections | Length |
|---|---|---|
| 1 to 6 | 3 (the shortest it gets) | 21 m |
| 7 or 8 | 4 | 28 m |
| 9 or 10 (today) | 5 | 35 m |
| 11 or 12 | 6 | 42 m |
| 13 (the longest it gets) | 7 | 49 m |

- **Fewer than 6 works:** the corridor stays at three sections and the works spread out so every section has something where possible. Unused wall stays plain, with a bench nearby. No empty frames.
- **No works in the corridor:** it stays open at its shortest length and leads to the rotunda.
- **Full at 13:** new work goes to a room. The database currently allows 20, so its publishing rule changes to 13 and the existing "no free frames, choose another room" message applies. If more than 13 are ever present, they hang closer together and none are dropped.
- **When it changes:** the length is set as someone enters. If work is published while they're inside, it appears straight away if there is space, otherwise on their next visit. The building never moves around a visitor.

### Rooms during development

On a developer's machine only, all three rooms are open. A room with no works is filled with copies of the published works, drawings first: 4 in Room I, 9 in Room II and 16 in Room III, so sparse and busy rooms can both be judged. Copies are never written to the database, don't count views, and can't appear on the live site or a preview deployment.

| Space | Size | Surfaces | Contents |
|---|---|---|---|
| Entrance | Double-height doorway | Plaster, stone threshold | "Paulssketches" lettering on the wall. This view is also the landing page image. |
| Corridor | 7 m wide, 4.4 m high, vaulted | Clay-toned plaster, darker oak planks | A continuous skylight strip along the vault, oak benches with leather cushions, a few pendant lamps over seating, track lights |
| Rotunda | 14 m across, domed | Pale stone floor, plaster | Round skylight, one shallow litema relief band on the wall, bronze horse on a low plinth, two planters, room names over the doorways. No artwork for sale here. |
| Rooms I to III | 12 × 12 m, 4.4 m high | Plaster in a colour of its own for each room (ochre clay, highland green, dark earth), herringbone oak | Skylight, central bench. Room I has two armchairs, Room II a planter, Room III is the barest. |

**Removed:** the walking figures, the torus-knot sculptures, sphere plants, painted-on shadows and glows, and floating "Tap the frame" sign.

### Assets

Poly Haven, all CC0: `plastered_wall_04`, `laminate_floor_02`, `herringbone_parquet`, `marble_01`, `white_oak_veneer`, `walnut_veneer`, `black_oak_veneer`, `brown_leather`, `modern_ceiling_lamp_01`, `modern_arm_chair_01`, `potted_plant_01`, `potted_plant_02`, `horse_statue_01`, and the `sculpture_exhibition` environment for reflections.

Built by us in Blender: the building, doors, benches, plinth, track lights, frame profiles and the litema relief. All materials are adjusted to one warm palette that matches the site's paper colours.

Keep a list of every asset, its source and licence beside the Blender source file.

### Light

- Soft midday daylight from the skylights, pre-calculated in Blender for the building and all fixed objects.
- Each space has its own reflections captured from the finished room, starting from `sculpture_exhibition`.
- Artworks load from the database, so they aren't in the Blender lighting. Each gets a soft shadow behind its frame and a gentle light on the wall around it.
- The artwork image itself keeps its original colours. Scene lighting, tone changes and colour grading must not alter it.
- Effects stay subtle: slight colour grading and a faint glow on skylights. No blur, film grain or vignette. Off on weaker devices.

## Artworks on the walls

- **Order:** the existing `room` and `slot` values. Slot sets the order, not an exact position.
- **Corridor:** works alternate sides, up to two per section, from 1 to 13.
- **Rooms:** works share the available wall evenly, from 1 to 24, starting with the wall facing the door. If a wall is overfull, all works on it shrink together to fit.
- **Scale:** 1.8 times real size, so an A4 drawing still reads from across the corridor. Nothing is wider than 2.2 m or taller than 2.4 m. Placards show the real size.
- **Shape:** always from the image itself, after applying photo rotation. Never stretched.
- **No size entered:** treat the longest side as 60 cm and leave size off the placard.
- **Frames:** black oak with a mat for drawings and prints, white oak without a mat for paintings and mixed media, a slim black frame for digital art and photography, walnut for everything else.
- **Placard:** title, artist, medium, and size when known. Reserved and sold works carry a small coloured dot, as real galleries do. Prices appear only in the details panel.
- **Images:** about 1024 px on the wall. A sharper version, up to 2048 px, loads when someone opens the piece. Show the smaller one until it's ready.
- **Failed image:** hang the frame with its placard and a plain mat. Never leave a black rectangle.
- **Updates:** newly published, moved or removed works appear without a refresh where there is space. Don't move the visitor or rehang the piece they have open.

Three current images are small (389 × 554, 681 × 934 and 1077 × 1600 px) and will look soft up close. Better uploads fix that; the design can't.

## Landing page (`/`)

```
+------------------------------------------------------------+
| Paulssketches      3D gallery  Discover  Artists  ...      |
|                                                            |
|   [ the gallery entrance, filling the screen ]             |
|                                                            |
|   Walk into the work                                       |
|   Original work by Basotho artists across many forms,      |
|   materials and traditions.                                |
|   [ Enter the gallery ]   Browse the collection            |
+------------------------------------------------------------+
|  On the walls now            up to 4 recent works          |
+------------------------------------------------------------+
|  The artists                 names, linking to profiles    |
+------------------------------------------------------------+
|  Commission a piece          short text and button         |
+------------------------------------------------------------+
|  footer                                                    |
+------------------------------------------------------------+
```

- The entrance picture is a still taken from the finished 3D scene at the exact starting camera position, in wide and tall versions. When the live scene is ready, it replaces the still with no visible jump.
- Text, links and works are normal page content and work before, or without, the 3D.
- The search that was on `/gallery` isn't repeated here. "Browse the collection" leads to Discover, which has it.
- All content comes from the database or existing site copy. Nothing is invented.

## Entering and leaving

**Entering** (about 2.5 seconds): page text and header fade, the entrance grows to fill the screen, and the camera moves through the doorway into the corridor. The address becomes `/gallery`.

**Leaving** (about 1.8 seconds): from anywhere inside, the view fades softly to the entrance, then pulls back to the landing page at the scroll position the visitor left. It doesn't fly back through the whole building.

- Exit button, Esc and the browser's back button all leave. If a panel is open, the first Esc or back closes the panel.
- Leaving partway through entering reverses from the current point.
- Opening `/gallery` directly shows the entrance full screen, then walks in as soon as it's ready. Leaving goes to `/`.
- Opening `/gallery#piece=<slug>` skips the walk and starts in front of that piece with its panel open. All existing links keep working. An unknown slug starts at the entrance with the message "That piece isn't on the walls any more", linking to Discover.
- Site links elsewhere to "3D gallery" go to `/gallery`.
- If someone presses Enter before the 3D has loaded, the entrance image fills the screen with a thin progress bar and the walk begins when ready.
- With reduced motion turned on, every camera move becomes a short cross-fade.

## Moving around

| | Phone | Computer |
|---|---|---|
| Look | Drag | Drag |
| Walk | Tap the floor | Click the floor, scroll, WASD or arrow keys |
| Go to a piece | Tap it | Click it |
| Next or previous piece | Buttons | Buttons, or `[` and `]` |

The Next and Previous buttons are the simple route: they visit every work in order, including through open rooms. Walls and furniture stop movement. The view stays level at about 1.65 m, with no head bob.

On-screen controls use the site's paper style and stay minimal:

- Top left: Exit gallery. Top right: Map (jump to the corridor, rotunda or an open room) and Commission a piece.
- Bottom centre: Previous, the current place or piece name, Next.
- A one-line hint on the first visit ("Drag to look, tap the floor to walk") that disappears after the first move.

Controls respect phone notches and are at least 44 px. Everything can be used by keyboard with visible focus, and the piece name is announced to screen readers.

## Looking at a piece

The camera glides to face the work and frames it in the space left by the panel. The panel slides in from the right on computers, and from the bottom on phones covering no more than 45% of the height, expandable by dragging.

It shows title, artist (linked to their profile), medium, year and size when known, description, status and price. Actions:

- **Ask about this piece**, with "I'd like to buy this" as a tick box when the work is available.
- **Copy link** and **Full details** (`/artwork/<slug>`).

The enquiry form is the same component the artwork page uses, saved as kind `artwork` with the work and its artist. The buying choice is stored in the existing `details` field.

Opening a piece records an anonymous view exactly as now: at most once per piece every 30 minutes, never for the artist's own work.

**Dropped:** the diagonal watermark over the image. The artwork page shows the same image without it, so it protects nothing. The old artist sign-in, dashboard, uploads and artist directory inside the 3D view also go, because Studio, Admin and Artists cover them.

## Commissions

One form, opened from the gallery and from the landing page, keeping today's features: a charcoal sketch pad, style, size, preferred date, reference photo up to 5 MB, name, email and message. It saves as kind `commission`.

This needs one small database addition: a private `references` storage bucket that visitors can add images to but not read, and admins can read. First check whether the live project already has one. If an upload fails, say so and let the visitor send without it. Admin already lists commission details as text, so add links there that open the sketch and photo.

## Problems and fallbacks

| Situation | What the visitor sees |
|---|---|
| No WebGL, or the graphics context is lost and can't recover | The entrance still, a short explanation, and "Browse the collection" |
| The building fails to load | "The gallery didn't load", with Try again and Browse the collection |
| Artworks fail to load | The building stays open with a message and Try again |
| Nothing published | An open, empty gallery with a short message |
| Slow device | Resolution, then effects, step down by themselves |

## How it's built

- Three.js 0.187 (0.188 isn't supported by the effects library yet), React Three Fiber 9, drei 10 (movement uses our own small camera code, because visitors follow routes through doorways), Zustand 5, react-postprocessing 3, plus the existing shadcn/ui, Tailwind and Supabase. All added with pnpm.
- `/` and `/gallery` share a layout that holds one 3D view, so moving between them never reloads it. Other pages keep the normal header and footer and never download the 3D code.
- The 3D code loads after the landing page is usable, not before.
- Server code reads the works for first display. The browser listens for changes.
- One small state store holds the visitor's stage (landing, entering, inside, viewing a piece, leaving). The address, camera and controls all follow it.
- Layout rules (spacing, scaling, order, which rooms are open) and stage changes are plain functions with automated tests, separate from the 3D code.
- Blender source and a repeatable export step live in the repo, outside `public`. Compressed models and textures go in `public`.
- When the new gallery is approved, remove `public/gallery-experience.html` and the iframe component.

### Limits

| | Target |
|---|---|
| 3D code, models and light needed to enter | 5 MB or less downloaded |
| Whole building | 15 MB or less, rooms loading as the visitor approaches |
| iPhone 13, Galaxy S22 and newer | 60 frames a second, never staying below 45 |
| The development laptop (Radeon 610M) | 30 or more at 1080p |

If quality and a limit conflict, bring the choice to the site owner with a comparison.

## Build order

Each step ends with something to look at and approve.

1. **Walkable grey model.** The full floor plan in plain grey with real artworks, movement, landing page and transition both ways. Proves the experience before any detailed modelling.
2. **Panels.** Artwork details, enquiries, commissions, map, sharing, view counts and fallbacks.
3. **The building.** Blender model, materials and quick, low-quality lighting. Check the look here, before the long render.
4. **Dressing.** Furniture, frames, plants, relief band, reflections and effects.
5. **Finish.** Full-quality lighting, landing stills, real-phone testing, size limits, and removing the old gallery.

The current gallery stays live on `main` until step 5 is approved.

## Done when

- A visitor can go from landing to gallery to a piece to an enquiry and back, on a phone and a computer, with no reload or blank screen.
- A test enquiry reaches the right artist's Studio and Admin. A test commission reaches Admin, and its sketch and photo open.
- Every published work can be reached with Next alone, and by keyboard alone.
- Artwork colours match the same image on its artwork page.
- Existing `#piece=` links open the right work.
- The corridor is correct with 0, 1, 5, 6, 7, 9, 12, 13 and 14 works, with no visible seams or lighting jumps between sections.
- The limits above are met on at least one real iPhone and one real Android phone.
