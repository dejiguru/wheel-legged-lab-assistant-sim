"""Webots Python Controller: Self-Balancing + Crouch Cycle for Wheel-Legged Lab Assistant."""
import math
from controller import Robot


def main():
    robot = Robot()
    timestep = int(robot.getBasicTimeStep())

    imu = robot.getDevice("imu")
    gyro = robot.getDevice("gyro")
    imu.enable(timestep)
    gyro.enable(timestep)

    left_hip = robot.getDevice("left_hip")
    right_hip = robot.getDevice("right_hip")
    left_knee = robot.getDevice("left_knee")
    right_knee = robot.getDevice("right_knee")

    left_wheel = robot.getDevice("left_wheel")
    right_wheel = robot.getDevice("right_wheel")
    left_wheel.setPosition(float("inf"))
    right_wheel.setPosition(float("inf"))
    left_wheel.setVelocity(0.0)
    right_wheel.setVelocity(0.0)

    # PD Balance Gains (for ~2.0 kg + 400g rear cargo)
    kp = 55.0
    kd = 6.0
    target_pitch = -0.02  # slight lean to offset 400g rear tray

    while robot.step(timestep) != -1:
        t = robot.getTime()
        _, pitch, _ = imu.getRollPitchYaw()
        _, pitch_rate, _ = gyro.getValues()

        # Smooth crouch-and-stand cycle every 6s
        crouch = 0.25 * (0.5 - 0.5 * math.cos(2.0 * math.pi * t / 6.0))
        left_hip.setPosition(crouch)
        right_hip.setPosition(crouch)
        left_knee.setPosition(-2.0 * crouch)
        right_knee.setPosition(-2.0 * crouch)

        # Wheel velocity command (clamped to 280 RPM = 29.3 rad/s)
        vel = kp * (pitch - target_pitch) + kd * pitch_rate
        vel = max(-29.3, min(29.3, vel))
        left_wheel.setVelocity(vel)
        right_wheel.setVelocity(vel)


if __name__ == "__main__":
    main()
