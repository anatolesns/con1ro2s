use std::{f32::consts::TAU, sync::Arc};

use crate::{
    drums::{DrumKit, DrumSound},
    midi_event::{MidiEvent, SUSTAIN_PEDAL},
    sample::{DEFAULT_ROOT_NOTE, Sample},
    sequencer::SequencerCommand,
    synth_params::{SynthParam, SynthParams, param_seconds},
};

const MAX_VOICES: usize = 32;
const SILENCE: f32 = 0.001;
const PITCH_BEND_SEMITONES: f32 = 2.0;
/// Headroom so that several voices do not saturate.
const MASTER_GAIN: f32 = 0.25;

pub enum SynthMessage {
    Midi(MidiEvent),
    Param(SynthParam, f32),
    Drum(DrumSound, u8),
    DrumSample(DrumSound, Option<Arc<Sample>>),
    /// The keyboard plays this WAV, recorded at the given note, instead of the synth.
    Instrument(Option<Arc<Sample>>, u8),
    RootNote(u8),
    AllNotesOff,
    /// Handled by the engine, which owns the sequencer.
    Sequencer(SequencerCommand),
}

#[derive(Clone, Copy, Debug, PartialEq)]
enum Stage {
    Idle,
    Attack,
    Decay,
    Release,
}

#[derive(Clone, Copy)]
struct Voice {
    note: u8,
    frequency: f32,
    velocity_gain: f32,
    stage: Stage,
    level: f32,
    phase: f32,
    /// Playhead in the instrument's frames.
    position: f32,
    started_at: u64,
    held_by_pedal: bool,
}

impl Voice {
    const IDLE: Self = Self {
        note: 0,
        frequency: 0.0,
        velocity_gain: 0.0,
        stage: Stage::Idle,
        level: 0.0,
        phase: 0.0,
        position: 0.0,
        started_at: 0,
        held_by_pedal: false,
    };

    fn is_held(&self) -> bool {
        matches!(self.stage, Stage::Attack | Stage::Decay)
    }
}

/// Polyphonic additive synth. Allocation-free once built, safe for the audio thread.
pub struct Synth {
    sample_rate: f32,
    voices: [Voice; MAX_VOICES],
    note_counter: u64,
    sustain: bool,
    bend_ratio: f32,
    params: SynthParams,
    drums: DrumKit,
    instrument: Option<Arc<Sample>>,
    root_note: u8,
    attack_step: f32,
    decay_factor: f32,
    release_factor: f32,
}

fn note_frequency(note: u8) -> f32 {
    440.0 * 2f32.powf((f32::from(note) - 69.0) / 12.0)
}

impl Synth {
    pub fn new(sample_rate: f32, params: SynthParams) -> Self {
        let mut synth = Self {
            sample_rate,
            voices: [Voice::IDLE; MAX_VOICES],
            note_counter: 0,
            sustain: false,
            bend_ratio: 1.0,
            params,
            drums: DrumKit::new(sample_rate),
            instrument: None,
            root_note: DEFAULT_ROOT_NOTE,
            attack_step: 0.0,
            decay_factor: 0.0,
            release_factor: 0.0,
        };
        synth.update_envelope();
        synth
    }

    fn update_envelope(&mut self) {
        let seconds = |param, value| param_seconds(param, value) * self.sample_rate;
        self.attack_step = 1.0 / seconds(SynthParam::Attack, self.params.attack);
        self.decay_factor = SILENCE.powf(1.0 / seconds(SynthParam::Decay, self.params.decay));
        self.release_factor = SILENCE.powf(1.0 / seconds(SynthParam::Release, self.params.release));
    }

    pub fn handle(&mut self, message: SynthMessage) {
        match message {
            SynthMessage::Param(param, value) => {
                self.params.set(param, value);
                self.update_envelope();
            }
            SynthMessage::Drum(sound, velocity) => self.drums.trigger(sound, velocity),
            SynthMessage::DrumSample(sound, sample) => self.drums.set_sample(sound, sample),
            SynthMessage::Instrument(sample, root_note) => {
                for voice in &mut self.voices {
                    voice.stage = Stage::Idle;
                }
                self.instrument = sample;
                self.root_note = root_note;
            }
            SynthMessage::RootNote(root_note) => self.root_note = root_note,
            SynthMessage::Sequencer(_) => {}
            SynthMessage::AllNotesOff => {
                self.drums.stop_all();
                self.sustain = false;
                for voice in self
                    .voices
                    .iter_mut()
                    .filter(|voice| voice.stage != Stage::Idle)
                {
                    voice.held_by_pedal = false;
                    voice.stage = Stage::Release;
                }
            }
            SynthMessage::Midi(MidiEvent::NoteOn { note, velocity, .. }) => {
                self.note_on(note, velocity)
            }
            SynthMessage::Midi(MidiEvent::NoteOff { note, .. }) => self.note_off(note),
            SynthMessage::Midi(MidiEvent::ControlChange {
                controller: SUSTAIN_PEDAL,
                value,
                ..
            }) => self.set_sustain(value >= 64),
            SynthMessage::Midi(MidiEvent::PitchBend { value, .. }) => {
                let semitones = f32::from(value) / 8192.0 * PITCH_BEND_SEMITONES;
                self.bend_ratio = 2f32.powf(semitones / 12.0);
            }
            SynthMessage::Midi(MidiEvent::ControlChange { .. }) => {}
        }
    }

    pub fn click(&mut self, accent: bool) {
        self.drums.click(accent, self.params.metronome);
    }

    fn note_on(&mut self, note: u8, velocity: u8) {
        // Retrigger the same note, else a free voice, else steal the oldest one.
        let index = self
            .voices
            .iter()
            .position(|voice| voice.stage != Stage::Idle && voice.note == note)
            .or_else(|| {
                self.voices
                    .iter()
                    .position(|voice| voice.stage == Stage::Idle)
            })
            .unwrap_or_else(|| {
                (0..MAX_VOICES)
                    .min_by_key(|&i| self.voices[i].started_at)
                    .unwrap_or(0)
            });
        self.note_counter += 1;
        let voice = &mut self.voices[index];
        if voice.stage == Stage::Idle {
            voice.phase = 0.0;
            voice.level = 0.0;
        }
        if voice.stage == Stage::Idle || self.instrument.is_some() {
            voice.position = 0.0;
        }
        voice.note = note;
        voice.frequency = note_frequency(note);
        voice.velocity_gain = (f32::from(velocity) / 127.0).powf(1.5);
        voice.stage = Stage::Attack;
        voice.started_at = self.note_counter;
        voice.held_by_pedal = false;
    }

    fn note_off(&mut self, note: u8) {
        let sustain = self.sustain;
        for voice in self
            .voices
            .iter_mut()
            .filter(|voice| voice.note == note && voice.is_held() && !voice.held_by_pedal)
        {
            if sustain {
                voice.held_by_pedal = true;
            } else {
                voice.stage = Stage::Release;
            }
        }
    }

    fn set_sustain(&mut self, sustain: bool) {
        self.sustain = sustain;
        if sustain {
            return;
        }
        for voice in self.voices.iter_mut().filter(|voice| voice.held_by_pedal) {
            voice.held_by_pedal = false;
            voice.stage = Stage::Release;
        }
    }

    /// Fills a mono buffer.
    pub fn render(&mut self, output: &mut [f32]) {
        output.fill(0.0);
        // Brightness adds upper harmonics, normalized to keep the same peak.
        let brightness = self.params.brightness;
        let harmonics = [0.6 * brightness, 0.35 * brightness, 0.2 * brightness];
        let normalization = 1.0 / (1.0 + harmonics.iter().sum::<f32>());
        let instrument = self.instrument.as_deref();
        // A sample plays its recorded note at its own rate.
        let rate = instrument.map_or(1.0, |sample| {
            sample.sample_rate() / note_frequency(self.root_note)
        });
        for voice in self
            .voices
            .iter_mut()
            .filter(|voice| voice.stage != Stage::Idle)
        {
            let increment = voice.frequency * self.bend_ratio / self.sample_rate;
            for sample in output.iter_mut() {
                match voice.stage {
                    Stage::Attack => {
                        voice.level += self.attack_step;
                        if voice.level >= 1.0 {
                            voice.level = 1.0;
                            voice.stage = Stage::Decay;
                        }
                    }
                    // A sample carries its own decay.
                    Stage::Decay if instrument.is_some() => {}
                    Stage::Decay => voice.level *= self.decay_factor,
                    Stage::Release => voice.level *= self.release_factor,
                    Stage::Idle => break,
                }
                if voice.stage != Stage::Attack && voice.level < SILENCE {
                    voice.stage = Stage::Idle;
                    break;
                }
                let wave = match instrument {
                    Some(instrument) => instrument.at(voice.position),
                    None => {
                        let angle = voice.phase * TAU;
                        (angle.sin()
                            + harmonics[0] * (2.0 * angle).sin()
                            + harmonics[1] * (3.0 * angle).sin()
                            + harmonics[2] * (4.0 * angle).sin())
                            * normalization
                    }
                };
                *sample += wave * voice.level * voice.velocity_gain;
                match instrument {
                    Some(instrument) => {
                        match instrument.advance(voice.position, increment * rate, true) {
                            Some(position) => voice.position = position,
                            None => {
                                voice.stage = Stage::Idle;
                                break;
                            }
                        }
                    }
                    None => voice.phase = (voice.phase + increment).fract(),
                }
            }
        }
        self.drums.render_add(output, self.params.drums);
        let gain = MASTER_GAIN * self.params.volume;
        for sample in output.iter_mut() {
            *sample = (*sample * gain).tanh();
        }
    }

    #[cfg(test)]
    fn active_notes(&self) -> Vec<u8> {
        let mut notes: Vec<u8> = self
            .voices
            .iter()
            .filter(|voice| voice.stage != Stage::Idle)
            .map(|voice| voice.note)
            .collect();
        notes.sort_unstable();
        notes
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const RATE: f32 = 48_000.0;

    fn midi(event: MidiEvent) -> SynthMessage {
        SynthMessage::Midi(event)
    }

    fn note_on(note: u8) -> SynthMessage {
        midi(MidiEvent::NoteOn {
            channel: 0,
            note,
            velocity: 100,
        })
    }

    fn note_off(note: u8) -> SynthMessage {
        midi(MidiEvent::NoteOff { channel: 0, note })
    }

    fn pedal(value: u8) -> SynthMessage {
        midi(MidiEvent::ControlChange {
            channel: 0,
            controller: SUSTAIN_PEDAL,
            value,
        })
    }

    fn render_seconds(synth: &mut Synth, seconds: f32) -> f32 {
        let mut buffer = vec![0.0; (RATE * seconds) as usize];
        synth.render(&mut buffer);
        buffer
            .iter()
            .fold(0.0, |peak, sample| peak.max(sample.abs()))
    }

    #[test]
    fn computes_equal_temperament_frequencies() {
        assert!((note_frequency(69) - 440.0).abs() < 1e-3);
        assert!((note_frequency(60) - 261.626).abs() < 1e-2);
    }

    #[test]
    fn silent_without_notes() {
        let mut synth = Synth::new(RATE, SynthParams::default());
        assert_eq!(render_seconds(&mut synth, 0.1), 0.0);
    }

    #[test]
    fn note_sounds_then_fades_after_release() {
        let mut synth = Synth::new(RATE, SynthParams::default());
        synth.handle(note_on(60));
        assert!(render_seconds(&mut synth, 0.05) > 0.05);
        synth.handle(note_off(60));
        render_seconds(&mut synth, 1.0);
        assert!(synth.active_notes().is_empty());
        assert_eq!(render_seconds(&mut synth, 0.01), 0.0);
    }

    #[test]
    fn sustain_pedal_holds_notes_until_released() {
        let mut synth = Synth::new(RATE, SynthParams::default());
        synth.handle(pedal(127));
        synth.handle(note_on(60));
        synth.handle(note_off(60));
        render_seconds(&mut synth, 1.0);
        assert_eq!(synth.active_notes(), vec![60]);
        synth.handle(pedal(0));
        render_seconds(&mut synth, 1.0);
        assert!(synth.active_notes().is_empty());
    }

    #[test]
    fn all_notes_off_releases_sustained_notes() {
        let mut synth = Synth::new(RATE, SynthParams::default());
        synth.handle(pedal(127));
        synth.handle(note_on(60));
        synth.handle(note_off(60));
        synth.handle(SynthMessage::AllNotesOff);
        render_seconds(&mut synth, 1.5);
        assert!(synth.active_notes().is_empty());
    }

    #[test]
    fn short_release_param_stops_notes_faster() {
        let mut synth = Synth::new(RATE, SynthParams::default());
        synth.handle(SynthMessage::Param(SynthParam::Release, 0.0));
        synth.handle(note_on(60));
        render_seconds(&mut synth, 0.05);
        synth.handle(note_off(60));
        render_seconds(&mut synth, 0.05);
        assert!(synth.active_notes().is_empty());
    }

    #[test]
    fn retriggering_a_note_reuses_its_voice() {
        let mut synth = Synth::new(RATE, SynthParams::default());
        synth.handle(note_on(60));
        synth.handle(note_on(60));
        assert_eq!(synth.active_notes(), vec![60]);
    }

    #[test]
    fn steals_the_oldest_voice_when_full() {
        let mut synth = Synth::new(RATE, SynthParams::default());
        for note in 0..=MAX_VOICES as u8 {
            synth.handle(note_on(note));
        }
        let notes = synth.active_notes();
        assert_eq!(notes.len(), MAX_VOICES);
        assert!(!notes.contains(&0));
        assert!(notes.contains(&(MAX_VOICES as u8)));
    }

    fn instrument(frames: &[i16], root_note: u8) -> SynthMessage {
        let bytes = crate::sample::tests::wav(1, frames, None);
        let sample = Sample::load_bytes(&bytes).unwrap();
        SynthMessage::Instrument(Some(Arc::new(sample)), root_note)
    }

    #[test]
    fn instrument_plays_its_root_note_at_the_recorded_speed() {
        let mut synth = Synth::new(RATE, SynthParams::default());
        // 2400 frames at 24 kHz last 0.1 s.
        synth.handle(instrument(&[16_000; 2_400], 60));
        synth.handle(note_on(60));
        render_seconds(&mut synth, 0.09);
        assert_eq!(synth.active_notes(), vec![60]);
        render_seconds(&mut synth, 0.02);
        assert!(synth.active_notes().is_empty());
    }

    #[test]
    fn instrument_is_transposed_an_octave_up() {
        let mut synth = Synth::new(RATE, SynthParams::default());
        // Twice as fast: 0.05 s.
        synth.handle(instrument(&[16_000; 2_400], 60));
        synth.handle(note_on(72));
        render_seconds(&mut synth, 0.04);
        assert_eq!(synth.active_notes(), vec![72]);
        render_seconds(&mut synth, 0.02);
        assert!(synth.active_notes().is_empty());
    }

    #[test]
    fn instrument_holds_its_level_while_the_key_is_down() {
        let mut synth = Synth::new(RATE, SynthParams::default());
        synth.handle(SynthMessage::Param(SynthParam::Decay, 0.0));
        synth.handle(instrument(&[16_000; 48_000], 60));
        synth.handle(note_on(60));
        render_seconds(&mut synth, 1.0);
        assert!(render_seconds(&mut synth, 0.1) > 0.1);
    }

    #[test]
    fn output_stays_within_range() {
        let mut synth = Synth::new(RATE, SynthParams::default());
        for note in 40..72 {
            synth.handle(midi(MidiEvent::NoteOn {
                channel: 0,
                note,
                velocity: 127,
            }));
        }
        synth.handle(SynthMessage::Param(SynthParam::Volume, 1.0));
        synth.handle(SynthMessage::Param(SynthParam::Brightness, 1.0));
        assert!(render_seconds(&mut synth, 0.2) <= 1.0);
    }
}
