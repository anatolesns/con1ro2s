use std::sync::LazyLock;

use crate::{
    drums::DrumSound,
    mapping::{ControlSource, ControlTarget, Mapping, SequencerAction},
    synth_params::SynthParam,
};

/// Channels are 0-based: the Launchkey sends on MIDI channels 1 and 10.
const MAIN_CHANNEL: u8 = 0;
const PAD_CHANNEL: u8 = 9;
/// A classic kit: the most played sounds on the bottom row, toms and variations on top.
/// Notes of the top row, then of the bottom row, left to right.
const PADS: [(u8, DrumSound); 16] = [
    (40, DrumSound::HighTom),
    (41, DrumSound::MidTom),
    (42, DrumSound::LowTom),
    (43, DrumSound::PedalHat),
    (48, DrumSound::TightSnare),
    (49, DrumSound::Kick808),
    (50, DrumSound::Shaker),
    (51, DrumSound::Tambourine),
    (36, DrumSound::Kick),
    (37, DrumSound::Snare),
    (38, DrumSound::ClosedHat),
    (39, DrumSound::OpenHat),
    (44, DrumSound::Clap),
    (45, DrumSound::Rimshot),
    (46, DrumSound::Crash),
    (47, DrumSound::Ride),
];
/// General MIDI drum notes, for other controllers (the Launchkey layout comes first).
const GENERAL_MIDI_DRUMS: [(u8, DrumSound); 24] = [
    (35, DrumSound::Kick),
    (36, DrumSound::Kick),
    (37, DrumSound::Rimshot),
    (38, DrumSound::Snare),
    (39, DrumSound::Clap),
    (40, DrumSound::Snare),
    (41, DrumSound::LowTom),
    (42, DrumSound::ClosedHat),
    (43, DrumSound::LowTom),
    (44, DrumSound::ClosedHat),
    (45, DrumSound::MidTom),
    (46, DrumSound::OpenHat),
    (47, DrumSound::MidTom),
    (48, DrumSound::HighTom),
    (49, DrumSound::Crash),
    (50, DrumSound::HighTom),
    (51, DrumSound::Ride),
    (54, DrumSound::Tambourine),
    (56, DrumSound::Cowbell),
    (57, DrumSound::Crash),
    (59, DrumSound::Ride),
    (69, DrumSound::Shaker),
    (70, DrumSound::Shaker),
    (75, DrumSound::Clave),
];
const BUTTONS: [(u8, &str); 6] = [
    (104, "Scène haut"),
    (105, "Scène bas"),
    (106, "Piste gauche"),
    (107, "Piste droite"),
    (108, "Bouton rond haut"),
    (109, "Bouton rond bas"),
];

fn param(param: SynthParam) -> Option<ControlTarget> {
    Some(ControlTarget::Param { param })
}

fn sequencer(action: SequencerAction) -> Option<ControlTarget> {
    Some(ControlTarget::Sequencer { action })
}

/// Gives controls with no action the action they have in the preset, keeping the user's
/// choices. Used to bring new defaults to older settings.
pub fn fill_free_controls(mappings: &mut [Mapping]) {
    let preset = launchkey_mini();
    for mapping in mappings
        .iter_mut()
        .filter(|mapping| mapping.target.is_none())
    {
        mapping.target = preset
            .iter()
            .find(|default| mapping.source.is_some() && default.source == mapping.source)
            .and_then(|default| default.target);
    }
}

/// Default controls of a Novation Launchkey Mini (MK1/MK2), read from the device itself.
pub fn launchkey_mini() -> Vec<Mapping> {
    let knob_targets = [
        param(SynthParam::Volume),
        param(SynthParam::Attack),
        param(SynthParam::Decay),
        param(SynthParam::Release),
        param(SynthParam::Brightness),
        param(SynthParam::Drums),
        sequencer(SequencerAction::Tempo),
        param(SynthParam::Metronome),
    ];
    let knobs = (21..)
        .zip(knob_targets)
        .enumerate()
        .map(|(index, (controller, target))| Mapping {
            id: format!("knob-{}", index + 1),
            label: format!("Potard {}", index + 1),
            source: Some(ControlSource::ControlChange {
                channel: MAIN_CHANNEL,
                controller,
            }),
            target,
        });
    let pads = PADS
        .iter()
        .enumerate()
        .map(|(index, &(note, sound))| Mapping {
            id: format!("pad-{}", index + 1),
            label: format!("Pad {}", index + 1),
            source: Some(ControlSource::Note {
                channel: PAD_CHANNEL,
                note,
            }),
            target: Some(ControlTarget::Drum { sound }),
        });
    let buttons = BUTTONS.iter().map(|&(controller, label)| Mapping {
        id: format!("button-{controller}"),
        label: label.to_owned(),
        source: Some(ControlSource::ControlChange {
            channel: MAIN_CHANNEL,
            controller,
        }),
        target: match controller {
            104 => sequencer(SequencerAction::PlayStop),
            105 => sequencer(SequencerAction::Record),
            106 => sequencer(SequencerAction::Metronome),
            107 => sequencer(SequencerAction::TapTempo),
            108 => Some(ControlTarget::Sustain),
            109 => sequencer(SequencerAction::TapTempo),
            _ => None,
        },
    });
    knobs.chain(pads).chain(buttons).collect()
}

static PRESET: LazyLock<Vec<Mapping>> = LazyLock::new(launchkey_mini);

/// Action of a control that the settings do not list: its preset action, so that no
/// control of the Launchkey stays empty, or a General MIDI drum on the drum channel.
pub fn default_target(source: ControlSource) -> Option<ControlTarget> {
    if let Some(target) = PRESET
        .iter()
        .find(|mapping| mapping.source == Some(source))
        .and_then(|mapping| mapping.target)
    {
        return Some(target);
    }
    let ControlSource::Note {
        channel: PAD_CHANNEL,
        note,
    } = source
    else {
        return None;
    };
    GENERAL_MIDI_DRUMS
        .iter()
        .find(|&&(drum_note, _)| drum_note == note)
        .map(|&(_, sound)| ControlTarget::Drum { sound })
}

#[cfg(test)]
mod tests {
    use std::collections::HashSet;

    use super::*;

    fn pad(note: u8, target: Option<ControlTarget>) -> Mapping {
        Mapping {
            id: format!("pad-{note}"),
            label: format!("Pad {note}"),
            source: Some(ControlSource::Note {
                channel: PAD_CHANNEL,
                note,
            }),
            target,
        }
    }

    #[test]
    fn fills_free_controls_from_the_preset() {
        let knob_7 = Some(ControlSource::ControlChange {
            channel: MAIN_CHANNEL,
            controller: 27,
        });
        let custom = Some(ControlTarget::AllNotesOff);
        let mut mappings = vec![
            Mapping {
                id: "a".into(),
                label: "Mon potard".into(),
                source: knob_7,
                target: None,
            },
            pad(36, custom),
            pad(60, None),
        ];
        fill_free_controls(&mut mappings);
        assert_eq!(mappings[0].target, sequencer(SequencerAction::Tempo));
        assert_eq!(mappings[0].label, "Mon potard");
        assert_eq!(mappings[1].target, custom);
        assert_eq!(mappings[2].target, None);
    }

    #[test]
    fn unlisted_controls_get_their_preset_action() {
        let note = |channel, note| ControlSource::Note { channel, note };
        let drum = |sound| Some(ControlTarget::Drum { sound });
        assert_eq!(default_target(note(PAD_CHANNEL, 36)), drum(DrumSound::Kick));
        assert_eq!(default_target(note(PAD_CHANNEL, 35)), drum(DrumSound::Kick));
        assert_eq!(default_target(note(PAD_CHANNEL, 100)), None);
        assert_eq!(default_target(note(MAIN_CHANNEL, 40)), None);
        let knob_8 = ControlSource::ControlChange {
            channel: MAIN_CHANNEL,
            controller: 28,
        };
        assert_eq!(default_target(knob_8), param(SynthParam::Metronome));
    }

    #[test]
    fn every_launchkey_control_has_an_action() {
        assert!(
            launchkey_mini()
                .iter()
                .all(|mapping| mapping.target.is_some())
        );
    }

    #[test]
    fn covers_every_control_once() {
        let mappings = launchkey_mini();
        assert_eq!(mappings.len(), 8 + 16 + 6);
        let ids: HashSet<_> = mappings.iter().map(|mapping| &mapping.id).collect();
        assert_eq!(ids.len(), mappings.len());
        let sources: HashSet<_> = mappings
            .iter()
            .map(|mapping| format!("{:?}", mapping.source))
            .collect();
        assert_eq!(sources.len(), mappings.len());
    }
}
