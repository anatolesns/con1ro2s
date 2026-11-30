use std::sync::{Mutex, PoisonError};

use midir::{MidiInput, MidiInputConnection};
use tauri::{AppHandle, Emitter, State};

use crate::{audio::AudioHandle, midi_event::parse_midi_message, synth::SynthMessage};

const MIDI_CLIENT_NAME: &str = "con1ro2s";
pub const MIDI_EVENT: &str = "midi";

#[derive(Default)]
pub struct MidiConnection(Mutex<Option<MidiInputConnection<()>>>);

fn new_midi_input() -> Result<MidiInput, String> {
    MidiInput::new(MIDI_CLIENT_NAME).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn list_midi_inputs() -> Result<Vec<String>, String> {
    let input = new_midi_input()?;
    Ok(input
        .ports()
        .iter()
        .filter_map(|port| input.port_name(port).ok())
        .collect())
}

/// Replaces the current connection; notes go both to the synth and to the UI.
#[tauri::command]
pub fn connect_midi_input(
    name: String,
    app: AppHandle,
    connection: State<MidiConnection>,
    audio: State<AudioHandle>,
) -> Result<(), String> {
    let mut current = connection.0.lock().unwrap_or_else(PoisonError::into_inner);
    current.take();
    let input = new_midi_input()?;
    let port = input
        .ports()
        .into_iter()
        .find(|port| {
            input
                .port_name(port)
                .is_ok_and(|port_name| port_name == name)
        })
        .ok_or_else(|| format!("MIDI input not found: {name}"))?;
    let audio = audio.inner().clone();
    let opened = input
        .connect(
            &port,
            "input",
            move |_, bytes, _| {
                let Some(event) = parse_midi_message(bytes) else {
                    return;
                };
                audio.send(SynthMessage::Midi(event));
                let _ = app.emit(MIDI_EVENT, event);
            },
            (),
        )
        .map_err(|error| error.to_string())?;
    *current = Some(opened);
    Ok(())
}

#[tauri::command]
pub fn disconnect_midi_input(connection: State<MidiConnection>) {
    connection
        .0
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
        .take();
}

#[tauri::command]
pub fn set_volume(volume: f32, audio: State<AudioHandle>) {
    audio.send(SynthMessage::Volume(volume));
}

#[tauri::command]
pub fn get_audio_error(audio: State<AudioHandle>) -> Option<String> {
    audio.error()
}
