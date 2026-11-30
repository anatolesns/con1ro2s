mod audio;
mod commands;
mod drums;
mod mapping;
mod midi_event;
mod midi_input;
mod presets;
mod settings;
mod synth;
mod synth_params;

use std::sync::Arc;

use tauri::{Manager, RunEvent};

use crate::{audio::AudioHandle, midi_input::MidiConnection, settings::SettingsStore};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let path = app
                .path()
                .app_config_dir()
                .ok()
                .map(|dir| dir.join("settings.json"));
            let settings = Arc::new(SettingsStore::load(path));
            let audio = AudioHandle::start(settings.lock().synth);
            let connection = MidiConnection::default();
            let last_input = settings.lock().midi_input.clone();
            if let Some(name) = last_input {
                let reopened = connection.connect(
                    &name,
                    app.handle().clone(),
                    audio.clone(),
                    settings.clone(),
                );
                if let Err(error) = reopened {
                    eprintln!("Could not reopen MIDI input: {error}");
                }
            }
            app.manage(settings);
            app.manage(audio);
            app.manage(connection);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_app_state,
            commands::list_midi_inputs,
            commands::connect_midi_input,
            commands::disconnect_midi_input,
            commands::set_synth_param,
            commands::save_settings,
            commands::set_keyboard,
            commands::set_mappings,
            commands::get_preset_mappings,
            commands::apply_default_drums_to_pads,
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            // Knob moves are only kept in memory, save them on quit.
            if let RunEvent::Exit = event
                && let Err(error) = app.state::<Arc<SettingsStore>>().save()
            {
                eprintln!("Could not save settings: {error}");
            }
        });
}
