# Arcane Archer

Arcane Archer is a short HTML5 archery game set in an enchanted forest. Clear three stages with a shared quiver of twelve arrows. Hit a guardian's glowing crystal to trigger a slow-motion **Perfect Shot** and deal double damage.

**Live Demo:** [Play Arcane Archer](https://ahmaddinkaa.github.io/arcane-archer/)

Arcane Archer supports mouse and touch on desktop and mobile, with layouts for both landscape and portrait play.

## Gameplay Video

[**Watch Gameplay**](docs/media/gameplay.webm)

## Screenshots

### Landscape Mode

<img src="docs/screenshots/qa-stage-2-aim-landscape.png" alt="Aiming over the stone pillar in landscape mode" width="100%">

### Portrait Mode

<p align="center">
  <img src="docs/screenshots/qa-stage-2-aim-portrait.png" alt="Aiming at the second-stage guardians in portrait mode" width="330">
</p>

## Gameplay

- Press an open area of the game, drag left and slightly down, then release. The dotted guide shows the arrow's path and where it will make contact.
- Arc over the stone pillar to reach the guardians on stage two. Crystal hits deal double damage based on the shot's geometry.
- Press **Esc** to cancel a draw. Press **R** or select the restart button to reset the run. **Play again** is available after victory or defeat.
- Sound starts after the first interaction. Use the speaker button to toggle it.

Art, audio, and fonts are served with the game.

## Technology and architecture

| Component | Responsibility |
| --- | --- |
| JavaScript ES modules | Deterministic projectile motion, continuous collision detection, and the round state machine in [`src/core/`](src/core/) |
| PixiJS 7 | WebGL scene, camera, and pooled effects in [`src/render/`](src/render/) |
| GSAP 3 | DOM HUD animation driven by the game clock in [`src/ui/`](src/ui/) |
| Howler 2 | Ambient loop, effect sprites, and audio lifecycle in [`src/audio/`](src/audio/) |
| Vite 8 and Node.js | Local development, static production builds, and automated tests |

[`Game`](src/game/Game.js) coordinates input, layout, and presentation through one PixiJS ticker. The model solves the collision at release and uses the same trajectory for the guide and live flight. Perfect Shot changes playback speed while the shot follows its calculated path. Resizing updates the projection and can redraw a paused frame without advancing the clock.

## Run locally

Install Node.js 22.12 or newer and npm. From the project directory, run:

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. The game requires an HTTP server.

## Test and build

```sh
npm test
node docs/qa/verify-paths.mjs
npm run build
npm run preview
```

The Node.js suite covers trajectory and collision behavior, input, round state, and resize. The additional path verifier compares a separate set of gestures against a reference calculation. For optional Chromium smoke and resize checks, see [QA](docs/QA_RU.md) and the [V1.0.1 resize regression notes](docs/PATCH_1.0.1_RU.md).

## Deploy to GitHub Pages

Select **GitHub Actions** under **Settings → Pages → Source**. The [Pages workflow](.github/workflows/pages.yml) installs locked dependencies, runs the tests, and deploys `dist/` after a successful build on the repository's default branch. It also supports manual runs from the default branch. The Pages URL appears in the deployment environment. The build uses relative paths for repository subdirectories.

## Technical documentation

- [Architecture and lifecycle](docs/ARCHITECTURE_RU.md)
- [Projectile motion and collisions](docs/PHYSICS_RU.md)
- [Art, fonts, and visual assets](docs/ART_RU.md)
- [Audio and third-party asset provenance](docs/ASSETS_RU.md)
- [QA scenarios and screenshots](docs/QA_RU.md)
- [V1.0.1 resize fix and regression test](docs/PATCH_1.0.1_RU.md)

The build writes third-party notices to `dist/licenses/THIRD-PARTY-NOTICES.txt` and preserves GSAP's source notices in the bundled JavaScript. The existing [asset and library notices](public/licenses/) are also included.
