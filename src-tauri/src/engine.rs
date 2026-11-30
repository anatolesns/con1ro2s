use crossbeam_channel::Sender;

use crate::{
    sequencer::{Sequencer, SequencerEvent, SequencerSettings},
    synth::{Synth, SynthMessage},
    synth_params::SynthParams,
};

/// Everything that runs in the audio callback: the synth and the sequencer driving it.
pub struct Engine {
    synth: Synth,
    sequencer: Sequencer,
    /// Playhead and recorded steps, for the UI.
    feedback: Sender<SequencerEvent>,
}

fn dispatch(synth: &mut Synth, feedback: &Sender<SequencerEvent>, event: SequencerEvent) {
    match event {
        SequencerEvent::Hit { sound, velocity } => {
            synth.handle(SynthMessage::Drum(sound, velocity))
        }
        SequencerEvent::Click { accent } => synth.click(accent),
        SequencerEvent::Position { .. }
        | SequencerEvent::Recorded { .. }
        | SequencerEvent::State { .. } => {
            let _ = feedback.try_send(event);
        }
    }
}

impl Engine {
    pub fn new(
        sample_rate: f32,
        params: SynthParams,
        sequencer: &SequencerSettings,
        feedback: Sender<SequencerEvent>,
    ) -> Self {
        Self {
            synth: Synth::new(sample_rate, params),
            sequencer: Sequencer::new(sample_rate, sequencer),
            feedback,
        }
    }

    pub fn handle(&mut self, message: SynthMessage) {
        let Self {
            synth,
            sequencer,
            feedback,
        } = self;
        match message {
            SynthMessage::Sequencer(command) => {
                sequencer.apply(command, &mut |event| dispatch(synth, feedback, event))
            }
            SynthMessage::Drum(sound, velocity) => {
                synth.handle(message);
                sequencer.record(sound, velocity, &mut |event| {
                    dispatch(synth, feedback, event)
                });
            }
            other => synth.handle(other),
        }
    }

    /// Renders in chunks cut at step boundaries, so that steps start on the exact sample.
    pub fn render(&mut self, output: &mut [f32]) {
        let Self {
            synth,
            sequencer,
            feedback,
        } = self;
        let mut offset = 0;
        while offset < output.len() {
            let frames = sequencer.frames_until_step(output.len() - offset);
            if frames > 0 {
                synth.render(&mut output[offset..offset + frames]);
                offset += frames;
            }
            sequencer.advance(frames, &mut |event| dispatch(synth, feedback, event));
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{drums::DrumSound, sequencer::SequencerCommand};

    const RATE: f32 = 48_000.0;

    fn engine() -> (Engine, crossbeam_channel::Receiver<SequencerEvent>) {
        let (sender, receiver) = crossbeam_channel::unbounded();
        let settings = SequencerSettings {
            bpm: 120.0,
            ..SequencerSettings::default()
        };
        (
            Engine::new(RATE, SynthParams::default(), &settings, sender),
            receiver,
        )
    }

    #[test]
    fn silent_until_play() {
        let (mut engine, _) = engine();
        let mut buffer = vec![0.0; 4096];
        engine.render(&mut buffer);
        assert!(buffer.iter().all(|&sample| sample == 0.0));
    }

    #[test]
    fn playing_the_default_beat_makes_sound_and_moves_the_playhead() {
        let (mut engine, feedback) = engine();
        engine.handle(SynthMessage::Sequencer(SequencerCommand::Play));
        let mut buffer = vec![0.0; 11_000];
        engine.render(&mut buffer);
        assert!(buffer.iter().any(|&sample| sample.abs() > 0.01));
        let positions: Vec<_> = feedback
            .try_iter()
            .filter(|event| matches!(event, SequencerEvent::Position { .. }))
            .collect();
        assert_eq!(
            positions,
            vec![
                SequencerEvent::Position { step: Some(0) },
                SequencerEvent::Position { step: Some(1) },
            ]
        );
    }

    #[test]
    fn live_hits_are_recorded_and_reported() {
        let (mut engine, feedback) = engine();
        engine.handle(SynthMessage::Sequencer(SequencerCommand::Play));
        engine.handle(SynthMessage::Sequencer(SequencerCommand::SetRecording {
            enabled: true,
        }));
        let mut buffer = vec![0.0; 1000];
        engine.render(&mut buffer);
        engine.handle(SynthMessage::Drum(DrumSound::Cowbell, 99));
        assert!(feedback.try_iter().any(|event| event
            == SequencerEvent::Recorded {
                sound: DrumSound::Cowbell,
                step: 0,
                velocity: 99
            }));
    }
}
