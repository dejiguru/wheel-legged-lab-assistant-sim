# Brushed-Motor Balancing Robot Benchmarks

Research note for the FYP wheel-legged lab assistant (2.07 kg empty, 2.42 kg with 0.35 kg cargo, 67 mm wheels, 2× JGB37-520 12 V 333 RPM 1:30 with Hall encoders).

## Closest published / open-source comparisons

| Robot | Weight | Wheels | Drive motors | Notes |
|---|---:|---:|---|---|
| **This robot (target)** | **2.42 kg loaded** (2.07 kg empty) | 67 mm | 2× **JGB37-520 333 RPM, 1:30 brushed**, 1320 counts/wheel turn | Tall pose ~47.5 cm, CG ~202 mm above axle |
| **Two-legged wheeled balancing robot** (Tran et al., JRC 2023) | **3.15 kg measured** | 85 mm | 2× **JGB37-520 333 RPM** with incremental encoders, 12 V lithium | Two legs, variable height, fuzzy LQR/PID. Closest same-motor + similar-weight benchmark. |
| **Yahboom MicroROS self-balancing car** | **1.06 kg net**; claims up to **4 kg payload** in dedicated load mode | 67.5 mm | 2× **520 encoder 333 RPM, 1:30**, 11 PPR (1320 counts/wheel turn) | Flat 3-layer chassis, STM32 + ESP32, MPU6050. Same motor and wheel class. |
| **Weeble** (BrandonKirbyson) | **3.4 kg** (7.5 lb) | 100 mm | 2× **GoBilda 5202 312 RPM brushed planetary**, 24.3 kg·cm stall each | LQR at 50 Hz, 12 V. Works at 3.4 kg, but motors are ~4.5× the stall torque of the 333 RPM 520. |
| **Skaterbot** (enghoff) | **2.09 kg** | 80 mm | 6× **DAMIAO DM-J3507-2EC brushless** quasi-direct-drive, 165 g each | 3D-printed wheel-legged robot, NN trained in Isaac Lab, 24 V. Similar weight class, but not brushed. |
| **Navbot-ES02** (fuwei007) | Desktop scale | small | 2× **2208 90 KV brushless gimbal motors** (SimpleFOC) | Small dual-wheel legged robot; shows the BLDC route, not brushed. |

Sources:
- UMY/JRC paper: <https://journal.umy.ac.id/index.php/jrc/article/view/19448> (measured weight 3.15 kg, JGB37-520 333 RPM, 85 mm wheel radius parameter `r = 0.0425 m`)
- Yahboom repo: <https://github.com/YahboomTechnology/MicroROS-Self-balancing-Robot>
- Yahboom 520 motor table: <https://yahboom.net/study/L-MD520/14210>
- Yahboom wheel/encoder constants: <http://yahboom.net/study/microros-v2/20208> (`WHEEL_DIAMETER = 67.5`, `MOTOR_ENCODER_CIRCLE = 1320`)
- Yahboom net weight / payload: <https://openelab.io/products/yahboom-microros-visual-slam-balancing> (approx. 1.06 kg net; 4 kg max in dedicated load mode)
- Weeble: <https://github.com/BrandonKirbyson/Weeble>
- GoBilda 5202 312 RPM: <https://gobilda.com/5202-series-yellow-jacket-planetary-gear-motor-19-2-1-ratio-24mm-length-6mm-d-shaft-312-rpm-36mm-gearbox-3-3-5v-encoder/> (24.3 kg·cm = 2.38 N·m stall, 9.2 A stall, 12 V)
- Skaterbot: <https://github.com/enghoff/Skaterbot> (2,086 g, 6× DAMIAO DM-J3507-2EC, 80 mm wheels, 24 V)
- Navbot-ES02: <https://github.com/fuwei007/Navbot-ES02>

## What this means for the 333 RPM choice

1. **Same-motor evidence is positive.** The UMY two-legged wheeled robot is heavier than this robot (3.15 kg vs 2.42 kg loaded) and balances on the same JGB37-520 333 RPM motors. Smaller wheels on this robot (67 mm vs 85 mm) do not reduce the gravity torque needed to hold a lean, but they give more wheel force per unit torque and a lower top speed; the 3.15 kg robot is therefore a useful upper-weight reference.
2. **Published 333 RPM motor torque is slightly lower than the model's first estimate.** Yahboom lists the 333 RPM (MD520Z30_12V) motor at:
   - stall torque **4.8 kg·cm = 0.47 N·m**, stall current **3 A**
   - rated torque **3.3 kg·cm = 0.32 N·m** at 250 RPM, rated power ≤ 4 W
   - 11 PPR encoder, 1:30 ratio, 1320 counts per output revolution
   The earlier model used `torque_per_volt = 0.045 N·m/V` → 0.527 N·m at 11.7 V. Yahboom's 0.47 N·m corresponds to about `0.040 N·m/V`, with `back_emf ≈ 0.344 V/(rad/s)`.
3. **Re-check with the lower published torque.** Using `torque_per_volt = 0.040`, `back_emf = 0.344`, `counts_per_turn = 1320`, the 333 RPM network still passes the closed-loop balance tests:
   - 60% / 100 ms push: peak command **74–79 %**, no falls, no time on the 100 % limit
   - 60% / 200 ms push: peak command **83–91 %**, no falls, no time on the limit
   - 0.49 m/s drive: mean command **48 %**, steady 49.8 cm/s
   So the robot remains viable, but a 200 ms shove with 0.35 kg cargo can use about 90 % of the command range. Keep cargo at or below ~0.35 kg and cap drive speed at ~0.35–0.40 m/s.
4. **Do not compare payload claims directly.** Yahboom's 4 kg load-mode claim is on a low, flat 3-layer chassis with the load close to the axle. This robot carries cargo at the rear tray while standing ~47.5 cm tall with CG ~202 mm above the axle (tall pose) and ~134 mm when crouched to 70°. The 4 kg figure should not be used as a design target for the tall wheel-legged configuration.
5. **Brushed motors can balance 3+ kg, but torque class matters.** Weeble (3.4 kg) uses GoBilda 5202 planetary motors with 2.38 N·m stall each, roughly 4.5× the 333 RPM 520. Skaterbot (2.09 kg) uses brushless quasi-direct-drive motors. The 333 RPM JGB37-520 sits at the lower-torque end of the 2–3 kg class, which is why the simulation has healthy margin at 0.35 kg cargo and modest speed but little margin under hard pushes or higher speed.

## Practical limits for this build (333 RPM JGB37-520)

- Cargo tray: **≤ 0.35 kg** for normal balancing/driving; **0.40 kg only** for gentle motion, preferably crouched.
- Drive speed cap: **0.35–0.40 m/s**; do not use 0.49 m/s as the normal limit.
- Crouch when loaded: 60–70° lowers CG and inertia substantially.
- Before trusting the numbers, measure on the real motor:
  - free speed at 12 V (expect ~333 RPM at the output, ~1.17 m/s at 67 mm wheel no-load)
  - stall/lever torque (expect ~0.47–0.53 N·m)
  - encoder counts: **1320 per wheel revolution** (11 PPR × 4 × 30), not 2464
  - XY-160D PWM in the optocoupler-safe 2–5 kHz range and check its voltage/current rating against 3 A stall per motor

## GitHub / YouTube wheel-legged builds checked (no exact 2.42 kg + 333 RPM 520 match)

| Build | Link | Weight | Wheels / drive | Legs | Match to this build |
|---|---|---:|---|---|---|
| **Try Making Wheeled-Legs Balancing Bot** (YouTube) | <https://www.youtube.com/watch?v=iCJNfWUn47Q> | Not stated | **RoboSDRIVE 05** wheel motors: ~480 RPM, 1.6 N·m | RoboSDRIVE 02 | Wheel-legged, but much stronger/expensive integrated actuators; not brushed 520. |
| **VEGA** (guilleerm/ProyectoTFG) | <https://github.com/guilleerm/ProyectoTFG> | **1.380 kg** | 2× GM3506 gimbal BLDC (SimpleFOC), AS5600 | 2× DS3218MG servo, four-bar | Same architecture (ESP32 + servo legs + 2 wheels + IMU), but brushless and much lighter. |
| **Balance_On_Wheels** (KudoC0nan) | <https://github.com/KudoC0nan/Balance_On_Wheels> | Not stated (acrylic + N20, sub-kg class) | N20 brushed geared motors | MG90 micro servos, pantograph | Wheel-legged with jumping/variable height, but tiny motors. |
| **SonicRobot** (XRobots) | <https://github.com/XRobots/SonicRobot> | Not stated (large) | 2× 6374 150 kV BLDC on ODrive 3.6, 56 V | 2× ball-screw legs + load cells | Big brushed-era-style build but brushless, heavy and expensive. |
| **Wheeliebot** (ToolKnox) | <https://github.com/ToolKnox/Wheeliebot-w-Code> | Small (not stated) | 2× brushless gimbal motors | 2× STS3032 serial servos | Small wheel-legged jumper; brushless. |
| **Open-wheel-legged-balance-bot** (N-B-Studio) | <https://github.com/N-B-Studio/Open-wheel-legged-balance-bot> | Not stated | 8-DOF, STM32-H725; actuator details not in README | Legged | Fully printed wheel-legged, but no weight/motor data and not 520-class. |
| **Weeble** (BrandonKirbyson) | <https://github.com/BrandonKirbyson/Weeble> | **3.4 kg** | 2× GoBilda 5202 312 RPM brushed planetary (2.38 N·m stall) | None (2-wheel) | Closest brushed 3+ kg build; no legs, ~4.5× motor torque. |
| **Skaterbot** (enghoff) | <https://github.com/enghoff/Skaterbot> | **2.09 kg** | 6× DAMIAO DM-J3507-2EC BLDC | Wheel-legged | Closest weight + form factor; brushless. |
| **Yahboom MicroROS** | <https://github.com/YahboomTechnology/MicroROS-Self-balancing-Robot> | **1.06 kg** net | 2× 520 333 RPM, 67.5 mm wheels | None (flat chassis) | Same motors/wheels, but flat and light. |
| **Two-legged wheeled robot** (Tran et al., JRC 2023) | <https://journal.umy.ac.id/index.php/jrc/article/view/19448> | **3.15 kg** measured | 2× JGB37-520 333 RPM, 85 mm wheels | 2 legs, variable height | Closest same-motor + similar-weight evidence; paper only, no repo/video. |

Conclusion: no GitHub repo or YouTube build was found that combines **~2.4 kg + wheel-legged + JGB37-520 333 RPM brushed motors**. The nearest evidence is the UMY 3.15 kg same-motor paper, the Yahboom 1.06 kg same-motor/wheel car, Weeble's 3.4 kg brushed build with much stronger motors, and VEGA/Skaterbot for the 1.4–2.1 kg wheel-legged architecture (brushless).
