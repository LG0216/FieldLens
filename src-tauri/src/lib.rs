use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use bacnet_core::{
    build_bacnet_whois_packet, parse_bacnet_iam_packet, DiscoveredBacnetDevice,
    SimulatedBacnetBuilding,
};
use opcua_core::{build_opcua_hello_message, AddressNode, NodeUpdate, SimulatedOpcUaServer};
use s7_core::SimulatedS7Plc;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, State};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpStream, UdpSocket};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum FieldProtocol {
    OpcUa,
    BacnetIp,
    SiemensS7,
}

#[derive(Debug, Clone, Serialize)]
pub struct TickPayload {
    pub protocol: FieldProtocol,
    pub updates: Vec<NodeUpdate>,
}

pub struct FieldState {
    pub running: Arc<AtomicBool>,
    pub active_protocol: Arc<Mutex<FieldProtocol>>,
    pub opcua_sim: Arc<Mutex<SimulatedOpcUaServer>>,
    pub bacnet_sim: Arc<Mutex<SimulatedBacnetBuilding>>,
    pub s7_sim: Arc<Mutex<SimulatedS7Plc>>,
}

impl Default for FieldState {
    fn default() -> Self {
        Self {
            running: Arc::new(AtomicBool::new(false)),
            active_protocol: Arc::new(Mutex::new(FieldProtocol::OpcUa)),
            opcua_sim: Arc::new(Mutex::new(SimulatedOpcUaServer::default())),
            bacnet_sim: Arc::new(Mutex::new(SimulatedBacnetBuilding::default())),
            s7_sim: Arc::new(Mutex::new(SimulatedS7Plc::default())),
        }
    }
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}

#[tauri::command]
fn get_address_space(
    state: State<'_, FieldState>,
    protocol: FieldProtocol,
) -> Result<Vec<AddressNode>, String> {
    match protocol {
        FieldProtocol::OpcUa => state
            .opcua_sim
            .lock()
            .map(|s| s.address_space())
            .map_err(|_| "Lock error".into()),
        FieldProtocol::BacnetIp => state
            .bacnet_sim
            .lock()
            .map(|s| s.address_space())
            .map_err(|_| "Lock error".into()),
        FieldProtocol::SiemensS7 => state
            .s7_sim
            .lock()
            .map(|s| s.address_space())
            .map_err(|_| "Lock error".into()),
    }
}

#[tauri::command]
fn write_node_value(
    state: State<'_, FieldState>,
    protocol: FieldProtocol,
    node_id: String,
    value: f64,
) -> Result<String, String> {
    match protocol {
        FieldProtocol::OpcUa => state
            .opcua_sim
            .lock()
            .map_err(|_| "Lock error".to_string())?
            .write_variable(&node_id, value),
        FieldProtocol::BacnetIp => state
            .bacnet_sim
            .lock()
            .map_err(|_| "Lock error".to_string())?
            .write_property(&node_id, value),
        FieldProtocol::SiemensS7 => state
            .s7_sim
            .lock()
            .map_err(|_| "Lock error".to_string())?
            .write_tag(&node_id, value),
    }
}

#[tauri::command]
fn call_node_method(state: State<'_, FieldState>, node_id: String) -> Result<String, String> {
    state
        .opcua_sim
        .lock()
        .map_err(|_| "Lock error".to_string())?
        .call_method(&node_id)
}

#[tauri::command]
async fn scan_bacnet_devices(
    broadcast_addr: String,
    timeout_ms: u64,
) -> Result<Vec<DiscoveredBacnetDevice>, String> {
    let sock = UdpSocket::bind("0.0.0.0:0")
        .await
        .map_err(|e| format!("UDP bind failed: {}", e))?;
    let _ = sock.set_broadcast(true);
    let pkt = build_bacnet_whois_packet();
    let target = if broadcast_addr.contains(':') {
        broadcast_addr
    } else {
        format!("{}:47808", broadcast_addr)
    };
    sock.send_to(&pkt, &target)
        .await
        .map_err(|e| format!("Who-Is send failed ({}): {}", target, e))?;

    let mut found = Vec::new();
    let deadline = tokio::time::Instant::now() + Duration::from_millis(timeout_ms.clamp(200, 3000));
    let mut buf = [0u8; 512];
    while tokio::time::Instant::now() < deadline {
        let rem = deadline.saturating_duration_since(tokio::time::Instant::now());
        match tokio::time::timeout(rem, sock.recv_from(&mut buf)).await {
            Ok(Ok((n, addr))) => {
                if let Some(dev) = parse_bacnet_iam_packet(&buf[..n], &addr.to_string()) {
                    if !found.iter().any(|d: &DiscoveredBacnetDevice| d.device_id == dev.device_id) {
                        found.push(dev);
                    }
                }
            }
            _ => break,
        }
    }
    Ok(found)
}

#[tauri::command]
async fn probe_endpoint(protocol: FieldProtocol, endpoint: String) -> Result<String, String> {
    match protocol {
        FieldProtocol::OpcUa => {
            let host_port = endpoint
                .trim_start_matches("opc.tcp://")
                .split('/')
                .next()
                .unwrap_or("127.0.0.1:4840");
            let mut stream = tokio::time::timeout(
                Duration::from_secs(3),
                TcpStream::connect(host_port),
            )
            .await
            .map_err(|_| format!("OPC-UA TCP connect timeout: {}", host_port))?
            .map_err(|e| format!("OPC-UA TCP connect failed ({}): {}", host_port, e))?;

            let hel = build_opcua_hello_message(&endpoint);
            stream
                .write_all(&hel)
                .await
                .map_err(|e| format!("Failed sending OPC-UA HEL: {}", e))?;
            let mut buf = [0u8; 64];
            let n = tokio::time::timeout(Duration::from_secs(2), stream.read(&mut buf))
                .await
                .map_err(|_| "Timed out waiting for OPC-UA ACK".to_string())?
                .map_err(|e| format!("Read error: {}", e))?;
            let header = String::from_utf8_lossy(&buf[..n.min(4)]);
            Ok(format!("OPC-UA handshake succeeded ({} bytes, reply: {})", n, header))
        }
        FieldProtocol::BacnetIp => {
            let sock = UdpSocket::bind("0.0.0.0:0")
                .await
                .map_err(|e| format!("UDP bind failed: {}", e))?;
            let _ = sock.set_broadcast(true);
            let pkt = build_bacnet_whois_packet();
            let target = if endpoint.contains(':') {
                endpoint.clone()
            } else {
                format!("{}:47808", endpoint)
            };
            sock.send_to(&pkt, &target)
                .await
                .map_err(|e| format!("BACnet Who-Is send failed ({}): {}", target, e))?;
            Ok(format!("Sent BACnet/IP Who-Is ({}B) to {}", pkt.len(), target))
        }
        FieldProtocol::SiemensS7 => {
            let target = if endpoint.contains(':') {
                endpoint.clone()
            } else {
                format!("{}:102", endpoint)
            };
            tokio::time::timeout(Duration::from_secs(3), TcpStream::connect(&target))
                .await
                .map_err(|_| format!("S7 ISO-on-TCP timeout: {}", target))?
                .map_err(|e| format!("S7 connect failed ({}): {}", target, e))?;
            Ok(format!("Connected to Siemens S7 ISO-on-TCP endpoint {}", target))
        }
    }
}

#[tauri::command]
fn disconnect_session(state: State<'_, FieldState>) -> Result<(), String> {
    state.running.store(false, Ordering::SeqCst);
    Ok(())
}

#[tauri::command]
async fn connect_session(
    app: AppHandle,
    state: State<'_, FieldState>,
    protocol: FieldProtocol,
    endpoint: String,
    simulator: bool,
) -> Result<String, String> {
    state.running.store(false, Ordering::SeqCst);
    tokio::time::sleep(Duration::from_millis(60)).await;

    let status_msg = if simulator {
        format!("Connected to Built-in {:?} Simulator", protocol)
    } else {
        probe_endpoint(protocol, endpoint).await?
    };

    if let Ok(mut p) = state.active_protocol.lock() {
        *p = protocol;
    }
    state.running.store(true, Ordering::SeqCst);

    let running = state.running.clone();
    let opcua_sim = state.opcua_sim.clone();
    let bacnet_sim = state.bacnet_sim.clone();
    let s7_sim = state.s7_sim.clone();

    tokio::spawn(async move {
        let mut interval = tokio::time::interval(Duration::from_millis(120));
        while running.load(Ordering::Relaxed) {
            interval.tick().await;
            let ts = now_ms();
            let updates = match protocol {
                FieldProtocol::OpcUa => opcua_sim
                    .lock()
                    .map(|mut s| s.step_values(ts))
                    .unwrap_or_default(),
                FieldProtocol::BacnetIp => bacnet_sim
                    .lock()
                    .map(|mut s| s.step_values(ts))
                    .unwrap_or_default(),
                FieldProtocol::SiemensS7 => s7_sim
                    .lock()
                    .map(|mut s| s.step_values(ts))
                    .unwrap_or_default(),
            };
            let _ = app.emit("fieldlens://tick", &TickPayload { protocol, updates });
        }
    });

    Ok(status_msg)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(FieldState::default())
        .invoke_handler(tauri::generate_handler![
            get_address_space,
            connect_session,
            disconnect_session,
            write_node_value,
            call_node_method,
            probe_endpoint,
            scan_bacnet_devices,
        ])
        .run(tauri::generate_context!())
        .expect("error while running FieldLens");
}
