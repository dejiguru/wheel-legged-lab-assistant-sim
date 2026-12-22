# Smart stance network

A small second network on top of the balance network. From the robot's own sensors it works out the slope and the load,
then gives the extra motor command, the safe speed and the crouch. It runs ten times a second.

1. `node 1_find_best.js 0 2` and `node 1_find_best.js 1 2`: every slope, load, speed and crouch, how hard a push it survives.
2. `node 2_make_drives.js 0 11 260`, `1 12 260`, then after a first training `2 31 200 closed`, `3 32 200 closed`: random drives.
3. `python 3_train.py`: trains and saves into `tools/viewer_3d/robot_data.json`.
4. `node 4_compare.js`: against fixed settings. 5. `node 5_terrains.js`: every terrain, dance, getting up.
6. `python 6_export.py`: writes `firmware/base_esp32_balance/stance_net.h`. Then run `tools/viewer_3d/build_viewer.py`.

Findings: standing tall (36 deg) is the steadiest crouch on every slope from -15 to 15 deg. Safe speed (survives a 0.4 N s push):
0.45 m/s on the flat and downhill, 0.30 / 0.40 at 10 deg uphill, 0.22 / 0.30 at 15 deg uphill (empty / 350 g).
Everything is simulation; train again after weighing the robot and measuring the motors.
