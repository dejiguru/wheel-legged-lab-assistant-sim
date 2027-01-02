"""Builds the 2v2 (headless pod + 90/95 mm legs) mass table and balance angles.

The 2v2 body keeps the v7 electronics and wheels but drops the separate head, puts the
landscape screen in the torso and shortens the legs (90 / 95 mm, tie rod 99 mm).
We only know the 2v2 numbers at the 36 deg standing pose from the CAD estimate:
    empty 1.837 kg, CoM 146.1 mm above the axle, inertia 0.054 kg m^2
and 0.35 kg cargo.  The other crouch rows are scaled from the v6 table (robot_data_v6.json):
  - empty CoM and inertia follow the v6 crouch ratios,
  - empty lean offset scales the v6 horizontal CoM shift by 90/105 (leg length ratio),
  - cargo sits at hip height + 85 mm, its balance shift comes from a 70 mm lever behind the empty CoM.
Everything here is an estimate from CAD, not a measurement.  Weigh the robot and correct it.

Run: python make_2v2.py
Writes tools/viewer_3d/robot_data.json (robot, table, params) and firmware/base_esp32_balance/balance_angles.h.
"""
import json
import math
import pathlib

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[1]
DATA = ROOT / "tools" / "viewer_3d" / "robot_data.json"
V6 = ROOT / "tools" / "viewer_3d" / "robot_data_v6.json"
ANGLES = ROOT / "firmware" / "base_esp32_balance" / "balance_angles.h"

THIGH, SHIN, TIE, CRANK, ANCHOR_X, ANCHOR_Z = 90.0, 95.0, 99.0, 22.0, 34.0, -23.9
M_EMPTY, M_CARGO = 1.837, 1.837 + 0.35
COM36, I36 = 0.1461, 0.054
LEVER = 0.070            # m: cargo CoM behind the empty robot's CoM (horizontal)
CARGO_ABOVE_HIP = 0.085  # m: cargo CoM above the hip pivot (tray + 30 mm)


def shin_angle(c_deg):
    c = math.radians(c_deg)
    kx, kz = -THIGH * math.sin(c), -THIGH * math.cos(c)
    vx, vz = ANCHOR_X - kx, ANCHOR_Z - kz
    d = math.hypot(vx, vz)
    a = (CRANK * CRANK - TIE * TIE + d * d) / (2 * d)
    h = math.sqrt(max(0.0, CRANK * CRANK - a * a))
    return math.atan2(a / d * vx + h / d * vz, -(a / d * vz - h / d * vx))


def hip_mm(c_deg):
    return THIGH * math.cos(math.radians(c_deg)) + SHIN * math.cos(shin_angle(c_deg))


def table(v6):
    e36, i36 = v6[0][2], v6[0][3]
    rows = []
    for c, _mE, comE6, I6, offE6, _mC, _comC6, _IC6, _offC6, r0, r1, r2, r3 in v6:
        comE = COM36 * comE6 / e36
        IE = I36 * I6 / i36
        dx6 = comE6 * math.tan(math.radians(offE6))
        dx2 = dx6 * (THIGH / 105.0)
        offE = math.degrees(math.atan2(dx2, comE))
        hload = hip_mm(c) / 1000.0 + CARGO_ABOVE_HIP
        comC = (M_EMPTY * comE + 0.35 * hload) / M_CARGO
        IC = IE + 0.35 * hload * hload
        shift = 0.35 * LEVER / M_CARGO
        offC = offE + math.degrees(math.atan2(shift, comC))
        rows.append([c, M_EMPTY, round(comE, 5), round(IE, 6), round(offE, 3),
                     M_CARGO, round(comC, 5), round(IC, 6), round(offC, 3), r0, r1, r2, r3])
    return rows


def main():
    v6data = json.loads(V6.read_text(encoding="utf-8"))
    rows = table(v6data["table"])
    data = json.loads(DATA.read_text(encoding="utf-8"))
    teacher = json.loads((HERE / "weights" / "wheel_legged_2v2_333rpm.json").read_text())["teacher"]
    data["robot"].update({
        "mass": M_CARGO, "com_height": rows[0][6], "inertia": rows[0][7],
        "wheel_radius": 0.0335, "torque_per_volt": 0.045, "back_emf": 0.334,
    })
    data["params"].update(teacher)
    data["table"] = rows
    DATA.write_text(json.dumps(data), encoding="utf-8")

    lines = []
    for c, _mE, _e, _i, offE, _mC, _c, _ic, offC, *_ in rows:
        lines.append(f"    {{{c:.1f}f, {offE:.2f}f, {offC:.2f}f}},")
    header = f"""// How far the balance angle moves with the crouch and the cargo. Computed from the 2v2 CAD, not measured.
//
//     theta_ref = angle measured while the EMPTY robot stands in balance at 36 deg crouch
//               + balanceAngleOffsetDeg(crouch, cargo)
//
// Positive = lean forward: cargo on the rear tray pulls the centre of mass back, so the robot leans forward.
// The 2v2 has 90/95 mm legs and no separate head, so the CoM is lower (146 mm at 36 deg) and these offsets are
// estimated from the v6 table + 2v2 geometry (see tools/balancer_model/make_2v2.py). Check a few points on the
// real robot and correct the table. The cargo is taken 85 mm above the hip.
#pragma once

constexpr int BALANCE_ROWS = {len(rows)};
constexpr float BALANCE_CARGO_G = 350.0f;                 // the load of the second column
static const float BALANCE_TABLE[BALANCE_ROWS][3] = {{     // crouch deg, empty, 350 g on the tray
{chr(10).join(lines)}
}};

// Straight lines between the rows and between empty and 350 g. Outside the table the nearest value is used.
inline float balanceAngleOffsetDeg(float crouchDeg, float cargoGrams) {{
    float load = cargoGrams / BALANCE_CARGO_G;
    if (load < 0.0f) load = 0.0f;
    if (load > 1.0f) load = 1.0f;
    int i = 0;
    while (i < BALANCE_ROWS - 2 && crouchDeg > BALANCE_TABLE[i + 1][0]) i++;
    const float *a = BALANCE_TABLE[i];
    const float *b = BALANCE_TABLE[i + 1];
    float t = (crouchDeg - a[0]) / (b[0] - a[0]);
    if (t < 0.0f) t = 0.0f;
    if (t > 1.0f) t = 1.0f;
    float empty = a[1] + t * (b[1] - a[1]);
    float full = a[2] + t * (b[2] - a[2]);
    return empty + load * (full - empty);
}}
"""
    ANGLES.write_text(header, encoding="utf-8", newline="\n")
    print(f"2v2 legs: height at 36 deg {hip_mm(36):.1f} mm, at 70 deg {hip_mm(70):.1f} mm")
    for r in rows:
        print(f"  crouch {r[0]:4.0f}: empty com {r[2]*1000:5.1f} mm, offset {r[4]:.2f} deg | "
              f"cargo com {r[6]*1000:5.1f} mm, offset {r[8]:.2f} deg")
    print("wrote", DATA.relative_to(ROOT), "and", ANGLES.relative_to(ROOT))


if __name__ == "__main__":
    main()
