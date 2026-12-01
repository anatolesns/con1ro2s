use std::sync::Arc;

use serde::Serialize;
use tauri::{AppHandle, State};

use crate::{
    audio::AudioHandle,
    drums::DrumSound,
    mapping::Mapping,
    midi_input::{self, MidiConnection},
    presets::{add_missing_pads, apply_default_drums, launchkey_mini},
    sequencer::SequencerCommand,
    settings::{KeyboardSettings, Settings, SettingsStore},
    synth::SynthMessage,
    synth_params::SynthParam,
};

type Store<'a> = State<'a, Arc<SettingsStore>>;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppState {
    settings: Settings,
    connected_input: Option<String>,
    audio_error: Option<String>,
}

#[tauri::command]
pub fn get_app_state(
    settings: Store,
    connection: State<MidiConnection>,
    audio: State<AudioHandle>,
) -> AppState {
    AppState {
        settings: settings.lock().clone(),
        connected_input: connection.connected_name(),
        audio_error: audio.error(),
    }
}

#[tauri::command]
pub fn list_midi_inputs() -> Result<Vec<String>, String> {
    midi_input::list_midi_inputs()
}

#[tauri::command]
pub fn connect_midi_input(
    name: String,
    app: AppHandle,
    connection: State<MidiConnection>,
    audio: State<AudioHandle>,
    settings: Store,
) -> Result<(), String> {
    connection.connect(&name, app, audio.inner().clone(), settings.inner().clone())?;
    settings.lock().midi_input = Some(name);
    settings.save()
}

#[tauri::command]
pub fn disconnect_midi_input(
    connection: State<MidiConnection>,
    settings: Store,
) -> Result<(), String> {
    connection.disconnect();
    settings.lock().midi_input = None;
    settings.save()
}

/// Not saved, so that dragging a slider does not write the file on every step.
#[tauri::command]
pub fn set_synth_param(param: SynthParam, value: f32, audio: State<AudioHandle>, settings: Store) {
    settings.lock().synth.set(param, value);
    audio.send(SynthMessage::Param(param, value));
}

#[tauri::command]
pub fn save_settings(settings: Store) -> Result<(), String> {
    settings.save()
}

#[tauri::command]
pub fn set_keyboard(keyboard: KeyboardSettings, settings: Store) -> Result<(), String> {
    settings.lock().keyboard = keyboard;
    settings.save()
}

#[tauri::command]
pub fn set_mappings(mappings: Vec<Mapping>, settings: Store) -> Result<(), String> {
    settings.lock().mappings = mappings;
    settings.save()
}

#[tauri::command]
pub fn get_preset_mappings() -> Vec<Mapping> {
    launchkey_mini()
}

/// Lists every Launchkey pad and puts its default drum back, other controls are untouched.
#[tauri::command]
pub fn apply_default_drums_to_pads(settings: Store) -> Result<Vec<Mapping>, String> {
    let mappings = {
        let mut current = settings.lock();
        add_missing_pads(&mut current.mappings);
        apply_default_drums(&mut current.mappings, true);
        current.mappings.clone()
    };
    settings.save()?;
    Ok(mappings)
}

/// Edits the pattern or drives the transport; the audio thread keeps its own copy.
#[tauri::command]
pub fn sequencer(
    command: SequencerCommand,
    audio: State<AudioHandle>,
    settings: Store,
) -> Result<(), String> {
    settings.lock().sequencer.apply(&command);
    audio.send(SynthMessage::Sequencer(command));
    if command.changes_pattern() {
        settings.save()?;
    }
    Ok(())
}

/// Plays a drum from the UI (recorded like a pad when the sequencer records).
#[tauri::command]
pub fn play_drum(sound: DrumSound, velocity: u8, audio: State<AudioHandle>) {
    audio.send(SynthMessage::Drum(sound, velocity));
}
