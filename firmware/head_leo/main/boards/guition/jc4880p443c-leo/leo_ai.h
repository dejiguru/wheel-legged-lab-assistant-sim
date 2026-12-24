// The slots for the AI models that run on the head itself (docs/P4_ONBOARD_AI.md).
// A slot is empty until a model is put into it in leo_ai_models.cc. Empty slots cost nothing, and LEO
// says honestly that he cannot do that yet.
// Hearing, the wake word, the conversation and "what is this?" are Xiaozhi's work and need no slot.
// Compiles. NOT TRIED ON THE BOARD YET.
#pragma once
#include <functional>
#include <string>

#include "leo_head.h"

enum class AiSlot { Person, Face, Owner, Hand, Motion, Objects };     // in the order of kSlot in leo_ai.cc
constexpr int kAiSlots = 6;

struct AiSeen {
    bool found = false;
    float x = 0;                 // -1 his left .. 1 his right (middle of the box)
    float y = 0;                 // -1 down .. 1 up
    float size = 0;              // height of the box as a share of the picture height, 0..1
    float width = 0;             // width of the box as a share of the picture width, 0..1
    std::string label;           // Owner: "owner" or "guest". Hand: "five", "like" ... Objects: "chair, bottle"
};
// Looks at one picture. Runs in the AI task, never in the balance or the sound task.
using AiModel = std::function<AiSeen(const Jpeg& picture)>;

void AiInstall(AiSlot slot, AiModel model);              // fills a slot
bool AiReady(AiSlot slot);                               // is there a model in it?
std::string AiReport();                                  // "person: ready, face: not loaded, ..."
void AiStart();                                          // loads the models and starts the AI task

// Learning the owner's face. The model gives these two functions together with the Owner slot.
void AiInstallEnroll(std::function<bool(const Jpeg&)> save, std::function<bool()> somebody_saved);
bool AiOwnerSaved();
bool AiEnrollOwner();                                    // saves the face now in view; false = did not work
bool AiSeesOwner();                                      // recognised in the last 20 seconds

// Offline words and hand signs: the lists are in leo_words.cc.
const char* LeoWord(int i);                              // phrase number i, nullptr after the last one
void AiHeard(const std::string& words);                  // called by Xiaozhi's CustomWakeWord (see README)
void AiSaw(const std::string& sign);                     // called with every result of the Hand slot

void AiInstallModels();                                  // leo_ai_models.cc: the only file to edit for a new model

// The brain's side (leo_brain.cc)
// fallen or driven by hand / standing, looks at people / follows or looks for a person / any other move
enum class EyesJob { Nothing, Meet, Track, Busy };
EyesJob BrainEyesJob();
void BrainSeesPerson(bool seen, float x, float width);
void BrainDo(const std::string& action, const std::string& why);      // why: the line shown under his eyes
