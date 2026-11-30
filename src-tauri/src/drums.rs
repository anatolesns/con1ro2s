use std::f32::consts::TAU;

use serde::{Deserialize, Serialize};

const MAX_DRUM_VOICES: usize = 16;
const SILENCE: f32 = 0.0005;
/// Fade applied to an open hi-hat cut by a closed one.
const CHOKE_SECONDS: f32 = 0.01;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum DrumSound {
    Kick,
    Kick808,
    Snare,
    Clap,
    Rimshot,
    ClosedHat,
    OpenHat,
    Crash,
    Ride,
    LowTom,
    MidTom,
    HighTom,
    Cowbell,
    Clave,
    Shaker,
    Tambourine,
}

impl DrumSound {
    /// Every sound, in the order of the sequencer tracks.
    pub const ALL: [DrumSound; 16] = [
        DrumSound::Kick,
        DrumSound::Kick808,
        DrumSound::Snare,
        DrumSound::Clap,
        DrumSound::Rimshot,
        DrumSound::ClosedHat,
        DrumSound::OpenHat,
        DrumSound::Crash,
        DrumSound::Ride,
        DrumSound::LowTom,
        DrumSound::MidTom,
        DrumSound::HighTom,
        DrumSound::Cowbell,
        DrumSound::Clave,
        DrumSound::Shaker,
        DrumSound::Tambourine,
    ];

    pub fn index(self) -> usize {
        self as usize
    }
}

/// Sine with an exponential pitch sweep from `start` to `end` Hz.
#[derive(Clone, Copy)]
struct Tone {
    start: f32,
    end: f32,
    sweep: f32,
    decay: f32,
    gain: f32,
}

#[derive(Clone, Copy, PartialEq)]
enum NoiseFilter {
    HighPass,
    BandPass,
}

#[derive(Clone, Copy)]
struct Noise {
    filter: NoiseFilter,
    cutoff: f32,
    attack: f32,
    decay: f32,
    gain: f32,
    /// Hand claps restart their envelope a few times.
    bursts: u8,
}

#[derive(Clone, Copy)]
struct Recipe {
    tones: [Option<Tone>; 2],
    noise: Option<Noise>,
    /// Soft saturation, for metallic sounds.
    drive: f32,
}

const fn tone(start: f32, end: f32, sweep: f32, decay: f32, gain: f32) -> Option<Tone> {
    Some(Tone {
        start,
        end,
        sweep,
        decay,
        gain,
    })
}

const fn noise(filter: NoiseFilter, cutoff: f32, decay: f32, gain: f32) -> Option<Noise> {
    Some(Noise {
        filter,
        cutoff,
        attack: 0.0,
        decay,
        gain,
        bursts: 1,
    })
}

fn recipe(sound: DrumSound) -> Recipe {
    use NoiseFilter::{BandPass, HighPass};
    let (tones, noise, drive) = match sound {
        DrumSound::Kick => (
            [tone(160.0, 50.0, 0.03, 0.35, 1.0), None],
            noise(HighPass, 3000.0, 0.004, 0.3),
            1.0,
        ),
        DrumSound::Kick808 => ([tone(65.0, 45.0, 0.06, 1.0, 1.0), None], None, 2.0),
        DrumSound::Snare => (
            [tone(190.0, 170.0, 0.02, 0.1, 0.5), None],
            noise(BandPass, 3000.0, 0.18, 0.8),
            1.0,
        ),
        DrumSound::Clap => (
            [None, None],
            Some(Noise {
                filter: BandPass,
                cutoff: 1200.0,
                attack: 0.0,
                decay: 0.2,
                gain: 1.0,
                bursts: 3,
            }),
            1.0,
        ),
        DrumSound::Rimshot => (
            [
                tone(1700.0, 1700.0, 1.0, 0.02, 0.5),
                tone(450.0, 450.0, 1.0, 0.03, 0.5),
            ],
            noise(HighPass, 5000.0, 0.01, 0.2),
            1.5,
        ),
        DrumSound::ClosedHat => ([None, None], noise(HighPass, 7000.0, 0.05, 0.6), 1.0),
        DrumSound::OpenHat => ([None, None], noise(HighPass, 7000.0, 0.35, 0.5), 1.0),
        DrumSound::Crash => ([None, None], noise(HighPass, 4500.0, 1.3, 0.5), 1.0),
        DrumSound::Ride => (
            [
                tone(3200.0, 3200.0, 1.0, 0.8, 0.12),
                tone(4700.0, 4700.0, 1.0, 0.6, 0.08),
            ],
            noise(HighPass, 6000.0, 0.8, 0.25),
            1.0,
        ),
        DrumSound::LowTom => ([tone(110.0, 80.0, 0.06, 0.4, 0.9), None], None, 1.0),
        DrumSound::MidTom => ([tone(160.0, 120.0, 0.05, 0.35, 0.9), None], None, 1.0),
        DrumSound::HighTom => ([tone(230.0, 170.0, 0.05, 0.3, 0.9), None], None, 1.0),
        DrumSound::Cowbell => (
            [
                tone(540.0, 540.0, 1.0, 0.3, 0.5),
                tone(800.0, 800.0, 1.0, 0.3, 0.5),
            ],
            None,
            3.0,
        ),
        DrumSound::Clave => ([tone(2500.0, 2500.0, 1.0, 0.03, 0.8), None], None, 1.0),
        DrumSound::Shaker => (
            [None, None],
            Some(Noise {
                filter: BandPass,
                cutoff: 6000.0,
                attack: 0.01,
                decay: 0.08,
                gain: 0.6,
                bursts: 1,
            }),
            1.0,
        ),
        DrumSound::Tambourine => (
            [
                tone(4000.0, 4000.0, 1.0, 0.2, 0.08),
                tone(6100.0, 6100.0, 1.0, 0.2, 0.06),
            ],
            noise(HighPass, 8000.0, 0.25, 0.5),
            1.0,
        ),
    };
    Recipe {
        tones,
        noise,
        drive,
    }
}

#[derive(Clone, Copy)]
struct DrumVoice {
    sound: DrumSound,
    recipe: Recipe,
    active: bool,
    /// Seconds since the hit.
    time: f32,
    phases: [f32; 2],
    gain: f32,
    started_at: u64,
    choke: f32,
    /// State variable filter memory.
    low: f32,
    band: f32,
}

impl DrumVoice {
    const IDLE: Self = Self {
        sound: DrumSound::Kick,
        recipe: Recipe {
            tones: [None, None],
            noise: None,
            drive: 1.0,
        },
        active: false,
        time: 0.0,
        phases: [0.0; 2],
        gain: 0.0,
        started_at: 0,
        choke: 1.0,
        low: 0.0,
        band: 0.0,
    };
}

/// Synthesized drum machine, allocation-free once built.
pub struct DrumKit {
    sample_rate: f32,
    voices: [DrumVoice; MAX_DRUM_VOICES],
    hit_counter: u64,
    noise_seed: u32,
    choke_factor: f32,
}

impl DrumKit {
    pub fn new(sample_rate: f32) -> Self {
        Self {
            sample_rate,
            voices: [DrumVoice::IDLE; MAX_DRUM_VOICES],
            hit_counter: 0,
            noise_seed: 0x1234_5678,
            choke_factor: SILENCE.powf(1.0 / (CHOKE_SECONDS * sample_rate)),
        }
    }

    pub fn trigger(&mut self, sound: DrumSound, velocity: u8) {
        self.start_voice(sound, recipe(sound), velocity);
    }

    /// Metronome tick, higher on the first beat of a bar.
    pub fn click(&mut self, accent: bool) {
        let frequency = if accent { 2_000.0 } else { 1_500.0 };
        let click = Recipe {
            tones: [tone(frequency, frequency, 1.0, 0.015, 0.6), None],
            noise: None,
            drive: 1.0,
        };
        self.start_voice(DrumSound::Clave, click, if accent { 127 } else { 90 });
    }

    fn start_voice(&mut self, sound: DrumSound, recipe: Recipe, velocity: u8) {
        if sound == DrumSound::ClosedHat {
            for voice in self
                .voices
                .iter_mut()
                .filter(|voice| voice.active && voice.sound == DrumSound::OpenHat)
            {
                voice.choke = self.choke_factor;
            }
        }
        let index = self
            .voices
            .iter()
            .position(|voice| !voice.active)
            .unwrap_or_else(|| {
                (0..MAX_DRUM_VOICES)
                    .min_by_key(|&i| self.voices[i].started_at)
                    .unwrap_or(0)
            });
        self.hit_counter += 1;
        self.voices[index] = DrumVoice {
            sound,
            recipe,
            active: true,
            gain: (f32::from(velocity) / 127.0).powf(1.2),
            started_at: self.hit_counter,
            ..DrumVoice::IDLE
        };
    }

    pub fn stop_all(&mut self) {
        for voice in self.voices.iter_mut().filter(|voice| voice.active) {
            voice.choke = self.choke_factor;
        }
    }

    /// Adds the drums to `output`.
    pub fn render_add(&mut self, output: &mut [f32], gain: f32) {
        let step = 1.0 / self.sample_rate;
        for voice in self.voices.iter_mut().filter(|voice| voice.active) {
            let mut fade = 1.0;
            for sample in output.iter_mut() {
                let t = voice.time;
                let mut value = 0.0;
                let mut level: f32 = 0.0;
                for (tone, phase) in voice.recipe.tones.iter().zip(voice.phases.iter_mut()) {
                    let Some(tone) = tone else { continue };
                    let envelope = (-t / tone.decay).exp();
                    let frequency = tone.end + (tone.start - tone.end) * (-t / tone.sweep).exp();
                    value += (*phase * TAU).sin() * envelope * tone.gain;
                    level = level.max(envelope);
                    *phase = (*phase + frequency * step).fract();
                }
                if let Some(noise) = voice.recipe.noise {
                    // Bursts 10 ms apart, the last one rings with the full decay.
                    let burst_length = 0.01;
                    let last_burst = f32::from(noise.bursts - 1) * burst_length;
                    let since_burst = if t < last_burst {
                        t % burst_length
                    } else {
                        t - last_burst
                    };
                    let attack = if noise.attack > 0.0 {
                        (t / noise.attack).min(1.0)
                    } else {
                        1.0
                    };
                    let envelope = attack * (-since_burst / noise.decay).exp();
                    self.noise_seed ^= self.noise_seed << 13;
                    self.noise_seed ^= self.noise_seed >> 17;
                    self.noise_seed ^= self.noise_seed << 5;
                    let white = self.noise_seed as f32 / u32::MAX as f32 * 2.0 - 1.0;
                    // Chamberlin state variable filter.
                    let f = 2.0 * (std::f32::consts::PI * noise.cutoff * step).sin().min(0.99);
                    let q = 1.0;
                    voice.low += f * voice.band;
                    let high = white - voice.low - q * voice.band;
                    voice.band += f * high;
                    let filtered = match noise.filter {
                        NoiseFilter::HighPass => high,
                        NoiseFilter::BandPass => voice.band,
                    };
                    value += filtered * envelope * noise.gain;
                    level = level.max(if t < last_burst.max(noise.attack) {
                        1.0
                    } else {
                        envelope
                    });
                }
                if voice.recipe.drive > 1.0 {
                    value = (value * voice.recipe.drive).tanh();
                }
                fade *= voice.choke;
                *sample += value * voice.gain * fade * gain;
                voice.time += step;
                if level * fade < SILENCE {
                    voice.active = false;
                    break;
                }
            }
            if voice.active && voice.choke < 1.0 {
                // Keep fading across buffers.
                voice.gain *= fade;
            }
        }
    }

    #[cfg(test)]
    fn active_count(&self) -> usize {
        self.voices.iter().filter(|voice| voice.active).count()
    }

    #[cfg(test)]
    fn is_playing(&self, sound: DrumSound) -> bool {
        self.voices
            .iter()
            .any(|voice| voice.active && voice.sound == sound)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const RATE: f32 = 48_000.0;

    fn render(kit: &mut DrumKit, seconds: f32) -> f32 {
        let mut buffer = vec![0.0; (RATE * seconds) as usize];
        kit.render_add(&mut buffer, 1.0);
        buffer
            .iter()
            .fold(0.0, |peak, sample| peak.max(sample.abs()))
    }

    #[test]
    fn every_sound_is_audible_then_stops() {
        for sound in DrumSound::ALL {
            let mut kit = DrumKit::new(RATE);
            kit.trigger(sound, 127);
            let peak = render(&mut kit, 0.1);
            assert!(peak > 0.05, "{sound:?} too quiet: {peak}");
            assert!(peak < 4.0, "{sound:?} too loud: {peak}");
            render(&mut kit, 12.0);
            assert_eq!(kit.active_count(), 0, "{sound:?} never stops");
        }
    }

    #[test]
    fn velocity_scales_the_level() {
        let mut soft = DrumKit::new(RATE);
        soft.trigger(DrumSound::Kick, 30);
        let mut hard = DrumKit::new(RATE);
        hard.trigger(DrumSound::Kick, 127);
        assert!(render(&mut soft, 0.05) < render(&mut hard, 0.05));
    }

    #[test]
    fn closed_hat_chokes_open_hat() {
        let mut kit = DrumKit::new(RATE);
        kit.trigger(DrumSound::OpenHat, 127);
        render(&mut kit, 0.01);
        kit.trigger(DrumSound::ClosedHat, 127);
        render(&mut kit, 0.03);
        assert!(!kit.is_playing(DrumSound::OpenHat));
        assert!(kit.is_playing(DrumSound::ClosedHat));
    }

    #[test]
    fn steals_the_oldest_voice() {
        let mut kit = DrumKit::new(RATE);
        for _ in 0..=MAX_DRUM_VOICES {
            kit.trigger(DrumSound::Crash, 100);
        }
        assert_eq!(kit.active_count(), MAX_DRUM_VOICES);
    }

    #[test]
    fn stop_all_silences_quickly() {
        let mut kit = DrumKit::new(RATE);
        kit.trigger(DrumSound::Crash, 127);
        kit.trigger(DrumSound::Kick808, 127);
        kit.stop_all();
        render(&mut kit, 0.1);
        assert_eq!(kit.active_count(), 0);
    }
}
