// Smart event classifier neural network v2 for LEO 2v2 (trained with real physics.js rollouts).
// Classes: 0=NORMAL, 1=LIFTED, 2=STUCK, 3=SLIPPING, 4=PUSHED
// Shape: 6 -> 16 -> 5 (197 weights), tanh hidden, argmax output.
// SHA-256: eaa3913b288844246e02092a6933f355b1399efa1b9c4dfc24b489477566c7fc
// Held-out accuracy: 1464/1477 (99.12%)
#pragma once
#include <math.h>
#include <stdint.h>

constexpr int EVT_IN = 6;
constexpr int EVT_H = 16;
constexpr int EVT_OUT = 5;
constexpr uint32_t EVT_NET_ID = 0xeaa3913bu;

enum LeoMotionClass { MC_NORMAL = 0, MC_LIFTED = 1, MC_STUCK = 2, MC_SLIPPING = 3, MC_PUSHED = 4 };

static const float EVT_W0[EVT_IN][EVT_H] = {
    {-0.9679844f, 0.006932879f, 0.6571044f, -1.187054f, 0.8470051f, -0.8927687f, -0.6294290f, -1.526943f, -1.813637f, 0.9395539f, 0.1431466f, 0.7066836f, -0.5609924f, -0.4102947f, -1.548185f, 3.000201f},
    {-4.307572f, -3.121059f, -1.214255f, -2.701231f, -2.395551f, -2.202948f, 5.404643f, 4.465414f, 1.189260f, 0.9073246f, 0.9921274f, 6.277245f, -4.111207f, -3.234508f, 0.3770856f, -0.9376002f},
    {1.055553f, 0.8806084f, 3.004864f, -2.547726f, 1.992592f, 0.02580145f, 2.927105f, -0.6510805f, -2.152095f, -2.964696f, -0.7413648f, -1.645532f, -1.213710f, 1.761261f, 4.797788f, -1.296291f},
    {-0.5489852f, -0.3191272f, -1.333995f, 1.457295f, -2.063667f, -1.193400f, -1.769635f, -0.3015906f, 2.562443f, 0.3732753f, 1.953585f, -0.3066728f, -0.08766317f, -1.282992f, -0.009587772f, -1.337839f},
    {5.400904f, -0.06614599f, 0.4784680f, 0.8759958f, -0.4487412f, -0.8459921f, 0.2104384f, -1.256733f, 0.4076162f, 0.4122796f, 1.281032f, 1.500117f, -1.628834f, -1.071334f, -1.377937f, -0.2512164f},
    {1.386631f, 1.279213f, -0.4659254f, -1.754432f, 1.057940f, -0.3891552f, 3.232057f, 1.258747f, -1.348183f, 1.933543f, -0.1919990f, -2.421660f, -0.1723304f, 1.960263f, -0.5023305f, -1.689244f},
};
static const float EVT_B0[EVT_H] = {0.3580363f, -0.8265537f, -0.5250710f, -0.4914687f, 0.1328643f, 1.963096f, 0.2116537f, 0.4402825f, 0.1244211f, -0.9200310f, -1.452808f, 0.05486783f, 1.969551f, 0.6082156f, 0.1803492f, 1.001122f};
static const float EVT_W1[EVT_H][EVT_OUT] = {
    {0.6975620f, -1.455113f, 0.04782961f, 3.001035f, -1.897768f},
    {-0.3049153f, 2.645029f, 0.2308267f, -0.4673830f, -1.401763f},
    {0.5780959f, 2.168348f, -1.079648f, -3.218653f, 1.241177f},
    {-1.773262f, -0.02521947f, 3.286873f, -0.02590386f, -1.949789f},
    {1.174343f, 1.905608f, -1.657357f, -0.3519857f, -1.315234f},
    {1.278974f, -2.000135f, -0.4643248f, -0.4532029f, -1.955198f},
    {0.6671621f, -0.2559559f, -2.905245f, 1.335598f, 1.710972f},
    {0.6001659f, -1.416465f, -3.576959f, 2.847216f, 0.7378900f},
    {-0.7644600f, -1.916488f, 1.238335f, 1.737656f, 0.2552124f},
    {-1.508019f, -0.9034989f, 0.06791670f, 3.229406f, -0.9141680f},
    {-1.551466f, 1.477778f, 2.442292f, -0.07687906f, 1.178911f},
    {0.03001260f, -2.271741f, -0.7487589f, -1.693246f, 2.491497f},
    {1.394670f, -1.142518f, 2.323025f, 0.8948108f, -2.957589f},
    {0.7524360f, 1.900454f, -2.070674f, 1.212340f, -1.910600f},
    {-0.1055342f, 1.387619f, -4.346909f, -3.494462f, 4.267729f},
    {1.947134f, -0.7597041f, 2.090572f, -2.283509f, -0.3526101f},
};
static const float EVT_B1[EVT_OUT] = {0.07450593f, -1.367467f, -0.07405051f, 0.4113401f, -1.119518f};

inline int eventNetClassify(float tiltDeg, float rateDegS, float speedMs, float motorPct, float setMs, float rimSpeedMs) {
  float x0 = fabsf(tiltDeg) / 35.0f; if (x0 > 2.0f) x0 = 2.0f;
  float x1 = fabsf(rateDegS) / 200.0f; if (x1 > 2.0f) x1 = 2.0f;
  float x2 = fabsf(speedMs); if (x2 > 2.0f) x2 = 2.0f;
  float x3 = fabsf(motorPct) / 100.0f; if (x3 > 1.5f) x3 = 1.5f;
  float x4 = fabsf(speedMs - setMs) / 0.5f; if (x4 > 2.0f) x4 = 2.0f;
  float x5 = fabsf(rimSpeedMs); if (x5 > 2.0f) x5 = 2.0f;
  const float x[EVT_IN] = {x0, x1, x2, x3, x4, x5};
  float h[EVT_H];
  for (int j = 0; j < EVT_H; j++) {
    float s = EVT_B0[j];
    for (int i = 0; i < EVT_IN; i++) s += x[i] * EVT_W0[i][j];
    h[j] = tanhf(s);
  }
  int bestK = 0;
  float bestS = -1e9f;
  for (int k = 0; k < EVT_OUT; k++) {
    float s = EVT_B1[k];
    for (int j = 0; j < EVT_H; j++) s += h[j] * EVT_W1[j][k];
    if (s > bestS) { bestS = s; bestK = k; }
  }
  return bestK;
}
