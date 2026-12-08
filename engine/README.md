# Project Foundry — 2D Platform Architecture

This branch is the protected development/test environment. The original Project-Foundry repository is not part of this work.

## Runtime foundation (0.1)
- Browser-native Canvas 2D renderer
- Fixed-step update loop with frame-time clamping
- Scene/entity model, layers, camera offset and rectangle/circle rendering
- Keyboard and pointer input with teardown
- AABB collision with per-entity collision layers/masks, one-way platforms, moving-platform carry, wall contacts, triangular slope/ramp surfaces, mass-weighted dynamic-body contacts, collision lifecycle events, non-blocking trigger zones, configurable physics materials, damage zones and knockback API
- Reusable character controller with configurable acceleration, ground friction, air control, sprint multiplier, jump velocity and up to five jumps; supports keyboard and touch controls
- Scene serialization
- Versioned project document schema and validation

## Collision configuration
- Solid entities can be assigned a collision layer (1–31) and a bit-field mask; collision occurs only when both entities include each other in their masks.
- One-way platforms are solid surfaces that only catch downward crossings from above; they do not block side or underside movement.

## Advanced platform physics
- Solid entities may use horizontal or vertical sinusoidal motion. Dynamic bodies that land on them are carried by the platform delta.
- Character controllers support configurable wall-jump enablement; wall contact is detected by horizontal collision resolution.
- `engine.applyKnockback(entity, vx, vy, duration)` applies a mass-scaled impulse and temporarily suspends controller steering.
- Solid entities can be configured as triangular ramps rising left or right; dynamic bodies land on the ramp surface and can be carried by moving ramps.
- Physics materials expose friction, restitution (bounce), and mass; defaults preserve the prior no-bounce behavior.
- Hazard entities use `{enabled, damage, cooldown, knockbackX, knockbackY}`. Dynamic bodies receive cooldown-limited damage, optional health reduction when `data.health` exists, a short damaged animation flag, and knockback. `engine.onDamage(body, zone, damage, engine)` can observe hits.
- Dynamic solid bodies resolve penetration using inverse-mass weighting and apply restitution/friction impulses. Collision callbacks report `begin`, `stay`, and `end` contacts through `engine.onCollision(a, b, phase, engine)`.
- Trigger zones detect dynamic bodies entering/leaving without blocking them. `engine.onTrigger(actor, zone, phase, engine)` reports `enter`, `stay`, and `exit`.
- The visual logic editor can react to collision-start, damage, and trigger enter/exit events, filtered by object ID. Actions include messages, score, spawn, move, teleport, visibility, health changes, knockback and object destruction.
- Set `engine.debugPhysics = true` to draw collision bounds, one-way surfaces, hazards and dynamic-body velocity vectors.

## Planned modules
1. Runtime: renderer, input, time, physics, audio, asset loader
2. Editor: scene hierarchy, inspector, canvas selection, transform tools, multi-scene add/duplicate/rename/delete/switch, independent per-scene tilemaps and logic, background and camera settings
3. Asset studio: image import, multi-row sprite-sheet preview and slicing, per-object animation configuration (frame size, rows, columns, frame count, FPS, loop), runtime sprite animation playback in editor and playtest, plus play/pause and frame-step controls. Animation state machine supports idle, walking, running, jumping, falling, attacking, damaged and death conditions, with per-state sprite frame ranges and automatic playtest transitions; audio library remains planned
4. Logic: event graph, conditions, actions, variables, reusable behaviors
5. Workflow: preview, diagnostics, autosave, version history, backup/import/export
6. Export: web bundle first; desktop/mobile packaging later where toolchains permit

## Browser smoke test
Open engine/smoke-test.html from the deployed site. Move the blue square with WASD/arrow keys, add objects, and validate the project document.

## Constraints
The current hosting target is static GitHub Pages. User projects remain in browser storage unless the user exports them. Cloud sync, AI generation, and native platform packaging need additional services/toolchains and must not be represented as available until implemented and tested.


## Runtime systems (v0.3)
- Camera follow: `engine.setCameraFollow(entityId, {smoothing, bounds})`, `engine.clearCameraFollow()`, and `engine.setCameraZoom(0.5–2)`. Camera follows an entity smoothly and clamps to world bounds.
- Tilemap collision types: editor tiles support solid, one-way platform, damage tile and empty collision. Tile colors remain separate from collision metadata and metadata is saved per scene.
- Enemy AI: configure an entity with `ai: {enabled:true, mode:"patrol"|"chase"|"attack", speed, detectionRange, attackRange, attackCooldown, damage, left, right, targetId}`. Attack callbacks are available as `engine.onAIHit(enemy, target, engine)`.
- Audio: `engine.audio.register(id, url, {loop, volume})`, `play`, `stop`, `stopAll`, `setVolume`, and generated UI/test tones with `tone(frequency, duration, waveform, volume)`. Browser audio playback requires a user gesture.
- Game UI: `engine.ui.text`, `engine.ui.bar`, and `engine.ui.button` draw HUD labels, health/progress bars and clickable canvas buttons. Use `engine.ui.remove` or `clear` to manage elements.
- The editor Playtest panel exposes camera, enemy AI, HUD, audio import and audio test controls.
\n## Game lifecycle, progression and delivery (v0.4)\n- `engine.game` manages menu, stopped, playing, paused, game-over and victory states, including start/pause/resume/restart/reset, lifecycle events and built-in runtime overlay screens with touch/click actions.\n- `engine.progression` tracks score, lives, inventory, and checkpoint snapshots. Health reaching zero consumes a life and restores a saved checkpoint when one exists; otherwise the game enters game-over.\n- `engine.levels.register(scenes)`, `goTo(id)`, `next()`, `previous()`, `list()`, and `save()` provide runtime scene transitions. Scenes are registered by ID; use unique IDs for reliable transitions.\n- `engine.diagnostics.snapshot()`, `report()`, and `events()` expose runtime counts, frame-rate estimates, update timing and recent lifecycle events. Diagnostics are observational and do not replace browser profiling.\n- `engine.projectTools.validate()`, `exportBundle()`, `importBundle()`, and `downloadBundle()` provide validated JSON game bundles with a web build manifest (entry scene, offline preference and output format). This is a portable project package, not yet a self-contained compiled website or native iOS/Android/desktop build.\n- The editor Playtest panel includes lifecycle controls, checkpoint capture, level transition, diagnostics and validated bundle export.\n

### Asset production and reusable prefabs

- Asset Studio supports image import, rename/delete, sprite-sheet frame-range preview and optional ping-pong playback.
- Runtime particle effects are available through `engine.emitParticles(x, y, options)`, `engine.emitEffect(name, x, y, overrides)` (`spark`, `dust`, `magic`, `explosion`, `heal`) and `engine.clearParticles()`. Particle options include count, speed, spread, angle, life, size, gravity, colors and circle/square shape.
- `engine.prefabs.list()` and `engine.prefabs.create(name, x, y)` provide reusable starter entities: `platformer-player`, `platform`, `coin`, `hazard`, `checkpoint` and `goal`.\n- `engine.templates.list()` and `engine.templates.create(name)` provide additive starter layouts: `platformer-starter`, `arena-starter` and `puzzle-starter`. The editor can insert these sets into the active scene without replacing existing content.


### Audio, HUD and enemy AI

- Imported audio files are stored as project assets and re-registered in each playtest. The runtime audio API supports playback, looping, per-asset volume, stop/stop-all and generated tone effects. Browser autoplay restrictions still require a user gesture.
- Scene HUD layouts are saved with each scene. The editor can add text, health bars and interactive pause/resume/restart/main-menu buttons; HUD controls are rendered in screen space.
- Enemy AI settings are saved on enemy entities. Patrol movement works without a player target; chase and attack behaviors use an explicit target ID or fall back to the first dynamic entity. Attack cooldowns, damage and detection range are configurable.
- Project validation checks enemy AI and HUD configuration before export/import.

- Visual logic rules can play or stop imported audio assets using the `playSound` and `stopSound` actions; set the rule value to the audio asset ID.


## Standalone playable web-game builds

Use **Build Playable Web Game** in the Workshop to export a single HTML file containing the project document, Foundry runtime, scenes, image/audio data assets, scene tilemaps, configured HUD, enemy AI, keyboard/touch controls, and a basic title/pause/restart/fullscreen experience. The exported file runs locally in a modern browser without a separate server. Browser audio autoplay policies require a user gesture. This is a standalone HTML web build, not a native mobile or console package. The project JSON export remains available separately for editing and round-trip import.
