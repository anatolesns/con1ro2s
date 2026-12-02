use std::{f32::consts::TAU, sync::Arc};

use serde::{Deserialize, Serialize};

use crate::sample::Sample;

const MAX_DRUM_VOICES: usize = 16;
const SILENCE: f32 = 0.0005;
/// Fade applied to an open hi-hat cut by a closed one.
const CHOKE_SECONDS: f32 = 0.01;

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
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
    PedalHat,
    TightSnare,
    /// Slots for the user's own WAV files, silent until one is loaded.
    Custom1,
    Custom2,
    Custom3,
    Custom4,
    Custom5,
    Custom6,
    Custom7,
    Custom8,
}

impl DrumSound {
    /// Every sound, in the order of the sequencer tracks.
    pub const ALL: [DrumSound; 26] = [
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
        DrumSound::PedalHat,
        DrumSound::TightSnare,
        DrumSound::Custom1,
        DrumSound::Custom2,
        DrumSound::Custom3,
        DrumSound::Custom4,
        DrumSound::Custom5,
        DrumSound::Custom6,
        DrumSound::Custom7,
        DrumSound::Custom8,
    ];

    pub fn is_custom(self) -> bool {
        self >= DrumSound::Custom1
    }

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

#[derive(Clone, Copy)]
/// Band-passed white noise.
struct Noise {
    cutoff: f32,
    attack: f32,
    decay: f32,
    gain: f32,
    /// Hand claps restart their envelope a few times.
    bursts: u8,
}

/// Detuned square waves at the TR-808 cymbal ratios, band-passed: hats and cymbals.
#[derive(Clone, Copy)]
struct Metal {
    cutoff: f32,
    decay: f32,
    gain: f32,
}

const METAL_FREQUENCIES: [f32; 6] = [205.3, 304.4, 369.6, 522.7, 540.0, 800.0];
/// Wide enough for noise to sound full, narrow enough to keep its color.
const FILTER_Q: f32 = 0.8;

/// Band-pass state variable filter (Simper's trapezoidal form): unity gain at the
/// cutoff, stable and truly band-limited up to Nyquist.
#[derive(Clone, Copy)]
struct BandPass {
    a1: f32,
    a2: f32,
    a3: f32,
    k: f32,
    ic1: f32,
    ic2: f32,
}

impl BandPass {
    const IDLE: Self = Self {
        a1: 0.0,
        a2: 0.0,
        a3: 0.0,
        k: 0.0,
        ic1: 0.0,
        ic2: 0.0,
    };

    fn new(cutoff: f32, sample_rate: f32) -> Self {
        let g = (std::f32::consts::PI * cutoff.min(sample_rate * 0.45) / sample_rate).tan();
        let k = 1.0 / FILTER_Q;
        let a1 = 1.0 / (1.0 + g * (g + k));
        let a2 = g * a1;
        Self {
            a1,
            a2,
            a3: g * a2,
            k,
            ic1: 0.0,
            ic2: 0.0,
        }
    }

    fn process(&mut self, input: f32) -> f32 {
        let v3 = input - self.ic2;
        let v1 = self.a1 * self.ic1 + self.a2 * v3;
        let v2 = self.ic2 + self.a2 * self.ic1 + self.a3 * v3;
        self.ic1 = 2.0 * v1 - self.ic1;
        self.ic2 = 2.0 * v2 - self.ic2;
        self.k * v1
    }
}

#[derive(Clone, Copy)]
struct Recipe {
    tones: [Option<Tone>; 2],
    noise: Option<Noise>,
    metal: Option<Metal>,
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

const fn metal(cutoff: f32, decay: f32, gain: f32) -> Option<Metal> {
    Some(Metal {
        cutoff,
        decay,
        gain,
    })
}

const fn noise(cutoff: f32, decay: f32, gain: f32) -> Option<Noise> {
    Some(Noise {
        cutoff,
        attack: 0.0,
        decay,
        gain,
        bursts: 1,
    })
}

fn recipe(sound: DrumSound) -> Recipe {
    let (tones, noise, metal, drive) = match sound {
        // 909-like: pitch dive for the punch, a short click for the attack.
        DrumSound::Kick => (
            [tone(180.0, 52.0, 0.035, 0.22, 1.0), None],
            noise(3000.0, 0.006, 0.3),
            None,
            1.6,
        ),
        DrumSound::Kick808 => ([tone(70.0, 48.0, 0.08, 0.9, 1.0), None], None, None, 1.8),
        // Two drum-head modes and the snare wires.
        DrumSound::Snare => (
            [
                tone(190.0, 175.0, 0.02, 0.12, 0.45),
                tone(330.0, 310.0, 0.02, 0.08, 0.3),
            ],
            noise(4000.0, 0.16, 1.0),
            None,
            1.2,
        ),
        DrumSound::TightSnare => (
            [
                tone(250.0, 235.0, 0.015, 0.07, 0.4),
                tone(420.0, 400.0, 0.015, 0.05, 0.25),
            ],
            noise(7000.0, 0.12, 1.0),
            None,
            1.4,
        ),
        DrumSound::Clap => (
            [None, None],
            Some(Noise {
                cutoff: 1200.0,
                attack: 0.0,
                decay: 0.18,
                gain: 1.3,
                bursts: 3,
            }),
            None,
            1.0,
        ),
        // Side stick: a short knock with a woody body.
        DrumSound::Rimshot => (
            [
                tone(1700.0, 1700.0, 1.0, 0.015, 0.5),
                tone(520.0, 520.0, 1.0, 0.03, 0.5),
            ],
            noise(2500.0, 0.008, 0.3),
            None,
            1.5,
        ),
        DrumSound::ClosedHat => (
            [None, None],
            noise(10000.0, 0.035, 0.8),
            metal(9500.0, 0.045, 1.6),
            1.0,
        ),
        DrumSound::PedalHat => (
            [None, None],
            noise(9000.0, 0.05, 0.6),
            metal(8000.0, 0.07, 1.6),
            1.0,
        ),
        DrumSound::OpenHat => (
            [None, None],
            noise(10000.0, 0.25, 0.7),
            metal(9000.0, 0.26, 1.4),
            1.0,
        ),
        DrumSound::Crash => (
            [None, None],
            noise(8000.0, 1.0, 0.8),
            metal(7000.0, 1.2, 1.4),
            1.0,
        ),
        DrumSound::Ride => (
            [tone(3300.0, 3300.0, 1.0, 0.6, 0.08), None],
            noise(9000.0, 0.5, 0.3),
            metal(5500.0, 0.9, 1.5),
            1.0,
        ),
        // Toms: a tuned head with a little stick noise.
        DrumSound::LowTom => (
            [tone(105.0, 78.0, 0.06, 0.3, 1.0), None],
            noise(1000.0, 0.01, 0.15),
            None,
            1.2,
        ),
        DrumSound::MidTom => (
            [tone(150.0, 112.0, 0.05, 0.26, 1.0), None],
            noise(1200.0, 0.01, 0.15),
            None,
            1.2,
        ),
        DrumSound::HighTom => (
            [tone(210.0, 158.0, 0.05, 0.22, 1.0), None],
            noise(1500.0, 0.01, 0.15),
            None,
            1.2,
        ),
        DrumSound::Cowbell => (
            [
                tone(540.0, 540.0, 1.0, 0.15, 0.5),
                tone(800.0, 800.0, 1.0, 0.15, 0.5),
            ],
            None,
            None,
            3.0,
        ),
        DrumSound::Clave => (
            [tone(2500.0, 2500.0, 1.0, 0.03, 0.8), None],
            None,
            None,
            1.0,
        ),
        DrumSound::Shaker => (
            [None, None],
            Some(Noise {
                cutoff: 6000.0,
                attack: 0.01,
                decay: 0.07,
                gain: 1.2,
                bursts: 1,
            }),
            None,
            1.0,
        ),
        DrumSound::Tambourine => (
            [
                tone(4000.0, 4000.0, 1.0, 0.2, 0.08),
                tone(6100.0, 6100.0, 1.0, 0.2, 0.06),
            ],
            noise(10000.0, 0.18, 0.8),
            None,
            1.0,
        ),
        // Custom slots only play their WAV file.
        _ => ([None, None], None, None, 1.0),
    };
    Recipe {
        tones,
        noise,
        metal,
        drive,
    }
}

#[derive(Clone, Copy)]
struct DrumVoice {
    sound: DrumSound,
    recipe: Recipe,
    /// Plays the kit's WAV for this sound instead of the recipe.
    sampled: bool,
    position: f32,
    active: bool,
    /// Seconds since the hit.
    time: f32,
    phases: [f32; 2],
    gain: f32,
    started_at: u64,
    choke: f32,
    noise_filter: BandPass,
    metal_phases: [f32; 6],
    metal_filter: BandPass,
}

impl DrumVoice {
    const IDLE: Self = Self {
        sound: DrumSound::Kick,
        recipe: Recipe {
            tones: [None, None],
            noise: None,
            metal: None,
            drive: 1.0,
        },
        sampled: false,
        position: 0.0,
        active: false,
        time: 0.0,
        phases: [0.0; 2],
        gain: 0.0,
        started_at: 0,
        choke: 1.0,
        noise_filter: BandPass::IDLE,
        metal_phases: [0.0; 6],
        metal_filter: BandPass::IDLE,
    };
}

/// Adds a synthesized hit to `output`, returning the choke fade reached.
fn render_recipe(
    voice: &mut DrumVoice,
    output: &mut [f32],
    gain: f32,
    step: f32,
    noise_seed: &mut u32,
) -> f32 {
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
            *noise_seed ^= *noise_seed << 13;
            *noise_seed ^= *noise_seed >> 17;
            *noise_seed ^= *noise_seed << 5;
            let white = *noise_seed as f32 / u32::MAX as f32 * 2.0 - 1.0;
            value += voice.noise_filter.process(white) * envelope * noise.gain;
            level = level.max(if t < last_burst.max(noise.attack) {
                1.0
            } else {
                envelope
            });
        }
        if let Some(metal) = voice.recipe.metal {
            let mut squares = 0.0;
            for (phase, frequency) in voice.metal_phases.iter_mut().zip(METAL_FREQUENCIES) {
                squares += if *phase < 0.5 { 1.0 } else { -1.0 };
                *phase = (*phase + frequency * step).fract();
            }
            let envelope = (-t / metal.decay).exp();
            value += voice.metal_filter.process(squares / 6.0) * envelope * metal.gain;
            level = level.max(envelope);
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
    fade
}

/// Adds a sampled hit to `output`, returning the choke fade reached.
fn render_sample(
    voice: &mut DrumVoice,
    sample: Option<&Sample>,
    output: &mut [f32],
    gain: f32,
    sample_rate: f32,
) -> f32 {
    let mut fade = 1.0;
    let Some(sample) = sample else {
        voice.active = false;
        return fade;
    };
    let step = sample.sample_rate() / sample_rate;
    for value in output.iter_mut() {
        fade *= voice.choke;
        *value += sample.at(voice.position) * voice.gain * fade * gain;
        // One-shots ignore loop points.
        match sample.advance(voice.position, step, false) {
            Some(position) if fade >= SILENCE => voice.position = position,
            _ => {
                voice.active = false;
                break;
            }
        }
    }
    fade
}

/// Synthesized drum machine, allocation-free once built.
pub struct DrumKit {
    sample_rate: f32,
    voices: [DrumVoice; MAX_DRUM_VOICES],
    hit_counter: u64,
    noise_seed: u32,
    choke_factor: f32,
    /// WAV files replacing the synthesized sounds, by `DrumSound::index`.
    samples: [Option<Arc<Sample>>; DrumSound::ALL.len()],
}

impl DrumKit {
    pub fn new(sample_rate: f32) -> Self {
        Self {
            sample_rate,
            voices: [DrumVoice::IDLE; MAX_DRUM_VOICES],
            hit_counter: 0,
            noise_seed: 0x1234_5678,
            choke_factor: SILENCE.powf(1.0 / (CHOKE_SECONDS * sample_rate)),
            samples: Default::default(),
        }
    }

    pub fn set_sample(&mut self, sound: DrumSound, sample: Option<Arc<Sample>>) {
        for voice in self.voices.iter_mut().filter(|voice| voice.sound == sound) {
            voice.active = false;
        }
        self.samples[sound.index()] = sample;
    }

    pub fn trigger(&mut self, sound: DrumSound, velocity: u8) {
        let sampled = self.samples[sound.index()].is_some();
        self.start_voice(sound, recipe(sound), sampled, velocity);
    }

    /// Metronome tick, higher on the first beat of a bar; `volume` is 0..=1.
    pub fn click(&mut self, accent: bool, volume: f32) {
        let frequency = if accent { 2_000.0 } else { 1_500.0 };
        let click = Recipe {
            tones: [tone(frequency, frequency, 1.0, 0.015, 0.6), None],
            noise: None,
            metal: None,
            drive: 1.0,
        };
        let velocity = if accent { 127.0 } else { 90.0 } * volume.clamp(0.0, 1.0);
        if velocity >= 1.0 {
            self.start_voice(DrumSound::Clave, click, false, velocity as u8);
        }
    }

    fn start_voice(&mut self, sound: DrumSound, recipe: Recipe, sampled: bool, velocity: u8) {
        if matches!(sound, DrumSound::ClosedHat | DrumSound::PedalHat) {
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
        let filter = |cutoff: Option<f32>| {
            cutoff.map_or(BandPass::IDLE, |cutoff| {
                BandPass::new(cutoff, self.sample_rate)
            })
        };
        self.voices[index] = DrumVoice {
            sound,
            noise_filter: filter(recipe.noise.map(|noise| noise.cutoff)),
            metal_filter: filter(recipe.metal.map(|metal| metal.cutoff)),
            recipe,
            sampled,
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
            let fade = if voice.sampled {
                let sample = self.samples[voice.sound.index()].as_deref();
                render_sample(voice, sample, output, gain, self.sample_rate)
            } else {
                render_recipe(voice, output, gain, step, &mut self.noise_seed)
            };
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
        for sound in DrumSound::ALL
            .into_iter()
            .filter(|sound| !sound.is_custom())
        {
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
    fn band_pass_keeps_the_cutoff_and_cuts_far_frequencies() {
        let gain = |frequency: f32| {
            let mut filter = BandPass::new(1_000.0, RATE);
            let mut peak: f32 = 0.0;
            for i in 0..48_000 {
                let output = filter.process((TAU * frequency * i as f32 / RATE).sin());
                if i > 24_000 {
                    peak = peak.max(output.abs());
                }
            }
            peak
        };
        assert!((gain(1_000.0) - 1.0).abs() < 0.05);
        assert!(gain(20_000.0) < 0.1);
        assert!(gain(50.0) < 0.1);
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
    fn plays_a_loaded_sample_until_its_end() {
        let bytes = crate::sample::tests::wav(1, &[16_000; 2_400], None);
        let sample = Sample::load_bytes(&bytes).unwrap();
        let mut kit = DrumKit::new(RATE);
        kit.set_sample(DrumSound::Snare, Some(Arc::new(sample)));
        kit.trigger(DrumSound::Snare, 127);
        // 2400 frames at 24 kHz last 0.1 s at 48 kHz.
        assert!((render(&mut kit, 0.05) - 1.0).abs() < 1e-3);
        render(&mut kit, 0.06);
        assert_eq!(kit.active_count(), 0);
        kit.set_sample(DrumSound::Snare, None);
        kit.trigger(DrumSound::Snare, 127);
        assert!(render(&mut kit, 0.2) < 1.0);
    }

    #[test]
    fn custom_slots_are_silent_without_a_file() {
        let mut kit = DrumKit::new(RATE);
        kit.trigger(DrumSound::Custom3, 127);
        assert_eq!(render(&mut kit, 0.05), 0.0);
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
