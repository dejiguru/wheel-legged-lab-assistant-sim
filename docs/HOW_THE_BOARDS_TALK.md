# How LEO's two boards talk

LEO has two boards. This page is the agreement between them. If you change something here, change it in both firmwares.

| Board | Job | Code |
|---|---|---|
| Main board: ESP32 NodeMCU-32S | Balance, motors, legs, lasers, safety, tuning page | `firmware/base_esp32_balance/` (Arduino) |
| Head: Guition JC4880P443C_I_W (ESP32-P4 + C6) | Voice (Xiaozhi), camera, eyes, touch, decisions, joystick page | `firmware/head_leo/` (ESP-IDF 6, added to Xiaozhi) |

**Safety lives on the main board.** Whoever drives (voice, AI or joystick), the main board refuses to go forward when a laser sees something in front, something low, or a drop. It also stops when commands stop arriving.

## Pins of the main board

| GPIO | Goes to |
|---|---|
| 25, 26, 27 | XY-160D ENA (speed), IN1, IN2: left motor |
| 14, 13, 18 | XY-160D ENB (speed), IN3, IN4: right motor |
| 32 | Left leg servo signal |
| 19 | Right leg servo signal (moved from 33) |
| 33 | Battery voltage, through 100k / 22k resistors (12.6 V becomes 2.27 V) |
| 34, 35 | Left wheel encoder A, B |
| 36, 39 | Right wheel encoder A, B |
| 21, 22 | I2C SDA, SCL (400 kHz): motion sensor and both lasers |
| 4 | XSHUT of the front laser, gets I2C address 0x30 |
| 23 | XSHUT of the floor laser, gets I2C address 0x31 |
| 16 (RX2) | from head GPIO 28 (JP1 pin 7) |
| 17 (TX2) | to head GPIO 29 (JP1 pin 9) |
| 1, 3 | USB, leave free |

GPIO 34, 35, 36 and 39 have no internal pull-up: add 10k to 3.3 V if the encoder board has none. The motion sensor MPU-6050 is at 0x68.

## Pins of the head used by LEO

| GPIO | Goes to |
|---|---|
| 28 (JP1 pin 7) | TX to the main board RX2 (GPIO 16) |
| 29 (JP1 pin 9) | RX from the main board TX2 (GPIO 17) |
| 30 | Touch sensor TTP223 signal (high = touched). Check on the board label which JP1 pin is GPIO 30; any free one of 30 to 34 works |
| 35 | Never connect: boot pin |

## The serial line

115200 baud, 8N1, plain text, one command per line, ends with `\n`. Capital letters. Numbers with a point. The main board ignores what it does not know, and a number with other letters stuck to it. The head ignores a TELEM line unless all 16 numbers are there. The head's lines and the EVENT lines also start with `\n`, so half a line before them cannot swallow them.

### Head to main board

| Line | Meaning |
|---|---|
| `MOVE v` | Speed in m/s, + = forward. Repeat about 5 to 10 times a second: it runs out after 0.5 s |
| `TURN t` | Turn, -1 to 1, + = left. Repeat like MOVE |
| `DIST m` | Drive this many metres and stop (- = back). Answers `EVENT DONE` |
| `TURNBY d` | Turn this many degrees (+ = left). Answers `EVENT DONE` |
| `STOP` | Stop driving, turning and dancing now. Keeps balancing |
| `CROUCH`, `STAND` | Legs low (58) or normal (40) |
| `HEIGHT d` | Crouch angle 36 (tall) to 62 (low) |
| `SWAY`, `BOUNCE`, `DANCE` | Gestures. `STOP` ends them |
| `CARGO g` | Grams on the tray, used when the smart stance network is off |
| `ON`, `OFF` | Allow balancing / motors off. **OFF makes him fall: hold him** |
| `GETUP` | Get up after a fall |
| `CAL` | Save the present lean as the balance angle (empty, flat floor, standing still 10 s) |
| `TUNE 1`, `TUNE 0` | Tuning Wi-Fi on or off |

### Main board to head

Ten times a second:

`TELEM state=1 lean=0.4 roll=0.1 yaw=0.0 speed=0.00 batt=11.4 front=8190 floor=260 ahead=0 drop=0 low=0 crouch=40 slope=0 load=0 enabled=1 blind=0`

`state`: 0 resting (motors off), 1 balancing, 2 fallen, 3 getting up. `ahead`, `drop`, `low`: 1 = he refuses to drive forward because of that. `blind`: 1 = he refuses because a laser gives no answer. `front`, `floor`: mm, 8190 = nothing in reach, 0 = that laser is not working. `batt`: volts, 0 = no battery wire.

At the moment it happens:

`EVENT BALANCING`, `EVENT FALLEN`, `EVENT UP`, `EVENT GETUP_FAILED`, `EVENT STALL`, `EVENT LIFTED`, `EVENT DONE`, `EVENT OBSTACLE`, `EVENT DROP`, `EVENT LOW_THING`, `EVENT CLEAR`, `EVENT LOW_BATTERY`, `EVENT SENSOR_LOST`, `EVENT CALIBRATED`, `EVENT NOT_CALIBRATED`

After `EVENT LIFTED` (picked up) or `EVENT STALL` (a wheel is stuck) the motors stay off until the head sends `ON`, so he never starts by himself in somebody's hands. After `ON` he starts when he is held upright and still for one second.

`DIST` and `TURNBY` are ignored while he is not balancing: no `EVENT DONE` comes then.

After a fall `state` stays 2 until `GETUP` works or `ON` comes, also when somebody picks him up. The head looks at `lean`: under 35 degrees he is being held, so it does not send `GETUP`.

Test of this page with the real code of both boards: `node tools/firmware_test/link_test.js`.

## Who is in charge

1. Safety on the main board
2. `STOP` from anywhere
3. Joystick page while manual control is on: voice and AI goals wait
4. A goal from voice (follow me, go one metre, turn)
5. Small social moves (head pat, looking around)
6. Standing still

Manual control starts by voice ("manual control") or from the page, and ends by voice ("autonomous"), by the page's button, or 10 seconds after the phone disconnects. When joystick messages stop for 0.3 s he stops driving at once.

There is no laser at the back, so reversing is limited to 0.15 m/s.
