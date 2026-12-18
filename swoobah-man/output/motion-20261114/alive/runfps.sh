node fps.mjs desktop_1x 1600 900 1 0 1 2 > log_fps_d1.txt 2>&1
node fps.mjs desktop_cpu4x 1600 900 1 0 4 2 > log_fps_d4.txt 2>&1
node fps.mjs phone_1x 390 844 3 1 1 2 > log_fps_p1.txt 2>&1
node fps.mjs phone_cpu4x 390 844 3 1 4 2 > log_fps_p4.txt 2>&1
node idle.mjs desktop > log_idle.txt 2>&1
