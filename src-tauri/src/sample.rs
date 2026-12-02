use std::{
    fs,
    io::Cursor,
    path::{Path, PathBuf},
};

use hound::{SampleFormat, WavReader};

/// Note assumed when a file does not say which one it plays: middle C.
pub const DEFAULT_ROOT_NOTE: u8 = 60;

/// A WAV file decoded to mono, peak-normalized, played at any speed.
#[derive(Debug)]
pub struct Sample {
    frames: Vec<f32>,
    sample_rate: f32,
    /// Sustain loop in frames (end excluded), from the `smpl` chunk.
    sustain_loop: Option<(usize, usize)>,
    /// Note recorded in the file, from the `smpl` chunk.
    pub root_note: Option<u8>,
}

impl Sample {
    pub fn load(path: &Path) -> Result<Self, String> {
        let bytes = fs::read(path).map_err(|error| format!("{}: {error}", path.display()))?;
        Self::load_bytes(&bytes).map_err(|error| format!("{}: {error}", path.display()))
    }

    pub fn load_bytes(bytes: &[u8]) -> Result<Self, String> {
        let reader = WavReader::new(Cursor::new(bytes)).map_err(|error| error.to_string())?;
        let spec = reader.spec();
        let interleaved: Result<Vec<f32>, _> = match spec.sample_format {
            SampleFormat::Float => reader.into_samples::<f32>().collect(),
            SampleFormat::Int => {
                let scale = 1.0 / (1u64 << (spec.bits_per_sample - 1)) as f32;
                reader
                    .into_samples::<i32>()
                    .map(|sample| sample.map(|value| value as f32 * scale))
                    .collect()
            }
        };
        let interleaved = interleaved.map_err(|error| error.to_string())?;
        let channels = usize::from(spec.channels.max(1));
        let mut frames: Vec<f32> = interleaved
            .chunks(channels)
            .map(|frame| frame.iter().sum::<f32>() / channels as f32)
            .collect();
        let peak = frames
            .iter()
            .fold(0.0f32, |peak, value| peak.max(value.abs()));
        if peak == 0.0 {
            return Err("Le fichier est vide ou silencieux".into());
        }
        for value in &mut frames {
            *value /= peak;
        }
        let (root_note, sustain_loop) = read_smpl_chunk(bytes)
            .map(|(root, sustain_loop)| {
                let sustain_loop = sustain_loop
                    .map(|(start, end)| (start, end.min(frames.len())))
                    .filter(|(start, end)| start < end);
                (Some(root), sustain_loop)
            })
            .unwrap_or_default();
        Ok(Self {
            frames,
            sample_rate: spec.sample_rate as f32,
            sustain_loop,
            root_note,
        })
    }

    pub fn sample_rate(&self) -> f32 {
        self.sample_rate
    }

    /// Value at a fractional frame, linearly interpolated.
    pub fn at(&self, position: f32) -> f32 {
        let index = position as usize;
        let Some(&current) = self.frames.get(index) else {
            return 0.0;
        };
        let next = self.frames.get(index + 1).copied().unwrap_or(0.0);
        current + (next - current) * position.fract()
    }

    /// Moves the playhead, wrapping in the sustain loop when `sustain`; `None` once ended.
    pub fn advance(&self, position: f32, step: f32, sustain: bool) -> Option<f32> {
        let next = position + step;
        match self.sustain_loop {
            Some((start, end)) if sustain && next >= end as f32 => {
                Some(next - (end - start) as f32)
            }
            _ => (next < self.frames.len() as f32).then_some(next),
        }
    }
}

/// Subfolder levels searched, enough for kits sorted by instrument.
const MAX_FOLDER_DEPTH: usize = 3;
/// Stops listing huge libraries.
const MAX_LISTED_FILES: usize = 2000;

/// WAV files under `folder`, sorted by path.
pub fn list_wav_files(folder: &Path) -> Result<Vec<PathBuf>, String> {
    fs::read_dir(folder).map_err(|error| format!("{}: {error}", folder.display()))?;
    let mut files = Vec::new();
    let mut pending = vec![(folder.to_path_buf(), 0)];
    while let Some((directory, depth)) = pending.pop() {
        let Ok(entries) = fs::read_dir(&directory) else {
            continue;
        };
        for path in entries.flatten().map(|entry| entry.path()) {
            if path.is_dir() {
                if depth < MAX_FOLDER_DEPTH {
                    pending.push((path, depth + 1));
                }
            } else if path
                .extension()
                .is_some_and(|extension| extension.eq_ignore_ascii_case("wav"))
            {
                files.push(path);
            }
        }
        if files.len() >= MAX_LISTED_FILES {
            break;
        }
    }
    files.truncate(MAX_LISTED_FILES);
    files.sort();
    Ok(files)
}

/// Root note and first loop of the sampler chunk, if any.
fn read_smpl_chunk(bytes: &[u8]) -> Option<(u8, Option<(usize, usize)>)> {
    let u32_at = |offset: usize| -> Option<u32> {
        Some(u32::from_le_bytes(
            bytes.get(offset..offset + 4)?.try_into().ok()?,
        ))
    };
    // Chunks follow the 12-byte "RIFF" + size + "WAVE" header, padded to an even size.
    let mut offset = 12;
    while offset + 8 <= bytes.len() {
        let size = u32_at(offset + 4)? as usize;
        let data = offset + 8;
        if &bytes[offset..offset + 4] == b"smpl" {
            let root = u8::try_from(u32_at(data + 12)?)
                .ok()
                .filter(|&note| note < 128)?;
            let sustain_loop = (u32_at(data + 28)? > 0)
                .then(|| {
                    // Loop end is the last frame played.
                    Some((u32_at(data + 44)? as usize, u32_at(data + 48)? as usize + 1))
                })
                .flatten();
            return Some((root, sustain_loop));
        }
        offset = data + size + size % 2;
    }
    None
}

#[cfg(test)]
pub mod tests {
    use super::*;
    use hound::{WavSpec, WavWriter};

    /// A 16-bit WAV, optionally with a `smpl` chunk.
    pub fn wav(channels: u16, frames: &[i16], smpl: Option<(u32, Option<(u32, u32)>)>) -> Vec<u8> {
        let mut bytes = Cursor::new(Vec::new());
        let spec = WavSpec {
            channels,
            sample_rate: 24_000,
            bits_per_sample: 16,
            sample_format: SampleFormat::Int,
        };
        let mut writer = WavWriter::new(&mut bytes, spec).unwrap();
        for &value in frames {
            writer.write_sample(value).unwrap();
        }
        writer.finalize().unwrap();
        let mut bytes = bytes.into_inner();
        if let Some((root, sustain_loop)) = smpl {
            let loops = u32::from(sustain_loop.is_some());
            let mut chunk = vec![0u32, 0, 0, root, 0, 0, 0, loops, 0];
            if let Some((start, end)) = sustain_loop {
                chunk.extend([0, 0, start, end, 0, 0]);
            }
            bytes.extend(b"smpl");
            bytes.extend((chunk.len() as u32 * 4).to_le_bytes());
            bytes.extend(chunk.iter().flat_map(|value| value.to_le_bytes()));
            let riff_size = (bytes.len() - 8) as u32;
            bytes[4..8].copy_from_slice(&riff_size.to_le_bytes());
        }
        bytes
    }

    #[test]
    fn lists_wav_files_in_subfolders() {
        let folder = std::env::temp_dir().join(format!("con1ro2s-list-{}", std::process::id()));
        fs::create_dir_all(folder.join("Kicks")).unwrap();
        for name in ["Kicks/kick.WAV", "snare.wav", "notes.txt"] {
            fs::write(folder.join(name), b"").unwrap();
        }
        let files = list_wav_files(&folder).unwrap();
        assert_eq!(
            files,
            vec![folder.join("Kicks/kick.WAV"), folder.join("snare.wav")]
        );
        assert!(list_wav_files(&folder.join("missing")).is_err());
        let _ = fs::remove_dir_all(folder);
    }

    #[test]
    fn mixes_stereo_to_mono_and_normalizes() {
        let sample = Sample::load_bytes(&wav(2, &[1000, 3000, -4000, -4000], None)).unwrap();
        assert_eq!(sample.frames, vec![0.5, -1.0]);
        assert_eq!(sample.sample_rate(), 24_000.0);
        assert_eq!(sample.root_note, None);
    }

    #[test]
    fn rejects_silence_and_other_files() {
        assert!(Sample::load_bytes(&wav(1, &[0, 0], None)).is_err());
        assert!(Sample::load_bytes(b"not a wav file").is_err());
    }

    #[test]
    fn interpolates_between_frames() {
        let sample = Sample::load_bytes(&wav(1, &[0, 1000], None)).unwrap();
        assert_eq!(sample.at(0.5), 0.5);
        assert_eq!(sample.at(5.0), 0.0);
    }

    #[test]
    fn stops_at_the_end_without_loop() {
        let sample = Sample::load_bytes(&wav(1, &[1000; 4], None)).unwrap();
        assert_eq!(sample.advance(2.0, 1.0, true), Some(3.0));
        assert_eq!(sample.advance(3.0, 1.0, true), None);
    }

    #[test]
    fn reads_the_root_note_and_loops_the_sustain() {
        let bytes = wav(1, &[1000; 10], Some((48, Some((2, 5)))));
        let sample = Sample::load_bytes(&bytes).unwrap();
        assert_eq!(sample.root_note, Some(48));
        assert_eq!(sample.sustain_loop, Some((2, 6)));
        assert_eq!(sample.advance(5.5, 1.0, true), Some(2.5));
        assert_eq!(sample.advance(5.5, 1.0, false), Some(6.5));
    }
}
