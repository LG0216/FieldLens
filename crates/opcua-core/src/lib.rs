use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::f64::consts::PI;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum NodeClass {
    Object,
    Variable,
    Method,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum StatusQuality {
    Good,
    Uncertain,
    Bad,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AddressNode {
    pub node_id: String,
    pub parent_id: Option<String>,
    pub display_name: String,
    pub browse_name: String,
    pub node_class: NodeClass,
    pub data_type: String,
    pub writable: bool,
    pub unit: String,
    pub description: String,
    pub value: f64,
    pub display_value: String,
    pub quality: StatusQuality,
    pub status_code: String,
    pub children: Vec<AddressNode>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NodeUpdate {
    pub node_id: String,
    pub display_name: String,
    pub data_type: String,
    pub value: f64,
    pub display_value: String,
    pub unit: String,
    pub quality: StatusQuality,
    pub status_code: String,
    pub timestamp_ms: u64,
}

/// Parse standard OPC-UA NodeId strings like `ns=2;s=Line1.SpindleRPM` or `i=85`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ParsedNodeId {
    pub namespace: u16,
    pub identifier_type: char,
    pub identifier: String,
}

pub fn parse_node_id(raw: &str) -> Option<ParsedNodeId> {
    let mut ns = 0u16;
    let mut id_part = raw.trim();
    if let Some((ns_part, rest)) = id_part.split_once(';') {
        if let Some(num) = ns_part.strip_prefix("ns=") {
            ns = num.parse::<u16>().ok()?;
            id_part = rest;
        }
    }
    let (ty, val) = id_part.split_once('=')?;
    let id_type = ty.chars().next()?;
    if !matches!(id_type, 'i' | 's' | 'g' | 'b') {
        return None;
    }
    Some(ParsedNodeId {
        namespace: ns,
        identifier_type: id_type,
        identifier: val.to_string(),
    })
}

/// Build an OPC-UA Binary Protocol `HEL` (Hello) handshake chunk for `opc.tcp://` endpoints.
pub fn build_opcua_hello_message(endpoint_url: &str) -> Vec<u8> {
    let url_bytes = endpoint_url.as_bytes();
    let msg_size = (8 + 20 + 4 + url_bytes.len()) as u32;
    let mut out = Vec::with_capacity(msg_size as usize);
    out.extend_from_slice(b"HELF"); // MessageType = HEL, ChunkType = F
    out.extend_from_slice(&msg_size.to_le_bytes());
    out.extend_from_slice(&0u32.to_le_bytes()); // ProtocolVersion = 0
    out.extend_from_slice(&65536u32.to_le_bytes()); // ReceiveBufferSize
    out.extend_from_slice(&65536u32.to_le_bytes()); // SendBufferSize
    out.extend_from_slice(&0u32.to_le_bytes()); // MaxMessageSize (0 = no limit)
    out.extend_from_slice(&0u32.to_le_bytes()); // MaxChunkCount (0 = no limit)
    out.extend_from_slice(&(url_bytes.len() as i32).to_le_bytes());
    out.extend_from_slice(url_bytes);
    out
}

/// Built-in zero-hardware OPC-UA Industrial Production Line simulator.
pub struct SimulatedOpcUaServer {
    pub tick: u64,
    pub overrides: HashMap<String, f64>,
    pub alarm_active: bool,
    pub cycle_running: bool,
}

impl Default for SimulatedOpcUaServer {
    fn default() -> Self {
        let mut overrides = HashMap::new();
        overrides.insert("ns=2;s=Line1.Oven.Setpoint".into(), 185.0);
        overrides.insert("ns=2;s=Line1.CNC.TargetRPM".into(), 3200.0);
        Self {
            tick: 0,
            overrides,
            alarm_active: false,
            cycle_running: true,
        }
    }
}

impl SimulatedOpcUaServer {
    pub fn write_variable(&mut self, node_id: &str, value: f64) -> Result<String, String> {
        self.overrides.insert(node_id.to_string(), value);
        Ok(format!("Wrote {} = {:.2} (StatusCode: Good)", node_id, value))
    }

    pub fn call_method(&mut self, node_id: &str) -> Result<String, String> {
        match node_id {
            "ns=2;s=Line1.Methods.ResetAlarm" => {
                self.alarm_active = false;
                Ok("Method ResetAlarm() succeeded — Active alarms cleared (0x00000000 Good)".into())
            }
            "ns=2;s=Line1.Methods.ToggleCycle" => {
                self.cycle_running = !self.cycle_running;
                Ok(format!(
                    "Method ToggleCycle() succeeded — Production cycle is now {}",
                    if self.cycle_running { "RUNNING" } else { "PAUSED" }
                ))
            }
            _ => Err(format!("Method '{}' not found in simulated address space", node_id)),
        }
    }

    pub fn step_values(&mut self, timestamp_ms: u64) -> Vec<NodeUpdate> {
        self.tick = self.tick.wrapping_add(1);
        let t = self.tick as f64 * 0.08;
        let run_mult = if self.cycle_running { 1.0 } else { 0.15 };

        let oven_sp = *self
            .overrides
            .get("ns=2;s=Line1.Oven.Setpoint")
            .unwrap_or(&185.0);
        let target_rpm = *self
            .overrides
            .get("ns=2;s=Line1.CNC.TargetRPM")
            .unwrap_or(&3200.0);

        let spindle_rpm = (target_rpm * run_mult) + 85.0 * (t * 0.6).sin() + 18.0 * (t * 3.2).cos();
        let spindle_load = 48.0 * run_mult + 14.0 * (t * 0.9 + PI / 3.0).sin();
        let oven_temp = oven_sp + 4.2 * (t * 0.35).sin() + 0.6 * (t * 2.1).cos();
        let power_kw = 18.5 * run_mult + 3.4 * (t * 0.5).cos() + 0.5 * (t * 2.7).sin();

        if self.tick % 180 == 0 {
            self.alarm_active = true;
        }

        vec![
            make_update(
                "ns=2;s=Line1.CNC.SpindleRPM",
                "SpindleRPM",
                "Double",
                spindle_rpm,
                "rpm",
                StatusQuality::Good,
                timestamp_ms,
            ),
            make_update(
                "ns=2;s=Line1.CNC.SpindleLoad",
                "SpindleLoad",
                "Double",
                spindle_load,
                "%",
                StatusQuality::Good,
                timestamp_ms,
            ),
            make_update(
                "ns=2;s=Line1.CNC.TargetRPM",
                "TargetRPM",
                "Double",
                target_rpm,
                "rpm",
                StatusQuality::Good,
                timestamp_ms,
            ),
            make_update(
                "ns=2;s=Line1.Oven.Temperature",
                "Temperature",
                "Double",
                oven_temp,
                "°C",
                if oven_temp > oven_sp + 3.8 {
                    StatusQuality::Uncertain
                } else {
                    StatusQuality::Good
                },
                timestamp_ms,
            ),
            make_update(
                "ns=2;s=Line1.Oven.Setpoint",
                "Setpoint",
                "Double",
                oven_sp,
                "°C",
                StatusQuality::Good,
                timestamp_ms,
            ),
            make_update(
                "ns=2;s=Line1.Energy.ActivePower",
                "ActivePower",
                "Double",
                power_kw,
                "kW",
                StatusQuality::Good,
                timestamp_ms,
            ),
        ]
    }

    pub fn address_space(&self) -> Vec<AddressNode> {
        let oven_sp = *self
            .overrides
            .get("ns=2;s=Line1.Oven.Setpoint")
            .unwrap_or(&185.0);
        let target_rpm = *self
            .overrides
            .get("ns=2;s=Line1.CNC.TargetRPM")
            .unwrap_or(&3200.0);

        vec![AddressNode {
            node_id: "i=85".into(),
            parent_id: None,
            display_name: "Objects".into(),
            browse_name: "0:Objects".into(),
            node_class: NodeClass::Object,
            data_type: "FolderType".into(),
            writable: false,
            unit: "".into(),
            description: "Standard OPC-UA Objects root folder".into(),
            value: 0.0,
            display_value: "-".into(),
            quality: StatusQuality::Good,
            status_code: "0x00000000 Good".into(),
            children: vec![AddressNode {
                node_id: "ns=2;s=Line1".into(),
                parent_id: Some("i=85".into()),
                display_name: "FactoryLine1".into(),
                browse_name: "2:FactoryLine1".into(),
                node_class: NodeClass::Object,
                data_type: "BaseObjectType".into(),
                writable: false,
                unit: "".into(),
                description: "Automated Assembly & Thermal Line #1".into(),
                value: 0.0,
                display_value: "-".into(),
                quality: StatusQuality::Good,
                status_code: "0x00000000 Good".into(),
                children: vec![
                    folder_node(
                        "ns=2;s=Line1.CNC",
                        "ns=2;s=Line1",
                        "CNC_Spindle",
                        "5-Axis CNC Machining Center",
                        vec![
                            var_node("ns=2;s=Line1.CNC.SpindleRPM", "ns=2;s=Line1.CNC", "SpindleRPM", "Double", false, "rpm", 3200.0, "Actual spindle rotational speed"),
                            var_node("ns=2;s=Line1.CNC.SpindleLoad", "ns=2;s=Line1.CNC", "SpindleLoad", "Double", false, "%", 48.0, "Current torque load percentage"),
                            var_node("ns=2;s=Line1.CNC.TargetRPM", "ns=2;s=Line1.CNC", "TargetRPM", "Double", true, "rpm", target_rpm, "Writable target RPM setpoint"),
                        ],
                    ),
                    folder_node(
                        "ns=2;s=Line1.Oven",
                        "ns=2;s=Line1",
                        "ThermalOven",
                        "Reflow Curing Oven Zone A",
                        vec![
                            var_node("ns=2;s=Line1.Oven.Temperature", "ns=2;s=Line1.Oven", "Temperature", "Double", false, "°C", oven_sp, "Live chamber thermocouple reading"),
                            var_node("ns=2;s=Line1.Oven.Setpoint", "ns=2;s=Line1.Oven", "Setpoint", "Double", true, "°C", oven_sp, "Writable PID temperature setpoint"),
                        ],
                    ),
                    folder_node(
                        "ns=2;s=Line1.Energy",
                        "ns=2;s=Line1",
                        "EnergyMeter",
                        "3-Phase Smart Power Analyzer",
                        vec![
                            var_node("ns=2;s=Line1.Energy.ActivePower", "ns=2;s=Line1.Energy", "ActivePower", "Double", false, "kW", 18.5, "Total instantaneous active power"),
                        ],
                    ),
                    folder_node(
                        "ns=2;s=Line1.Methods",
                        "ns=2;s=Line1",
                        "ControlMethods",
                        "Callable OPC-UA RPC Methods",
                        vec![
                            method_node("ns=2;s=Line1.Methods.ResetAlarm", "ns=2;s=Line1.Methods", "ResetAlarm", "Clear latched line alarms"),
                            method_node("ns=2;s=Line1.Methods.ToggleCycle", "ns=2;s=Line1.Methods", "ToggleCycle", "Pause or resume production line cycle"),
                        ],
                    ),
                ],
            }],
        }]
    }
}

fn make_update(
    node_id: &str,
    display_name: &str,
    data_type: &str,
    value: f64,
    unit: &str,
    quality: StatusQuality,
    timestamp_ms: u64,
) -> NodeUpdate {
    NodeUpdate {
        node_id: node_id.into(),
        display_name: display_name.into(),
        data_type: data_type.into(),
        value,
        display_value: if unit.is_empty() {
            format!("{:.2}", value)
        } else {
            format!("{:.2} {}", value, unit)
        },
        unit: unit.into(),
        quality,
        status_code: match quality {
            StatusQuality::Good => "0x00000000 Good".into(),
            StatusQuality::Uncertain => "0x40000000 Uncertain".into(),
            StatusQuality::Bad => "0x80000000 Bad".into(),
        },
        timestamp_ms,
    }
}

fn folder_node(
    id: &str,
    parent: &str,
    name: &str,
    desc: &str,
    children: Vec<AddressNode>,
) -> AddressNode {
    AddressNode {
        node_id: id.into(),
        parent_id: Some(parent.into()),
        display_name: name.into(),
        browse_name: format!("2:{}", name),
        node_class: NodeClass::Object,
        data_type: "BaseObjectType".into(),
        writable: false,
        unit: "".into(),
        description: desc.into(),
        value: 0.0,
        display_value: "-".into(),
        quality: StatusQuality::Good,
        status_code: "0x00000000 Good".into(),
        children,
    }
}

fn var_node(
    id: &str,
    parent: &str,
    name: &str,
    dtype: &str,
    writable: bool,
    unit: &str,
    val: f64,
    desc: &str,
) -> AddressNode {
    AddressNode {
        node_id: id.into(),
        parent_id: Some(parent.into()),
        display_name: name.into(),
        browse_name: format!("2:{}", name),
        node_class: NodeClass::Variable,
        data_type: dtype.into(),
        writable,
        unit: unit.into(),
        description: desc.into(),
        value: val,
        display_value: format!("{:.2} {}", val, unit).trim().to_string(),
        quality: StatusQuality::Good,
        status_code: "0x00000000 Good".into(),
        children: vec![],
    }
}

fn method_node(id: &str, parent: &str, name: &str, desc: &str) -> AddressNode {
    AddressNode {
        node_id: id.into(),
        parent_id: Some(parent.into()),
        display_name: name.into(),
        browse_name: format!("2:{}", name),
        node_class: NodeClass::Method,
        data_type: "Method".into(),
        writable: false,
        unit: "".into(),
        description: desc.into(),
        value: 0.0,
        display_value: "Callable()".into(),
        quality: StatusQuality::Good,
        status_code: "0x00000000 Good".into(),
        children: vec![],
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_standard_opcua_node_ids() {
        let p = parse_node_id("ns=2;s=Line1.CNC.SpindleRPM").unwrap();
        assert_eq!(p.namespace, 2);
        assert_eq!(p.identifier_type, 's');
        assert_eq!(p.identifier, "Line1.CNC.SpindleRPM");

        let root = parse_node_id("i=85").unwrap();
        assert_eq!(root.namespace, 0);
        assert_eq!(root.identifier_type, 'i');
        assert_eq!(root.identifier, "85");
    }

    #[test]
    fn builds_valid_opcua_hello_packet() {
        let pkt = build_opcua_hello_message("opc.tcp://localhost:4840");
        assert_eq!(&pkt[0..4], b"HELF");
        let len = u32::from_le_bytes([pkt[4], pkt[5], pkt[6], pkt[7]]) as usize;
        assert_eq!(len, pkt.len());
    }

    #[test]
    fn simulator_supports_write_and_method_call() {
        let mut sim = SimulatedOpcUaServer::default();
        assert!(sim.write_variable("ns=2;s=Line1.Oven.Setpoint", 210.0).is_ok());
        assert!(sim.call_method("ns=2;s=Line1.Methods.ResetAlarm").is_ok());
        let updates = sim.step_values(1000);
        let sp = updates.iter().find(|u| u.node_id == "ns=2;s=Line1.Oven.Setpoint").unwrap();
        assert!((sp.value - 210.0).abs() < 1e-6);
    }
}
