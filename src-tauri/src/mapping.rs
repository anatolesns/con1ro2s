use serde::{Deserialize, Serialize};

use crate::{
    drums::DrumSound,
    midi_event::MidiEvent,
    presets::default_target,
    sequencer::{MAX_BPM, MIN_BPM, SequencerCommand, knob_to_range},
    synth_params::SynthParam,
};

/// A physical control, identified by the message it sends.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(
    tag = "kind",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum ControlSource {
    ControlChange { channel: u8, controller: u8 },
    Note { channel: u8, note: u8 },
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum SequencerAction {
    PlayStop,
    Record,
    Metronome,
    TapTempo,
    /// Continuous, for a knob.
    Tempo,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum ControlTarget {
    Param {
        param: SynthParam,
    },
    Drum {
        sound: DrumSound,
    },
    Sequencer {
        action: SequencerAction,
    },
    /// Momentary, like a sustain pedal.
    Sustain,
    AllNotesOff,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Mapping {
    pub id: String,
    pub label: String,
    pub source: Option<ControlSource>,
    pub target: Option<ControlTarget>,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum MappedAction {
    SetParam(SynthParam, f32),
    Drum(DrumSound, u8),
    Sustain(bool),
    AllNotesOff,
    Sequencer(SequencerCommand),
    /// Needs the time of the message, known by the MIDI thread.
    TapTempo,
    /// Mapped control whose message has no effect (e.g. a pad release on a trigger).
    Nothing,
}

/// Value carried by an event for a given source, `None` when it is not that control.
fn event_value(source: ControlSource, event: MidiEvent) -> Option<u8> {
    match (source, event) {
        (
            ControlSource::ControlChange {
                channel,
                controller,
            },
            MidiEvent::ControlChange {
                channel: event_channel,
                controller: event_controller,
                value,
            },
        ) if channel == event_channel && controller == event_controller => Some(value),
        (
            ControlSource::Note { channel, note },
            MidiEvent::NoteOn {
                channel: event_channel,
                note: event_note,
                velocity,
            },
        ) if channel == event_channel && note == event_note => Some(velocity),
        (
            ControlSource::Note { channel, note },
            MidiEvent::NoteOff {
                channel: event_channel,
                note: event_note,
            },
        ) if channel == event_channel && note == event_note => Some(0),
        _ => None,
    }
}

fn sequencer_action(action: SequencerAction, value: u8, pressed: bool) -> MappedAction {
    let command = match action {
        SequencerAction::Tempo => SequencerCommand::SetTempo {
            bpm: knob_to_range(value, MIN_BPM, MAX_BPM).round(),
        },
        _ if !pressed => return MappedAction::Nothing,
        SequencerAction::TapTempo => return MappedAction::TapTempo,
        SequencerAction::PlayStop => SequencerCommand::TogglePlay,
        SequencerAction::Record => SequencerCommand::ToggleRecording,
        SequencerAction::Metronome => SequencerCommand::ToggleMetronome,
    };
    MappedAction::Sequencer(command)
}

/// Returns `None` when no assigned mapping uses this control, so the event is played as is.
/// A control listed with no action ("play normally") is played as is; a control that no
/// mapping lists does its preset action.
pub fn map_event(mappings: &[Mapping], event: MidiEvent) -> Option<MappedAction> {
    let listed = mappings
        .iter()
        .find_map(|mapping| Some((mapping.target, event_value(mapping.source?, event)?)));
    match listed {
        Some((Some(target), value)) => Some(target_action(target, value, event)),
        Some((None, _)) => None,
        None => {
            let (source, value) = event_source(event)?;
            default_target(source).map(|target| target_action(target, value, event))
        }
    }
}

/// The control an event comes from, with its 0..127 value.
fn event_source(event: MidiEvent) -> Option<(ControlSource, u8)> {
    match event {
        MidiEvent::ControlChange {
            channel,
            controller,
            value,
        } => Some((
            ControlSource::ControlChange {
                channel,
                controller,
            },
            value,
        )),
        MidiEvent::NoteOn {
            channel,
            note,
            velocity,
        } => Some((ControlSource::Note { channel, note }, velocity)),
        MidiEvent::NoteOff { channel, note } => Some((ControlSource::Note { channel, note }, 0)),
        MidiEvent::PitchBend { .. } => None,
    }
}

fn target_action(target: ControlTarget, value: u8, event: MidiEvent) -> MappedAction {
    let pressed = value >= 64 || matches!(event, MidiEvent::NoteOn { .. });
    match target {
        ControlTarget::Param { param } => MappedAction::SetParam(param, f32::from(value) / 127.0),
        ControlTarget::Drum { sound } if pressed => MappedAction::Drum(sound, value.max(1)),
        ControlTarget::Sequencer { action } => sequencer_action(action, value, pressed),
        ControlTarget::Sustain => MappedAction::Sustain(pressed),
        ControlTarget::AllNotesOff if pressed => MappedAction::AllNotesOff,
        ControlTarget::AllNotesOff | ControlTarget::Drum { .. } => MappedAction::Nothing,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn mapping(source: ControlSource, target: Option<ControlTarget>) -> Mapping {
        Mapping {
            id: "test".into(),
            label: "Test".into(),
            source: Some(source),
            target,
        }
    }

    const KNOB: ControlSource = ControlSource::ControlChange {
        channel: 0,
        controller: 21,
    };
    const PAD: ControlSource = ControlSource::Note {
        channel: 9,
        note: 36,
    };

    fn cc(controller: u8, value: u8) -> MidiEvent {
        MidiEvent::ControlChange {
            channel: 0,
            controller,
            value,
        }
    }

    #[test]
    fn unmapped_events_pass_through() {
        let mappings = [mapping(
            KNOB,
            Some(ControlTarget::Param {
                param: SynthParam::Volume,
            }),
        )];
        // CC 1 is not a Launchkey control, so it has no preset action either.
        assert_eq!(map_event(&mappings, cc(1, 10)), None);
        assert_eq!(
            map_event(
                &mappings,
                MidiEvent::NoteOn {
                    channel: 0,
                    note: 60,
                    velocity: 90
                }
            ),
            None
        );
    }

    #[test]
    fn knob_sets_a_normalized_param() {
        let mappings = [mapping(
            KNOB,
            Some(ControlTarget::Param {
                param: SynthParam::Decay,
            }),
        )];
        assert_eq!(
            map_event(&mappings, cc(21, 127)),
            Some(MappedAction::SetParam(SynthParam::Decay, 1.0))
        );
    }

    #[test]
    fn source_matches_on_channel() {
        let mappings = [mapping(PAD, Some(ControlTarget::AllNotesOff))];
        let other_channel = MidiEvent::NoteOn {
            channel: 0,
            note: 36,
            velocity: 100,
        };
        assert_eq!(map_event(&mappings, other_channel), None);
    }

    #[test]
    fn pad_triggers_on_press_only() {
        let mappings = [mapping(PAD, Some(ControlTarget::AllNotesOff))];
        let press = MidiEvent::NoteOn {
            channel: 9,
            note: 36,
            velocity: 20,
        };
        let release = MidiEvent::NoteOff {
            channel: 9,
            note: 36,
        };
        assert_eq!(map_event(&mappings, press), Some(MappedAction::AllNotesOff));
        assert_eq!(map_event(&mappings, release), Some(MappedAction::Nothing));
    }

    #[test]
    fn pad_hits_a_drum_with_its_velocity() {
        let mappings = [mapping(
            PAD,
            Some(ControlTarget::Drum {
                sound: DrumSound::Snare,
            }),
        )];
        let press = MidiEvent::NoteOn {
            channel: 9,
            note: 36,
            velocity: 87,
        };
        let release = MidiEvent::NoteOff {
            channel: 9,
            note: 36,
        };
        assert_eq!(
            map_event(&mappings, press),
            Some(MappedAction::Drum(DrumSound::Snare, 87))
        );
        assert_eq!(map_event(&mappings, release), Some(MappedAction::Nothing));
    }

    fn sequencer_mapping(action: SequencerAction) -> [Mapping; 1] {
        [mapping(KNOB, Some(ControlTarget::Sequencer { action }))]
    }

    #[test]
    fn buttons_toggle_the_sequencer_on_press_only() {
        let mappings = sequencer_mapping(SequencerAction::PlayStop);
        assert_eq!(
            map_event(&mappings, cc(21, 127)),
            Some(MappedAction::Sequencer(SequencerCommand::TogglePlay))
        );
        assert_eq!(map_event(&mappings, cc(21, 0)), Some(MappedAction::Nothing));
        let tap = sequencer_mapping(SequencerAction::TapTempo);
        assert_eq!(map_event(&tap, cc(21, 127)), Some(MappedAction::TapTempo));
    }

    #[test]
    fn knobs_set_the_tempo() {
        let tempo = sequencer_mapping(SequencerAction::Tempo);
        assert_eq!(
            map_event(&tempo, cc(21, 127)),
            Some(MappedAction::Sequencer(SequencerCommand::SetTempo {
                bpm: MAX_BPM
            }))
        );
    }

    #[test]
    fn sustain_follows_press_and_release() {
        let mappings = [mapping(PAD, Some(ControlTarget::Sustain))];
        let press = MidiEvent::NoteOn {
            channel: 9,
            note: 36,
            velocity: 20,
        };
        let release = MidiEvent::NoteOff {
            channel: 9,
            note: 36,
        };
        assert_eq!(
            map_event(&mappings, press),
            Some(MappedAction::Sustain(true))
        );
        assert_eq!(
            map_event(&mappings, release),
            Some(MappedAction::Sustain(false))
        );
    }

    #[test]
    fn control_without_target_passes_through() {
        let mappings = [mapping(KNOB, None)];
        assert_eq!(map_event(&mappings, cc(21, 5)), None);
        // Even a pad: "play normally" was chosen on purpose.
        let pads = [mapping(PAD, None)];
        let hit = MidiEvent::NoteOn {
            channel: 9,
            note: 36,
            velocity: 80,
        };
        assert_eq!(map_event(&pads, hit), None);
    }

    #[test]
    fn unlisted_pads_play_their_default_drum() {
        let hit = MidiEvent::NoteOn {
            channel: 9,
            note: 36,
            velocity: 80,
        };
        assert_eq!(
            map_event(&[], hit),
            Some(MappedAction::Drum(DrumSound::Kick, 80))
        );
        let release = MidiEvent::NoteOff {
            channel: 9,
            note: 36,
        };
        assert_eq!(map_event(&[], release), Some(MappedAction::Nothing));
        // Unlisted knobs and buttons do their preset action too.
        assert_eq!(
            map_event(&[], cc(108, 127)),
            Some(MappedAction::Sustain(true))
        );
        let keyboard_note = MidiEvent::NoteOn {
            channel: 0,
            note: 36,
            velocity: 80,
        };
        assert_eq!(map_event(&[], keyboard_note), None);
    }

    #[test]
    fn serializes_with_the_front_shape() {
        let json = serde_json::to_value(mapping(
            PAD,
            Some(ControlTarget::Param {
                param: SynthParam::Brightness,
            }),
        ))
        .unwrap();
        assert_eq!(
            json["source"],
            serde_json::json!({ "kind": "note", "channel": 9, "note": 36 })
        );
        assert_eq!(
            json["target"],
            serde_json::json!({ "kind": "param", "param": "brightness" })
        );
    }
}
