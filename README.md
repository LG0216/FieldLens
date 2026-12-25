<div align="center">

# FieldLens

**A modern, ultra-lightweight open-source OPC-UA, BACnet/IP & Siemens S7 debugging client — the modern cross-platform alternative to UaExpert & Yabe.**

Built with **Rust + Tauri v2 + React + TypeScript** (~2 MB native installer).

[English](./README.md) | [简体中文](./README.zh-CN.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-10b981.svg)](./LICENSE)
[![Release](https://img.shields.io/github/v/release/LG0216/FieldLens?label=Download%20Windows%20Installer&color=10b981)](https://github.com/LG0216/FieldLens/releases/latest)

<br/>

![FieldLens OPC-UA Workbench — Address Space Tree, 60fps Trend Chart & Live Data Access View](./docs/screenshots/opcua-workbench.png)

</div>

---

## Download (Ready-to-Use Windows Installer)

No build tools required — download the latest Windows x64 installer directly from GitHub Releases:

* **Windows 10 / 11 (x64)**: Go to [**GitHub Releases (Latest)**](https://github.com/LG0216/FieldLens/releases/latest) and download:
  * `FieldLens_0.2.0_x64-setup.exe` *(NSIS installer, ~1.9 MB, recommended)*
  * `FieldLens_0.2.0_x64_en-US.msi` *(MSI installer, ~2.8 MB)*

## Screenshots

| OPC-UA Production Line (Address Space + Trend + Attributes) | BACnet/IP Smart Building (AHU-01 & Chiller-02) |
| :---: | :---: |
| ![OPC-UA Workbench](./docs/screenshots/opcua-workbench.png) | ![BACnet/IP Building](./docs/screenshots/bacnet-building.png) |

---

## Why FieldLens?

| Feature | Traditional Tools (UaExpert / Yabe) | FieldLens |
| :--- | :--- | :--- |
| **License** | Closed-source / legacy licenses | **100% Free & Open Source (MIT)** |
| **UI & Footprint** | Legacy WinForms/Qt UI | **Modern Dark IDE UI, ~2 MB Rust + Tauri v2 native app** |
| **Protocols** | Single-protocol silos | **OPC-UA (`opc.tcp`) + BACnet/IP (`UDP 47808`) + Siemens S7 (`Port 102`)** |
| **Zero-Hardware Testing** | Requires physical PLC / server | **Built-in simulated factory line, smart building & S7-1500 PLC** |
| **Visualization** | Basic static charts | **60fps multi-node trend chart with zoom, crosshair, PNG & CSV export** |
| **Language** | English-only | **Full Bilingual UI (`中文` / `EN`)** |

---

## Key Features (v0.2.0)

- **Alarms & Conditions View**: Configure High/Low threshold limits per node, live alarm banner & history table, one-click **Ack / Ack All**, and CSV alarm log export.
- **Data Logger & Offline Replay**: Record live multi-node telemetry to JSONL and reload recorded sessions directly into the 60fps Trend Chart for zoomed offline inspection.
- **CSV Tag List Import/Export & `Ctrl+K` Command Palette**: Bulk-import/export industrial tag lists with alarm limits, plus full keyboard control via `Ctrl+K`.
- **Real Network Diagnostics**: Native BACnet/IP LAN `Who-Is` / `I-Am` device scanner, OPC-UA Security Policy selector (`None` / `Basic256Sha256`), and Siemens S7 `Rack / Slot` configuration.
- **OPC-UA Client (`opcua-core`)**: Hierarchical Address Space Tree (`Objects -> FactoryLine1`), live Data Access subscription view with `StatusCode` (`Good`/`Uncertain`/`Bad`), variable setpoint writing, and RPC Method invocation (`Call()`).
- **BACnet/IP Client (`bacnet-core`)**: BVLC/NPDU/APDU `Who-Is` discovery packet support + Smart Building device browser (`AHU-01`, `Chiller-02`, `AI`/`AO` objects).
- **Siemens S7 Client (`s7-core`)**: Symbolic DB address parser (`DB1.DBD0`, `DB1.DBW12`) and live tag monitoring.
- **60fps Live Trend Chart**: Auto-scaled multi-node overlay, mouse wheel zoom (`1x–8x`), hover crosshair with exact values, one-click **PNG** & **CSV** export.

## Quick Start

```bash
npm install
cargo test -p opcua-core -p bacnet-core -p s7-core
npm run dev          # Browser preview (Built-in Simulator)
npm run tauri dev    # Native Rust desktop app
npm run tauri build  # Build Windows .exe & .msi installers
```

## Sister Project

* **[WireLens](https://github.com/LG0216/WireLens)** — Low-level embedded & fieldbus protocol debugger (Serial, Modbus RTU/TCP, CAN/DBC, MQTT, BLE GATT).

## License & Community

[MIT](./LICENSE)

[Linux.do](https://linux.do/) — 友善、开放的技术社区 / A friendly, open tech community.
