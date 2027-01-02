# LEO wiring

Work with the battery unplugged. Do the power first, measure it, then the thin wires.

## 1. Power

![Power wiring](wiring_power.svg)

| From | To | Wire |
|---|---|---|
| Battery + (XT60) | Switch, then 15 A fuse, then BAT + joint | 14 AWG |
| Battery - | GND joint | 14 AWG |
| BAT + joint | Motor driver XY-160D power + | 14 AWG |
| BAT + joint | UBEC in (jumper on **6.0 V**) | 16 AWG |
| BAT + joint | Mini560 number 1 in, number 2 in | 18 AWG |
| Motor driver OUT1, OUT2 | Left motor M1, M2 | 16 AWG |
| Motor driver OUT3, OUT4 | Right motor M1, M2 | 16 AWG |
| UBEC out | Both leg servos: red = 6 V, brown = GND | 16 AWG |
| Mini560 number 1 out | Head, plug JP1: pin 25 = 5 V, pin 5 or 6 = GND | 18 AWG |
| Mini560 number 2 out | Main board: 5V and GND. The motion sensor VCC also takes its 5 V here | 18 AWG |
| 2 capacitors, 470 to 1000 uF, 25 V | On the motor driver's power screws. Long leg = + | |

- Set each Mini560 to 5.0 V and the UBEC to 6.0 V, and **measure before you connect a board**.
- The two 5 V supplies stay separate. Only their GND is shared.
- Wheel encoders get **3.3 V only**.
- Never plug in USB while the battery switch is on.

## 2. Signals

![Signal wiring](wiring_signals.svg)

| Main board pin | Goes to |
|---|---|
| 25, 26, 27 | Motor driver ENA, IN1, IN2 (left motor) |
| 14, 13, 18 | Motor driver ENB, IN3, IN4 (right motor) |
| 3V3 | Motor driver small +5V pin, both encoders VCC, both lasers VIN |
| GND | Motor driver small GND pin, encoders, lasers, motion sensor, servos, head |
| 32 | Left leg servo signal |
| 19 | Right leg servo signal |
| 33 | Battery voltage (optional if using INA219 below) |
| 34, 35 | Left encoder C1, C2 |
| 36, 39 (also marked VP, VN) | Right encoder C1, C2 |
| 21 (SDA), 22 (SCL) | Motion sensor, both lasers, and INA219 fuel gauge (all on the same two wires) |
| 4 | Front laser XSHUT |
| 23 | Floor laser XSHUT |
| 16 (RX2) | Head JP1 pin 7 (GPIO 28) |
| 17 (TX2) | Head JP1 pin 9 (GPIO 29) |

You do not need a multiplexer: the XSHUT wires let the main board give each laser its own address.

**Battery fuel gauge (INA219 — replaces the divider).** Wire `VCC → 3V3`, `GND → GND`, `SDA → GPIO 21`, `SCL → GPIO 22`. Default I2C address is **`0x40`** (no clash with MPU-6050 `0x68` or lasers `0x30/0x31`).
- **Important (`R100` shunt limit):** stock INA219 boards have a `0.1 Ω` (`R100`) shunt, rated for **`3.2 A` max**. Do **NOT** pass full motor + servo current through a stock `R100` board (peaks hit `5–15 A` and cause voltage drop/heat).
- **Safe options:** (a) feed **`VIN+` from `BAT+`** (after switch & `15 A` fuse) and leave `VIN-` for the **logic rail only** (both Mini560s, `< 1 A`) — or leave `VIN-` open for exact voltage reading with zero drop; or (b) replace `R100` with a **`0.01 Ω` (`R010`, 2–3 W) shunt** for full-robot current up to `~32 A`.
- *(Legacy divider fallback if not using INA219: solder 100k from BAT+ to mid, 22k from mid to GND, 100 nF across 22k, mid to GPIO 33. Must measure ~2.3 V full, never > 3.3 V.)*

**Encoders.** Pins 34, 35, 36 and 39 have no pull-up inside. If a wheel does not count, add 10k from that pin to 3.3 V. Wire colours differ between motors, so read the marks on the motor's small board.

## 3. In the head

| Part | Goes to |
|---|---|
| Touch sensor TTP223 VCC, GND | 3.3 V and GND on JP1 |
| Touch sensor I/O | GPIO 30 on JP1 |
| Speaker | Speaker plug of the screen board |
| Camera | Flat cable, comes with the board |

- **Check on the real board:** which JP1 pin is GPIO 30, and which one is 3.3 V. The pins I am sure of are 5 and 6 (GND), 7, 9 and 25. If GPIO 30 is not there, use any free one of 31 to 34 and change `TOUCH_SENSOR_GPIO` in the head's `config.h`.
- Never connect JP1 pin 15 (GPIO 35): the head would not start.
- JP1 pins 20, 22, 24 and 26 belong to the Wi-Fi chip. Use them only to update that chip.
- Only 4 wires go through the neck: 5 V, GND and the two serial wires.

## 4. First power-on

1. Battery out. Check with the meter that BAT + and GND are not touching each other.
2. Boards, servos and motors unplugged. Switch on. Measure 6.0 V and both 5.0 V. Switch off.
3. Connect the main board and sensors. Open the tuning page and do "First check". Wheels in the air.
4. Connect the motors, then the servos, then the head. Test after each one.

The pictures are made by `tools/wiring/make_wiring.py`.
