use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs::File;
use std::io::{BufRead, BufReader, Read};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter, Manager, State};

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x08000000;

pub struct FfmpegState {
    pub active_jobs: Mutex<HashMap<String, Child>>,
}

impl Default for FfmpegState {
    fn default() -> Self {
        Self {
            active_jobs: Mutex::new(HashMap::new()),
        }
    }
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct FfmpegPaths {
    pub ffmpeg: Option<String>,
    pub ffprobe: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct MediaStreamInfo {
    pub index: u32,
    pub codec_type: String,
    pub codec_name: String,
    pub width: Option<u32>,
    pub height: Option<u32>,
    pub fps: Option<String>,
    pub sample_rate: Option<String>,
    pub channels: Option<u32>,
    pub language: Option<String>,
    pub title: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct MediaInfo {
    pub path: String,
    pub format_name: String,
    pub duration_secs: f64,
    pub size_bytes: u64,
    pub bit_rate: Option<String>,
    pub streams: Vec<MediaStreamInfo>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct ProgressPayload {
    pub job_id: String,
    pub percent: f64,
    pub time_secs: f64,
    pub speed: String,
    pub status: String,
}

fn find_binary(name: &str, app: &AppHandle) -> Option<String> {
    let exe_name = if cfg!(target_os = "windows") {
        format!("{}.exe", name)
    } else {
        name.to_string()
    };

    if let Ok(data_dir) = app.path().app_local_data_dir() {
        let candidate = data_dir.join("bin").join(&exe_name);
        if candidate.exists() {
            return Some(candidate.to_string_lossy().to_string());
        }
    }

    #[cfg(target_os = "windows")]
    {
        let c_ffmpeg = PathBuf::from(r"C:\ffmpeg\bin").join(&exe_name);
        if c_ffmpeg.exists() {
            return Some(c_ffmpeg.to_string_lossy().to_string());
        }
    }

    if let Ok(path_var) = std::env::var("PATH") {
        for dir in std::env::split_paths(&path_var) {
            let candidate = dir.join(&exe_name);
            if candidate.exists() {
                return Some(candidate.to_string_lossy().to_string());
            }
        }
    }

    None
}

#[tauri::command]
pub fn locate_ffmpeg(app: AppHandle) -> FfmpegPaths {
    FfmpegPaths {
        ffmpeg: find_binary("ffmpeg", &app),
        ffprobe: find_binary("ffprobe", &app),
    }
}

#[tauri::command]
pub fn check_file_exists(path: String) -> bool {
    Path::new(&path).exists()
}

#[tauri::command]
pub fn open_in_folder(path: String) -> Result<(), String> {
    let target = Path::new(&path);
    if !target.exists() {
        return Err("File no longer exists on disk.".to_string());
    }

    #[cfg(target_os = "windows")]
    {
        Command::new("explorer")
            .args(["/select,", &path])
            .spawn()
            .map_err(|e| format!("Could not open folder: {}", e))?;
    }

    Ok(())
}

#[tauri::command]
pub async fn download_ffmpeg(app: AppHandle) -> Result<FfmpegPaths, String> {
    let data_dir = app
        .path()
        .app_local_data_dir()
        .map_err(|e| format!("Could not resolve app data folder: {}", e))?;
    let bin_dir = data_dir.join("bin");
    std::fs::create_dir_all(&bin_dir)
        .map_err(|e| format!("Could not create bin folder: {}", e))?;

    let zip_path = bin_dir.join("ffmpeg-essentials.zip");
    let url = "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip";

    let resp = reqwest::get(url)
        .await
        .map_err(|e| format!("Download failed: {}", e))?;
    if !resp.status().is_success() {
        return Err(format!("Download failed with HTTP {}", resp.status()));
    }

    let bytes = resp
        .bytes()
        .await
        .map_err(|e| format!("Failed reading download stream: {}", e))?;
    std::fs::write(&zip_path, &bytes)
        .map_err(|e| format!("Failed saving archive: {}", e))?;

    let file = File::open(&zip_path).map_err(|e| format!("Failed opening archive: {}", e))?;
    let mut archive =
        zip::ZipArchive::new(file).map_err(|e| format!("Invalid zip archive: {}", e))?;

    for i in 0..archive.len() {
        let mut entry = archive
            .by_index(i)
            .map_err(|e| format!("Zip read error: {}", e))?;
        let name = entry.name().to_string();
        if name.ends_with("/bin/ffmpeg.exe") || name.ends_with("/bin/ffprobe.exe") {
            let file_name = Path::new(&name)
                .file_name()
                .ok_or_else(|| "Invalid binary name".to_string())?;
            let out_path = bin_dir.join(file_name);
            let mut out_file = File::create(&out_path)
                .map_err(|e| format!("Failed creating binary: {}", e))?;
            std::io::copy(&mut entry, &mut out_file)
                .map_err(|e| format!("Failed extracting binary: {}", e))?;
        }
    }

    let _ = std::fs::remove_file(&zip_path);
    Ok(locate_ffmpeg(app))
}

#[tauri::command]
pub fn probe_media(app: AppHandle, path: String) -> Result<MediaInfo, String> {
    if !Path::new(&path).exists() {
        return Err("File not found on disk.".to_string());
    }

    let ffprobe = find_binary("ffprobe", &app)
        .ok_or_else(|| "ffprobe.exe not found on system. Please install FFmpeg.".to_string())?;

    let mut cmd = Command::new(ffprobe);
    cmd.args([
        "-v",
        "quiet",
        "-print_format",
        "json",
        "-show_format",
        "-show_streams",
        &path,
    ]);

    #[cfg(target_os = "windows")]
    cmd.creation_flags(CREATE_NO_WINDOW);

    let output = cmd
        .output()
        .map_err(|e| format!("Failed to run ffprobe: {}", e))?;

    if !output.status.success() {
        return Err("ffprobe failed to inspect the selected file.".to_string());
    }

    let json: serde_json::Value = serde_json::from_slice(&output.stdout)
        .map_err(|e| format!("Failed to parse ffprobe output: {}", e))?;

    let format = &json["format"];
    let duration_secs = format["duration"]
        .as_str()
        .and_then(|s| s.parse::<f64>().ok())
        .unwrap_or(0.0);
    let size_bytes = format["size"]
        .as_str()
        .and_then(|s| s.parse::<u64>().ok())
        .unwrap_or(0);
    let format_name = format["format_name"]
        .as_str()
        .unwrap_or("unknown")
        .to_string();
    let bit_rate = format["bit_rate"].as_str().map(|s| s.to_string());

    let mut streams = Vec::new();
    if let Some(arr) = json["streams"].as_array() {
        for s in arr {
            let tags = &s["tags"];
            streams.push(MediaStreamInfo {
                index: s["index"].as_u64().unwrap_or(0) as u32,
                codec_type: s["codec_type"].as_str().unwrap_or("unknown").to_string(),
                codec_name: s["codec_name"].as_str().unwrap_or("unknown").to_string(),
                width: s["width"].as_u64().map(|v| v as u32),
                height: s["height"].as_u64().map(|v| v as u32),
                fps: s["r_frame_rate"].as_str().map(|v| v.to_string()),
                sample_rate: s["sample_rate"].as_str().map(|v| v.to_string()),
                channels: s["channels"].as_u64().map(|v| v as u32),
                language: tags["language"].as_str().map(|v| v.to_string()),
                title: tags["title"].as_str().map(|v| v.to_string()),
            });
        }
    }

    Ok(MediaInfo {
        path,
        format_name,
        duration_secs,
        size_bytes,
        bit_rate,
        streams,
    })
}

#[tauri::command]
pub async fn run_ffmpeg(
    app: AppHandle,
    state: State<'_, FfmpegState>,
    job_id: String,
    args: Vec<String>,
    duration_secs: f64,
) -> Result<(), String> {
    let ffmpeg = find_binary("ffmpeg", &app)
        .ok_or_else(|| "ffmpeg.exe not found on system. Please install FFmpeg.".to_string())?;

    let mut full_args = vec![
        "-y".to_string(),
        "-progress".to_string(),
        "pipe:1".to_string(),
        "-nostats".to_string(),
    ];
    full_args.extend(args);

    let mut cmd = Command::new(ffmpeg);
    cmd.args(&full_args)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

    #[cfg(target_os = "windows")]
    cmd.creation_flags(CREATE_NO_WINDOW);

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Failed to start ffmpeg: {}", e))?;

    let stdout = child
        .stdout
        .take()
        .ok_or_else(|| "Failed to capture ffmpeg stdout".to_string())?;
    let stderr = child.stderr.take();

    let stderr_tail = Arc::new(Mutex::new(Vec::<String>::new()));
    let stderr_tail_clone = Arc::clone(&stderr_tail);
    let stderr_handle = std::thread::spawn(move || {
        if let Some(mut err_stream) = stderr {
            let mut buf = String::new();
            let _ = err_stream.read_to_string(&mut buf);
            if let Ok(mut lines) = stderr_tail_clone.lock() {
                for line in buf.lines().rev().take(6) {
                    let trimmed = line.trim();
                    if !trimmed.is_empty() {
                        lines.push(trimmed.to_string());
                    }
                }
                lines.reverse();
            }
        }
    });

    {
        let mut jobs = state
            .active_jobs
            .lock()
            .map_err(|_| "Failed to lock active jobs".to_string())?;
        jobs.insert(job_id.clone(), child);
    }

    let reader = BufReader::new(stdout);
    let mut current_time_secs = 0.0_f64;
    let mut current_speed = String::new();

    for line in reader.lines().map_while(Result::ok) {
        if let Some(val) = line.strip_prefix("out_time_us=") {
            if let Ok(us) = val.trim().parse::<f64>() {
                current_time_secs = us / 1_000_000.0;
            }
        } else if let Some(val) = line.strip_prefix("speed=") {
            current_speed = val.trim().to_string();
        } else if line.starts_with("progress=") {
            let status = line.strip_prefix("progress=").unwrap_or("continue").trim();
            let percent = if duration_secs > 0.0 {
                ((current_time_secs / duration_secs) * 100.0).clamp(0.0, 100.0)
            } else {
                0.0
            };

            let _ = app.emit(
                "ffmpeg-progress",
                ProgressPayload {
                    job_id: job_id.clone(),
                    percent: if status == "end" { 100.0 } else { percent },
                    time_secs: current_time_secs,
                    speed: current_speed.clone(),
                    status: status.to_string(),
                },
            );
        }
    }

    let exit_status = {
        let mut jobs = state
            .active_jobs
            .lock()
            .map_err(|_| "Failed to lock active jobs".to_string())?;
        if let Some(mut child) = jobs.remove(&job_id) {
            child
                .wait()
                .map_err(|e| format!("Failed waiting for ffmpeg: {}", e))?
        } else {
            return Err("Job was cancelled.".to_string());
        }
    };

    let _ = stderr_handle.join();

    if exit_status.success() {
        Ok(())
    } else {
        let reason = stderr_tail
            .lock()
            .ok()
            .and_then(|lines| lines.last().cloned())
            .unwrap_or_else(|| format!("FFmpeg exited with status: {}", exit_status));
        Err(reason)
    }
}

#[tauri::command]
pub fn cancel_ffmpeg(state: State<'_, FfmpegState>, job_id: String) -> Result<(), String> {
    let mut jobs = state
        .active_jobs
        .lock()
        .map_err(|_| "Failed to lock active jobs".to_string())?;
    if let Some(mut child) = jobs.remove(&job_id) {
        let _ = child.kill();
    }
    Ok(())
}
