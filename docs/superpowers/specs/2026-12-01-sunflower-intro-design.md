# Sunflower field intro: design

## Goal

The first thing a visitor sees on the home page is a 3D sunflower field growing on a dark screen. It ends with an **Enter** button that leads into the site. The visitor can move the view with the mouse.

## When it plays

- Home page only, once per browser session (`sessionStorage`, same pattern as the current loader).
- It replaces the first-visit loader on home. Other pages keep the loader as it is.
- Direct links to other pages never show it.
- If the intro has played, or storage says so, the home page loads as it does today.

## Timeline (10 seconds)

| Time | What happens |
| --- | --- |
| 0 to 2 s | Dark screen, first flowers sprout near the front. **Skip** is visible |
| 2 to 7 s | A wave of growth spreads back across the field |
| 7 to 9 s | The tall centre sunflower blooms and the camera moves in slightly |
| 9 to 10 s | The butterfly lands on it and **Enter** appears at mid bottom |
| After 10 s | The field sways gently until the visitor chooses Enter |

The clock starts when the first frame is ready, not at page load.

Each flower grows in this order: stem rises, leaves open, petals unfold, seeds spiral in.

## Mouse and touch

- Moving the mouse orbits the camera around the centre flower, limited to about 20 degrees sideways and 8 degrees up or down, with smoothing.
- Flower heads near the centre turn slightly toward the pointer.
- It works during growth and after it.
- On touch screens, dragging sideways or up and down does the same. No device motion sensors, no zoom, no free rotation.

## Look

- Dark background from the existing tokens, back rows fading into it.
- Yellow, brown, and green appear only in the 3D scene. Buttons stay coral and full pill.
- All geometry is built in code. No model or texture files.

## Field

- About 60 flowers on desktop, about 25 on phones and low-power devices.
- Centre and front flowers use full detail, back flowers use simpler geometry.
- Flowers are instanced. Per-flower delay and growth are computed in shaders.
- If the frame rate stays low in the first seconds, hide a share of the back flowers.
- Existing limits apply: pixel ratio cap, about 30 fps on phones, pause when the tab is hidden.

## Enter and Skip

- **Enter:** the butterfly takes off, the field fades, the home page appears.
- **Skip** (button or Escape): fade straight to the home page.
- After either, the intro frees its 3D memory and the normal home scene starts. Both use the existing `#webgl` canvas and the same renderer, one scene at a time. The canvas sits above the page content while the intro is open and returns behind it on close.

## Fallbacks

| Case | Behaviour |
| --- | --- |
| Reduced motion | Fully grown still field, Enter shown at once, no growth, sway, or camera movement |
| No WebGL or software WebGL | No intro, home page as today |
| 3D not ready within 3 s | No intro, home page as today |
| Error while building the scene | Close the overlay, show the home page |
| No JavaScript | No overlay, content visible |

## Accessibility and SEO

- Overlay is a labelled dialog. Focus stays inside it while open and moves to the main content on close.
- Skip and Enter are real buttons with visible focus.
- The canvas is decorative. A short visually hidden line says a sunflower field is growing.
- Home page content stays in the HTML under the overlay. The page behind is inert and scroll is locked while the intro is open.

## Files

| File | Job |
| --- | --- |
| `src/three/sunflower.js` (new) | Geometry and materials for one flower, driven by a growth value from 0 to 1 |
| `src/three/sunfield.js` (new) | Field layout, instancing, level of detail, per-flower delays |
| `src/three/scenes/intro.js` (new) | Camera, pointer orbit, timeline, butterfly landing |
| `src/ui/intro.js` (new) | Overlay, Skip and Enter, focus, session flag, timeout, cleanup |
| `src/styles/intro.css` (new) | Overlay and button styles, imported by `main.css` |
| `index.html`, `partials/head.html`, `src/main.js`, `src/three/engine.js` | Overlay markup, early class, boot order, scene handover |
| `README.md`, `AGENTS.md` | Document the intro |

## Risk

The intro needs Three.js before first content is seen, so the mobile Lighthouse score may drop from 85 to 91. The budget stays at 85 or higher. If it cannot be met, reduce the phone field first.

## Testing

`npm run build`, then check in a browser: desktop and phone widths, mouse and touch movement, Skip during growth, Enter at the end, second visit in the same session, reduced motion, WebGL off, slow network, keyboard only. Run Lighthouse on mobile.

## Added on 2026-12-02

- Flower count doubled: 120 on desktop, 50 on phones and low-power devices.
- Green grass in tufts, growing in the first seconds. Green stays inside the 3D scene.
- A slow wind with travelling gusts moves flowers and grass together. Off under reduced motion.
- Once landed, the butterfly can be clicked or tapped (also by keyboard). It follows the cursor or finger for 5 seconds while the view holds still, then flies back and can be clicked again. A "Tap the butterfly" hint shows while it rests. Off under reduced motion.

## Out of scope

Sound, downloaded 3D models, replaying the intro from the menu, the 404 page.
