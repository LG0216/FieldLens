use opcua_core::{AddressNode, NodeClass, NodeUpdate, StatusQuality};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct S7Address {
    pub area: String, // "DB", "M", "I", "Q"
    pub db_number: u16,
    pub byte_offset: u32,
    pub bit_offset: Option<u8>,
    pub size_bytes: u8,
}

/// Parse Siemens S7 symbolic addresses like `DB1.DBD0`, `DB10.DBW4`, `M0.1`.
pub fn parse_s7_address(raw: &str) -> Option<S7Address> {
    let s = raw.trim().to_uppercase();
    if let Some(rest) = s.strip_prefix("DB") {
        let (db_str, field) = rest.split_once('.')?;
        let db_number = db_str.parse::<u16>().ok()?;
        if let Some(off) = field.strip_prefix("DBD") {
            return Some(S7Address {
                area: "DB".into(),
                db_number,
                byte_offset: off.parse().ok()?,
                bit_offset: None,
                size_bytes: 4,
            });
        } else if let Some(off) = field.strip_prefix("DBW") {
            return Some(S7Address {
                area: "DB".into(),
                db_number,
                byte_offset: off.parse().ok()?,
                bit_offset: None,
                size_bytes: 2,
            });
        } else if let Some(off) = field.strip_prefix("DBB") {
            return Some(S7Address {
                area: "DB".into(),
                db_number,
                byte_offset: off.parse().ok()?,
                bit_offset: None,
                size_bytes: 1,
            });
        }
    }
    None
}

pub struct SimulatedS7Plc {
    pub tick: u64,
    pub overrides: HashMap<String, f64>,
}

impl Default for SimulatedS7Plc {
    fn default() -> Self {
        let mut overrides = HashMap::new();
        overrides.insert("s7:DB1.DBD8".into(), 60.0); // Target Conveyor Speed
        Self { tick: 0, overrides }
    }
}

impl SimulatedS7Plc {
    pub fn write_tag(&mut self, node_id: &str, value: f64) -> Result<String, String> {
        self.overrides.insert(node_id.to_string(), value);
        Ok(format!("S7 Write {} = {:.2} (OK)", node_id, value))
    }

    pub fn step_values(&mut self, timestamp_ms: u64) -> Vec<NodeUpdate> {
        self.tick = self.tick.wrapping_add(1);
        let t = self.tick as f64 * 0.08;
        let target_speed = *self.overrides.get("s7:DB1.DBD8").unwrap_or(&60.0);

        let speed = target_speed + 2.4 * (t * 0.7).sin();
        let pressure_bar = 6.2 + 0.55 * (t * 0.4).cos();
        let parts_count = 1200.0 + (self.tick as f64 * 0.5);

        vec![
            s7_update("s7:DB1.DBD0", "DB1.DBD0 ConveyorSpeed", "Real", speed, "m/min", timestamp_ms),
            s7_update("s7:DB1.DBD4", "DB1.DBD4 AirPressure", "Real", pressure_bar, "bar", timestamp_ms),
            s7_update("s7:DB1.DBD8", "DB1.DBD8 SpeedSetpoint", "Real", target_speed, "m/min", timestamp_ms),
            s7_update("s7:DB1.DBW12", "DB1.DBW12 PartsCounter", "Int", parts_count, "pcs", timestamp_ms),
        ]
    }

    pub fn address_space(&self) -> Vec<AddressNode> {
        let target_speed = *self.overrides.get("s7:DB1.DBD8").unwrap_or(&60.0);
        vec![AddressNode {
            node_id: "s7:plc1".into(),
            parent_id: None,
            display_name: "Siemens S7-1500 (Rack 0 / Slot 1)".into(),
            browse_name: "S7-1500".into(),
            node_class: NodeClass::Object,
            data_type: "PLC".into(),
            writable: false,
            unit: "".into(),
            description: "Simulated S7-1500 Packaging Line PLC (ISO-on-TCP Port 102)".into(),
            value: 0.0,
            display_value: "RUN".into(),
            quality: StatusQuality::Good,
            status_code: "0x00000000 Good".into(),
            children: vec![AddressNode {
                node_id: "s7:DB1".into(),
                parent_id: Some("s7:plc1".into()),
                display_name: "DB1 · PackagingLine".into(),
                browse_name: "DB1".into(),
                node_class: NodeClass::Object,
                data_type: "DataBlock".into(),
                writable: false,
                unit: "".into(),
                description: "Global Data Block 1".into(),
                value: 0.0,
                display_value: "4 Tags".into(),
                quality: StatusQuality::Good,
                status_code: "0x00000000 Good".into(),
                children: vec![
                    s7_node("s7:DB1.DBD0", "s7:DB1", "DB1.DBD0 ConveyorSpeed", "Real", false, "m/min", 60.0, "Conveyor belt encoder speed"),
                    s7_node("s7:DB1.DBD4", "s7:DB1", "DB1.DBD4 AirPressure", "Real", false, "bar", 6.2, "Pneumatic manifold pressure"),
                    s7_node("s7:DB1.DBD8", "s7:DB1", "DB1.DBD8 SpeedSetpoint", "Real", true, "m/min", target_speed, "Writable conveyor target speed"),
                    s7_node("s7:DB1.DBW12", "s7:DB1", "DB1.DBW12 PartsCounter", "Int", false, "pcs", 1200.0, "Shift production counter"),
                ],
            }],
        }]
    }
}

fn s7_update(id: &str, name: &str, dtype: &str, val: f64, unit: &str, ts: u64) -> NodeUpdate {
    NodeUpdate {
        node_id: id.into(),
        display_name: name.into(),
        data_type: dtype.into(),
        value: val,
        display_value: format!("{:.2} {}", val, unit),
        unit: unit.into(),
        quality: StatusQuality::Good,
        status_code: "0x00000000 Good".into(),
        timestamp_ms: ts,
    }
}

fn s7_node(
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
        browse_name: name.into(),
        node_class: NodeClass::Variable,
        data_type: dtype.into(),
        writable,
        unit: unit.into(),
        description: desc.into(),
        value: val,
        display_value: format!("{:.2} {}", val, unit),
        quality: StatusQuality::Good,
        status_code: "0x00000000 Good".into(),
        children: vec![],
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_siemens_db_addresses() {
        let a = parse_s7_address("DB1.DBD4").unwrap();
        assert_eq!(a.db_number, 1);
        assert_eq!(a.byte_offset, 4);
        assert_eq!(a.size_bytes, 4);

        let b = parse_s7_address("DB10.DBW12").unwrap();
        assert_eq!(b.db_number, 10);
        assert_eq!(b.byte_offset, 12);
        assert_eq!(b.size_bytes, 2);
    }
}
