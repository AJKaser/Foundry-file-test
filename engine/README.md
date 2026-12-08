# PROJECT FOUNDRY — Development Guide

This repository is the protected development/test environment. Work is being done on the `fix/clean-filenames` branch of `AJKaser/Foundry-file-test`. The original `AJKaser/Project-Foundry` repository is not part of this work.

## Current capabilities

### Editor and project workflow
- Browser-based 2D game workshop with scene hierarchy, canvas selection and transform tools.
- Multi-scene workflows: add, duplicate, rename, delete and switch scenes.
- Per-scene backgrounds, camera positions, tilemaps, logic rules and HUD layouts.
- Project save/load, linked-project autosave, validation, import/export and portable project bundles.
- Build settings for game title, entry scene, canvas dimensions and preferred orientation.

### Runtime and gameplay
- Canvas 2D renderer, fixed-step update loop, keyboard/pointer input and lifecycle teardown.
- AABB collision, collision layers/masks, one-way platforms, moving platforms, wall contacts/jumps, slopes, physics materials, dynamic-body contacts, collision lifecycle events, trigger zones, hazards and knockback.
- Character controller with acceleration, friction, air control, sprinting and up to five jumps; keyboard and touch input are supported.
- Camera follow, camera bounds/zoom, per-scene tilemap collision and visual tile rendering.
- Enemy AI with patrol, chase and attack behavior, configurable ranges, cooldowns and damage.
- Sprite-sheet animation, animation states and frame-range controls.
- Particle effects through `engine.emitParticles`, `engine.emitEffect` and `engine.clearParticles`. Presets: `spark`, `dust`, `magic`, `explosion` and `heal`.
- Reusable prefabs: `platformer-player`, `platform`, `coin`, `hazard`, `checkpoint` and `goal`.
- Additive starter templates: `platformer-starter`, `arena-starter` and `puzzle-starter`.
- Game lifecycle states, score, lives, health, inventory foundations, checkpoints, scene progression, victory/game-over handling and runtime diagnostics.
- Visual logic rules for start, key, collision, damage and trigger events, with supported actions including messages, score, spawn, move, teleport, visibility, healing, damage, knockback, sound and destroy.

### Assets, audio and HUD
- Asset Studio supports image import, rename/delete and sprite-sheet frame-range preview with optional ping-pong playback.
- Imported audio assets can be registered, played, looped, stopped and volume-adjusted. Generated tone effects are also available.
- Scene HUD supports text, bars and interactive pause/resume/restart/menu buttons.
- Browser audio playback requires a user gesture because of browser autoplay policies.

## Standalone playable web-game export

Use **Build Playable Web Game** in the Workshop to export a single HTML file containing the project data, Foundry runtime, scenes, and imported image/audio data assets. The generated game includes keyboard and touch controls, HUD rendering, basic menu/pause/restart/fullscreen controls, scene progression and configured orientation preference.

The export is a self-contained browser game document; it is not a native iOS, Android, desktop or console package. The orientation preference is requested only after entering fullscreen and only where the browser supports the Screen Orientation lock API. Some browsers, including iOS Safari, may ignore that request. Audio still requires a user gesture.

The separate Foundry project JSON/bundle export remains available for reopening and editing a project in the Workshop.

## Hosted app and data
- The hosted app is a static website and can be deployed to an HTTPS static host such as GitHub Pages.
- The hosted app stores projects in IndexedDB in the browser on that device and site origin. Project data is not automatically uploaded to the host and there is no cloud sync.
- Export backups before changing devices, browsers or site origins. The app shell is cached by the service worker after a successful visit; this does not synchronize project data between devices.

## Browser smoke test
Open `engine/smoke-test.html` from the deployed site. Move the blue square with WASD/arrow keys, add objects and validate the project document. This is a basic engine smoke page, not a substitute for the full editor/gameplay test pass.

## Verification boundaries
Syntax checks, schema checks and scripted simulations can catch many defects, but they do not establish that the editor behaves correctly in every browser or on an iPhone. The comprehensive hands-on test pass is still pending. Native mobile/desktop/console packaging, cloud sync and AI generation are not represented as available features.
