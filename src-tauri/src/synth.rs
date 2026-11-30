use std::f32::consts::TAU;

use crate::midi_event::MidiEvent;

const MAX_VOICES: usize = 32;
const ATTACK_SECONDS: f32 = 0.005;
/// Time for a held note to fade by 60 dB, piano-like.
const DECAY_SECONDS: f32 = 4.0;
const RELEASE_SECONDS: f32 = 0.3;
const SILENCE: f32 = 0.001;
const PITCH_BEND_SEMITONES: f32 = 2.0;
const SUSTAIN_PEDAL: u8 = 64;
/// Headroom so that several voices do not saturate.
const MASTER_GAIN: f32 = 0.25;

pub enum SynthMessage {
    Midi(MidiEvent),
    Volume(f32),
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
    volume: f32,
    attack_step: f32,
    decay_factor: f32,
    release_factor: f32,
}

/// Per-sample multiplier that fades by 60 dB in `seconds`.
fn fade_factor(seconds: f32, sample_rate: f32) -> f32 {
    SILENCE.powf(1.0 / (seconds * sample_rate))
}

fn note_frequency(note: u8) -> f32 {
    440.0 * 2f32.powf((f32::from(note) - 69.0) / 12.0)
}

impl Synth {
    pub fn new(sample_rate: f32) -> Self {
        Self {
            sample_rate,
            voices: [Voice::IDLE; MAX_VOICES],
            note_counter: 0,
            sustain: false,
            bend_ratio: 1.0,
            volume: 0.8,
            attack_step: 1.0 / (ATTACK_SECONDS * sample_rate),
            decay_factor: fade_factor(DECAY_SECONDS, sample_rate),
            release_factor: fade_factor(RELEASE_SECONDS, sample_rate),
        }
    }

    pub fn handle(&mut self, message: SynthMessage) {
        match message {
            SynthMessage::Volume(volume) => self.volume = volume.clamp(0.0, 1.0),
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
                    Stage::Decay => voice.level *= self.decay_factor,
                    Stage::Release => voice.level *= self.release_factor,
                    Stage::Idle => break,
                }
                if voice.stage != Stage::Attack && voice.level < SILENCE {
                    voice.stage = Stage::Idle;
                    break;
                }
                let angle = voice.phase * TAU;
                let wave =
                    (angle.sin() + 0.3 * (2.0 * angle).sin() + 0.1 * (3.0 * angle).sin()) / 1.4;
                *sample += wave * voice.level * voice.velocity_gain;
                voice.phase = (voice.phase + increment).fract();
            }
        }
        let gain = MASTER_GAIN * self.volume;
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
        let mut synth = Synth::new(RATE);
        assert_eq!(render_seconds(&mut synth, 0.1), 0.0);
    }

    #[test]
    fn note_sounds_then_fades_after_release() {
        let mut synth = Synth::new(RATE);
        synth.handle(note_on(60));
        assert!(render_seconds(&mut synth, 0.05) > 0.05);
        synth.handle(note_off(60));
        render_seconds(&mut synth, 1.0);
        assert!(synth.active_notes().is_empty());
        assert_eq!(render_seconds(&mut synth, 0.01), 0.0);
    }

    #[test]
    fn sustain_pedal_holds_notes_until_released() {
        let mut synth = Synth::new(RATE);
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
    fn retriggering_a_note_reuses_its_voice() {
        let mut synth = Synth::new(RATE);
        synth.handle(note_on(60));
        synth.handle(note_on(60));
        assert_eq!(synth.active_notes(), vec![60]);
    }

    #[test]
    fn steals_the_oldest_voice_when_full() {
        let mut synth = Synth::new(RATE);
        for note in 0..=MAX_VOICES as u8 {
            synth.handle(note_on(note));
        }
        let notes = synth.active_notes();
        assert_eq!(notes.len(), MAX_VOICES);
        assert!(!notes.contains(&0));
        assert!(notes.contains(&(MAX_VOICES as u8)));
    }

    #[test]
    fn output_stays_within_range() {
        let mut synth = Synth::new(RATE);
        for note in 40..72 {
            synth.handle(midi(MidiEvent::NoteOn {
                channel: 0,
                note,
                velocity: 127,
            }));
        }
        synth.handle(SynthMessage::Volume(1.0));
        assert!(render_seconds(&mut synth, 0.2) <= 1.0);
    }
}
