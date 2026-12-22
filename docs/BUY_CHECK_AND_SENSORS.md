# Should I buy the Guition board? And which distance sensors?

Checked 2026-12-22 by reading other people's code and test reports. Nothing was built or run by us.

## Answer

**Buy it: Guition `JC4880P443C_I_W` with the OV02C10 camera.** Each important part has been shown working by someone, on this board or a very close one. One thing has no proof yet: Xiaozhi and the on-chip vision AI running at the same time. If that turns out too heavy, LEO still talks, obeys and takes photos; he just looks for people less often.

## What is proven

| Question | Evidence | Strength |
|---|---|---|
| Camera on ESP-IDF 6 | Kern has a driver for this exact board and camera, on 6.1.1 | Strong |
| Xiaozhi voice + Wi-Fi + screen on this chip | A user ran Xiaozhi 2.4.2 on the Waveshare P4 4.3 inch: P4 v1.3, C6 Wi-Fi, IDF 6.0.2. Wake word, Wi-Fi and conversation worked, with about 304 KB of fast memory still free (issue 2213) | Strong, sister board |
| This camera + Wi-Fi + screen + touch | Two Guition 10 inch boards have run this way since 11 December 2026 (sullb pull request 1). IDF 5.5.6, chip v3.2 | Good, bigger board |
| Xiaozhi + camera photo | Built into Xiaozhi's settings for the Waveshare P4 boards. One user's photo upload crashed in 2025; a developer said his fix worked, but that user still had an error (issue 1464) | Medium |
| Xiaozhi + Wi-Fi + on-chip vision AI together | Nothing found | **Not proven** |
| Xiaozhi on our exact board | No ready version found. A version for Guition's 10 inch board is waiting for approval (pull request 2165) | We must make it |

## Wi-Fi: known problems and their fixes

1. **Old Wi-Fi chip firmware.** On a tested board, the C6 came with version 2.3.0 and Wi-Fi kept disconnecting. Updating it to 2.12.x fixed it. Updating needs a 3.3 V USB-to-serial link. The NodeMCU-32S can do this job, so an adapter is optional: join its EN pin to GND (its own chip stays off), then GND to GND, its TX pin to C6_U0TXD and its RX pin to C6_U0RXD (same to same, not crossed). Not tried by us. Steps: https://github.com/ultramcu/guition-jc4880p443c-i-w
2. **Crash at start, or freezing in conversation.** Fix: `CONFIG_ESP_HOSTED_MEMPOOL_PREFER_SPIRAM=y`.
3. **On the older v1.3 chip, that fix needs a 64-byte L2 cache line.** With 128 bytes, Wi-Fi sending fails (esp-hosted-mcu issue 219).
4. **Screen stays black with the standard driver.** Use the setup from Kern or from the page in point 1.

## Memory: does it fit?

**Large memory (PSRAM, 32 MB). Our estimate:**

| Part | About |
|---|---|
| Program, copied to PSRAM for speed | 4 MB |
| Screen, two pictures of 480 x 800 | 1.5 MB |
| Camera, three pictures of 800 x 800 | 3.8 MB |
| Wake word and sound clean-up | 1.5 MB |
| Offline English commands | 2.9 MB |
| Vision models and their working space | 6 MB |
| Photo, Wi-Fi, menus | 2.5 MB |
| **Total** | **about 22 of 32 MB** |

**Storage (flash, 16 MB) is tighter.** Xiaozhi gives the program 3.9 MB (twice, for updates) and 8 MB for everything else. In that 8 MB:

- English commands: 2.7 MB
- Face finding 0.2, face recognition 1.3, person finding 0.4, hand signs 1.5: 3.4 MB
- Left for fonts, eyes and recorded phrases: about 1.9 MB

It fits. Do not also store the large YOLO models (about 3 MB each) unless they go on a microSD card.

**Fast internal memory** is what usually runs out on this chip. Another P4 board fell to 36 KB free and froze before fix 2; after it, about 134 KB stayed free. Watch this number in every test.

## Speed: does it fit?

- Core 0: Xiaozhi, sound (25 to 30 %), screen, Wi-Fi.
- Core 1: vision. Finding a person takes about 60 ms, so 8 times per second is about half of the core.
- One vision model at a time. Balance is on the other ESP32, so a slow head cannot make LEO fall.

This is an estimate, not a measurement.

## What to check when buying

1. The name is `JC4880P443C_I_W`.
2. The camera is **included**, and it is OV02C10.
3. Chip version v1.x or v3.x: both can work, but they need different builds.
4. The seller accepts returns.
5. Also buy: the 8 ohm 2 W speaker with an MX 1.25 2-pin plug.

## First tests when it arrives, while it can still be returned

1. The factory program starts; screen and touch work.
2. Read the chip version.
3. Camera picture with Kern's driver.
4. Wi-Fi stays connected for 30 minutes.
5. Xiaozhi conversation.
6. Xiaozhi + camera + person finding, watching free memory.

---

# Distance sensors

## Decision: still two sensors, but move the top one

| Position | Use | Keep? |
|---|---|---|
| Front, straight ahead | Stops before walls, chairs, people | **Yes** |
| Top of the head, facing up | Sees a low table above him | **No** |
| Front, pointing down at the floor | Sees stairs and table edges | **Yes, move the top one here** |

**Why not the top.** It looks straight up, so it sees the table only when his head is already under it. Crouching also lowers him only about 8.5 cm (47.5 to 39 cm).

**Does he need the floor sensor for hills?** No. He feels a slope through his lean and motors. The floor sensor is for a **drop**: he cannot feel a stair until he is already falling. It is not needed to balance. If LEO will never go near stairs or on a table, it can be left out.

## No multiplexer

Both VL53L0X sensors start with the same address (0x29), which is why people buy a multiplexer. Each sensor has a reset pin (XSHUT), so the ESP32 can wake them one at a time and give each a new address. The assembly manual already plans this.

| Wire | Front sensor | Floor sensor |
|---|---|---|
| 3.3 V, GND | shared | shared |
| SDA (GPIO 21), SCL (GPIO 22) | shared | shared |
| XSHUT | GPIO 4 | GPIO 23 (was the top sensor) |
| Address | 0x30 | 0x31 |

Join the four shared wires from the front sensor to the floor sensor. Only one wire is new, and none go up the neck, so this is **simpler** than before.

The balance sensor (MPU-6050) is on the same two data wires. Keep laser reads short so they never delay balancing.

## Where the floor sensor points

Calculated for the tall stance, not tested:

- It sits at the bottom front of the torso, about 19 cm above the floor, tilted **48 degrees down**.
- It hits the floor about 22 cm ahead of the wheels, at a distance of about 26 cm.
- A drop makes that distance suddenly longer. On a 10 degree downhill it grows by only a few centimetres, so the program can tell a ramp from a stair.
- The expected distance changes when he leans or crouches, so the program must correct for both.
- Top speed is limited to 0.3 m/s because of this. In simulation he then stops with the wheels about 3 cm before the edge. At 0.35 m/s nothing is left.
- Black, shiny or sunlit floors can confuse this laser. If he gets no reading, he should slow down, not trust it.

**Done:** the torso has a pocket for it at the bottom front (2 screws M3 x 8, from outside). It clears the skids. The hole in the head is gone; a **TTP223 touch sensor** now sits under the roof there, so LEO feels a pat on the head. It needs 3 short wires to the screen board and nothing through the neck.

## Sources

- https://github.com/odudex/Kern
- https://github.com/78/xiaozhi-esp32 issues 2213, 1464; pull requests 2165, 2502; `partitions/v2/16m.csv`
- https://github.com/espressif/esp-hosted-mcu/issues/219
- https://github.com/sullb/esphome-p4-csi-camera/pull/1
- https://github.com/ultramcu/guition-jc4880p443c-i-w
- Model sizes: https://github.com/espressif/esp-dl and https://github.com/espressif/esp-sr
- Wiring: `docs/ENGINEERING_AND_ASSEMBLY_MANUAL.md`
