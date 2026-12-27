# 🏹 Arcane Archer

![JavaScript](https://img.shields.io/badge/JavaScript-ES6%2B-F7DF1E?logo=javascript&logoColor=black)
![PixiJS](https://img.shields.io/badge/PixiJS-7-E91E63)
![GSAP](https://img.shields.io/badge/GSAP-3-88CE02)
![Howler.js](https://img.shields.io/badge/Howler.js-2-FF9800)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Version](https://img.shields.io/badge/Version-1.0.1-blue)

A fantasy HTML5 archery game featuring ballistic physics, cinematic slow-motion shots, particle effects, and responsive gameplay.

Explore an enchanted forest, defeat its guardians across three stages, and master the **Perfect Shot** with a limited supply of twelve arrows.

**Live Demo:** [▶ Play Now](https://ahmaddinkaa.github.io/arcane-archer/) · [Watch Gameplay](docs/media/gameplay.webm)

**Published on PixelPunk:** [🎮 Play Arcane Archer](https://pixelpunk.studio/library/arcane-archer-fd89103c) — available for free on a third-party gaming platform with ad-supported monetization (published December 27, 2026).

---

## 📸 Screenshots

### Landscape Mode

![Arcane Archer — Landscape Mode](docs/screenshots/qa-stage-2-aim-landscape.png)

### Portrait Mode

<p align="center">
  <img src="docs/screenshots/qa-stage-2-aim-portrait.png" alt="Arcane Archer — Portrait Mode" width="330">
</p>

Designed for desktop and mobile browsers, with responsive layouts for both screen orientations and support for mouse and touch controls.

## ✨ Key Features

- **Ballistic physics** — projectile motion, trajectory prediction, and continuous collision detection.
- **Perfect Shot** — hit a guardian's glowing crystal to trigger cinematic slow motion and deal double damage.
- **Three stages** — defeat the guardians using a shared quiver of twelve arrows.
- **Visual effects** — dynamic camera, parallax scenery, particle effects, and arrow trails.
- **Responsive gameplay** — landscape and portrait layouts with live resizing that preserves game state.
- **Audio system** — ambient music, sound effects, and sound toggle.
- **Complete game loop** — victory, defeat, restart, and replay.

## 🎮 How to Play

1. Press an open area of the game and drag left and slightly down to aim.
2. Use the dotted trajectory guide to predict the arrow's path.
3. Release to shoot. Aim for glowing crystals to deal double damage.
4. Clear all three stages before running out of arrows.

On stage two, arc your shots over the stone pillar to reach the guardians.

| Control | Action |
| --- | --- |
| Mouse / Touch | Aim and shoot |
| Esc | Cancel aiming |
| R / Restart button | Restart the game |
| Speaker button | Toggle sound |

Audio starts after the first interaction. Select **Play again** after victory or defeat.

## 🛠️ Technology Stack

| Technology | Purpose |
| --- | --- |
| JavaScript (ES modules) | Game logic, physics, and state management |
| PixiJS 7 | WebGL rendering, camera, and visual effects |
| GSAP 3 | HUD animations |
| Howler.js 2 | Music and sound effects |
| Vite 8 | Development server and production builds |
| Node.js | Automated testing and tooling |

## 📁 Project Structure

```text
src/
├── core/       # Game state, trajectory and collision logic
├── game/       # Game lifecycle, input and responsive layout
├── render/     # PixiJS scene, camera and effects
├── ui/         # HUD and interface animations
└── audio/      # Audio management
public/         # Static game assets and notices
tests/          # Automated tests
docs/           # Technical documentation and media
scripts/        # Build and regression tooling
```

The game uses a modular architecture with separate simulation and presentation layers. A single PixiJS ticker drives gameplay, while the same deterministic trajectory calculation is shared by aiming and live flight. Perfect Shot changes playback speed without altering the calculated impact. Resizing can redraw a paused scene without advancing game time.

## 🚀 Getting Started

**Requirements:** Node.js 22.12 or newer and npm.

```bash
npm ci
npm run dev
```

Open the local URL printed by Vite. The game requires an HTTP server.

### Production Build

```bash
npm run build
npm run preview
```

The production build is generated in `dist/`. GitHub Pages deployment is automated through [GitHub Actions](.github/workflows/pages.yml). To configure deployment, select **GitHub Actions** under **Settings → Pages → Source**. Relative asset paths support hosting in repository subdirectories.

## 🧪 Testing

```bash
npm test
node docs/qa/verify-paths.mjs
```

Tests cover trajectory calculations, collisions, input, round state, and resize behavior. The additional path verifier compares gestures against an independent reference calculation. Browser QA scenarios and regression notes are available below.

## 📚 Documentation

- [Architecture and lifecycle](docs/ARCHITECTURE_RU.md)
- [Projectile motion and collisions](docs/PHYSICS_RU.md)
- [Art, fonts, and visual assets](docs/ART_RU.md)
- [Audio and third-party asset provenance](docs/ASSETS_RU.md)
- [QA scenarios and screenshots](docs/QA_RU.md)
- [V1.0.1 resize fix and regression test](docs/PATCH_1.0.1_RU.md)

## 📄 Third-Party Notices

See [asset and library notices](public/licenses/) for third-party licensing information. The production build generates `dist/licenses/THIRD-PARTY-NOTICES.txt` and preserves GSAP's source notices in the bundled JavaScript.

---

Developed as an HTML5 game portfolio project.
