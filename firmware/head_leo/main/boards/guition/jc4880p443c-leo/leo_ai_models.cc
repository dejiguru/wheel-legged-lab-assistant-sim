// Put the AI models in here, one at a time. This is the only file to edit for a new model.
//
// The models are Espressif's, from https://github.com/espressif/esp-dl (folder "models"):
//   AiSlot::Person   pedestrian_detect        about 50 ms    "follow me", "come here"
//   AiSlot::Face     human_face_detect        about 15 ms    his eyes look at you
//   AiSlot::Owner    human_face_recognition   about 85 ms    owner or guest (needs human_face_detect too)
//   AiSlot::Hand     hand_detect + hand_gesture_recognition  about 75 ms    9 hand signs, see leo_words.cc
//   AiSlot::Motion   motion_detect            slot only: nothing uses it yet
//   AiSlot::Objects  a small YOLO             slot only: nothing uses it yet
//
// How to add one:
//   1. Add the model's component in main/idf_component.yml, as its README in esp-dl says.
//   2. Write a function like the example: decode the JPEG, run the model, fill in AiSeen.
//   3. AiInstall(...) it below. Start with Person.
//
// Example (the two capital lines are the model's own calls: copy them from its example in esp-dl):
//
//   AiSeen FindPerson(const Jpeg& picture) {
//       AiSeen seen;
//       // DECODE picture.data INTO AN RGB IMAGE
//       // RUN THE MODEL; take the biggest box: left, top, right, bottom in pixels
//       // seen.found = true;
//       // seen.x = (left + right) / picture.width - 1.0f;
//       // seen.y = 1.0f - (top + bottom) / picture.height;
//       // seen.size = (bottom - top) / (float)picture.height;
//       return seen;
//   }
#include "leo_ai.h"

void AiInstallModels() {
    // AiInstall(AiSlot::Person, FindPerson);
    // AiInstall(AiSlot::Face, FindFace);
    // AiInstall(AiSlot::Owner, WhoIsIt);
    // AiInstallEnroll(SaveFace, SomebodySaved);         // together with Owner
    // AiInstall(AiSlot::Hand, ReadHand);
}
