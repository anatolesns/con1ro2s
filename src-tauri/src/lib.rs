mod audio;
mod commands;
mod midi_event;
mod synth;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .manage(audio::AudioHandle::start())
        .manage(commands::MidiConnection::default())
        .invoke_handler(tauri::generate_handler![
            commands::list_midi_inputs,
            commands::connect_midi_input,
            commands::disconnect_midi_input,
            commands::set_volume,
            commands::get_audio_error,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
