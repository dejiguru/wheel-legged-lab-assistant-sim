@echo off
REM Exports all printable STL files from robot_assembly.scad
if not exist stl mkdir stl

set OPENSCAD=openscad
if exist "C:\Program Files\OpenSCAD\openscad.exe" set OPENSCAD="C:\Program Files\OpenSCAD\openscad.exe"
if exist "C:\Users\Admin\.gemini\antigravity\scratch\tools\openscad-2021.01\openscad.com" set OPENSCAD="C:\Users\Admin\.gemini\antigravity\scratch\tools\openscad-2021.01\openscad.com"

for %%P in (torso torso_lid head_front head_back_cover rear_tray thigh_link_left thigh_link_right shin_motor_mount_left shin_motor_mount_right tie_rod) do (
    echo Exporting %%P.stl ...
    %OPENSCAD% -D "part=\"%%P\"" -D "show_electronics=false" -o "stl\%%P.stl" robot_assembly.scad
)

echo Done! All STLs saved in stl\
pause
