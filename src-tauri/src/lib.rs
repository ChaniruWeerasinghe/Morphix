mod ffmpeg;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(ffmpeg::FfmpegState::default())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            ffmpeg::locate_ffmpeg,
            ffmpeg::check_file_exists,
            ffmpeg::open_in_folder,
            ffmpeg::download_ffmpeg,
            ffmpeg::probe_media,
            ffmpeg::run_ffmpeg,
            ffmpeg::cancel_ffmpeg
        ])
        .run(tauri::generate_context!())
        .expect("error while building tauri application");
}
