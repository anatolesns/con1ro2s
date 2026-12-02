use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum SynthParam {
    Volume,
    Attack,
    Decay,
    Release,
    Brightness,
    Drums,
    /// Volume of the metronome clicks.
    Metronome,
}

/// Every value is normalized to 0..=1, the synth maps it to its real range.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct SynthParams {
    pub volume: f32,
    pub attack: f32,
    pub decay: f32,
    pub release: f32,
    pub brightness: f32,
    pub drums: f32,
    pub metronome: f32,
}

impl Default for SynthParams {
    fn default() -> Self {
        Self {
            volume: 0.8,
            attack: 0.2,
            decay: 0.75,
            release: 0.5,
            brightness: 0.5,
            drums: 0.8,
            metronome: 0.7,
        }
    }
}

impl SynthParams {
    pub fn set(&mut self, param: SynthParam, value: f32) {
        let value = value.clamp(0.0, 1.0);
        match param {
            SynthParam::Volume => self.volume = value,
            SynthParam::Attack => self.attack = value,
            SynthParam::Decay => self.decay = value,
            SynthParam::Release => self.release = value,
            SynthParam::Brightness => self.brightness = value,
            SynthParam::Drums => self.drums = value,
            SynthParam::Metronome => self.metronome = value,
        }
    }
}

/// Exponential mapping of a normalized value to `min..=max` seconds.
/// Mirrored by `paramSeconds` in src/features/synth/synthParams.ts.
pub fn param_seconds(param: SynthParam, value: f32) -> f32 {
    let (min, max): (f32, f32) = match param {
        SynthParam::Attack => (0.001, 2.0),
        SynthParam::Decay => (0.2, 10.0),
        SynthParam::Release => (0.02, 4.0),
        SynthParam::Volume | SynthParam::Brightness | SynthParam::Drums | SynthParam::Metronome => {
            return value;
        }
    };
    min * (max / min).powf(value)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn maps_time_params_exponentially() {
        assert!((param_seconds(SynthParam::Attack, 0.0) - 0.001).abs() < 1e-6);
        assert!((param_seconds(SynthParam::Attack, 1.0) - 2.0).abs() < 1e-4);
        assert!((param_seconds(SynthParam::Decay, 0.5) - 1.414).abs() < 1e-2);
    }

    #[test]
    fn clamps_values() {
        let mut params = SynthParams::default();
        params.set(SynthParam::Volume, 3.0);
        params.set(SynthParam::Brightness, -1.0);
        assert_eq!(params.volume, 1.0);
        assert_eq!(params.brightness, 0.0);
    }

    #[test]
    fn deserializes_partial_settings() {
        let params: SynthParams = serde_json::from_str(r#"{"volume":0.3}"#).unwrap();
        assert_eq!(params.volume, 0.3);
        assert_eq!(params.decay, SynthParams::default().decay);
    }
}
