"""Puts LEO's board into a fresh Xiaozhi copy (the steps in firmware/head_leo/README.md).
python tools/head_build/prepare.py <xiaozhi folder> <Kern folder>
Stops with an error if Xiaozhi has changed and a step no longer fits."""
import json
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
XZ, KERN = Path(sys.argv[1]), Path(sys.argv[2])
BOARD = "main/boards/guition/jc4880p443c-leo"


def edit(file, pattern, new, after=False):
    path = XZ / file
    text = path.read_text(encoding="utf-8")
    found = re.search(pattern, text, re.M)
    if not found:
        sys.exit(f"{file}: cannot find {pattern!r}")
    at = found.end() if after else found.start()
    path.write_text(text[:at] + new + text[at:], encoding="utf-8")
    print("changed", file)


shutil.copytree(ROOT / "firmware/head_leo" / BOARD, XZ / BOARD)

edit("main/Kconfig.projbuild", r"^[ \t]*config BOARD_TYPE_GUITION_JC4827W543\b",
     '    config BOARD_TYPE_GUITION_JC4880P443C_LEO\n'
     '        bool "Guition JC4880P443C (LEO)"\n'
     '        depends on IDF_TARGET_ESP32P4\n')

edit("main/CMakeLists.txt", r"^[ \t]*elseif\(CONFIG_BOARD_TYPE_GUITION_JC4827W543\)",
     'elseif(CONFIG_BOARD_TYPE_GUITION_JC4880P443C_LEO)\n'
     '    set(BOARD_DIR "guition/jc4880p443c-leo")\n'
     '    set(BUILTIN_TEXT_FONT font_noto_sans_basic_30_4)\n'
     '    set(BUILTIN_ICON_FONT font_material_symbols_30_4)\n'
     '    set(DEFAULT_EMOJI_COLLECTION noto-color-emoji_64)\n')

# our flash layout: one big app slot
shutil.copy(ROOT / "firmware/head_leo/partitions/leo_16m.csv", XZ / "partitions/leo_16m.csv")

# Espressif's vision models (leo_ai_models.cc) and the storage for saved faces
MODELS = {"human_face_detect": "~0.5.3", "human_face_recognition": "~0.3.4", "pedestrian_detect": "~0.3.4",
          "hand_detect": "~0.2.2", "hand_gesture_recognition": "~0.2.2", "coco_detect": "~0.4.3"}
edit("main/idf_component.yml", r"^dependencies:[ \t]*\r?\n",
     "".join(f'  espressif/{name}:\n    version: "{v}"\n    rules:\n    - if: target in [esp32p4]\n'
             for name, v in MODELS.items()), after=True)
edit("main/CMakeLists.txt", r'^set\(MAIN_PRIV_REQUIRES_EXTRA ""\)\r?\n',
     'list(APPEND MAIN_PRIV_REQUIRES_EXTRA spiffs)\n', after=True)

# One brain: the chat model owns the talk and uses the camera as LEO's own eyes. ai_bridge/leo_server.mjs reads this too.
PHOTO_TOOL = (
    "These are your own eyes. Call this whenever the user asks what you see, asks about something they hold, wear or "
    "show you, or says this, that, here or look. The answer is what you see right now. Say it in your own words, as "
    "part of the talk, in the first person. Never mention a photo, a picture, a tool or another model. For a later "
    "question about the same thing use what you already saw, or look again when you need a new detail.\n"
    "Args:\n"
    "  `question`: what you need to know, naming the thing you are talking about.\n"
    "Return:\n"
    "  What you see."
)
path = XZ / "main/mcp_tools.cc"
text = path.read_text(encoding="utf-8")
text, found = re.subn(r'(AddTool\("self\.camera\.take_photo",\s*)(?:"(?:[^"\\]|\\.)*"\s*)+',
                      lambda m: m[1] + json.dumps(PHOTO_TOOL), text)
if found != 1:
    sys.exit("main/mcp_tools.cc: cannot find the camera tool")
path.write_text(text, encoding="utf-8")

# camera driver, switched on for our board
camera = XZ / "components/esp_cam_ov02c10"
shutil.copytree(KERN / "components/esp_cam_ov02c10", camera)
for name in ("CMakeLists.txt", "project_include.cmake"):
    path = camera / name
    text = path.read_text(encoding="utf-8")
    path.write_text(text.replace("CONFIG_KERN_BOARD_GUITION_43", "CONFIG_BOARD_TYPE_GUITION_JC4880P443C_LEO"),
                    encoding="utf-8")

# Xiaozhi's build script picks a ready-made wake word; keep our custom one (needed for LEO's phrases)
edit("scripts/build.py", r"^[ \t]*user_options\.extend\(wake_word_options\)",
     '        if "CONFIG_USE_CUSTOM_WAKE_WORD=y" in build.get("sdkconfig_append", []):\n'
     '            selected_wake_word, display_name_option = "disabled", None\n'
     '            wake_word_options = ["CONFIG_WAKE_WORD_DISABLED=n", "CONFIG_USE_ESP_WAKE_WORD=n",\n'
     '                                 "CONFIG_USE_AFE_WAKE_WORD=n", "CONFIG_USE_CUSTOM_WAKE_WORD=y"]\n'
     '            wake_word_symbols = ["CONFIG_USE_CUSTOM_WAKE_WORD"]\n')

# offline phrases in Xiaozhi's custom wake word
WAKE = "main/audio/wake_words/custom_wake_word.cc"
edit(WAKE, r'#include <cJSON\.h>\n', '\nconst char* LeoWord(int i);\nvoid AiHeard(const std::string& words);\n', after=True)
edit(WAKE, r"^[ \t]*esp_mn_commands_clear\(\);",
     '    for (int i = 0; LeoWord(i) != nullptr; i++) commands_.push_back({LeoWord(i), LeoWord(i), "leo"});\n')
path = XZ / WAKE
text = path.read_text(encoding="utf-8")
start = text.index('if (command.action == "wake") {', text.index("void CustomWakeWord::FeedSamples"))
depth, i = 0, text.index("{", start)
while True:
    depth += {"{": 1, "}": -1}.get(text[i], 0)
    if depth == 0:
        break
    i += 1
path.write_text(text[:i + 1] + ' else if (command.action == "leo") { AiHeard(command.text); }' + text[i + 1:],
                encoding="utf-8")
print("board ready")
