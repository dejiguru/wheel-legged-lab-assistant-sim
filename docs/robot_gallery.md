# Open-Source Wheel-Legged Robot Gallery

Visual comparison of the open-source wheel-legged (wheeled-bipedal) self-balancing robots so you can see their mechanical layout, leg linkage style, and size before picking a base to adapt for your **AI Lab Assistant** project.

````carousel
![Rabot — Front View](C:/Users/Admin/.gemini/antigravity/brain/54757177-a505-4443-b317-c9c57b85731d/rabot_front.jpg)
<!-- slide -->
![Rabot — Self-Balancing in Action](C:/Users/Admin/.gemini/antigravity/brain/54757177-a505-4443-b317-c9c57b85731d/rabot_balancing.jpg)
<!-- slide -->
![Micro-Wheeled-Leg-Robot (MuShibo)](C:/Users/Admin/.gemini/antigravity/brain/54757177-a505-4443-b317-c9c57b85731d/micro_real.jpg)
<!-- slide -->
![Navbot-ES02 (fuwei007)](C:/Users/Admin/.gemini/antigravity/brain/54757177-a505-4443-b317-c9c57b85731d/navbot_yt.jpg)
<!-- slide -->
![Upkie — Larger Research-Grade Bipedal Wheeler](C:/Users/Admin/.gemini/antigravity/brain/54757177-a505-4443-b317-c9c57b85731d/upkie_real.jpg)
````

---

## Breakdown of Each Robot

### 1. Rabot (`MaxMadeGG/Rabot--wheel-legged-self-balancing-robot`)
* **Look & Build:** Compact white 3D-printed box body with glowing eyes, top-mounted distance sensor, and rear servo-driven knee linkages.
* **Files Available:** `3d-models/` (STL), `BOM.csv`, ESP32 code.
* **Best for:** Lowest-cost build using off-the-shelf breakout modules (no custom PCB).
* **Repo:** [github.com/MaxMadeGG/Rabot--wheel-legged-self-balancing-robot](https://github.com/MaxMadeGG/Rabot--wheel-legged-self-balancing-robot)

### 2. Micro-Wheeled-Leg-Robot (`MuShibo/Micro-Wheeled_leg-Robot`)
* **Look & Build:** Sleek desktop-scale 4-bar parallel linkage legs with exposed brushless gimbal wheel motors and carbon/3D-printed frame.
* **Files Available:** Full `OriginalRobotModel.stp` STEP CAD assembly, PCB/EasyEDA schematics, BOM, Arduino/SimpleFOC + WebSocket code.
* **Best for:** Easiest to customize in CAD (thanks to STEP files) to mount a mic, speaker, or screen on top.
* **Repo:** [github.com/MuShibo/Micro-Wheeled_leg-Robot](https://github.com/MuShibo/Micro-Wheeled_leg-Robot)

### 3. Navbot-ES02 (`fuwei007/Navbot-ES02`)
* **Look & Build:** Desktop 4-bar leg design with a large flat top plate/display frame—already shaped like a mini lab companion or moving tray.
* **Files Available:** 3D print profiles, build guides, ESP32-S3 firmware, UI code.
* **Best for:** Closest out-of-the-box layout for an interactive assistant with a screen/UI.
* **Repo:** [github.com/fuwei007/Navbot-ES02](https://github.com/fuwei007/Navbot-ES02)

### 4. Upkie (`upkie/upkie`)
* **Look & Build:** Taller, floor-standing wheel-legged biped with hip + knee actuators and direct-drive wheels.
* **Files Available:** FreeCAD/Printables 3D parts, URDF, MuJoCo/PyBullet simulation, Python/C++ RL & MPC control stack.
* **Best for:** Reference geometry and simulation/control code if you want to build a **larger floor-standing** lab assistant (swap the expensive `moteus` actuators for cheaper hub motors/servos to fit a student budget).
* **Repo:** [github.com/upkie/upkie](https://github.com/upkie/upkie)

### 5. Wheeled-Legged-Robot (`YueWang996/Wheeled-Legged-Robot`)
> [!NOTE]
> This repository does not include photos or renders directly on GitHub—only verified 3D-printable STL files in `/Models`, ESP32 + LQR balance code, and an external Bilibili article (`cv15226500`). Its physical linkage style is similar to **Micro-Wheeled-Leg-Robot** (dual BLDC wheels + 4× Feetech ST3215 leg servos).
* **Repo:** [github.com/YueWang996/Wheeled-Legged-Robot](https://github.com/YueWang996/Wheeled-Legged-Robot)
