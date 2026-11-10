// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
use std::io::Write;
use std::net::{Ipv4Addr, UdpSocket};
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::thread;
use std::time::{Duration, Instant};
use tauri::{Manager, State};

struct RunningServer {
    child: Child,
    pairing_code: String,
}

struct ServerProcess(Mutex<Option<RunningServer>>);

#[tauri::command]
fn start_server(pairing_code: String, server: State<ServerProcess>) -> Result<String, String> {
    if !pairing_code.strip_prefix("QP-").is_some_and(|code| {
        code.len() == 16 && code.chars().all(|character| character.is_ascii_hexdigit())
    }) {
        return Err(
            "The pairing code is invalid. Start the server again to generate a new code."
                .to_string(),
        );
    }

    let mut process = server.0.lock().map_err(|e| e.to_string())?;

    let is_running = match process.as_mut() {
        Some(running_server) => running_server
            .child
            .try_wait()
            .map_err(|e| e.to_string())?
            .is_none(),
        None => false,
    };

    if is_running {
        let running_server = process.as_ref().expect("running server was checked above");
        if running_server.pairing_code != pairing_code {
            return Err("A server is already running with a different pairing code. Restart the app before hosting again.".to_string());
        }
        return Ok(detect_lan_ipv4().unwrap_or_else(|| "LAN IP unavailable".to_string()));
    }

    // Path
    let server_path = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../server");

    // Node.js-Server
    let mut child = Command::new("node")
        .arg("server.js")
        .env("QUICKPING_PAIRING_CODE", &pairing_code)
        .current_dir(server_path)
        .stdin(Stdio::piped())
        .spawn()
        .map_err(|e| format!("Failed to start server: {}", e))?;

    thread::sleep(Duration::from_millis(300));
    if let Some(status) = child.try_wait().map_err(|e| e.to_string())? {
        return Err(format!(
            "The server exited during startup ({status}). Port 8080 may already be in use."
        ));
    }

    *process = Some(RunningServer {
        child,
        pairing_code,
    });

    Ok(detect_lan_ipv4().unwrap_or_else(|| "LAN IP unavailable".to_string()))
}

#[tauri::command]
fn stop_server(server: State<ServerProcess>) -> Result<String, String> {
    let mut process = server.0.lock().map_err(|error| error.to_string())?;
    let Some(running_server) = process.as_mut() else {
        return Ok("Server is not running".to_string());
    };

    stop_child(&mut running_server.child);

    process.take();

    Ok("Server stopped".to_string())
}

fn stop_child(child: &mut Child) {
    let graceful_shutdown_sent = child
        .stdin
        .as_mut()
        .is_some_and(|stdin| stdin.write_all(b"stop\n").is_ok());

    if graceful_shutdown_sent {
        let deadline = Instant::now() + Duration::from_secs(2);
        while Instant::now() < deadline {
            if matches!(child.try_wait(), Ok(Some(_))) {
                return;
            }
            thread::sleep(Duration::from_millis(50));
        }
    }

    let _ = child.kill();
    let _ = child.wait();
}

fn detect_lan_ipv4() -> Option<String> {
    let socket = UdpSocket::bind("0.0.0.0:0").ok()?;
    socket.connect("8.8.8.8:80").ok()?;
    match socket.local_addr().ok()?.ip() {
        std::net::IpAddr::V4(address) if address != Ipv4Addr::UNSPECIFIED => {
            Some(address.to_string())
        }
        _ => None,
    }
}
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .manage(ServerProcess(Mutex::new(None)))
        .invoke_handler(tauri::generate_handler![start_server, stop_server])
        .build(tauri::generate_context!())
        .expect("error while running tauri application");

    app.run(|app_handle, event| {
        if let tauri::RunEvent::Exit = event {
            let server = app_handle.state::<ServerProcess>();
            if let Ok(mut process) = server.0.lock() {
                if let Some(mut running_server) = process.take() {
                    stop_child(&mut running_server.child);
                }
            }
        }
    });
}
