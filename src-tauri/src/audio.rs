use std::{sync::mpsc, thread};

use cpal::{
    Device, FromSample, SampleFormat, SizedSample, Stream, StreamConfig,
    traits::{DeviceTrait, HostTrait, StreamTrait},
};
use crossbeam_channel::{Receiver, Sender};

use crate::{
    engine::Engine,
    sequencer::{SequencerEvent, SequencerSettings},
    synth::SynthMessage,
    synth_params::SynthParams,
};

/// Initial state of the audio engine.
pub struct EngineSetup {
    pub params: SynthParams,
    pub sequencer: SequencerSettings,
    pub feedback: Sender<SequencerEvent>,
}

const QUEUE_CAPACITY: usize = 1024;
const RENDER_BLOCK_FRAMES: usize = 1024;

/// Sends messages to the audio thread, or keeps the reason why audio is unavailable.
#[derive(Clone)]
pub struct AudioHandle(Result<Sender<SynthMessage>, String>);

impl AudioHandle {
    /// Starts the output stream on a dedicated thread (a cpal stream is not `Send`).
    pub fn start(setup: EngineSetup) -> Self {
        let (sender, receiver) = crossbeam_channel::bounded(QUEUE_CAPACITY);
        let (ready_sender, ready_receiver) = mpsc::channel();
        let spawned = thread::Builder::new().name("audio".into()).spawn(move || {
            match build_stream(receiver, setup) {
                Ok(_stream) => {
                    let _ = ready_sender.send(Ok(()));
                    // Keep the stream alive for the whole app lifetime.
                    loop {
                        thread::park();
                    }
                }
                Err(error) => {
                    let _ = ready_sender.send(Err(error));
                }
            }
        });
        let result = spawned
            .map_err(|error| error.to_string())
            .and_then(|_| {
                ready_receiver
                    .recv()
                    .map_err(|error| error.to_string())
                    .and_then(|ready| ready)
            })
            .map(|()| sender);
        if let Err(error) = &result {
            eprintln!("Audio disabled: {error}");
        }
        Self(result)
    }

    /// Never blocks: a message is dropped if the audio thread is late or missing.
    pub fn send(&self, message: SynthMessage) {
        if let Ok(sender) = &self.0 {
            let _ = sender.try_send(message);
        }
    }

    pub fn error(&self) -> Option<String> {
        self.0.as_ref().err().cloned()
    }
}

fn build_stream(receiver: Receiver<SynthMessage>, setup: EngineSetup) -> Result<Stream, String> {
    let device = cpal::default_host()
        .default_output_device()
        .ok_or("No audio output device")?;
    let supported = device
        .default_output_config()
        .map_err(|error| error.to_string())?;
    let format = supported.sample_format();
    let config = supported.config();
    match format {
        SampleFormat::F32 => build_typed_stream::<f32>(&device, config, receiver, setup),
        SampleFormat::F64 => build_typed_stream::<f64>(&device, config, receiver, setup),
        SampleFormat::I16 => build_typed_stream::<i16>(&device, config, receiver, setup),
        SampleFormat::I32 => build_typed_stream::<i32>(&device, config, receiver, setup),
        SampleFormat::U16 => build_typed_stream::<u16>(&device, config, receiver, setup),
        other => Err(format!("Unsupported sample format: {other}")),
    }
}

fn build_typed_stream<T>(
    device: &Device,
    config: StreamConfig,
    receiver: Receiver<SynthMessage>,
    setup: EngineSetup,
) -> Result<Stream, String>
where
    T: SizedSample + FromSample<f32>,
{
    let channels = usize::from(config.channels);
    let mut engine = Engine::new(
        config.sample_rate as f32,
        setup.params,
        &setup.sequencer,
        setup.feedback,
    );
    let mut mono = vec![0.0; RENDER_BLOCK_FRAMES];
    let stream = device
        .build_output_stream(
            config,
            move |data: &mut [T], _| {
                for message in receiver.try_iter() {
                    engine.handle(message);
                }
                for chunk in data.chunks_mut(RENDER_BLOCK_FRAMES * channels) {
                    let block = &mut mono[..chunk.len() / channels];
                    engine.render(block);
                    for (frame, &value) in chunk.chunks_mut(channels).zip(block.iter()) {
                        frame.fill(T::from_sample(value));
                    }
                }
            },
            |error| eprintln!("Audio stream error: {error}"),
            None,
        )
        .map_err(|error| error.to_string())?;
    stream.play().map_err(|error| error.to_string())?;
    Ok(stream)
}
