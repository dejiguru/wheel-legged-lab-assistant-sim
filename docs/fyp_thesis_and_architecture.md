# Final Year Project Thesis & Full System Architecture

## Proposed Thesis Title
> **Design and Implementation of an Embodied AI Wheel-Legged Self-Balancing Laboratory Assistant with On-Device Vision and Cloud-Assisted Natural Language Reasoning**

---

## Abstract (Draft Summary)
Autonomous indoor assistants often face a trade-off between mobility and intelligence: rigid wheeled carts struggle with uneven lab floors and fixed height, while conversational AI assistants lack physical utility. This project presents the design and implementation of a **2×–3× scaled wheel-legged self-balancing laboratory assistant** (~45–60 cm tall) adapted from the open-source *Rabot* mechanical structure, upgraded with high-torque metal-gear knee servos (`25–35 kg·cm`), higher-torque brushless wheel actuators, a sleek display-integrated head, and a counterbalanced **rear cargo tray capable of carrying 300 g–400 g** of laboratory tools and components.

To achieve fast physical reflexes alongside intelligent reasoning, the system implements a **3-layer hierarchical architecture**:
1. **High-Level Reasoning (Cloud Render Server — "Ella" STT → Fast LLM → TTS):** Converts natural speech into structured JSON action goals and spoken replies.
2. **Mid-Level Perception, Display & Reflexes (`ESP32-P4 + ESP32-C6 + MIPI Camera + Display`):** Drives an expressive LVGL face UI, runs local edge computer vision (`ESP-DL` / `espdet_pico`) for **Owner vs. Guest face recognition** and object detection, and fuses camera tracking with `VL53L0X` Time-of-Flight sensors for immediate obstacle bypass and person approach.
3. **Low-Level Real-Time Balance (`Base ESP32`):** Runs Field-Oriented Control (FOC) on the wheel motors with `AS5600` magnetic encoders and an `MPU-6050` IMU, switching dynamically between `Normal` and `Cargo Mode` balance presets.

---

## Chapter 1: Introduction

### 1.1 Background
Laboratory environments feature narrow aisles, cables, floor mats, and multi-height workbenches. A **wheel-legged (wheeled-bipedal) robot** combines the speed and quiet efficiency of two-wheeled inverted-pendulum balancing with **knee-joint articulation** to crouch, rise toward bench height, and absorb disturbances. Adding **embodied conversational AI** and **on-device vision** transforms the platform from a balance demonstrator into a practical lab assistant that recognizes its owner, avoids obstacles, approaches users on command, and carries 300 g–400 g payloads.

### 1.2 Problem Statement
1. Conventional desktop balancing robots (like stock *Rabot*) use micro-servos (`MG90S`) and high-resistance gimbal motors that cannot support larger frames, vision hardware, or meaningful payloads (300–400 g).
2. Running heavy cloud LLMs directly inside a real-time balancing loop causes network latency to destabilize and topple the robot.
3. Existing low-cost AI companion bots (e.g., *ESP-SparkBot*) are stationary or track-bound, lacking dynamic height adjustment, payload capacity, and autonomous person-approach navigation.

### 1.3 Aim and Objectives
* **Aim:** To design, build, and evaluate a scaled wheel-legged self-balancing AI laboratory assistant capable of carrying 300–400 g, recognizing users, navigating around obstacles, and executing voice-commanded tasks.
* **Specific Objectives:**
  1. Scale and modify the *Rabot* CAD geometry (2×–3×) with a sleek contoured display head, reinforced rear-angled knee linkages, and a counterbalanced 300–400 g rear cargo tray.
  2. Upgrade the locomotion, servo, and 3S LiPo multi-rail power system to maintain stable inverted-pendulum balance under empty and loaded (`+400 g`) conditions.
  3. Implement an `ESP32-P4 + ESP32-C6` HMI and vision subsystem featuring a live LVGL face display, local person/object detection (`espdet_pico`), and Owner-vs-Guest face recognition (`ESP-DL`).
  4. Integrate a decoupled 3-layer control pipeline linking the `Ella` Render server (`STT → Fast LLM → TTS`) over Wi-Fi 6 to real-time obstacle avoidance and `Base ESP32` UART motion control.
  5. Evaluate balance stability, vision frame rate/accuracy, obstacle-bypass reliability, and end-to-end command latency.

### 1.4 Scope & Design Targets
* **Physical Scale:** ~2×–3× stock *Rabot* (~45–60 cm standing height; total mass ~2.5–3.5 kg).
* **Payload:** 300 g–400 g on the rear non-slip tray (components, probes, multimeter leads, small tools).
* **Operating Environment:** Flat/semi-even indoor laboratory floors and aisles.

---

## Chapter 2: Literature Review (Thesis Framing)

| Reference System | Architecture Contribution | Gap Addressed by This Project |
| :--- | :--- | :--- |
| **Ascento** (ETH Zurich) | Two-wheeled bipedal leg linkage + edge cameras for tight indoor/outdoor patrolling | Industrial cost; lacks conversational LLM & lab cargo tray |
| **Swiss-Mile / ROAM** (ETH Zurich) | High-level VLM/LLM reasoning → mobility planner → low-level wheel-leg control | Multi-thousand-dollar actuators; adapted here to low-cost dual-MCU hardware |
| **Google SayCan** | Grounding LLM task plans with physical feasibility checks (*affordances*) | Applied locally on ESP32-P4 using `VL53L0X` + camera checks before moving |
| **Rabot** (`MaxMadeGG`) | Open-source ESP32 FOC balancer with `MG90S` leg servos + dual `VL53L0X` mapping | Scaled 2×–3× with stronger motors/servos, tray, display head, and AI brain |
| **ESP-SparkBot / XiaoZhi AI** | `ESP-IDF` LVGL face UI + `ESP-SR` voice pipeline + `ESP-WHO` + LLM tool calls | Ported from stationary S3 desktop bot to mobile `ESP32-P4` wheel-legged base |

---

## Chapter 3: Full System Architecture

### 3.1 Three-Layer Hierarchical Control & AI Architecture

```mermaid
flowchart TB
    subgraph L1["Layer 1: High-Level Reasoning (~0.5–2 Hz) — Render Server ('Ella')"]
        STT["Speech-to-Text (STT)"] --> LLM["Ultra-Fast LLM Planner\n(Intent + JSON Action + Speech)"]
        LLM --> TTS["Text-to-Speech (TTS)"]
    end

    subgraph L2["Layer 2: Mid-Level Vision, HMI & Reflexes (~15–20+ Hz) — ESP32-P4 + C6 Head"]
        C6["ESP32-C6 (Wi-Fi 6 / BLE)"] <-->|"WebSocket Audio & JSON"| L1
        P4["ESP32-P4 (400MHz Dual RISC-V + 16/32MB PSRAM)"] <-->|"SDIO"| C6
        Cam["MIPI-CSI Camera (OV5647)"] --> P4
        Mic["I2S Mic + Codec (ES8311)"] --> P4
        P4 --> Spk["Speaker"]
        P4 --> Disp["MIPI-DSI Display (LVGL Face + Debug UI)"]
        P4 --> Vision["ESP-DL / espdet_pico\n(Owner vs Guest + Object Detection)"]
        Vision --> Reflex["Safety-Gated Decision Engine\n(Visual Servoing + Obstacle Bypass)"]
    end

    subgraph L3["Layer 3: Low-Level Real-Time Balance (100–500 Hz) — Base ESP32"]
        Base["Base ESP32 (Rabot FOC Firmware)"]
        IMU["MPU-6050 IMU"] --> Base
        Lasers["2x VL53L0X (Front + Up)"] --> Base
        Base --> FOC["MKS Dual FOC / SimpleFOC + AS5600 Encoders"]
        FOC --> Wheels["2x High-Torque 4008/5010 BLDC Wheels"]
        Base --> Servos["2x DS3225 / DS3235 Metal Leg Servos"]
    end

    Reflex <-->|"UART Serial (115200 baud): move / turn / crouch / cargo_mode"| Base
```

### 3.2 Power Distribution Architecture (3S LiPo Multi-Rail)
Scaling up to 25–35 kg·cm servos, higher-torque wheel motors, and an `ESP32-P4` display head requires **isolated power rails** so servo/motor current peaks never cause brownouts:

```mermaid
flowchart LR
    Bat["3S LiPo (11.1V, 3300–5200mAh)"] --> SW["Main Switch + 15A/20A Fuse"]
    SW -->|"Direct 11.1V + 470uF–1000uF Caps"| FOC["Wheel Motor Driver (MKS Dual FOC)"]
    SW --> UBEC["Buck 1: 6V–7.4V / 5A+ UBEC"] --> Servos["2x DS3225/DS3235 Leg Servos"]
    SW --> BuckP4["Buck 2: 5V / 3A"] --> P4["ESP32-P4 + C6 + Display + Mic/Spk"]
    SW --> BuckESP["Buck 3: 5V / 2A"] --> Base["Base ESP32 + IMU + Lasers"]
```

### 3.3 Mechanical Scaling & Center-of-Mass Design (2×–3× Rabot)
* **Frame Scaling:** Print torso, hip brackets, and rear-angled knee links thicker (e.g., 4–5 mm walls in **PETG**, 40–60% gyroid infill) with `608ZZ` ball bearings at knee/hip pivot joints to prevent servo shafts from bending under load.
* **Wheel Sizing:** Use **85 mm–110 mm high-grip rubber wheels** to roll smoothly over lab cables/thresholds.
* **Rear Cargo Tray Placement:** Mount the tray directly behind the upper torso so its loaded center of mass stays close to the wheel-axle vertical axis, counterbalancing the front `ESP32-P4` display head. Add a 2–3 cm perimeter lip + non-slip silicone pad.
* **Motor Choice for 2.5–3.5 kg Total Mass + 400 g Cargo:**
  * **Recommended (Smooth & Quiet FOC):** `2× 4008` or `5010` low-KV brushless gimbal/outrunner motors + `2× AS5600` encoders + **`MKS Dual FOC`** driver board (works directly with SimpleFOC/Rabot control concepts and handles 3S 11.1 V cleanly).
  * **Budget Alternative (Simpler Torque, Louder):** `2× 12V JGB37-520` geared DC motors with Hall encoders + dual H-bridge driver (`TB6612FNG` / `BTS7960`), requiring replacing Rabot's FOC loop with a standard DC PWM PID velocity loop.

### 3.4 Reactive "Robot Thinking" & Owner-vs-Guest Logic
1. **Display First (`LVGL`):** Renders expressive animated eyes that track the detected person's X-coordinate, plus live state (`SCANNING`, `OWNER`, `GUEST`, `AVOIDING`, `CARGO MODE`).
2. **Owner vs. Guest Recognition (`ESP-DL`):** Compares detected faces against your stored embedding. **Owner** unlocks full movement, follow, and cargo commands; **Guest** receives polite voice assistance and restricted movement.
3. **Reactive Navigation (`Camera + VL53L0X`):**
   * *Approach Person:* Center person bounding box (`dx → turn`), drive forward, stop at ~70 cm (`VL53L0X`).
   * *Obstacle Bypass:* If front `VL53L0X` < 35 cm on a non-target object, inspect left vs. right frame clearance, steer around, then resume target tracking.
   * *Cargo Mode:* Switching `cargo_mode` via voice updates the Base ESP32 PID gains (pre-tuned using Rabot's `tools/balanceBridge/` for `+350 g` payload).

---

## Chapter 4: Methodology & Testing Plan

1. **Mechanical & Balance Verification:** Tune two PID/LQR gain sets (`normal` and `cargo_400g`) and log pitch angle error ($\pm^\circ$) during standing, crouching, braking, and step/cable traversal.
2. **Actuator Thermal & Lift Test:** Measure `DS3225`/`DS3235` current draw and temperature across 20 consecutive crouch-stand cycles with a 400 g test weight on the rear tray.
3. **Vision Benchmarks:** Measure `espdet_pico` FPS, detection range, and Owner-vs-Guest false-acceptance/rejection rates under normal lab lighting.
4. **End-to-End Latency & Navigation:** Measure wake-word → Render `Ella` server → JSON action response time, and test obstacle-bypass + person-approach success rate across 10 trials.

---

## Complete AliExpress Shopping List (BOM & Estimated Prices)

> [!NOTE]
> Prices below are **typical AliExpress USD ranges** observed in current listings (excluding shipping/VAT, which vary by country and Choice bundle deals). **Important:** `3S LiPo` batteries frequently face international air-shipping restrictions on AliExpress—buy the LiPo battery and charger **locally** if AliExpress restricts shipping to your address.

### A. AI, Vision, Display & Audio Head (`ESP32-P4 + C6`)
| Qty | Component | Exact Spec / Search Term | Est. AliExpress Price (USD) |
| :---: | :--- | :--- | :---: |
| 1 | **ESP32-P4 + C6 Vision & Display Kit** | *Option A (All-in-one):* Waveshare `ESP32-P4-WIFI6-Touch-LCD` (3.4" or 4.3" + OV5647 camera + audio)<br>*Option B (Modular):* Bare `ESP32-P4-WIFI6` dev board ($21–$25) + separate camera/screen | **$43 – $53** *(bundle)*<br>or **$21 – $25** *(bare)* |
| 1 | **Mic + Speaker (if not on LCD kit)** | `INMP441` / `ES8311` codec + `MAX98357A` I2S amp + 3W 4Ω mini speaker | **$4 – $8** |

### B. Base Balance, Locomotion & Sensors (2×–3× Scaled Rabot)
| Qty | Component | Exact Spec / Search Term | Est. AliExpress Price (USD) |
| :---: | :--- | :--- | :---: |
| 1 | **Base Microcontroller** | `ESP32 NodeMCU-32S` (30-pin) | **$2 – $3.50** |
| 2 | **Wheel Motors (Recommended BLDC)** | `4008` or `5010` gimbal/outrunner BLDC motor *(or budget alt: `2× 12V JGB37-520` w/ encoder @ $5–$12 ea)* | **$24 – $44** *(for 2)* |
| 1 | **FOC Motor Driver** | `MKS Dual FOC` / `SimpleFOC` dual BLDC driver *(or 2× SimpleFOC Mini @ $7–$12 ea)* | **$18 – $35** |
| 2 | **Magnetic Encoders** | `AS5600` magnetic encoder module + diametric magnet (on separate I2C buses) | **$6 – $12** *(for 2)* |
| 2 | **High-Torque Leg Servos** | `DS3225` (25 kg·cm) or `DS3235` (35 kg·cm) metal-gear digital servo + metal servo horns | **$22 – $45** *(for 2)* |
| 1 | **IMU Sensor** | `MPU-6050` (GY-521) 6-axis module | **$1 – $1.50** |
| 2 | **Distance Sensors** | `VL53L0X` Time-of-Flight laser module (front obstacle + up auto-duck) | **$2.50 – $5** *(for 2)* |

### C. Power System
| Qty | Component | Exact Spec / Search Term | Est. AliExpress Price (USD) |
| :---: | :--- | :--- | :---: |
| 1 | **Battery *(buy locally if restricted)*** | `3S LiPo 11.1V 3300–5000mAh` (XT60, 25C+) + B3/B6 balance charger | **$15 – $35** |
| 1 | **Servo Buck Regulator** | `5A–8A UBEC` (6V/7.4V output selectable) | **$5 – $9** |
| 2 | **Logic Buck Regulators** | `Mini560` or `LM2596` / `MP1584` 5V 3A step-down buck (one for P4, one for Base ESP32) | **$3 – $6** *(for 2)* |
| 1 | **Protection & Decoupling** | Main rocker switch, 15A–20A inline fuse, XT60 connectors, 2× `470µF–1000µF` 25V capacitors | **$4 – $7** |

### D. Mechanical, Wheels & Hardware
| Qty | Component | Exact Spec / Search Term | Est. AliExpress Price (USD) |
| :---: | :--- | :--- | :---: |
| 2 | **Wheels** | 85 mm–110 mm high-grip rubber robot wheels + custom 3D-printed/metal motor hub adapters | **$8 – $15** |
| 1 | **Bearings & Fasteners** | 10× `608ZZ` bearings, M3/M4 screw + brass heat-set insert assortment, silicone tray mat | **$10 – $18** |
| 2 kg | **3D Printing Filament** | 2 spools of **PETG** (stronger & more heat-resistant than standard PLA for motor/servo mounts) | **$20 – $30** |

### **Estimated Total Build Budget:** **~$185 – $315 USD**
*(Lower end if using modular bare boards / `DS3225` servos; higher end if buying the full Waveshare `ESP32-P4` Touch-LCD + camera kit, `MKS Dual FOC` + `4008` motors, and `DS3235` servos.)*
