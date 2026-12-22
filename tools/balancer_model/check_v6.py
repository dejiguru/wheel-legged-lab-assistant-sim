"""Balance tests of the v6 robot: empty, with cargo, crouched, heavier and with weak motors.

Uses robot_model.py, the 333 RPM network and the angles in firmware/base_esp32_balance/balance_angles.h.
Run: python check_v6.py     (about half a minute). No wheel slip, turning or bumps in this model."""

import math
import pathlib
import re
from concurrent.futures import ProcessPoolExecutor
from dataclasses import replace

import nn_train as nt
import robot_model as rm

HERE = pathlib.Path(__file__).resolve().parent
HEADER = HERE.parents[1] / "firmware" / "base_esp32_balance" / "balance_angles.h"
ROWS = re.findall(r"\{(\d+\.\d+)f, (-?\d+\.\d+)f, (-?\d+\.\d+)f\}", HEADER.read_text())
TABLE = {round(float(c)): (float(a), float(b)) for c, a, b in ROWS}
BASE = rm.PARAMS["theta_ref"]
# name: mass kg, centre of mass m, inertia, crouch deg, cargo?, true balance angle against the empty robot at 36 deg
ROBOTS = {
    "empty, 36 deg": (2.02, .171, .0956, 36, 0, 0.00), "cargo, 36 deg": (2.37, .194, .1343, 36, 1, 2.64),
    "empty, 50 deg": (2.02, .149, .0763, 50, 0, 0.37), "cargo, 50 deg": (2.37, .171, .1081, 50, 1, 3.22),
    "empty, 70 deg": (2.02, .110, .0469, 70, 0, 2.28), "cargo, 70 deg": (2.37, .129, .0679, 70, 1, 5.73),
    "solid prints + cargo": (2.73, .199, .1591, 36, 1, 2.46)}


def run(job):
    name, use_table, error, motor = job
    mass, com, inertia, crouch, cargo, angle = ROBOTS[name]
    r = rm.Robot()
    r = replace(r, mass=mass, com_height=com, inertia=inertia, balance_angle=BASE + angle, free_play_deg=2.5,
                torque_per_volt=r.torque_per_volt * motor)
    model = rm.Model(r)
    p = dict(rm.PARAMS, theta_ref=BASE + (TABLE[crouch][cargo] if use_table else 0) + error)
    net = nt.Net.load(HERE / "weights" / "wheel_legged_520_333rpm.json").as_float32()
    start = lambda: list(model.state(math.radians(p["theta_ref"] - r.balance_angle), 0, 0, -1.0))
    law = lambda: nt.NetworkLqr(p, r, net.forward)
    noise = lambda: rm.SensorNoise(.02, .3, seed=5)
    stand = rm.simulate(model, law(), start(), 7500, 5000, 60, 100, 11.1, noise())
    drive = rm.simulate_drive(model, law(), start(), ((4., 0.), (5., .3), (4., 0.)), 11.1, noise())
    fell = max(abs(x.theta - r.balance_angle) for x in stand + drive) > 20
    d = rm.drive_metrics(drive, 4., 9., .3, r.dt)
    return (f"{name:21s} table {'on ' if use_table else 'off'} error {error:+.1f} motor x{motor:.2f}: "
            f"{'FELL' if fell else 'ok  '} rolls {100 * max(abs(x.x) for x in stand[:5000]):4.0f} cm, "
            f"push peak {max(abs(x.u) for x in stand[5000:]):3.0f} %, asked 0.30 m/s got {d['steady']:.2f}")


if __name__ == "__main__":
    jobs = [("cargo, 36 deg", False, 0., 1.)] + [(n, True, 0., 1.) for n in ROBOTS]
    jobs += [("cargo, 36 deg", True, .5, 1.), ("cargo, 36 deg", True, -.5, 1.), ("solid prints + cargo", True, .5, .75)]
    with ProcessPoolExecutor(2) as pool:
        for line in pool.map(run, jobs):
            print(line, flush=True)
