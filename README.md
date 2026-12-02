# Con1ro2s

A desktop app to play music straight from a MIDI controller (designed only for the Novation Launchkey Mini for now):
synth and drums generated in Rust, your own WAV sounds, a step sequencer, and a React interface.

![Con1ro2s: Launchkey Mini view with knobs, drum pads and keyboard, and the step sequencer](docs/screenshot.png)

## Why

Full-blown DAWs are huge, complex and overkill when all you want is to plug in a mini MIDI controller and play. Con1ro2s aims to replace them with a lightweight, simplified tool: plug in your controller and use it instinctively, with no setup, routing or plugins to manage.

## Features

- **Launchkey Mini on screen**: every knob, pad and button is drawn as on the device, shows what it does and lights up with the transport. Click one to give it another action.
- **Ready to play**: the controller is detected and connected automatically (plugged in before or while the app runs), and every control has a default action.
- **Drum kit**: 18 synthesized sounds (kicks, snares, clap, hi-hats, cymbals, toms, percussion), each with its own icon. The pads play them by default.
- **Keyboard instrument**: a polyphonic synth with sustain pedal and pitch bend, or any WAV file transposed across the keys. The root note and sustain loop are read from the file when it has them.
- **Your own sounds**: add up to 8 WAV files as sequencer tracks and play them from the pads. Pick a sounds folder in the settings and its files (subfolders included) are offered in "Add a track".
- **Step sequencer**: half a bar to 4 bars, 2 to 7 beats per bar, all bars on screen, three velocity levels, live recording from the pads, metronome and tap tempo. Space, R and M drive play, record and the metronome.
- **Settings**: on-screen keyboard, sounds folder and default control actions, in one dialog. Everything is saved automatically.

Supported WAV files: mono or stereo, 8/16/24/32-bit integer or 32-bit float, any sample rate.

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
  components/         shadcn/ui components and shared bits
  features/
    app/              Loading, layout and settings dialog
    controls/         Control mappings, drum sound names and icons
    keyboard/         On-screen keyboard
    launchkey/        Launchkey view (pads, knobs, buttons)
    midi/             MIDI event handling
    samples/          WAV sounds, keyboard instrument, sounds folder
    sequencer/        Step sequencer
    synth/            Synth settings
src-tauri/src/        Rust engine
  audio.rs, engine.rs, synth.rs, drums.rs   Sound generation
  sample.rs                                 WAV decoding and playback
  midi_input.rs, mapping.rs, presets.rs     MIDI input, mappings and defaults
  sequencer.rs                              Sequencer
  settings.rs                               Persisted settings
```

Settings are saved in `settings.json`, in the app's config directory (`~/.config/com.anatolesns.con1ro2s/` on Linux).
