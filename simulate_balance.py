"""
MuJoCo Self-Balancing & Crouch Simulation for Wheel-Legged AI Lab Assistant
Run:
    pip install mujoco
    python simulate_balance.py
"""
import math
import time
import mujoco
import mujoco.viewer


def quat_to_pitch(q):
    """Return pitch angle (radians) from MuJoCo quaternion [w, x, y, z]."""
    w, x, y, z = q
    sinp = 2.0 * (w * y - z * x)
    sinp = max(-1.0, min(1.0, sinp))
    return math.asin(sinp)


def main():
    model = mujoco.MjModel.from_xml_path("robot.xml")
    data = mujoco.MjData(model)

    # PD Balance Gains (tuned for ~1.5 kg frame + 400g rear cargo)
    kp_pitch = 4.5
    kd_pitch = 0.45
    kp_vel = 0.08
    target_pitch = 0.025  # slight forward lean (~1.4 deg) to offset 400g rear tray

    with mujoco.viewer.launch_passive(model, data) as viewer:
        start = time.time()
        while viewer.is_running():
            step_start = time.time()
            t = data.time

            # 1. Read torso pitch & pitch rate
            q = data.qpos[3:7]
            pitch = quat_to_pitch(q)
            pitch_rate = data.qvel[4]  # angular velocity around Y

            # 2. Average wheel speed for position/velocity hold
            wheel_vel = 0.5 * (data.qvel[8] + data.qvel[11])

            # 3. Smooth crouch-and-stand cycle every 6 seconds
            crouch_offset = 0.22 * (0.5 - 0.5 * math.cos(2 * math.pi * t / 6.0))
            data.ctrl[0] = crouch_offset           # left_hip
            data.ctrl[1] = crouch_offset           # right_hip
            data.ctrl[2] = -2.0 * crouch_offset    # left_knee (4-bar keeps ankle aligned)
            data.ctrl[3] = -2.0 * crouch_offset    # right_knee

            # 4. Self-balancing wheel torque command
            torque = kp_pitch * (pitch - target_pitch) + kd_pitch * pitch_rate + kp_vel * wheel_vel
            torque = max(-0.65, min(0.65, torque))
            data.ctrl[4] = torque
            data.ctrl[5] = torque

            mujoco.mj_step(model, data)
            viewer.sync()

            elapsed = time.time() - step_start
            if elapsed < model.opt.timestep:
                time.sleep(model.opt.timestep - elapsed)


if __name__ == "__main__":
    main()
