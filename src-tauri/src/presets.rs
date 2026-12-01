use crate::{
    drums::DrumSound,
    mapping::{ControlSource, ControlTarget, Mapping, SequencerAction},
    synth_params::SynthParam,
};

/// Channels are 0-based: the Launchkey sends on MIDI channels 1 and 10.
const MAIN_CHANNEL: u8 = 0;
const PAD_CHANNEL: u8 = 9;
/// Drum layout: notes of the top row, then of the bottom row, left to right.
const PADS: [(u8, DrumSound); 16] = [
    (40, DrumSound::ClosedHat),
    (41, DrumSound::OpenHat),
    (42, DrumSound::Crash),
    (43, DrumSound::Ride),
    (48, DrumSound::LowTom),
    (49, DrumSound::MidTom),
    (50, DrumSound::HighTom),
    (51, DrumSound::Tambourine),
    (36, DrumSound::Kick),
    (37, DrumSound::Snare),
    (38, DrumSound::Clap),
    (39, DrumSound::Rimshot),
    (44, DrumSound::Kick808),
    (45, DrumSound::Cowbell),
    (46, DrumSound::Clave),
    (47, DrumSound::Shaker),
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
    (104, "Scène ▲"),
    (105, "Scène ▼"),
    (106, "Piste ◀"),
    (107, "Piste ▶"),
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
        sequencer(SequencerAction::Swing),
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
            109 => Some(ControlTarget::AllNotesOff),
            _ => None,
        },
    });
    knobs.chain(pads).chain(buttons).collect()
}

/// Drum played by a note on the drum channel (MIDI channel 10) that no control lists.
pub fn default_drum(channel: u8, note: u8) -> Option<DrumSound> {
    if channel != PAD_CHANNEL {
        return None;
    }
    PADS.iter()
        .chain(GENERAL_MIDI_DRUMS.iter())
        .find(|&&(drum_note, _)| drum_note == note)
        .map(|&(_, sound)| sound)
}

/// Adds the Launchkey pads that the mappings do not list, so that they can be edited.
pub fn add_missing_pads(mappings: &mut Vec<Mapping>) {
    let missing: Vec<Mapping> = launchkey_mini()
        .into_iter()
        .filter(|pad| matches!(pad.source, Some(ControlSource::Note { .. })))
        .filter(|pad| {
            !mappings
                .iter()
                .any(|mapping| mapping.source == pad.source || mapping.id == pad.id)
        })
        .collect();
    mappings.extend(missing);
}

/// Gives each Launchkey pad its default drum. Without `overwrite`, only pads with no action
/// are changed, so that the user's choices are kept.
pub fn apply_default_drums(mappings: &mut [Mapping], overwrite: bool) {
    for mapping in mappings
        .iter_mut()
        .filter(|mapping| overwrite || mapping.target.is_none())
    {
        let Some(ControlSource::Note {
            channel: PAD_CHANNEL,
            note,
        }) = mapping.source
        else {
            continue;
        };
        if let Some(&(_, sound)) = PADS.iter().find(|&&(pad_note, _)| pad_note == note) {
            mapping.target = Some(ControlTarget::Drum { sound });
        }
    }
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
    fn default_drums_fill_only_free_pads() {
        let custom = Some(ControlTarget::AllNotesOff);
        let mut mappings = vec![pad(36, None), pad(37, custom), pad(60, None)];
        apply_default_drums(&mut mappings, false);
        assert_eq!(
            mappings[0].target,
            Some(ControlTarget::Drum {
                sound: DrumSound::Kick
            })
        );
        assert_eq!(mappings[1].target, custom);
        assert_eq!(mappings[2].target, None, "not a Launchkey pad");
    }

    #[test]
    fn default_drums_can_overwrite_every_pad() {
        let mut mappings = vec![pad(37, Some(ControlTarget::AllNotesOff))];
        apply_default_drums(&mut mappings, true);
        assert_eq!(
            mappings[0].target,
            Some(ControlTarget::Drum {
                sound: DrumSound::Snare
            })
        );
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
    fn default_drums_follow_the_launchkey_then_general_midi() {
        assert_eq!(default_drum(PAD_CHANNEL, 40), Some(DrumSound::ClosedHat));
        assert_eq!(default_drum(PAD_CHANNEL, 35), Some(DrumSound::Kick));
        assert_eq!(default_drum(PAD_CHANNEL, 100), None);
        assert_eq!(default_drum(MAIN_CHANNEL, 40), None);
    }

    #[test]
    fn adds_only_the_missing_pads() {
        let mut mappings = vec![pad(36, Some(ControlTarget::AllNotesOff))];
        add_missing_pads(&mut mappings);
        assert_eq!(mappings.len(), 16);
        assert_eq!(mappings[0].target, Some(ControlTarget::AllNotesOff));
        add_missing_pads(&mut mappings);
        assert_eq!(mappings.len(), 16);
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
