use std::{path::PathBuf, sync::Arc};

use serde::Serialize;
use tauri::{AppHandle, State};

use crate::{
    audio::AudioHandle,
    drums::DrumSound,
    mapping::Mapping,
    midi_input::{self, MidiConnection},
    presets::launchkey_mini,
    sample::{Sample, list_wav_files},
    sequencer::SequencerCommand,
    settings::{InstrumentSettings, KeyboardSettings, Settings, SettingsStore},
    synth::SynthMessage,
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

/// Replaces a drum by a WAV file, or brings back the synthesized one.
#[tauri::command]
pub async fn set_drum_sample(
    sound: DrumSound,
    path: Option<PathBuf>,
    audio: State<'_, AudioHandle>,
    settings: Store<'_>,
) -> Result<(), String> {
    let sample = path.as_deref().map(Sample::load).transpose()?;
    audio.send(SynthMessage::DrumSample(sound, sample.map(Arc::new)));
    {
        let mut saved = settings.lock();
        match path {
            Some(path) => saved.drum_samples.insert(sound, path),
            None => saved.drum_samples.remove(&sound),
        };
    }
    settings.save()
}

/// Plays a WAV file on the keyboard, or the synth again; returns the root note found.
#[tauri::command]
pub async fn set_instrument(
    path: Option<PathBuf>,
    audio: State<'_, AudioHandle>,
    settings: Store<'_>,
) -> Result<Option<InstrumentSettings>, String> {
    let instrument = match path {
        Some(path) => {
            let sample = Sample::load(&path)?;
            // Middle C when the file does not say.
            let root_note = sample.root_note.unwrap_or(60);
            audio.send(SynthMessage::Instrument(Some(Arc::new(sample)), root_note));
            Some(InstrumentSettings { path, root_note })
        }
        None => {
            audio.send(SynthMessage::Instrument(None, 60));
            None
        }
    };
    settings.lock().instrument = instrument.clone();
    settings.save()?;
    Ok(instrument)
}

#[tauri::command]
pub fn set_instrument_root(
    root_note: u8,
    audio: State<AudioHandle>,
    settings: Store,
) -> Result<(), String> {
    audio.send(SynthMessage::RootNote(root_note));
    if let Some(instrument) = &mut settings.lock().instrument {
        instrument.root_note = root_note;
    }
    settings.save()
}

#[tauri::command]
pub fn set_samples_folder(path: Option<PathBuf>, settings: Store) -> Result<(), String> {
    settings.lock().samples_folder = path;
    settings.save()
}

/// WAV files of the samples folder, empty when none is chosen.
#[tauri::command]
pub async fn list_samples(settings: Store<'_>) -> Result<Vec<PathBuf>, String> {
    let folder = settings.lock().samples_folder.clone();
    folder.map_or(Ok(Vec::new()), |folder| list_wav_files(&folder))
}
