use std::sync::{Arc, Mutex, PoisonError};

use midir::{MidiInput, MidiInputConnection};
use serde::Serialize;
use tauri::{AppHandle, Emitter};

use crate::{
    audio::AudioHandle,
    mapping::{MappedAction, map_event},
    midi_event::{MidiEvent, parse_midi_message},
    sequencer::{SequencerCommand, TapTempo},
    settings::SettingsStore,
    synth::SynthMessage,
    synth_params::SynthParam,
};

const MIDI_CLIENT_NAME: &str = "con1ro2s";
const MIDI_EVENT: &str = "midi";
const SYNTH_PARAM_EVENT: &str = "synth-param";
const SUSTAIN_PEDAL: u8 = 64;

#[derive(Clone, Copy, Serialize)]
struct MidiPayload {
    event: MidiEvent,
    /// Consumed by a control mapping instead of being played.
    mapped: bool,
}

#[derive(Clone, Copy, Serialize)]
struct SynthParamPayload {
    param: SynthParam,
    value: f32,
}

fn new_midi_input() -> Result<MidiInput, String> {
    MidiInput::new(MIDI_CLIENT_NAME).map_err(|error| error.to_string())
}

pub fn list_midi_inputs() -> Result<Vec<String>, String> {
    let input = new_midi_input()?;
    Ok(input
        .ports()
        .iter()
        .filter_map(|port| input.port_name(port).ok())
        .collect())
}

/// Runs on the MIDI thread: mapped controls drive the synth settings, the rest is played.
/// `stamp` is the message time in microseconds.
fn handle_message(
    app: &AppHandle,
    audio: &AudioHandle,
    settings: &SettingsStore,
    taps: &mut TapTempo,
    stamp: u64,
    bytes: &[u8],
) {
    let Some(event) = parse_midi_message(bytes) else {
        return;
    };
    let action = map_event(&settings.lock().mappings, event);
    let _ = app.emit(
        MIDI_EVENT,
        MidiPayload {
            event,
            mapped: action.is_some(),
        },
    );
    match action {
        None => audio.send(SynthMessage::Midi(event)),
        Some(MappedAction::SetParam(param, value)) => {
            settings.lock().synth.set(param, value);
            audio.send(SynthMessage::Param(param, value));
            let _ = app.emit(SYNTH_PARAM_EVENT, SynthParamPayload { param, value });
        }
        Some(MappedAction::Sustain(pressed)) => {
            let pedal = MidiEvent::ControlChange {
                channel: 0,
                controller: SUSTAIN_PEDAL,
                value: if pressed { 127 } else { 0 },
            };
            audio.send(SynthMessage::Midi(pedal));
            let _ = app.emit(
                MIDI_EVENT,
                MidiPayload {
                    event: pedal,
                    mapped: false,
                },
            );
        }
        Some(MappedAction::Drum(sound, velocity)) => {
            audio.send(SynthMessage::Drum(sound, velocity))
        }
        Some(MappedAction::AllNotesOff) => audio.send(SynthMessage::AllNotesOff),
        Some(MappedAction::Sequencer(command)) => audio.send(SynthMessage::Sequencer(command)),
        Some(MappedAction::TapTempo) => {
            if let Some(bpm) = taps.tap(stamp as f64 / 1_000_000.0) {
                audio.send(SynthMessage::Sequencer(SequencerCommand::SetTempo { bpm }));
            }
        }
        Some(MappedAction::Nothing) => {}
    }
}

struct OpenInput {
    name: String,
    _connection: MidiInputConnection<TapTempo>,
}

#[derive(Default)]
pub struct MidiConnection(Mutex<Option<OpenInput>>);

impl MidiConnection {
    pub fn connected_name(&self) -> Option<String> {
        self.0
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .as_ref()
            .map(|open| open.name.clone())
    }

    /// Replaces the current connection.
    pub fn connect(
        &self,
        name: &str,
        app: AppHandle,
        audio: AudioHandle,
        settings: Arc<SettingsStore>,
    ) -> Result<(), String> {
        let mut current = self.0.lock().unwrap_or_else(PoisonError::into_inner);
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
        let connection = input
            .connect(
                &port,
                "input",
                move |stamp, bytes, taps| {
                    handle_message(&app, &audio, &settings, taps, stamp, bytes)
                },
                TapTempo::default(),
            )
            .map_err(|error| error.to_string())?;
        *current = Some(OpenInput {
            name: name.to_owned(),
            _connection: connection,
        });
        Ok(())
    }

    pub fn disconnect(&self) {
        self.0.lock().unwrap_or_else(PoisonError::into_inner).take();
    }
}
