<div align="center">

# FieldLens

**面向工业自动化、PLC 产线与楼宇自控工程师的现代开源 OPC-UA / BACnet / Siemens S7 调试客户端（UaExpert / Yabe 现代开源平替）。**

基于 **Rust + Tauri v2 + React + TypeScript** 构建（~2 MB 原生安装包）。

[English](./README.md) | [简体中文](./README.zh-CN.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-10b981.svg)](./LICENSE)
[![Release](https://img.shields.io/github/v/release/LG0216/FieldLens?label=下载%20Windows%20安装包&color=10b981)](https://github.com/LG0216/FieldLens/releases/latest)

<br/>

![FieldLens OPC-UA 主工作台 — 地址空间节点树、60fps 实时趋势图与 Data Access 订阅视图](./docs/screenshots/opcua-workbench.png)

</div>

---

## 直接下载（Windows 安装包）

无需配置开发环境，直接前往 GitHub Releases 下载最新安装包即可使用：

* **Windows 10 / 11 (64 位)**：打开 [**GitHub Releases 最新版本**](https://github.com/LG0216/FieldLens/releases/latest)，下载以下任意一种安装包：
  * `FieldLens_0.2.0_x64-setup.exe` *（NSIS 安装包，仅 1.9 MB，推荐）*
  * `FieldLens_0.2.0_x64_en-US.msi` *（MSI 安装包，2.8 MB）*

## 界面预览

| OPC-UA 工业产线模式（节点树 + 趋势图 + 属性写入） | BACnet/IP 智能楼宇模式（AHU-01 & 冷机监控） |
| :---: | :---: |
| ![OPC-UA 主工作台](./docs/screenshots/opcua-workbench.png) | ![BACnet/IP 智能楼宇](./docs/screenshots/bacnet-building.png) |

---

## 为什么做 FieldLens？

| 对比维度 | 传统工具（UaExpert / Yabe 等） | FieldLens |
| :--- | :--- | :--- |
| **开源与授权** | 闭源软件或商业授权受限 | **完全免费开源（MIT 协议）** |
| **界面与体积** | 十年前的 WinForms / Qt 界面 | **现代暗色工程 IDE 质感，~2 MB 原生桌面端** |
| **多协议统一** | 协议割裂，每种协议装一套软件 | **统一支持 OPC-UA (`opc.tcp`) + BACnet/IP (`UDP 47808`) + Siemens S7 (`Port 102`)** |
| **零硬件体验** | 必须接真实 PLC / 服务器才能测 | **内置模拟工厂产线、智能楼宇 AHU/冷机与 S7-1500 PLC，开箱即测** |
| **趋势可视化** | 基础静态折线图 | **60fps 多节点实时趋势图（滚轮缩放、悬停十字光标、PNG/CSV 一键导出）** |
| **界面语言** | 纯英文 | **100% 中 / 英文双语界面一键切换** |

---

## 核心功能（v0.2.0）

- **实时报警与阈值监控（Alarms & Conditions）**：支持给任意节点配置高/低限阈值，越限时自动高亮告警、支持一键 **确认 / 全部确认** 与报警记录 CSV 导出。
- **数据录制与离线回放（Data Logger）**：一键录制多节点实时曲线并导出 JSONL，支持重新加载到 60fps 趋势图进行离线缩放复盘。
- **工业点表 CSV 批量导入导出 & `Ctrl+K` 命令面板**：支持导入导出含报警阈值的标准点表 CSV，支持 `Ctrl+K` 全键盘快捷操作。
- **真机协议诊断增强**：内置局域网 BACnet/IP `Who-Is` / `I-Am` 真实设备扫描、OPC-UA 安全策略选项（`None` / `Basic256Sha256`）与西门子 S7 `Rack / Slot` 配置。
- **OPC-UA 客户端（`opcua-core`）**：树状地址空间浏览（Address Space Tree）、实时 Data Access 订阅视图（含 `StatusCode` 质量标识）、设定值写入（Write）与远程方法调用（`Call()`）。
- **BACnet/IP 客户端（`bacnet-core`）**：支持标准 `Who-Is` 广播探测，内置楼宇自控设备模型（空调机组 `AHU-01`、冷机 `Chiller-02`、`AI`/`AO` 点位）。
- **Siemens S7 客户端（`s7-core`）**：支持西门子 DB 块符号地址解析（如 `DB1.DBD0`、`DB1.DBW12`）与实时点位读写。
- **60fps 实时趋势图**：多节点自动归一化叠加显示、鼠标滚轮 `1x~8x` 缩放、悬停十字准星精确读数，支持一键导出高清 **PNG** 与 **CSV**。

## 快速开始

```bash
npm install
cargo test -p opcua-core -p bacnet-core -p s7-core
npm run dev          # 浏览器快速预览（内置模拟产线）
npm run tauri dev    # 启动原生 Rust 桌面端
npm run tauri build  # 打包 Windows .exe 与 .msi 安装包
```

## 姊妹开源项目

* **[WireLens](https://github.com/LG0216/WireLens)** — 偏底层总线与嵌入式协议调试工作台（串口、Modbus RTU/TCP、CAN/DBC、MQTT、BLE GATT）。

## 开源协议与社区

[MIT](./LICENSE)

[Linux.do](https://linux.do/) — 友善、开放的技术社区 / A friendly, open tech community.
