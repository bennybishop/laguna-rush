# Laguna Rush

**A fast, ridiculous arcade water-taxi game set in a condensed retro Venice.**

Drift through narrow canals, launch from ramps, grind across rails and rooftops, pick up eccentric passengers, and make as much money as possible before your shift ends. Laguna Rush is a playable browser prototype built with Three.js, TypeScript, and Vite, with a low-resolution PS1/PS2-inspired look.

## Play the current demo

**[Play Laguna Rush on itch.io](https://indieben.itch.io/laguna-rush)**

The itch.io page hosts the compiled playable build. This repository intentionally contains the source project only—compiled itch.io ZIP files are not committed.

## What is playable now

- Free-roam exploration across a stylized, recognizable Venice.
- Optional 10-minute taxi shifts with automatic passenger pickup and drop-off.
- A cast of exaggerated passengers with fragile or thrill-seeking personalities.
- Arcade handling with drift, rechargeable boost, wall skims, near misses, combos, and style points.
- Ramps and high-speed jumps over canals and traffic.
- Grindable yellow rails, bridge beams, roof ridges, and all four upper cornices of buildings.
- Stunts that only score after a clean landing.
- Dynamic tide levels that close some shortcut gates.
- Multiple canal widths, districts, bridges, attached pontoons, pedestrians, gondolas, and motorboat traffic.
- Expanded open water around the city boundaries.
- Automatic recovery to the nearest navigable water if the boat becomes stranded.
- Bloom, contact shading, dynamic lighting, pixelated textures, and a deliberately retro render.
- Keyboard, gamepad, and mobile touchscreen support.
- Local browser saving for total cash and best results.

## How to play

During a shift, passengers wait on marked docks. Slow down inside a passenger marker to pick someone up. Follow the green directional arrow and minimap to the destination, then slow down inside the destination marker to complete the ride.

### Keyboard

| Action | Control |
|---|---|
| Accelerate / reverse | `W` / `S` or `Up` / `Down` |
| Steer | `A` / `D` or `Left` / `Right` |
| Drift | `Space` while steering |
| Boost | `Shift` |
| Emergency recovery | Hold `Drift` + `Boost` when stuck |

### Gamepad

- Left stick: steer.
- Right trigger or A: accelerate.
- Left trigger: reverse.
- B: drift.
- X or right bumper: boost.

### Mobile

- Left joystick: accelerate, reverse, and steer without releasing the throttle.
- Right buttons: drift and boost.
- Landscape orientation is recommended.

### Stunts and grinds

- Hit a ramp at high speed to jump automatically.
- Land with enough speed and the correct alignment on a yellow beam, roof ridge, or upper roof cornice to start grinding.
- Hold drift and steer to leave a rail early.
- Avoid walls and traffic, then land back on the water to bank the stunt score.

## Run the project locally

### Requirements

- [Node.js](https://nodejs.org/) 20 or newer.
- [pnpm](https://pnpm.io/) 10 or newer. You can enable it with `corepack enable` if needed.

### Development

```bash
pnpm install
pnpm dev
```

Open the local address printed in the terminal.

### Production build

```bash
pnpm build
pnpm preview
```

### itch.io build

```bash
pnpm build:itch
```

The final web files are generated in `dist/`. ZIP the **contents** of `dist/`, not the `dist` directory itself, then upload that ZIP as an HTML game on itch.io. Generated builds and ZIP archives are excluded from Git.

## Project structure

```text
public/assets/                 Project textures and static assets
src/boat.ts                   Boat movement, drift, boost, jumps, collision, rescue
src/game.ts                   Missions, scoring, UI, camera, rendering, game loop
src/input.ts                  Keyboard, gamepad, and touchscreen input
src/world.ts                  Venice layout, docks, buildings, traffic, tide, stunt rails
src/styles.css                HUD, menus, and mobile controls
index.html                    Game interface and entry page
TEXTURE_WISHLIST.md           Suggested future environment and vehicle textures
```

## Current status

Laguna Rush is an experimental vertical slice, not a finished commercial game. The main loop and stunt systems are playable, but the city, missions, audio, animation, accessibility, performance tuning, and device coverage are still evolving. Bug reports, experiments, forks, and pull requests are welcome.

## Contributing

1. Fork this repository.
2. Create a branch for your change.
3. Run `pnpm build` before submitting.
4. Open a pull request explaining what changed and how it was tested.

Please keep new assets original, properly licensed, or clearly credited. Avoid real commercial logos and copyrighted characters.

## License

The project is released under the [MIT License](LICENSE). You may use, modify, and redistribute it, including in your own projects, as long as the copyright and license notice are preserved.

Laguna Rush is an independent arcade prototype and is not affiliated with Sega or any official Venice organization.

