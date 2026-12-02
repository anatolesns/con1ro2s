use serde::Serialize;

/// Control change sent by a sustain pedal.
pub const SUSTAIN_PEDAL: u8 = 64;

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum MidiEvent {
    NoteOn {
        channel: u8,
        note: u8,
        velocity: u8,
    },
    NoteOff {
        channel: u8,
        note: u8,
    },
    ControlChange {
        channel: u8,
        controller: u8,
        value: u8,
    },
    /// -8192..=8191, 0 is centered.
    PitchBend {
        channel: u8,
        value: i16,
    },
}

/// Decodes a complete channel message; system messages (clock, sysex...) are ignored.
pub fn parse_midi_message(bytes: &[u8]) -> Option<MidiEvent> {
    let (&status, data) = bytes.split_first()?;
    let channel = status & 0x0f;
    match (status & 0xf0, data) {
        (0x90, &[note, velocity, ..]) if velocity > 0 => Some(MidiEvent::NoteOn {
            channel,
            note,
            velocity,
        }),
        (0x80 | 0x90, &[note, _, ..]) => Some(MidiEvent::NoteOff { channel, note }),
        (0xb0, &[controller, value, ..]) => Some(MidiEvent::ControlChange {
            channel,
            controller,
            value,
        }),
        (0xe0, &[lsb, msb, ..]) => Some(MidiEvent::PitchBend {
            channel,
            value: ((i16::from(msb) << 7) | i16::from(lsb)) - 8192,
        }),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_note_on_with_channel() {
        assert_eq!(
            parse_midi_message(&[0x93, 60, 100]),
            Some(MidiEvent::NoteOn {
                channel: 3,
                note: 60,
                velocity: 100
            })
        );
    }

    #[test]
    fn note_on_with_zero_velocity_is_note_off() {
        assert_eq!(
            parse_midi_message(&[0x90, 60, 0]),
            Some(MidiEvent::NoteOff {
                channel: 0,
                note: 60
            })
        );
    }

    #[test]
    fn parses_note_off_and_control_change() {
        assert_eq!(
            parse_midi_message(&[0x80, 64, 40]),
            Some(MidiEvent::NoteOff {
                channel: 0,
                note: 64
            })
        );
        assert_eq!(
            parse_midi_message(&[0xb0, 64, 127]),
            Some(MidiEvent::ControlChange {
                channel: 0,
                controller: 64,
                value: 127
            })
        );
    }

    #[test]
    fn parses_pitch_bend_range() {
        let bend = |lsb, msb| parse_midi_message(&[0xe0, lsb, msb]);
        assert_eq!(
            bend(0x00, 0x40),
            Some(MidiEvent::PitchBend {
                channel: 0,
                value: 0
            })
        );
        assert_eq!(
            bend(0x00, 0x00),
            Some(MidiEvent::PitchBend {
                channel: 0,
                value: -8192
            })
        );
        assert_eq!(
            bend(0x7f, 0x7f),
            Some(MidiEvent::PitchBend {
                channel: 0,
                value: 8191
            })
        );
    }

    #[test]
    fn ignores_system_and_truncated_messages() {
        assert_eq!(parse_midi_message(&[0xf8]), None);
        assert_eq!(parse_midi_message(&[0xfe]), None);
        assert_eq!(parse_midi_message(&[0x90, 60]), None);
        assert_eq!(parse_midi_message(&[]), None);
    }
}
