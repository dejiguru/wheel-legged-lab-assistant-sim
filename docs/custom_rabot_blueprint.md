# Custom Wheel-Legged AI Lab Assistant Blueprint (Rabot + ESP32-P4/C6)

This blueprint adapts [MaxMadeGG/Rabot--wheel-legged-self-balancing-robot](https://github.com/MaxMadeGG/Rabot--wheel-legged-self-balancing-robot) (CC BY-NC 4.0) while keeping its **rear-angled knee-leg structure**, adding a **sleek custom-styled expressive head**, a **rear cargo tray**, **upgraded metal-gear leg servos**, and an **ESP32-P4 + ESP32-C6 + Camera** board for hybrid **local edge AI + online Wi-Fi 6 AI**.

---

## 1. Mechanical & Aesthetic Tweaks

* **Angled-Leg Structure (Kept from Rabot):** Preserves Rabot's rear-angled knee linkage for crouching, standing tall, and active balancing.
* **Custom Stylized Head & Expressive Face:**
  * Replace Rabot's plain boxy white shell with a **sleeker, custom-contoured head enclosure** (chamfered edges, visor/bezel styling, camera recess, and two-tone finish) housing the **MIPI-CSI camera**, **mic/speaker**, and an **LVGL display** (ESP32-P4 supports MIPI-DSI displays natively) for expressive animated eyes, listening state, and lab readouts.
* **Rear Cargo Tray (Counterbalanced):**
  * Mount a **walled, non-slip tray** on the back of the body, keeping the load centered close to the **wheel axle vertical line** so it counterbalances the front head/camera rather than tipping backward.
  * Add a raised lip + silicone/magnetic mat so small lab parts (resistors, jumper wires, probes, screwdrivers) stay put when tilting.
* **Sensor Clearance:** Keep the front `VL53L0X` unobstructed on the lower chest/head for obstacle mapping, and mount the upward `VL53L0X` at the front top edge so rear cargo never blocks auto-ducking.

---

## 2. System & Power Architecture

Keeping Rabot's **ESP32** dedicated to real-time balancing/FOC while the **ESP32-P4 + ESP32-C6** handles **camera, voice, display, and AI** prevents camera/AI processing from ever stalling the balance loop:

```mermaid
flowchart TB
    Bat["3S LiPo Battery (11.1V, 2600–4000mAh)"] --> SW["Main Power Switch + Fuse"]
    SW --> BuckP4["Buck Converter 1 (5V / 2–3A)"]
    SW --> BuckServo["Buck Converter 2 (6V–7.4V / 5A+ UBEC)"]
    SW --> BuckESP["Buck Converter 3 (5V / 1.5A)"]
    SW --> Drivers["Motor Drivers (Direct 11.1V + 220uF+ Caps)"]

    BuckP4 --> P4["ESP32-P4 (400MHz Dual RISC-V + 16/32MB PSRAM)"]
    BuckServo --> Servos["2x High-Torque Metal Servos (20–35 kg·cm)"]
    BuckESP --> ESP32["ESP32 (Real-Time Balance + FOC)"]
    Drivers --> Motors["2x Wheel Motors + AS5600 Encoders"]

    subgraph AI["AI, Vision & HMI Layer (ESP32-P4 + ESP32-C6)"]
        Cam["MIPI-CSI Camera"] --> P4
        Mic["I2S/PDM Mic"] --> P4
        P4 --> Spk["I2S Speaker Amp"]
        P4 --> Disp["MIPI-DSI / SPI Display (Face + UI)"]
        P4 <-->|"SDIO / SPI"| C6["ESP32-C6 (Wi-Fi 6 + BLE 5)"]
        C6 <-->|"Wi-Fi 6 Audio/Context"| Cloud["Render Server (Existing STT → LLM → TTS)"]
    end

    subgraph Control["Real-Time Balance Layer (Stock Rabot ESP32)"]
        IMU["MPU-6050 IMU"] --> ESP32
        Lasers["2x VL53L0X Lasers"] --> ESP32
        ESP32 --> Servos
        ESP32 --> Drivers
    end

    P4 <-->|"UART Serial (115200 baud)"| ESP32
```

---

## 3. Component Upgrade Plan (Stock Rabot → Custom Build)

| Subsystem | Stock Rabot (`BOM.csv`) | Recommended Upgrade for Your Build | Why |
| :--- | :--- | :--- | :--- |
| **AI + Vision + Wi-Fi** | None (Phone/PC Bluetooth app) | **ESP32-P4 + ESP32-C6 + MIPI-CSI Camera** (e.g., Waveshare ESP32-P4-WIFI6 / Touch LCD or FireBeetle 2 ESP32-P4) | Much lighter & lower power than a Raspberry Pi 4; gives dual-core 400 MHz RISC-V + AI instructions + 16/32 MB PSRAM + Wi-Fi 6 via C6. |
| **Leg Servos** | `2× MG90S` (9g micro) | **Standard-size 20–35 kg·cm metal-gear servos** (e.g., `DS3218` 20kg, `DS3225` 25kg, `DS3235` 35kg, or `MG996R` for light cargo) | Keeps a compact ~40×20×40 mm body fit ("not too big") with plenty of strength to crouch/stand while carrying items. |
| **Wheel Motors & Drivers** | `2× ~35 Ω gimbal motors` + `SimpleFOC Mini (DRV8313)` | **Stock gimbal motors** work if total weight + cargo stays light (~<1.5 kg total); upgrade to **lower-resistance high-torque BLDC motors + higher-current FOC drivers** if carrying 0.5–1 kg+ tools | Extra servos + tray + cargo add weight; upgrading drivers/motors prevents overheating or losing balance on slopes/bumps. |
| **Battery & Voltage** | `2S LiPo 2600 mAh` + `XL6009 boost` | **3S LiPo (11.1 V)** + dedicated buck converters (`5V` for P4/ESP32, `6V–7.4V` UBEC for servos) | Removes the `XL6009` current bottleneck and isolates servo current spikes from crashing the ESP32-P4 or ESP32. |
| **Balance Brain** | `ESP32 NodeMCU-32S` | **Keep ESP32** (`firmware/selfBalancingRobot/selfBalancingRobot.ino`) | Lets you reuse Rabot's working FOC + MPU-6050 + VL53L0X + odometry code with minimal changes. |

---

## 4. Phased Build & "Robot Thinking" Pipeline

Since you already have the **STT → LLM → TTS** code running on your **Render server**, the **ESP32-P4 + ESP32-C6** becomes the robot's local eyes, face, voice client, and decision-maker:

### Phase 1 — Display First (Expressive Face & Brain Status)
* Bring up the **MIPI-DSI display** on the ESP32-P4 using **LVGL**.
* Build animated eyes that **shift gaze left/right** toward whatever the camera detects, plus clean on-screen status badges (`SCANNING`, `OWNER: [YOU]`, `GUEST`, `TURNING`, `LISTENING`, `SPEAKING`, `CARGO MODE`).
* Include a toggleable **debug/demo view** showing the live camera feed with bounding boxes—examiners love seeing what the robot "sees" and "thinks" in real time.

### Phase 2 — Local Vision: Human, Owner-vs-Guest & Object Recognition (`ESP-DL`)
* **Fast Object & Person Detection (`espdet_pico` / `ESP-DL`, INT8):** Detects people and lab obstacles/objects in front of the robot (~15–20+ FPS).
* **Face Recognition (`ESP-DL` Face Recognition):** Compares detected faces against your enrolled embedding:
  * **Recognizes YOU (Owner):** Unlocks full Lab Assistant commands (follow, cargo delivery, crouch/inspect, lab controls) and passes `user_role="owner"` to your Render LLM.
  * **Recognizes Another Person (Guest):** Enters **Guest Mode**—greets them politely, answers general lab questions via your Render server, and restricts owner-only movement/cargo actions (or offers to notify you).

### Phase 3 — Reactive "Robot Thinking" Loop (Camera + `VL53L0X` → Action)
Combine **camera bounding boxes** with Rabot's **front + up `VL53L0X` lasers** into a simple, fast state machine on the ESP32-P4 that sends UART commands (`115200` baud) to the balancing ESP32:
* **Person off-center in frame:** Command `turn_left` / `turn_right` until the person is centered, then look/greet.
* **Obstacle ahead (front `VL53L0X` < threshold + non-human object in camera):** Check left vs. right side of camera frame for free space and decide `turn_left` or `turn_right` to steer around it.
* **Low overhead clearance (up `VL53L0X` < threshold):** Command `crouch` so the knee servos duck underneath while moving.
* **Idle / Searching:** Slowly pan/scan and switch eyes to `SCANNING`.

### Phase 4 — Render Server Voice AI Integration (ESP32-C6 Wi-Fi 6)
* **Local Wake-Word (`ESP-SR` WakeNet):** Listens locally without wasting server calls.
* **Cloud Pipeline (Your Render Server):** Streams mic audio over **ESP32-C6 Wi-Fi 6** (plus context like `role: owner/guest` and `seen_objects`) to your **Render STT → LLM → TTS** server, plays back the TTS audio, and parses any JSON action tags from the LLM (e.g., `{"action": "crouch"}`, `{"action": "cargo_mode"}`) straight to the balancing ESP32.
