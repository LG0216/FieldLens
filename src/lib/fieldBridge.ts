import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { isTauriRuntime, useFieldStore } from "../store/useFieldStore";
import type {
  AddressNode,
  DiscoveredBacnetDevice,
  FieldProtocol,
  NodeUpdate,
  TickPayload,
} from "../types/field";

let browserTimer: number | null = null;
let browserTick = 0;
const browserOverrides: Record<string, number> = {
  "ns=2;s=Line1.Oven.Setpoint": 185.0,
  "ns=2;s=Line1.CNC.TargetRPM": 3200.0,
  "bacnet:1001/AO:1": 22.5,
  "bacnet:1002/AO:1": 7.0,
  "s7:DB1.DBD8": 60.0,
};

function makeBrowserTree(protocol: FieldProtocol): AddressNode[] {
  if (protocol === "bacnet_ip") {
    return [
      {
        node_id: "bacnet:network",
        parent_id: null,
        display_name: "BACnet/IP Network (UDP 47808)",
        browse_name: "BACnetIP",
        node_class: "object",
        data_type: "Network",
        writable: false,
        unit: "",
        description: "Discovered BACnet/IP building controllers",
        value: 0,
        display_value: "2 Devices",
        quality: "good",
        status_code: "0x00000000 Good",
        children: [
          {
            node_id: "bacnet:1001",
            parent_id: "bacnet:network",
            display_name: "Device 1001 · AHU-01",
            browse_name: "AHU-01",
            node_class: "object",
            data_type: "DeviceObject",
            writable: false,
            unit: "",
            description: "Air Handling Unit #1",
            value: 0,
            display_value: "Online",
            quality: "good",
            status_code: "0x00000000 Good",
            children: [
              mkVar("bacnet:1001/AI:1", "bacnet:1001", "AI:1 SupplyAirTemp", "Real", false, "°C", 18.0, "Supply duct temp"),
              mkVar("bacnet:1001/AI:2", "bacnet:1001", "AI:2 ReturnHumidity", "Real", false, "%RH", 51.0, "Return humidity"),
              mkVar("bacnet:1001/AI:3", "bacnet:1001", "AI:3 ZoneCO2", "Real", false, "ppm", 580.0, "Zone CO2 ppm"),
              mkVar("bacnet:1001/AO:1", "bacnet:1001", "AO:1 ZoneTempSetpoint", "Real", true, "°C", browserOverrides["bacnet:1001/AO:1"], "Writable HVAC setpoint"),
            ],
          },
          {
            node_id: "bacnet:1002",
            parent_id: "bacnet:network",
            display_name: "Device 1002 · Chiller-02",
            browse_name: "Chiller-02",
            node_class: "object",
            data_type: "DeviceObject",
            writable: false,
            unit: "",
            description: "Central Plant Chiller #2",
            value: 0,
            display_value: "Online",
            quality: "good",
            status_code: "0x00000000 Good",
            children: [
              mkVar("bacnet:1002/AI:1", "bacnet:1002", "AI:1 ChilledWaterOut", "Real", false, "°C", 7.2, "Chilled water out"),
              mkVar("bacnet:1002/AO:1", "bacnet:1002", "AO:1 ChillerSetpoint", "Real", true, "°C", browserOverrides["bacnet:1002/AO:1"], "Chiller target temp"),
            ],
          },
        ],
      },
    ];
  }
  if (protocol === "siemens_s7") {
    return [
      {
        node_id: "s7:plc1",
        parent_id: null,
        display_name: "Siemens S7-1500 (Rack 0 / Slot 1)",
        browse_name: "S7-1500",
        node_class: "object",
        data_type: "PLC",
        writable: false,
        unit: "",
        description: "Simulated S7-1500 Packaging Line PLC",
        value: 0,
        display_value: "RUN",
        quality: "good",
        status_code: "0x00000000 Good",
        children: [
          {
            node_id: "s7:DB1",
            parent_id: "s7:plc1",
            display_name: "DB1 · PackagingLine",
            browse_name: "DB1",
            node_class: "object",
            data_type: "DataBlock",
            writable: false,
            unit: "",
            description: "Global Data Block 1",
            value: 0,
            display_value: "4 Tags",
            quality: "good",
            status_code: "0x00000000 Good",
            children: [
              mkVar("s7:DB1.DBD0", "s7:DB1", "DB1.DBD0 ConveyorSpeed", "Real", false, "m/min", 60.0, "Conveyor speed"),
              mkVar("s7:DB1.DBD4", "s7:DB1", "DB1.DBD4 AirPressure", "Real", false, "bar", 6.2, "Air pressure"),
              mkVar("s7:DB1.DBD8", "s7:DB1", "DB1.DBD8 SpeedSetpoint", "Real", true, "m/min", browserOverrides["s7:DB1.DBD8"], "Writable target speed"),
              mkVar("s7:DB1.DBW12", "s7:DB1", "DB1.DBW12 PartsCounter", "Int", false, "pcs", 1200, "Shift counter"),
            ],
          },
        ],
      },
    ];
  }

  return [
    {
      node_id: "i=85",
      parent_id: null,
      display_name: "Objects",
      browse_name: "0:Objects",
      node_class: "object",
      data_type: "FolderType",
      writable: false,
      unit: "",
      description: "Standard OPC-UA Objects root folder",
      value: 0,
      display_value: "-",
      quality: "good",
      status_code: "0x00000000 Good",
      children: [
        {
          node_id: "ns=2;s=Line1",
          parent_id: "i=85",
          display_name: "FactoryLine1",
          browse_name: "2:FactoryLine1",
          node_class: "object",
          data_type: "BaseObjectType",
          writable: false,
          unit: "",
          description: "Automated Assembly & Thermal Line #1",
          value: 0,
          display_value: "-",
          quality: "good",
          status_code: "0x00000000 Good",
          children: [
            mkFolder("ns=2;s=Line1.CNC", "ns=2;s=Line1", "CNC_Spindle", "5-Axis CNC Machining Center", [
              mkVar("ns=2;s=Line1.CNC.SpindleRPM", "ns=2;s=Line1.CNC", "SpindleRPM", "Double", false, "rpm", 3200, "Actual spindle speed"),
              mkVar("ns=2;s=Line1.CNC.SpindleLoad", "ns=2;s=Line1.CNC", "SpindleLoad", "Double", false, "%", 48, "Spindle torque load"),
              mkVar("ns=2;s=Line1.CNC.TargetRPM", "ns=2;s=Line1.CNC", "TargetRPM", "Double", true, "rpm", browserOverrides["ns=2;s=Line1.CNC.TargetRPM"], "Writable target RPM"),
            ]),
            mkFolder("ns=2;s=Line1.Oven", "ns=2;s=Line1", "ThermalOven", "Reflow Curing Oven Zone A", [
              mkVar("ns=2;s=Line1.Oven.Temperature", "ns=2;s=Line1.Oven", "Temperature", "Double", false, "°C", 185, "Chamber thermocouple"),
              mkVar("ns=2;s=Line1.Oven.Setpoint", "ns=2;s=Line1.Oven", "Setpoint", "Double", true, "°C", browserOverrides["ns=2;s=Line1.Oven.Setpoint"], "Writable PID setpoint"),
            ]),
            mkFolder("ns=2;s=Line1.Energy", "ns=2;s=Line1", "EnergyMeter", "3-Phase Power Analyzer", [
              mkVar("ns=2;s=Line1.Energy.ActivePower", "ns=2;s=Line1.Energy", "ActivePower", "Double", false, "kW", 18.5, "Active power draw"),
            ]),
            mkFolder("ns=2;s=Line1.Methods", "ns=2;s=Line1", "ControlMethods", "Callable OPC-UA RPC Methods", [
              {
                node_id: "ns=2;s=Line1.Methods.ResetAlarm",
                parent_id: "ns=2;s=Line1.Methods",
                display_name: "ResetAlarm",
                browse_name: "2:ResetAlarm",
                node_class: "method",
                data_type: "Method",
                writable: false,
                unit: "",
                description: "Clear latched production line alarms",
                value: 0,
                display_value: "Callable()",
                quality: "good",
                status_code: "0x00000000 Good",
                children: [],
              },
              {
                node_id: "ns=2;s=Line1.Methods.ToggleCycle",
                parent_id: "ns=2;s=Line1.Methods",
                display_name: "ToggleCycle",
                browse_name: "2:ToggleCycle",
                node_class: "method",
                data_type: "Method",
                writable: false,
                unit: "",
                description: "Pause or resume production cycle",
                value: 0,
                display_value: "Callable()",
                quality: "good",
                status_code: "0x00000000 Good",
                children: [],
              },
            ]),
          ],
        },
      ],
    },
  ];
}

function mkFolder(id: string, parent: string, name: string, desc: string, children: AddressNode[]): AddressNode {
  return {
    node_id: id,
    parent_id: parent,
    display_name: name,
    browse_name: `2:${name}`,
    node_class: "object",
    data_type: "BaseObjectType",
    writable: false,
    unit: "",
    description: desc,
    value: 0,
    display_value: "-",
    quality: "good",
    status_code: "0x00000000 Good",
    children,
  };
}

function mkVar(id: string, parent: string, name: string, dtype: string, writable: boolean, unit: string, val: number, desc: string): AddressNode {
  return {
    node_id: id,
    parent_id: parent,
    display_name: name,
    browse_name: `2:${name}`,
    node_class: "variable",
    data_type: dtype,
    writable,
    unit,
    description: desc,
    value: val,
    display_value: `${val.toFixed(2)} ${unit}`.trim(),
    quality: "good",
    status_code: "0x00000000 Good",
    children: [],
  };
}

export async function subscribeTicks(): Promise<UnlistenFn | null> {
  if (!isTauriRuntime()) return null;
  return listen<TickPayload>("fieldlens://tick", (e) => {
    useFieldStore.getState().ingestUpdates(e.payload.updates);
  });
}

export async function loadAddressSpace(protocol: FieldProtocol): Promise<void> {
  if (isTauriRuntime()) {
    try {
      const tree = await invoke<AddressNode[]>("get_address_space", { protocol });
      useFieldStore.getState().setAddressSpace(tree);
      return;
    } catch (err) {
      useFieldStore.getState().pushLog("error", String(err));
    }
  }
  useFieldStore.getState().setAddressSpace(makeBrowserTree(protocol));
}

export async function connectSession(): Promise<void> {
  const st = useFieldStore.getState();
  await loadAddressSpace(st.protocol);

  if (isTauriRuntime()) {
    try {
      const msg = await invoke<string>("connect_session", {
        protocol: st.protocol,
        endpoint: st.endpoint,
        simulator: st.simulator,
      });
      st.setConnected(true);
      st.pushLog("ok", msg);
    } catch (err) {
      st.setConnected(false);
      st.pushLog("error", String(err));
    }
    return;
  }

  if (browserTimer !== null) window.clearInterval(browserTimer);
  browserTimer = window.setInterval(() => {
    browserTick += 1;
    const t = browserTick * 0.08;
    const ts = Date.now();
    const proto = useFieldStore.getState().protocol;
    let updates: NodeUpdate[] = [];

    if (proto === "opc_ua") {
      const sp = browserOverrides["ns=2;s=Line1.Oven.Setpoint"] ?? 185;
      const rpmSp = browserOverrides["ns=2;s=Line1.CNC.TargetRPM"] ?? 3200;
      const temp = sp + 4.2 * Math.sin(t * 0.35) + 0.6 * Math.cos(t * 2.1);
      updates = [
        mkUpd("ns=2;s=Line1.CNC.SpindleRPM", "SpindleRPM", "Double", rpmSp + 85 * Math.sin(t * 0.6), "rpm", ts),
        mkUpd("ns=2;s=Line1.CNC.SpindleLoad", "SpindleLoad", "Double", 48 + 14 * Math.sin(t * 0.9 + 1), "%", ts),
        mkUpd("ns=2;s=Line1.CNC.TargetRPM", "TargetRPM", "Double", rpmSp, "rpm", ts),
        mkUpd("ns=2;s=Line1.Oven.Temperature", "Temperature", "Double", temp, "°C", ts, temp > sp + 3.8 ? "uncertain" : "good"),
        mkUpd("ns=2;s=Line1.Oven.Setpoint", "Setpoint", "Double", sp, "°C", ts),
        mkUpd("ns=2;s=Line1.Energy.ActivePower", "ActivePower", "Double", 18.5 + 3.4 * Math.cos(t * 0.5), "kW", ts),
      ];
    } else if (proto === "bacnet_ip") {
      const zsp = browserOverrides["bacnet:1001/AO:1"] ?? 22.5;
      const csp = browserOverrides["bacnet:1002/AO:1"] ?? 7.0;
      updates = [
        mkUpd("bacnet:1001/AI:1", "AI:1 SupplyAirTemp", "Real", zsp - 4.5 + 1.2 * Math.sin(t * 0.5), "°C", ts),
        mkUpd("bacnet:1001/AI:2", "AI:2 ReturnHumidity", "Real", 51 + 6.5 * Math.cos(t * 0.4), "%RH", ts),
        mkUpd("bacnet:1001/AI:3", "AI:3 ZoneCO2", "Real", 580 + 140 * Math.sin(t * 0.3), "ppm", ts),
        mkUpd("bacnet:1001/AO:1", "AO:1 ZoneTempSetpoint", "Real", zsp, "°C", ts),
        mkUpd("bacnet:1002/AI:1", "AI:1 ChilledWaterOut", "Real", csp + 0.6 * Math.sin(t * 0.8), "°C", ts),
        mkUpd("bacnet:1002/AO:1", "AO:1 ChillerSetpoint", "Real", csp, "°C", ts),
      ];
    } else {
      const ssp = browserOverrides["s7:DB1.DBD8"] ?? 60;
      updates = [
        mkUpd("s7:DB1.DBD0", "DB1.DBD0 ConveyorSpeed", "Real", ssp + 2.4 * Math.sin(t * 0.7), "m/min", ts),
        mkUpd("s7:DB1.DBD4", "DB1.DBD4 AirPressure", "Real", 6.2 + 0.55 * Math.cos(t * 0.4), "bar", ts),
        mkUpd("s7:DB1.DBD8", "DB1.DBD8 SpeedSetpoint", "Real", ssp, "m/min", ts),
        mkUpd("s7:DB1.DBW12", "DB1.DBW12 PartsCounter", "Int", 1200 + browserTick * 0.5, "pcs", ts),
      ];
    }

    useFieldStore.getState().ingestUpdates(updates);
  }, 120);

  st.setConnected(true);
  st.pushLog("ok", `Connected to Browser ${st.protocol.toUpperCase()} Simulator`);
}

function mkUpd(
  node_id: string,
  display_name: string,
  data_type: string,
  value: number,
  unit: string,
  timestamp_ms: number,
  quality: "good" | "uncertain" = "good"
): NodeUpdate {
  return {
    node_id,
    display_name,
    data_type,
    value,
    display_value: `${value.toFixed(2)} ${unit}`.trim(),
    unit,
    quality,
    status_code: quality === "good" ? "0x00000000 Good" : "0x40000000 Uncertain",
    timestamp_ms,
  };
}

export async function disconnectSession(): Promise<void> {
  const st = useFieldStore.getState();
  if (isTauriRuntime()) {
    await invoke("disconnect_session").catch(() => {});
  } else if (browserTimer !== null) {
    window.clearInterval(browserTimer);
    browserTimer = null;
  }
  st.setConnected(false);
  st.pushLog("info", "Disconnected.");
}

export async function writeNodeValue(nodeId: string, value: number): Promise<void> {
  const st = useFieldStore.getState();
  if (isTauriRuntime()) {
    try {
      const msg = await invoke<string>("write_node_value", {
        protocol: st.protocol,
        nodeId,
        value,
      });
      st.pushLog("ok", msg);
    } catch (err) {
      st.pushLog("error", String(err));
    }
    return;
  }
  browserOverrides[nodeId] = value;
  st.pushLog("ok", `Wrote ${nodeId} = ${value.toFixed(2)} (0x00000000 Good)`);
}

export async function callNodeMethod(nodeId: string): Promise<void> {
  const st = useFieldStore.getState();
  if (isTauriRuntime()) {
    try {
      const msg = await invoke<string>("call_node_method", { nodeId });
      st.pushLog("ok", msg);
    } catch (err) {
      st.pushLog("error", String(err));
    }
    return;
  }
  st.pushLog("ok", `Method ${nodeId}() executed — 0x00000000 Good`);
}

export async function scanBacnetLan(): Promise<void> {
  const st = useFieldStore.getState();
  if (!isTauriRuntime()) {
    st.pushLog(
      "info",
      "BACnet Who-Is Scan (Preview): Found Device #1001 (AHU-01) & #1002 (Chiller-02)"
    );
    return;
  }
  st.pushLog("info", `Sending BACnet/IP Who-Is broadcast to ${st.endpoint}...`);
  try {
    const devs = await invoke<DiscoveredBacnetDevice[]>("scan_bacnet_devices", {
      broadcastAddr: st.endpoint,
      timeoutMs: 1200,
    });
    if (devs.length === 0) {
      st.pushLog("info", "BACnet Who-Is finished: 0 external I-Am replies received.");
    } else {
      for (const d of devs) {
        st.pushLog("ok", `Discovered ${d.summary}`);
      }
    }
  } catch (err) {
    st.pushLog("error", String(err));
  }
}
