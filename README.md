# Con1ro2s

A desktop app to play music straight from a MIDI controller (designed only for the Novation Launchkey Mini for now):
synth and drums generated in Rust, a step sequencer, and a React interface.

![Con1ro2s: Launchkey Mini view with knobs, drum pads and keyboard, and the step sequencer](docs/screenshot.png)

## Why

Full-blown DAWs are huge, complex and overkill when all you want is to plug in a mini MIDI controller and play. Con1ro2s aims to replace them with a lightweight, simplified tool: plug in your controller and use it instinctively, with no setup, routing or plugins to manage.

Stack: [Tauri 2](https://tauri.app) (Rust) + React 19, TypeScript, Vite, Tailwind.

## Requirements

| Tool    | Version                                                      |
| ------- | ------------------------------------------------------------ |
| Node.js | 20.19+ or 22.12+ (required by Vite 8)                        |
| npm     | bundled with Node                                            |
| Rust    | stable 1.85+ (2024 edition), via [rustup](https://rustup.rs) |

### System dependencies

**Linux (Debian / Ubuntu)**

```sh
sudo apt update
sudo apt install libwebkit2gtk-4.1-dev build-essential curl wget file \
  libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev \
  libasound2-dev pkg-config
```

`libasound2-dev` (ALSA) is mandatory: audio (`cpal`) and MIDI (`midir`) depend on it. Without it, the build fails on `alsa-sys` with `Package 'alsa' was not found`.

For other distributions, see the [Tauri prerequisites](https://tauri.app/start/prerequisites/#linux) and add the ALSA development package (`alsa-lib-devel` on Fedora, `alsa-lib` on Arch).

**macOS**: `xcode-select --install`.

**Windows**: Microsoft C++ Build Tools and WebView2 (see the [Tauri prerequisites](https://tauri.app/start/prerequisites/#windows)).

## Installation

```sh
git clone https://github.com/anatolesns/con1ro2s.git
cd con1ro2s
npm install
```

The project uses **npm**: only `package-lock.json` is committed. Do not add another lockfile (`bun.lock`, `yarn.lock`, `pnpm-lock.yaml`).

## Running the app

```sh
npm run tauri dev
```

The first Rust build takes several minutes; later ones are incremental. The Launchkey is detected and connected automatically, whether it is plugged in before or while the app runs (and after being unplugged).

## Scripts

| Command                                           | Purpose                                                     |
| ------------------------------------------------- | ----------------------------------------------------------- |
| `npm run tauri dev`                               | Run the app in development (Vite + Rust)                    |
| `npm run tauri build`                             | Binary and installers in `src-tauri/target/release/bundle/` |
| `npm run dev`                                     | Interface only, in the browser (no audio or MIDI)           |
| `npm test`                                        | Front-end tests (Vitest)                                    |
| `cargo test --manifest-path src-tauri/Cargo.toml` | Rust tests                                                  |
| `npm run lint`                                    | ESLint                                                      |
| `npm run format`                                  | Prettier                                                    |
| `npx tsc --noEmit`                                | Type checking                                               |

## Structure

```
src/                  React interface
  features/
    keyboard/         On-screen keyboard
    launchkey/        Launchkey view (pads, knobs, buttons)
    midi/             MIDI event handling
    sequencer/        Step sequencer
    synth/            Synth settings
src-tauri/src/        Rust engine
  audio.rs, engine.rs, synth.rs, drums.rs   Sound generation
  midi_input.rs, mapping.rs                 MIDI input and mappings
  sequencer.rs                              Sequencer
  settings.rs                               Persisted settings
```

Settings are saved in `settings.json`, in the app's config directory (`~/.config/com.anatolesns.con1ro2s/` on Linux).
