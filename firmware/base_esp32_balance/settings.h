// Every setting of the tuning page: one line each. The page builds its sliders from this list, and the tests read it too.
// Limits marked "tested" were driven, turned, swayed and pushed in simulation at both ends (tools/firmware_test/run.js sliders).
#pragma once

struct Setting { const char *key, *group, *label, *help; float lo, hi, step, start; };

enum SettingId { S_BASE, S_STRENGTH, S_DAMPING, S_HOLD, S_SMART, S_SPEED, S_ACCEL, S_STOP, S_TURN_P, S_TURN_I, S_LEVEL, S_SWAY, S_TRIM_L, S_TRIM_R,
                 S_FLIP_ML, S_FLIP_MR, S_FLIP_EL, S_FLIP_ER, S_FLIP_PITCH, S_FLIP_ROLL, S_FLIP_YAW, S_FLOOR, S_AUTO, SETTINGS };

static const Setting SETTING[SETTINGS] = {
  {"base", "Balance", "Balance angle", "He slowly leans or creeps forward: lower it. Backward: raise it.", -3, 3, 0.05f, 0.3f},                      // tested
  {"strength", "Balance", "Reaction strength", "Lazy and falls: raise it. Shakes or buzzes: lower it.", 0.7f, 1.3f, 0.01f, 1},                          // tested
  {"damping", "Balance", "Calmness", "Rocks back and forth: raise it. Fine fast shaking: lower it.", -0.3f, 0.5f, 0.01f, 0},                            // tested
  {"hold", "Balance", "Stay in place", "Wanders away: raise it. Slow swinging around his place: lower it.", 0, 150, 1, 91.7f},                          // tested
  {"smart", "Balance", "Smart stance network", "Feels slope and load. Turn it off while you find the balance angle.", 0, 1, 1, 1},
  {"speedCap", "Driving", "Top speed (m/s)", "He can stop in time at stairs up to this limit.", 0.1f, 0.3f, 0.01f, 0.25f},                               // tested
  {"accel", "Driving", "Acceleration (m/s2)", "How quickly he speeds up and slows down.", 0.1f, 0.6f, 0.01f, 0.4f},                                    // tested
  {"stopAt", "Driving", "Stop distance (mm)", "How close something in front may come.", 150, 600, 10, 300},
  {"turn.kp", "Turning", "Turn strength", "Turns lazily: raise it. Twitches: lower it.", 10, 50, 1, 30},                                               // tested
  {"turn.ki", "Turning", "Hold direction", "Drifts to one side: raise it.", 50, 300, 5, 200},                                                          // tested
  {"levelGain", "Legs", "Leg levelling", "Legs too slow on uneven floor: raise it. Legs shake: lower it. 0 = off.", 0, 12, 0.5f, 4},                   // tested
  {"swayDeg", "Legs", "Sway size (degrees)", "Size of the side-to-side dance.", 2, 10, 0.5f, 6},                                                       // tested
  {"trimL", "Legs", "Left leg trim (degrees)", "Make both legs equal while the motors are off.", -15, 15, 0.5f, 0},
  {"trimR", "Legs", "Right leg trim (degrees)", "Make both legs equal while the motors are off.", -15, 15, 0.5f, 0},
  {"flipML", "First check", "Flip left motor", "Test button: the wheel must roll forward.", 0, 1, 1, 0},
  {"flipMR", "First check", "Flip right motor", "Test button: the wheel must roll forward.", 0, 1, 1, 1},
  {"flipEL", "First check", "Flip left counter", "Roll the wheel forward by hand: its number must go up.", 0, 1, 1, 0},
  {"flipER", "First check", "Flip right counter", "Roll the wheel forward by hand: its number must go up.", 0, 1, 1, 1},
  {"flipPitch", "First check", "Flip lean", "Tip him forward: lean must go up.", 0, 1, 1, 0},
  {"flipRoll", "First check", "Flip side tilt", "Lift his left side: side tilt must go up.", 0, 1, 1, 0},
  {"flipYaw", "First check", "Flip turning", "Turn him left by hand: turning must go up.", 0, 1, 1, 0},
  {"floor", "First check", "Use the floor laser", "Turn it off only for tests on a stand.", 0, 1, 1, 1},
  {"auto", "First check", "Balance by himself after power on", "Leave it off until everything works.", 0, 1, 1, 0},
};
