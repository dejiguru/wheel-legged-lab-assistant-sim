// How far the balance angle moves with the crouch and the cargo. Computed from the v6 CAD, not measured.
//
//     theta_ref = angle measured while the EMPTY robot stands in balance at 36 deg crouch
//               + balanceAngleOffsetDeg(crouch, cargo)
//
// Positive = lean forward: cargo on the rear tray pulls the centre of mass back, so the robot leans forward.
// The cargo is taken 30 mm above the tray centre. Ramp theta_ref over about a second when the crouch or cargo
// changes. Check a few points on the real robot and correct the table.
#pragma once

constexpr int BALANCE_ROWS = 8;
constexpr float BALANCE_CARGO_G = 350.0f;                 // the load of the second column
static const float BALANCE_TABLE[BALANCE_ROWS][3] = {     // crouch deg, empty, 350 g on the tray
    {36.0f, 0.00f, 2.64f},
    {40.0f, 0.15f, 2.83f},
    {45.0f, 0.26f, 3.02f},
    {50.0f, 0.37f, 3.22f},
    {55.0f, 0.53f, 3.50f},
    {60.0f, 0.82f, 3.92f},
    {65.0f, 1.36f, 4.62f},
    {70.0f, 2.28f, 5.73f},
};

// Straight lines between the rows and between empty and 350 g. Outside the table the nearest value is used.
inline float balanceAngleOffsetDeg(float crouchDeg, float cargoGrams) {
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
}
