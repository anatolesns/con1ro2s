use serde::{Deserialize, Serialize};

use crate::drums::DrumSound;

pub const MAX_STEPS: usize = 64;
pub const STEPS_PER_BAR: usize = 16;
const STEPS_PER_BEAT: usize = 4;
const TRACKS: usize = DrumSound::ALL.len();
pub const MIN_BPM: f32 = 40.0;
pub const MAX_BPM: f32 = 240.0;
/// Share of a pair of 16ths given to the first one: 0.5 is straight, 0.75 is a hard shuffle.
pub const MIN_SWING: f32 = 0.5;
pub const MAX_SWING: f32 = 0.75;
/// Taps further apart than this start a new measure.
const TAP_TIMEOUT_SECONDS: f64 = 2.0;
const TAPS_AVERAGED: usize = 5;
const DEFAULT_VELOCITY: u8 = 100;

#[derive(Clone, Copy, Debug, PartialEq, Deserialize)]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum SequencerCommand {
    Play,
    Stop,
    /// From hardware controls, which do not know the current state.
    TogglePlay,
    ToggleRecording,
    ToggleMetronome,
    SetRecording {
        enabled: bool,
    },
    /// Velocity 0 clears the step.
    SetStep {
        sound: DrumSound,
        step: u8,
        velocity: u8,
    },
    SetTempo {
        bpm: f32,
    },
    SetSwing {
        swing: f32,
    },
    SetLength {
        steps: u8,
    },
    SetMetronome {
        enabled: bool,
    },
    SetMuted {
        sound: DrumSound,
        muted: bool,
    },
    Clear,
}

impl SequencerCommand {
    /// Transport changes are not part of the saved pattern.
    pub fn changes_pattern(&self) -> bool {
        !matches!(
            self,
            SequencerCommand::Play
                | SequencerCommand::SetRecording { .. }
                | SequencerCommand::TogglePlay
                | SequencerCommand::ToggleRecording
        )
    }

    /// Commands after which the UI must learn the transport and tempo state.
    fn changes_state(&self) -> bool {
        !matches!(
            self,
            SequencerCommand::SetStep { .. }
                | SequencerCommand::SetLength { .. }
                | SequencerCommand::SetMuted { .. }
                | SequencerCommand::Clear
        )
    }
}

/// Maps a 0..127 knob value to `min..=max`.
pub fn knob_to_range(value: u8, min: f32, max: f32) -> f32 {
    min + f32::from(value) / 127.0 * (max - min)
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum SequencerEvent {
    Hit {
        sound: DrumSound,
        velocity: u8,
    },
    Click {
        accent: bool,
    },
    /// `None` when stopped.
    Position {
        step: Option<u8>,
    },
    Recorded {
        sound: DrumSound,
        step: u8,
        velocity: u8,
    },
    /// Sent after transport or tempo changes, whoever made them.
    State {
        playing: bool,
        recording: bool,
        metronome: bool,
        bpm: f32,
        swing: f32,
    },
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SequencerTrack {
    pub sound: DrumSound,
    #[serde(default)]
    pub muted: bool,
    /// Velocity of each step, 0 when empty.
    pub steps: Vec<u8>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct SequencerSettings {
    pub bpm: f32,
    pub swing: f32,
    /// Pattern length in steps (16ths), a whole number of bars.
    pub length: u8,
    pub metronome: bool,
    pub tracks: Vec<SequencerTrack>,
}

impl Default for SequencerSettings {
    /// A basic rock beat, so that pressing play does something.
    fn default() -> Self {
        let pattern = |sound, hits: &[(usize, u8)]| {
            let mut steps = vec![0; MAX_STEPS];
            for &(step, velocity) in hits {
                steps[step] = velocity;
            }
            SequencerTrack {
                sound,
                muted: false,
                steps,
            }
        };
        let tracks = DrumSound::ALL
            .iter()
            .map(|&sound| match sound {
                DrumSound::Kick => pattern(sound, &[(0, 120), (8, 110), (10, 90)]),
                DrumSound::Snare => pattern(sound, &[(4, 110), (12, 115)]),
                DrumSound::ClosedHat => pattern(
                    sound,
                    &[
                        (0, 90),
                        (2, 60),
                        (4, 90),
                        (6, 60),
                        (8, 90),
                        (10, 60),
                        (12, 90),
                        (14, 60),
                    ],
                ),
                _ => pattern(sound, &[]),
            })
            .collect();
        Self {
            bpm: 110.0,
            swing: MIN_SWING,
            length: STEPS_PER_BAR as u8,
            metronome: false,
            tracks,
        }
    }
}

fn clamp_length(steps: u8) -> usize {
    let bars = (usize::from(steps) + STEPS_PER_BAR / 2) / STEPS_PER_BAR;
    bars.clamp(1, MAX_STEPS / STEPS_PER_BAR) * STEPS_PER_BAR
}

impl SequencerSettings {
    fn track_mut(&mut self, sound: DrumSound) -> &mut SequencerTrack {
        let index = match self.tracks.iter().position(|track| track.sound == sound) {
            Some(index) => index,
            None => {
                self.tracks.push(SequencerTrack {
                    sound,
                    muted: false,
                    steps: Vec::new(),
                });
                self.tracks.len() - 1
            }
        };
        let track = &mut self.tracks[index];
        track.steps.resize(MAX_STEPS, 0);
        track
    }

    pub fn apply(&mut self, command: &SequencerCommand) {
        match *command {
            SequencerCommand::SetStep {
                sound,
                step,
                velocity,
            } => {
                if let Some(slot) = self.track_mut(sound).steps.get_mut(usize::from(step)) {
                    *slot = velocity.min(127);
                }
            }
            SequencerCommand::SetTempo { bpm } => self.bpm = bpm.clamp(MIN_BPM, MAX_BPM),
            SequencerCommand::SetSwing { swing } => self.swing = swing.clamp(MIN_SWING, MAX_SWING),
            SequencerCommand::SetLength { steps } => self.length = clamp_length(steps) as u8,
            SequencerCommand::SetMetronome { enabled } => self.metronome = enabled,
            SequencerCommand::SetMuted { sound, muted } => self.track_mut(sound).muted = muted,
            SequencerCommand::Clear => {
                for track in &mut self.tracks {
                    track.steps.fill(0);
                }
            }
            // The audio thread owns these and reports them with `SequencerEvent::State`.
            SequencerCommand::Play
            | SequencerCommand::Stop
            | SequencerCommand::SetRecording { .. }
            | SequencerCommand::TogglePlay
            | SequencerCommand::ToggleRecording
            | SequencerCommand::ToggleMetronome => {}
        }
    }
}

/// Tempo from taps on a hardware control, timestamps in seconds.
#[derive(Default)]
pub struct TapTempo {
    taps: Vec<f64>,
}

impl TapTempo {
    pub fn tap(&mut self, at: f64) -> Option<f32> {
        if self
            .taps
            .last()
            .is_some_and(|&last| at - last > TAP_TIMEOUT_SECONDS || at < last)
        {
            self.taps.clear();
        }
        self.taps.push(at);
        if self.taps.len() > TAPS_AVERAGED {
            self.taps.remove(0);
        }
        let (first, last) = (self.taps.first()?, self.taps.last()?);
        if self.taps.len() < 2 || last <= first {
            return None;
        }
        let interval = (last - first) / (self.taps.len() - 1) as f64;
        Some(((60.0 / interval) as f32).round().clamp(MIN_BPM, MAX_BPM))
    }
}

/// Step sequencer clocked by the audio thread, sample accurate and allocation-free.
pub struct Sequencer {
    sample_rate: f64,
    steps: [[u8; MAX_STEPS]; TRACKS],
    muted: [bool; TRACKS],
    /// Set when a hit was recorded ahead of the playhead, so it does not sound twice.
    skip_next: [bool; TRACKS],
    length: usize,
    bpm: f32,
    swing: f32,
    metronome: bool,
    playing: bool,
    recording: bool,
    current: Option<usize>,
    /// Samples left before the next step.
    until_next: f64,
    /// Samples between the current step and the next one.
    interval: f64,
}

impl Sequencer {
    pub fn new(sample_rate: f32, settings: &SequencerSettings) -> Self {
        let mut steps = [[0; MAX_STEPS]; TRACKS];
        let mut muted = [false; TRACKS];
        for track in &settings.tracks {
            let index = track.sound.index();
            for (slot, &velocity) in steps[index].iter_mut().zip(&track.steps) {
                *slot = velocity;
            }
            muted[index] = track.muted;
        }
        Self {
            sample_rate: f64::from(sample_rate),
            steps,
            muted,
            skip_next: [false; TRACKS],
            length: clamp_length(settings.length),
            bpm: settings.bpm.clamp(MIN_BPM, MAX_BPM),
            swing: settings.swing.clamp(MIN_SWING, MAX_SWING),
            metronome: settings.metronome,
            playing: false,
            recording: false,
            current: None,
            until_next: 0.0,
            interval: 1.0,
        }
    }

    fn start(&mut self) {
        self.playing = true;
        self.current = None;
        self.until_next = 0.0;
        self.skip_next = [false; TRACKS];
    }

    fn stop(&mut self, emit: &mut impl FnMut(SequencerEvent)) {
        self.playing = false;
        self.recording = false;
        self.current = None;
        emit(SequencerEvent::Position { step: None });
    }

    pub fn apply(&mut self, command: SequencerCommand, emit: &mut impl FnMut(SequencerEvent)) {
        match command {
            SequencerCommand::Play => self.start(),
            SequencerCommand::Stop => self.stop(emit),
            SequencerCommand::TogglePlay if self.playing => self.stop(emit),
            SequencerCommand::TogglePlay => self.start(),
            SequencerCommand::SetRecording { enabled } => self.recording = enabled,
            SequencerCommand::ToggleRecording => {
                self.recording = !self.recording;
                // Arming while stopped starts playback, like on a drum machine.
                if self.recording && !self.playing {
                    self.start();
                }
            }
            SequencerCommand::ToggleMetronome => self.metronome = !self.metronome,
            SequencerCommand::SetStep {
                sound,
                step,
                velocity,
            } => {
                if let Some(slot) = self.steps[sound.index()].get_mut(usize::from(step)) {
                    *slot = velocity.min(127);
                }
            }
            SequencerCommand::SetTempo { bpm } => self.bpm = bpm.clamp(MIN_BPM, MAX_BPM),
            SequencerCommand::SetSwing { swing } => self.swing = swing.clamp(MIN_SWING, MAX_SWING),
            SequencerCommand::SetLength { steps } => self.length = clamp_length(steps),
            SequencerCommand::SetMetronome { enabled } => self.metronome = enabled,
            SequencerCommand::SetMuted { sound, muted } => self.muted[sound.index()] = muted,
            SequencerCommand::Clear => self.steps = [[0; MAX_STEPS]; TRACKS],
        }
        if command.changes_state() {
            emit(SequencerEvent::State {
                playing: self.playing,
                recording: self.recording,
                metronome: self.metronome,
                bpm: self.bpm,
                swing: self.swing,
            });
        }
    }

    /// Frames that can be rendered before the next step must fire.
    pub fn frames_until_step(&self, max: usize) -> usize {
        if !self.playing {
            return max;
        }
        (self.until_next.max(0.0).ceil() as usize).min(max)
    }

    pub fn advance(&mut self, frames: usize, emit: &mut impl FnMut(SequencerEvent)) {
        if !self.playing {
            return;
        }
        self.until_next -= frames as f64;
        while self.until_next <= 0.0 {
            self.step(emit);
        }
    }

    fn step(&mut self, emit: &mut impl FnMut(SequencerEvent)) {
        let step = self
            .current
            .map_or(0, |current| (current + 1) % self.length);
        self.current = Some(step);
        for (index, &sound) in DrumSound::ALL.iter().enumerate() {
            let velocity = self.steps[index][step];
            if velocity > 0 && !self.muted[index] && !self.skip_next[index] {
                emit(SequencerEvent::Hit { sound, velocity });
            }
        }
        self.skip_next = [false; TRACKS];
        if self.metronome && step.is_multiple_of(STEPS_PER_BEAT) {
            emit(SequencerEvent::Click {
                accent: step.is_multiple_of(STEPS_PER_BAR),
            });
        }
        emit(SequencerEvent::Position {
            step: Some(step as u8),
        });
        let pair = 30.0 / f64::from(self.bpm) * self.sample_rate;
        let swing = f64::from(self.swing);
        self.interval = if step.is_multiple_of(2) {
            pair * swing
        } else {
            pair * (1.0 - swing)
        };
        self.until_next += self.interval;
    }

    /// Writes a live hit on the nearest step while recording.
    pub fn record(
        &mut self,
        sound: DrumSound,
        velocity: u8,
        emit: &mut impl FnMut(SequencerEvent),
    ) {
        let (true, true, Some(current)) = (self.playing, self.recording, self.current) else {
            return;
        };
        let progress = 1.0 - self.until_next / self.interval;
        let index = sound.index();
        let step = if progress >= 0.5 {
            // Played early: it belongs to the coming step, which must not replay it.
            self.skip_next[index] = true;
            (current + 1) % self.length
        } else {
            current
        };
        let velocity = if velocity == 0 {
            DEFAULT_VELOCITY
        } else {
            velocity
        };
        self.steps[index][step] = velocity;
        emit(SequencerEvent::Recorded {
            sound,
            step: step as u8,
            velocity,
        });
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const RATE: f32 = 48_000.0;
    /// One 16th at 120 BPM.
    const STEP: usize = 6_000;

    fn settings(hits: &[(DrumSound, usize)]) -> SequencerSettings {
        let mut settings = SequencerSettings {
            bpm: 120.0,
            tracks: Vec::new(),
            ..SequencerSettings::default()
        };
        for &(sound, step) in hits {
            settings.apply(&SequencerCommand::SetStep {
                sound,
                step: step as u8,
                velocity: 100,
            });
        }
        settings
    }

    /// Mirrors the engine loop and returns each event with the frame it happened at.
    fn run(sequencer: &mut Sequencer, frames: usize, block: usize) -> Vec<(usize, SequencerEvent)> {
        let mut events = Vec::new();
        let mut time = 0;
        while time < frames {
            let end = (time + block).min(frames);
            while time < end {
                let chunk = sequencer.frames_until_step(end - time);
                time += chunk;
                sequencer.advance(chunk, &mut |event| events.push((time, event)));
            }
        }
        events
    }

    fn hits(events: &[(usize, SequencerEvent)]) -> Vec<(usize, DrumSound)> {
        events
            .iter()
            .filter_map(|&(time, event)| match event {
                SequencerEvent::Hit { sound, .. } => Some((time, sound)),
                _ => None,
            })
            .collect()
    }

    fn playing(settings: &SequencerSettings) -> Sequencer {
        let mut sequencer = Sequencer::new(RATE, settings);
        sequencer.apply(SequencerCommand::Play, &mut |_| {});
        sequencer
    }

    #[test]
    fn plays_steps_on_exact_samples() {
        let mut sequencer = playing(&settings(&[(DrumSound::Kick, 0), (DrumSound::Snare, 4)]));
        let events = run(&mut sequencer, STEP * 16 + 1, 512);
        assert_eq!(
            hits(&events),
            vec![
                (0, DrumSound::Kick),
                (4 * STEP, DrumSound::Snare),
                (16 * STEP, DrumSound::Kick),
            ]
        );
    }

    #[test]
    fn timing_does_not_depend_on_buffer_size() {
        let pattern = settings(&[(DrumSound::ClosedHat, 1), (DrumSound::ClosedHat, 7)]);
        let small = run(&mut playing(&pattern), STEP * 20, 64);
        let large = run(&mut playing(&pattern), STEP * 20, 4096);
        assert_eq!(hits(&small), hits(&large));
    }

    #[test]
    fn swing_delays_offbeat_steps() {
        let mut pattern = settings(&[(DrumSound::ClosedHat, 1), (DrumSound::ClosedHat, 2)]);
        pattern.swing = 0.625;
        let events = run(&mut playing(&pattern), STEP * 3, 256);
        assert_eq!(
            hits(&events),
            vec![
                (7_500, DrumSound::ClosedHat),
                (2 * STEP, DrumSound::ClosedHat)
            ]
        );
    }

    #[test]
    fn muted_tracks_are_silent() {
        let mut sequencer = playing(&settings(&[(DrumSound::Kick, 0), (DrumSound::Snare, 0)]));
        sequencer.apply(
            SequencerCommand::SetMuted {
                sound: DrumSound::Kick,
                muted: true,
            },
            &mut |_| {},
        );
        let events = run(&mut sequencer, 10, 10);
        assert_eq!(hits(&events), vec![(0, DrumSound::Snare)]);
    }

    #[test]
    fn loops_over_the_pattern_length() {
        let mut pattern = settings(&[(DrumSound::Kick, 0), (DrumSound::Kick, 20)]);
        pattern.length = 32;
        let events = run(&mut playing(&pattern), STEP * 33, 1024);
        assert_eq!(
            hits(&events),
            vec![
                (0, DrumSound::Kick),
                (20 * STEP, DrumSound::Kick),
                (32 * STEP, DrumSound::Kick),
            ]
        );
    }

    #[test]
    fn metronome_clicks_on_beats_with_an_accent_per_bar() {
        let mut pattern = settings(&[]);
        pattern.metronome = true;
        let events = run(&mut playing(&pattern), STEP * 16 + 1, 1024);
        let clicks: Vec<_> = events
            .iter()
            .filter_map(|&(time, event)| match event {
                SequencerEvent::Click { accent } => Some((time / STEP, accent)),
                _ => None,
            })
            .collect();
        assert_eq!(
            clicks,
            vec![(0, true), (4, false), (8, false), (12, false), (16, true)]
        );
    }

    #[test]
    fn records_on_the_nearest_step_without_playing_it_twice() {
        let mut sequencer = playing(&settings(&[]));
        sequencer.apply(
            SequencerCommand::SetRecording { enabled: true },
            &mut |_| {},
        );
        run(&mut sequencer, STEP * 2 + STEP / 4, 128);

        let mut recorded = Vec::new();
        sequencer.record(DrumSound::Snare, 90, &mut |event| recorded.push(event));
        run(&mut sequencer, STEP / 2, 128);
        sequencer.record(DrumSound::Clap, 80, &mut |event| recorded.push(event));
        assert_eq!(
            recorded,
            vec![
                SequencerEvent::Recorded {
                    sound: DrumSound::Snare,
                    step: 2,
                    velocity: 90
                },
                SequencerEvent::Recorded {
                    sound: DrumSound::Clap,
                    step: 3,
                    velocity: 80
                },
            ]
        );
        // The clap was hit live just before step 3: step 3 must not replay it now.
        let next = run(&mut sequencer, STEP / 2, 128);
        assert!(hits(&next).is_empty());
        // But it plays on the next loop: step 3 comes back 16 steps later.
        let later = run(&mut sequencer, STEP * 16, 512);
        assert!(hits(&later).contains(&(16 * STEP - STEP / 4, DrumSound::Clap)));
    }

    #[test]
    fn does_not_record_when_not_armed() {
        let mut sequencer = playing(&settings(&[]));
        run(&mut sequencer, 100, 100);
        let mut recorded = Vec::new();
        sequencer.record(DrumSound::Kick, 100, &mut |event| recorded.push(event));
        assert!(recorded.is_empty());
    }

    #[test]
    fn stop_disarms_recording_and_reports_no_position() {
        let mut sequencer = playing(&settings(&[]));
        sequencer.apply(
            SequencerCommand::SetRecording { enabled: true },
            &mut |_| {},
        );
        let mut events = Vec::new();
        sequencer.apply(SequencerCommand::Stop, &mut |event| events.push(event));
        assert_eq!(events[0], SequencerEvent::Position { step: None });
        sequencer.apply(SequencerCommand::Play, &mut |_| {});
        run(&mut sequencer, 10, 10);
        let mut recorded = Vec::new();
        sequencer.record(DrumSound::Kick, 100, &mut |event| recorded.push(event));
        assert!(recorded.is_empty());
    }

    fn state(sequencer: &mut Sequencer, command: SequencerCommand) -> SequencerEvent {
        let mut events = Vec::new();
        sequencer.apply(command, &mut |event| events.push(event));
        *events.last().unwrap()
    }

    #[test]
    fn hardware_toggles_report_the_new_state() {
        let mut sequencer = Sequencer::new(RATE, &settings(&[]));
        let SequencerEvent::State { playing, .. } =
            state(&mut sequencer, SequencerCommand::TogglePlay)
        else {
            panic!("no state")
        };
        assert!(playing);
        let SequencerEvent::State { playing, .. } =
            state(&mut sequencer, SequencerCommand::TogglePlay)
        else {
            panic!("no state")
        };
        assert!(!playing);
        let SequencerEvent::State { metronome, .. } =
            state(&mut sequencer, SequencerCommand::ToggleMetronome)
        else {
            panic!("no state")
        };
        assert!(metronome);
    }

    #[test]
    fn arming_recording_while_stopped_starts_playback() {
        let mut sequencer = Sequencer::new(RATE, &settings(&[]));
        assert_eq!(
            state(&mut sequencer, SequencerCommand::ToggleRecording),
            SequencerEvent::State {
                playing: true,
                recording: true,
                metronome: false,
                bpm: 120.0,
                swing: 0.5
            }
        );
    }

    #[test]
    fn pattern_edits_do_not_report_state() {
        let mut sequencer = Sequencer::new(RATE, &settings(&[]));
        let mut events = Vec::new();
        sequencer.apply(
            SequencerCommand::SetStep {
                sound: DrumSound::Kick,
                step: 0,
                velocity: 100,
            },
            &mut |event| events.push(event),
        );
        assert!(events.is_empty());
    }

    #[test]
    fn tap_tempo_averages_recent_taps() {
        let mut taps = TapTempo::default();
        assert_eq!(taps.tap(10.0), None);
        assert_eq!(taps.tap(10.5), Some(120.0));
        assert_eq!(taps.tap(11.0), Some(120.0));
        // A long pause starts over.
        assert_eq!(taps.tap(20.0), None);
        assert_eq!(taps.tap(20.25), Some(240.0));
    }

    #[test]
    fn knob_values_cover_the_whole_range() {
        assert_eq!(knob_to_range(0, MIN_BPM, MAX_BPM), MIN_BPM);
        assert_eq!(knob_to_range(127, MIN_BPM, MAX_BPM), MAX_BPM);
    }

    #[test]
    fn settings_apply_commands_and_clamp_values() {
        let mut settings = SequencerSettings::default();
        settings.apply(&SequencerCommand::SetTempo { bpm: 999.0 });
        settings.apply(&SequencerCommand::SetSwing { swing: 0.1 });
        settings.apply(&SequencerCommand::SetLength { steps: 40 });
        settings.apply(&SequencerCommand::SetStep {
            sound: DrumSound::Cowbell,
            step: 63,
            velocity: 200,
        });
        assert_eq!(settings.bpm, MAX_BPM);
        assert_eq!(settings.swing, MIN_SWING);
        assert_eq!(settings.length, 48);
        let cowbell = settings
            .tracks
            .iter()
            .find(|track| track.sound == DrumSound::Cowbell)
            .unwrap();
        assert_eq!(cowbell.steps[63], 127);
        settings.apply(&SequencerCommand::Clear);
        assert!(
            settings
                .tracks
                .iter()
                .all(|track| track.steps.iter().all(|&v| v == 0))
        );
    }

    #[test]
    fn default_pattern_has_one_track_per_sound() {
        let settings = SequencerSettings::default();
        assert_eq!(settings.tracks.len(), TRACKS);
        assert!(
            settings
                .tracks
                .iter()
                .all(|track| track.steps.len() == MAX_STEPS)
        );
    }

    #[test]
    fn parses_front_commands() {
        let command: SequencerCommand = serde_json::from_str(
            r#"{ "type": "setStep", "sound": "openHat", "step": 3, "velocity": 64 }"#,
        )
        .unwrap();
        assert_eq!(
            command,
            SequencerCommand::SetStep {
                sound: DrumSound::OpenHat,
                step: 3,
                velocity: 64
            }
        );
    }
}
