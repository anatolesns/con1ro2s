use std::{
    collections::BTreeMap,
    fs,
    path::PathBuf,
    sync::{Mutex, MutexGuard, PoisonError},
};

use serde::{Deserialize, Serialize};

use crate::{
    drums::DrumSound,
    mapping::Mapping,
    presets::{fill_free_controls, launchkey_mini},
    sequencer::SequencerSettings,
    synth_params::SynthParams,
};

/// Bumped when new defaults must be merged into older settings files.
/// 1: pads play drums. 2: buttons and knobs drive the sequencer.
/// 3: the sequencer lists only some tracks. 4: WAV files only go to custom sounds.
const SETTINGS_VERSION: u32 = 4;

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct KeyboardSettings {
    pub key_count: u8,
    pub low_note: u8,
    /// Shift the displayed range by octaves when a note falls outside of it.
    pub follow_octave: bool,
    /// The on-screen keyboard can be hidden to save space.
    pub visible: bool,
}

impl Default for KeyboardSettings {
    fn default() -> Self {
        Self {
            key_count: 25,
            low_note: 48,
            follow_octave: true,
            visible: true,
        }
    }
}

/// A WAV file played by the keyboard instead of the synth.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstrumentSettings {
    pub path: PathBuf,
    /// Note the file was recorded at.
    pub root_note: u8,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Settings {
    /// Missing in files written before versioning, hence 0.
    #[serde(default)]
    pub version: u32,
    pub keyboard: KeyboardSettings,
    pub synth: SynthParams,
    pub mappings: Vec<Mapping>,
    pub sequencer: SequencerSettings,
    /// WAV files replacing synthesized drums.
    pub drum_samples: BTreeMap<DrumSound, PathBuf>,
    pub instrument: Option<InstrumentSettings>,
    /// Where the user keeps WAV files, browsed when adding a track.
    pub samples_folder: Option<PathBuf>,
    /// Last connected input, reopened at startup.
    pub midi_input: Option<String>,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            version: SETTINGS_VERSION,
            keyboard: KeyboardSettings::default(),
            synth: SynthParams::default(),
            mappings: launchkey_mini(),
            sequencer: SequencerSettings::default(),
            drum_samples: BTreeMap::new(),
            instrument: None,
            samples_folder: None,
            midi_input: None,
        }
    }
}

impl Settings {
    fn upgrade(mut self) -> Self {
        if self.version < 2 {
            fill_free_controls(&mut self.mappings);
        }
        if self.version < 3 {
            self.sequencer.show_essential_tracks();
        }
        if self.version < 4 {
            self.drum_samples.retain(|sound, _| sound.is_custom());
        }
        self.version = SETTINGS_VERSION;
        self
    }
}

/// Settings shared by the commands and the MIDI thread, saved as JSON.
pub struct SettingsStore {
    path: Option<PathBuf>,
    settings: Mutex<Settings>,
}

impl SettingsStore {
    pub fn load(path: Option<PathBuf>) -> Self {
        let settings = path
            .as_ref()
            .and_then(|path| fs::read_to_string(path).ok())
            .and_then(|json| {
                serde_json::from_str::<Settings>(&json)
                    .inspect_err(|error| eprintln!("Invalid settings, using defaults: {error}"))
                    .ok()
            })
            .map(Settings::upgrade)
            .unwrap_or_default();
        Self {
            path,
            settings: Mutex::new(settings),
        }
    }

    pub fn lock(&self) -> MutexGuard<'_, Settings> {
        self.settings.lock().unwrap_or_else(PoisonError::into_inner)
    }

    pub fn save(&self) -> Result<(), String> {
        let Some(path) = &self.path else {
            return Ok(());
        };
        let json =
            serde_json::to_string_pretty(&*self.lock()).map_err(|error| error.to_string())?;
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent).map_err(|error| error.to_string())?;
        }
        // Write then rename, so a crash never leaves a truncated file.
        let temporary = path.with_extension("json.tmp");
        fs::write(&temporary, json).map_err(|error| error.to_string())?;
        fs::rename(&temporary, path).map_err(|error| error.to_string())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temporary_path(name: &str) -> PathBuf {
        std::env::temp_dir()
            .join(format!("con1ro2s-test-{}-{name}", std::process::id()))
            .join("settings.json")
    }

    #[test]
    fn missing_file_gives_defaults() {
        let store = SettingsStore::load(Some(temporary_path("missing")));
        assert_eq!(*store.lock(), Settings::default());
    }

    #[test]
    fn saves_and_reloads() {
        let path = temporary_path("roundtrip");
        let store = SettingsStore::load(Some(path.clone()));
        store.lock().keyboard.key_count = 49;
        store.lock().midi_input = Some("Launchkey".into());
        store.save().unwrap();

        let reloaded = SettingsStore::load(Some(path.clone()));
        assert_eq!(reloaded.lock().keyboard.key_count, 49);
        assert_eq!(reloaded.lock().midi_input.as_deref(), Some("Launchkey"));
        let _ = fs::remove_dir_all(path.parent().unwrap());
    }

    #[test]
    fn upgrades_pads_of_old_files_to_drums() {
        let path = temporary_path("upgrade");
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        let old = r#"{
            "mappings": [
                { "id": "pad-1", "label": "Pad 1", "source": { "kind": "note", "channel": 9, "note": 40 }, "target": null },
                { "id": "pad-2", "label": "Mon pad", "source": { "kind": "note", "channel": 9, "note": 41 }, "target": { "kind": "allNotesOff" } }
            ]
        }"#;
        fs::write(&path, old).unwrap();
        let settings = SettingsStore::load(Some(path.clone())).lock().clone();
        assert_eq!(settings.version, SETTINGS_VERSION);
        assert!(matches!(
            settings.mappings[0].target,
            Some(crate::mapping::ControlTarget::Drum { .. })
        ));
        assert_eq!(
            settings.mappings[1].target,
            Some(crate::mapping::ControlTarget::AllNotesOff)
        );
        assert_eq!(settings.mappings[1].label, "Mon pad");
        let _ = fs::remove_dir_all(path.parent().unwrap());
    }

    #[test]
    fn older_keyboard_settings_show_the_keyboard() {
        let keyboard: KeyboardSettings =
            serde_json::from_str(r#"{"keyCount":25,"lowNote":60,"followOctave":true}"#).unwrap();
        assert!(keyboard.visible);
        assert_eq!(keyboard.low_note, 60);
    }

    #[test]
    fn upgraded_patterns_list_the_essential_tracks() {
        let path = temporary_path("tracks");
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        let old = r#"{ "version": 2, "sequencer": { "tracks": [
            { "sound": "kick", "steps": [100] },
            { "sound": "cowbell", "steps": [] }
        ] } }"#;
        fs::write(&path, old).unwrap();
        let tracks = SettingsStore::load(Some(path.clone()))
            .lock()
            .sequencer
            .tracks
            .clone();
        let shown = |sound| {
            tracks
                .iter()
                .find(|track| track.sound == sound)
                .unwrap()
                .shown
        };
        assert!(shown(crate::drums::DrumSound::Kick));
        assert!(shown(crate::drums::DrumSound::Snare));
        assert!(!shown(crate::drums::DrumSound::Cowbell));
        let _ = fs::remove_dir_all(path.parent().unwrap());
    }

    #[test]
    fn upgraded_files_keep_only_custom_samples() {
        let path = temporary_path("samples");
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        let old = r#"{ "version": 3, "drumSamples": { "snare": "/a.wav", "custom1": "/b.wav" } }"#;
        fs::write(&path, old).unwrap();
        let samples = SettingsStore::load(Some(path.clone()))
            .lock()
            .drum_samples
            .clone();
        assert_eq!(
            samples,
            BTreeMap::from([(DrumSound::Custom1, PathBuf::from("/b.wav"))])
        );
        let _ = fs::remove_dir_all(path.parent().unwrap());
    }

    #[test]
    fn invalid_file_gives_defaults() {
        let path = temporary_path("invalid");
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(&path, "not json").unwrap();
        let store = SettingsStore::load(Some(path.clone()));
        assert_eq!(*store.lock(), Settings::default());
        let _ = fs::remove_dir_all(path.parent().unwrap());
    }
}
