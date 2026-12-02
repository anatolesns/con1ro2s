mod audio;
mod commands;
mod drums;
mod engine;
mod mapping;
mod midi_event;
mod midi_input;
mod presets;
mod sample;
mod sequencer;
mod settings;
mod synth;
mod synth_params;

use std::{sync::Arc, thread};

use crossbeam_channel::Receiver;
use tauri::{AppHandle, Emitter, Manager, RunEvent};

use crate::{
    audio::{AudioHandle, EngineSetup},
    midi_input::MidiConnection,
    sample::Sample,
    sequencer::{SequencerCommand, SequencerEvent},
    settings::{Settings, SettingsStore},
    synth::SynthMessage,
};

const SEQUENCER_EVENT: &str = "sequencer";
/// Playhead moves and recorded steps waiting for the UI.
const FEEDBACK_CAPACITY: usize = 1024;

/// Relays the audio thread's sequencer events to the UI, and keeps recorded steps.
fn forward_sequencer_events(
    app: AppHandle,
    settings: Arc<SettingsStore>,
    receiver: Receiver<SequencerEvent>,
) {
    let mut was_playing = false;
    for event in receiver {
        match event {
            SequencerEvent::Recorded {
                sound,
                step,
                velocity,
            } => settings.lock().sequencer.apply(&SequencerCommand::SetStep {
                sound,
                step,
                velocity,
            }),
            SequencerEvent::State {
                playing,
                metronome,
                bpm,
                ..
            } => {
                {
                    let mut saved = settings.lock();
                    saved.sequencer.metronome = metronome;
                    saved.sequencer.bpm = bpm;
                }
                // Keep what was recorded, whoever stopped playback.
                if was_playing
                    && !playing
                    && let Err(error) = settings.save()
                {
                    eprintln!("Could not save settings: {error}");
                }
                was_playing = playing;
            }
            SequencerEvent::Hit { .. }
            | SequencerEvent::Click { .. }
            | SequencerEvent::Position { .. } => {}
        }
        let _ = app.emit(SEQUENCER_EVENT, event);
    }
}

/// Reloads the WAV files chosen in a previous session; missing ones keep the synth.
fn restore_samples(audio: &AudioHandle, settings: &Settings) {
    let load = |path| {
        Sample::load(path)
            .inspect_err(|error| eprintln!("Could not load sample: {error}"))
            .ok()
            .map(Arc::new)
    };
    for (&sound, path) in &settings.drum_samples {
        if let Some(sample) = load(path) {
            audio.send(SynthMessage::DrumSample(sound, Some(sample)));
        }
    }
    if let Some(instrument) = &settings.instrument
        && let Some(sample) = load(&instrument.path)
    {
        audio.send(SynthMessage::Instrument(Some(sample), instrument.root_note));
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let path = app
                .path()
                .app_config_dir()
                .ok()
                .map(|dir| dir.join("settings.json"));
            let settings = Arc::new(SettingsStore::load(path));
            let (feedback, feedback_receiver) = crossbeam_channel::bounded(FEEDBACK_CAPACITY);
            // One lock: a second `lock()` in the same expression would deadlock.
            let setup = {
                let saved = settings.lock();
                EngineSetup {
                    params: saved.synth,
                    sequencer: saved.sequencer.clone(),
                    feedback,
                }
            };
            let audio = AudioHandle::start(setup);
            restore_samples(&audio, &settings.lock());
            let forwarder_app = app.handle().clone();
            let forwarder_settings = settings.clone();
            thread::Builder::new()
                .name("sequencer-events".into())
                .spawn(move || {
                    forward_sequencer_events(forwarder_app, forwarder_settings, feedback_receiver)
                })?;
            let connection = MidiConnection::default();
            let last_input = settings.lock().midi_input.clone();
            if let Some(name) = last_input {
                let reopened = connection.connect(
                    &name,
                    app.handle().clone(),
                    audio.clone(),
                    settings.clone(),
                );
                if let Err(error) = reopened {
                    eprintln!("Could not reopen MIDI input: {error}");
                }
            }
            app.manage(settings);
            app.manage(audio);
            app.manage(connection);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_app_state,
            commands::list_midi_inputs,
            commands::connect_midi_input,
            commands::disconnect_midi_input,
            commands::set_keyboard,
            commands::set_mappings,
            commands::get_preset_mappings,
            commands::sequencer,
            commands::play_drum,
            commands::set_drum_sample,
            commands::set_instrument,
            commands::set_instrument_root,
            commands::set_samples_folder,
            commands::list_samples,
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            // Knob moves are only kept in memory, save them on quit.
            if let RunEvent::Exit = event
                && let Err(error) = app.state::<Arc<SettingsStore>>().save()
            {
                eprintln!("Could not save settings: {error}");
            }
        });
}
