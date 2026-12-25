use opcua_core::{AddressNode, NodeClass, NodeUpdate, StatusQuality};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DiscoveredBacnetDevice {
    pub device_id: u32,
    pub ip_addr: String,
    pub max_apdu: u16,
    pub summary: String,
}

/// Build a standard BACnet/IP `Who-Is` broadcast discovery packet (UDP port 47808).
/// BVLC (0x81, 0x0B Original-Broadcast-NPDU) + NPDU (v1, global broadcast) + APDU (Unconfirmed Who-Is 0x08).
pub fn build_bacnet_whois_packet() -> Vec<u8> {
    vec![
        0x81, 0x0B, 0x00, 0x0C, // BVLC: Type=0x81, Func=Original-Broadcast-NPDU, Length=12
        0x01, 0x20, 0xFF, 0xFF, 0x00, 0xFF, // NPDU: Version=1, DNET=65535, DLEN=0, Hop=255
        0x10, 0x08, // APDU: Unconfirmed-Request (0x10), Service=Who-Is (0x08)
    ]
}

/// Parse BACnet/IP BVLC header length & function name.
pub fn parse_bvlc_summary(bytes: &[u8]) -> Option<String> {
    if bytes.len() < 4 || bytes[0] != 0x81 {
        return None;
    }
    let func = match bytes[1] {
        0x0A => "Original-Unicast-NPDU",
        0x0B => "Original-Broadcast-NPDU",
        0x04 => "Forwarded-NPDU",
        _ => "BVLC-Other",
    };
    let len = u16::from_be_bytes([bytes[2], bytes[3]]);
    Some(format!("BACnet/IP {} ({}B)", func, len))
}

/// Parse a BACnet/IP Unconfirmed `I-Am` packet and extract Device Object Instance ID.
pub fn parse_bacnet_iam_packet(bytes: &[u8], ip_addr: &str) -> Option<DiscoveredBacnetDevice> {
    if bytes.len() < 12 || bytes[0] != 0x81 {
        return None;
    }
    // Locate APDU Unconfirmed-Request (0x10) + I-Am Service (0x00)
    let pos = bytes.windows(2).position(|w| w == [0x10, 0x00])?;
    let apdu = &bytes[pos + 2..];
    // Tag 0xC4 = Application Tag 12 (BACnetObjectIdentifier), length 4 bytes
    if apdu.len() >= 5 && apdu[0] == 0xC4 {
        let obj_word = u32::from_be_bytes([apdu[1], apdu[2], apdu[3], apdu[4]]);
        let device_id = obj_word & 0x003F_FFFF;
        return Some(DiscoveredBacnetDevice {
            device_id,
            ip_addr: ip_addr.to_string(),
            max_apdu: 1476,
            summary: format!("BACnet Device #{} @ {}", device_id, ip_addr),
        });
    }
    None
}

/// Built-in zero-hardware Smart Building BACnet/IP simulator (AHU + Chiller).
pub struct SimulatedBacnetBuilding {
    pub tick: u64,
    pub overrides: HashMap<String, f64>,
}

impl Default for SimulatedBacnetBuilding {
    fn default() -> Self {
        let mut overrides = HashMap::new();
        overrides.insert("bacnet:1001/AO:1".into(), 22.5); // Zone Temp Setpoint
        overrides.insert("bacnet:1002/AO:1".into(), 7.0); // Chilled Water Setpoint
        Self { tick: 0, overrides }
    }
}

impl SimulatedBacnetBuilding {
    pub fn write_property(&mut self, node_id: &str, value: f64) -> Result<String, String> {
        self.overrides.insert(node_id.to_string(), value);
        Ok(format!("BACnet WriteProperty {} PresentValue = {:.2} (ACK)", node_id, value))
    }

    pub fn step_values(&mut self, timestamp_ms: u64) -> Vec<NodeUpdate> {
        self.tick = self.tick.wrapping_add(1);
        let t = self.tick as f64 * 0.07;

        let zone_sp = *self.overrides.get("bacnet:1001/AO:1").unwrap_or(&22.5);
        let chw_sp = *self.overrides.get("bacnet:1002/AO:1").unwrap_or(&7.0);

        let supply_temp = zone_sp - 4.5 + 1.2 * (t * 0.5).sin();
        let return_humidity = 51.0 + 6.5 * (t * 0.4).cos();
        let co2_ppm = 580.0 + 140.0 * (t * 0.3).sin() + 15.0 * (t * 2.3).cos();
        let chiller_temp = chw_sp + 0.6 * (t * 0.8).sin();

        vec![
            bac_update("bacnet:1001/AI:1", "AI:1 SupplyAirTemp", "Real", supply_temp, "°C", timestamp_ms),
            bac_update("bacnet:1001/AI:2", "AI:2 ReturnHumidity", "Real", return_humidity, "%RH", timestamp_ms),
            bac_update("bacnet:1001/AI:3", "AI:3 ZoneCO2", "Real", co2_ppm, "ppm", timestamp_ms),
            bac_update("bacnet:1001/AO:1", "AO:1 ZoneTempSetpoint", "Real", zone_sp, "°C", timestamp_ms),
            bac_update("bacnet:1002/AI:1", "AI:1 ChilledWaterOut", "Real", chiller_temp, "°C", timestamp_ms),
            bac_update("bacnet:1002/AO:1", "AO:1 ChillerSetpoint", "Real", chw_sp, "°C", timestamp_ms),
        ]
    }

    pub fn address_space(&self) -> Vec<AddressNode> {
        let zone_sp = *self.overrides.get("bacnet:1001/AO:1").unwrap_or(&22.5);
        let chw_sp = *self.overrides.get("bacnet:1002/AO:1").unwrap_or(&7.0);

        vec![AddressNode {
            node_id: "bacnet:network".into(),
            parent_id: None,
            display_name: "BACnet/IP Network (UDP 47808)".into(),
            browse_name: "BACnetIP".into(),
            node_class: NodeClass::Object,
            data_type: "Network".into(),
            writable: false,
            unit: "".into(),
            description: "Discovered BACnet/IP building automation controllers".into(),
            value: 0.0,
            display_value: "2 Devices".into(),
            quality: StatusQuality::Good,
            status_code: "0x00000000 Good".into(),
            children: vec![
                AddressNode {
                    node_id: "bacnet:1001".into(),
                    parent_id: Some("bacnet:network".into()),
                    display_name: "Device 1001 · AHU-01".into(),
                    browse_name: "AHU-01".into(),
                    node_class: NodeClass::Object,
                    data_type: "DeviceObject".into(),
                    writable: false,
                    unit: "".into(),
                    description: "Floor 3 Air Handling Unit Controller".into(),
                    value: 0.0,
                    display_value: "Online".into(),
                    quality: StatusQuality::Good,
                    status_code: "0x00000000 Good".into(),
                    children: vec![
                        bac_node("bacnet:1001/AI:1", "bacnet:1001", "AI:1 SupplyAirTemp", false, "°C", 18.0, "Supply duct temperature sensor"),
                        bac_node("bacnet:1001/AI:2", "bacnet:1001", "AI:2 ReturnHumidity", false, "%RH", 51.0, "Return air relative humidity"),
                        bac_node("bacnet:1001/AI:3", "bacnet:1001", "AI:3 ZoneCO2", false, "ppm", 580.0, "Conference zone CO2 concentration"),
                        bac_node("bacnet:1001/AO:1", "bacnet:1001", "AO:1 ZoneTempSetpoint", true, "°C", zone_sp, "Writable HVAC target temperature"),
                    ],
                },
                AddressNode {
                    node_id: "bacnet:1002".into(),
                    parent_id: Some("bacnet:network".into()),
                    display_name: "Device 1002 · Chiller-02".into(),
                    browse_name: "Chiller-02".into(),
                    node_class: NodeClass::Object,
                    data_type: "DeviceObject".into(),
                    writable: false,
                    unit: "".into(),
                    description: "Central Plant Centrifugal Chiller #2".into(),
                    value: 0.0,
                    display_value: "Online".into(),
                    quality: StatusQuality::Good,
                    status_code: "0x00000000 Good".into(),
                    children: vec![
                        bac_node("bacnet:1002/AI:1", "bacnet:1002", "AI:1 ChilledWaterOut", false, "°C", chw_sp, "Leaving chilled water temperature"),
                        bac_node("bacnet:1002/AO:1", "bacnet:1002", "AO:1 ChillerSetpoint", true, "°C", chw_sp, "Writable chilled water setpoint"),
                    ],
                },
            ],
        }]
    }
}

fn bac_update(
    id: &str,
    name: &str,
    dtype: &str,
    val: f64,
    unit: &str,
    ts: u64,
) -> NodeUpdate {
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

fn bac_node(
    id: &str,
    parent: &str,
    name: &str,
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
        data_type: "Real".into(),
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
    fn builds_and_parses_bacnet_whois() {
        let pkt = build_bacnet_whois_packet();
        assert_eq!(pkt.len(), 12);
        let summary = parse_bvlc_summary(&pkt).unwrap();
        assert!(summary.contains("Original-Broadcast-NPDU"));
    }

    #[test]
    fn parses_bacnet_iam_device_id() {
        // BVLC + NPDU + APDU(0x10 0x00 I-Am) + ObjectIdentifier(Device=1001 => type 8 << 22 | 1001 = 0x020003E9)
        let pkt = vec![
            0x81, 0x0B, 0x00, 0x11, 0x01, 0x20, 0xFF, 0xFF, 0x00, 0xFF,
            0x10, 0x00, 0xC4, 0x02, 0x00, 0x03, 0xE9,
        ];
        let dev = parse_bacnet_iam_packet(&pkt, "192.168.1.50:47808").unwrap();
        assert_eq!(dev.device_id, 1001);
        assert!(dev.summary.contains("1001"));
    }
}
