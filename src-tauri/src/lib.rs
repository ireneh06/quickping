// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
use std::path::PathBuf;
use std::process::{Child, Command};
use std::sync::Mutex;
use tauri::State;

struct ServerProcess(Mutex<Option<Child>>);

#[tauri::command]
fn start_server(server: State<ServerProcess>) -> Result<String, String> {
    let mut process = server.0.lock().map_err(|e| e.to_string())?;

    // check if server is already running
    let is_running = match process.as_mut() {
        Some(child) => child.try_wait().map_err(|e| e.to_string())?.is_none(),
        None => false,
    };

    if is_running {
        return Ok("Server is already running".to_string());
    }

    // Path
    let server_path = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../server");

    // Node.js-Server
    let child = Command::new("node")
        .arg("server.js")
        .current_dir(server_path)
        .spawn()
        .map_err(|e| format!("Failed to start server: {}", e))?;

    *process = Some(child);

    Ok("Server running".to_string())
}
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .manage(ServerProcess(Mutex::new(None)))
        .invoke_handler(tauri::generate_handler![start_server])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
