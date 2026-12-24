// LEO's face and screens (LVGL 9, 480 x 800 portrait).
//
// How it works: other tasks only leave "wishes" (a feeling, where to look, a note, a screen).
// One LVGL timer (every 40 ms, about 25 pictures a second) reads them, moves the face a
// little towards the wish and redraws it. The face is one object with its own draw event:
// rounded boxes, lines, circles and triangles. No pictures, no canvas.
// The demo page tools/face_demo/index.html draws the same thing from the same table
// (check with: node tools/face_demo/check.js).
// Compiles. NOT TRIED ON THE BOARD YET.
#include "leo_face.h"

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <ctime>
#include <mutex>

#include <esp_random.h>
#include <esp_timer.h>
#include <src/misc/cache/instance/lv_image_cache.h>

#include "application.h"
#include "jpeg_to_image.h"
#include "lvgl_theme.h"

namespace {

// ------------------------------------------------------------------ the feelings

// Extras drawn on top of the eyes (can be combined with |).
enum {
    X_HEART = 1, X_SPIRAL = 2, X_TEARS = 4, X_GLASSES = 8, X_QUESTION = 16, X_BLUSH = 32,
    X_TONGUE = 64, X_ZZZ = 128, X_BOUNCE = 256, X_SWEAT = 512, X_SHAKE = 1024, X_SWAY = 2048,
    X_KISS = 4096
};

// One eye: width, height, corner radius, down shift (pixels); upper lid (% of height),
// its slope (pixels, + = inner end lower = cross, - = inner end higher = sad); lower lid (%).
struct Eye { int w, h, r, dy, top, slope, bot; };
struct Brow { int gap, tilt; };                  // pixels above the eye; + tilt = inner end lower
struct Mouth { int w, curve, open, skew; };      // width, smile (+) or frown (-), opening, one side up
// pupil: size in % of the eye width (0 = none); gx, gy: where the eyes rest, in % (+ = right, down)
struct Feel {
    const char* name;
    Eye left, right;                             // as seen by the person in front of him
    uint32_t color;
    int pupil, gx, gy;
    Brow brow_left, brow_right;
    Mouth mouth;
    int extra;
};

const Feel kFeel[] = {
// FACE TABLE BEGIN
    {"neutral",   {136,176,62,0,0,0,0},       {136,176,62,0,0,0,0},       0xFFB52E, 46, 0, 0,     {34,-4},  {34,-4},  {72,14,0,0},    0},
    {"happy",     {150,170,70,-6,0,0,44},     {150,170,70,-6,0,0,44},     0xFFC531, 44, 0, 0,     {40,-10}, {40,-10}, {130,36,0,0},   X_BLUSH},
    {"laughing",  {152,150,70,-10,0,0,62},    {152,150,70,-10,0,0,62},    0xFFD84A, 0, 0, 0,      {46,-16}, {46,-16}, {150,24,72,0},  X_BOUNCE},
    {"love",      {156,170,70,0,0,0,0},       {156,170,70,0,0,0,0},       0xFF3D6E, 0, 0, 0,      {40,-12}, {40,-12}, {100,30,0,0},   X_HEART|X_BLUSH},
    {"sad",       {132,160,58,18,32,-48,0},   {132,160,58,18,32,-48,0},   0x5B9BFF, 54, 0, 40,    {22,-30}, {22,-30}, {90,-32,0,0},   0},
    {"crying",    {140,128,54,16,30,-40,22},  {140,128,54,16,30,-40,22},  0x3F7BEA, 40, 0, 20,    {28,-40}, {28,-40}, {104,-24,36,0}, X_TEARS},
    {"angry",     {146,138,40,8,40,62,0},     {146,138,40,8,40,62,0},     0xFF4330, 40, 0, 10,    {0,44},   {0,44},   {96,-20,0,0},   0},
    {"surprised", {146,206,73,-12,0,0,0},     {146,206,73,-12,0,0,0},     0xFFE38A, 28, 0, 0,     {52,0},   {52,0},   {76,0,54,0},    0},
    {"scared",    {112,172,56,-4,0,0,0},      {112,172,56,-4,0,0,0},      0xBFE8FF, 20, 0, 0,     {36,-40}, {36,-40}, {96,-10,28,0},  X_SWEAT|X_SHAKE},
    {"thinking",  {130,142,54,8,24,12,0},     {140,180,62,-10,0,0,0},     0x45E0C4, 46, 60, -70,  {14,14},  {52,-14}, {56,0,0,16},    X_QUESTION},
    {"confused",  {150,190,66,-6,0,0,0},      {112,118,46,16,20,-18,0},   0xB79CFF, 40, 0, 0,     {50,-26}, {10,26},  {92,-6,0,-20},  0},
    {"sleepy",    {142,150,60,26,60,-10,8},   {142,150,60,26,60,-10,8},   0xC98F35, 46, 0, 30,    {18,-10}, {18,-10}, {40,4,18,0},    X_ZZZ},
    {"relaxed",   {152,124,58,14,42,0,24},    {152,124,58,14,42,0,24},    0x8FE388, 44, 0, 0,     {34,-6},  {34,-6},  {108,24,0,0},   0},
    {"dizzy",     {146,168,73,0,0,0,0},       {146,168,73,0,0,0,0},       0xB5E655, 0, 0, 0,      {44,-24}, {22,16},  {112,0,24,18},  X_SPIRAL|X_SWAY},
    {"wink",      {150,150,64,-2,0,0,70},     {136,180,62,0,0,0,0},       0xFFB52E, 46, 0, 0,     {20,6},   {48,-14}, {118,32,0,-16}, 0},
    {"cool",      {136,150,50,0,0,0,0},       {136,150,50,0,0,0,0},       0xFFB52E, 0, 0, 0,      {34,6},   {44,-6},  {100,18,0,-26}, X_GLASSES},
    {"confident", {146,150,44,2,30,26,14},    {146,150,44,2,30,26,14},    0xFF9A0D, 46, 0, 0,     {14,18},  {42,-10}, {112,20,0,-28}, 0},
    {"shy",       {122,142,60,20,6,-20,28},   {122,142,60,20,6,-20,28},   0xFF9E8A, 52, -50, 60,  {30,-20}, {30,-20}, {44,10,0,6},    X_BLUSH},
    {"silly",     {156,196,76,-10,0,0,0},     {124,130,56,10,0,0,52},     0xFF9F1C, 38, 0, 0,     {44,-12}, {18,14},  {120,30,26,-8}, X_TONGUE},
    {"kiss",      {140,130,60,0,0,0,60},      {140,130,60,0,0,0,60},      0xFF6FA0, 0, 0, 0,      {40,-14}, {40,-14}, {34,0,38,0},    X_BLUSH|X_KISS},
// FACE TABLE END
};
constexpr int kFeelings = sizeof(kFeel) / sizeof(kFeel[0]);

// Xiaozhi's emotion names that are not in the table under the same name.
const struct { const char* from; const char* to; } kAlias[] = {
    {"funny", "laughing"}, {"loving", "love"},     {"embarrassed", "shy"}, {"shocked", "surprised"},
    {"winking", "wink"},   {"delicious", "silly"}, {"kissy", "kiss"},
};

int FindFeel(const std::string& name) {
    const char* want = name.c_str();
    for (const auto& a : kAlias) {
        if (name == a.from) want = a.to;
    }
    for (int i = 0; i < kFeelings; i++) {
        if (strcmp(kFeel[i].name, want) == 0) return i;
    }
    return -1;
}

// ------------------------------------------------------------------ wishes from other tasks

struct Wishes {
    int lasting = 0;                              // FaceSet with ms = 0
    int timed = 0;    int64_t timed_until = 0;    // FaceSet with a time
    int voice = 0;    int64_t voice_until = 0;    // Xiaozhi's emotion
    float look_x = 0, look_y = 0; int64_t look_until = 0;   // screen directions: + = right, down
    std::string note; int64_t note_until = 0;
    std::string said; int64_t said_at = 0;        // last sentence of the assistant
    Screen screen = Screen::Eyes;
    int64_t screen_until = 0;                     // 0 = no fixed time
    bool screen_pinned = false;                   // ScreenShow(s, 0)
    int64_t screen_used = 0;                      // last touch or ScreenShow
    int64_t preview_until = 0;                    // a preview picture is on the chat screen
};
std::mutex s_lock;
Wishes s_wish;

int64_t NowMs() { return esp_timer_get_time() / 1000; }
int Random(int from, int to) { return from + static_cast<int>(esp_random() % (to - from + 1)); }

// ------------------------------------------------------------------ drawing helpers

void Box(lv_layer_t* layer, int x, int y, int w, int h, int radius, lv_color_t color, int opa = 255) {
    if (w <= 0 || h <= 0) return;
    lv_draw_rect_dsc_t d;
    lv_draw_rect_dsc_init(&d);
    d.bg_color = color;
    d.bg_opa = static_cast<lv_opa_t>(opa);
    d.radius = radius;
    lv_area_t a = {x, y, x + w - 1, y + h - 1};
    lv_draw_rect(layer, &d, &a);
}

void Disc(lv_layer_t* layer, int cx, int cy, int r, lv_color_t color, int opa = 255) {
    Box(layer, cx - r, cy - r, 2 * r, 2 * r, LV_RADIUS_CIRCLE, color, opa);
}

void Line(lv_layer_t* layer, int x1, int y1, int x2, int y2, int width, lv_color_t color) {
    lv_draw_line_dsc_t d;
    lv_draw_line_dsc_init(&d);
    d.p1.x = static_cast<lv_value_precise_t>(x1);
    d.p1.y = static_cast<lv_value_precise_t>(y1);
    d.p2.x = static_cast<lv_value_precise_t>(x2);
    d.p2.y = static_cast<lv_value_precise_t>(y2);
    d.width = width;
    d.color = color;
    d.round_start = 1;
    d.round_end = 1;
    lv_draw_line(layer, &d);
}

void Triangle(lv_layer_t* layer, int x1, int y1, int x2, int y2, int x3, int y3, lv_color_t color) {
    lv_draw_triangle_dsc_t d;
    lv_draw_triangle_dsc_init(&d);
    d.p[0].x = static_cast<lv_value_precise_t>(x1);
    d.p[0].y = static_cast<lv_value_precise_t>(y1);
    d.p[1].x = static_cast<lv_value_precise_t>(x2);
    d.p[1].y = static_cast<lv_value_precise_t>(y2);
    d.p[2].x = static_cast<lv_value_precise_t>(x3);
    d.p[2].y = static_cast<lv_value_precise_t>(y3);
    d.color = color;
    d.opa = LV_OPA_COVER;
    lv_draw_triangle(layer, &d);
}

// An arc from angle a0 to a1 (degrees, 0 = right, clockwise); radius is the outer edge.
void Arc(lv_layer_t* layer, int cx, int cy, int radius, int width, int a0, int a1, lv_color_t color) {
    if (radius <= width) return;
    lv_draw_arc_dsc_t d;
    lv_draw_arc_dsc_init(&d);
    d.center.x = cx;
    d.center.y = cy;
    d.radius = static_cast<uint16_t>(radius);
    d.width = width;
    d.start_angle = static_cast<lv_value_precise_t>(a0 % 360);
    d.end_angle = static_cast<lv_value_precise_t>(a1 % 360);
    d.color = color;
    d.rounded = 1;
    lv_draw_arc(layer, &d);
}

void Heart(lv_layer_t* layer, int cx, int cy, int w, lv_color_t color) {
    const int r = w * 27 / 100;
    Disc(layer, cx - w * 23 / 100, cy - w * 13 / 100, r, color);
    Disc(layer, cx + w * 23 / 100, cy - w * 13 / 100, r, color);
    Triangle(layer, cx - w * 48 / 100, cy - w / 100, cx + w * 48 / 100, cy - w / 100,
             cx, cy + w * 48 / 100, color);
    Box(layer, cx - w * 20 / 100, cy - w * 12 / 100, w * 40 / 100, w * 14 / 100, 0, color);
}

void Drop(lv_layer_t* layer, int cx, int cy, int r, lv_color_t color) {
    Disc(layer, cx, cy, r, color);
    Triangle(layer, cx - r + 1, cy - r / 2, cx + r - 1, cy - r / 2, cx, cy - r * 26 / 10, color);
    Disc(layer, cx - r / 3, cy - r / 4, r / 4, lv_color_white());
}

// ------------------------------------------------------------------ one picture of the face

// Everything the draw event needs, as whole numbers, so "did anything change?" is one memcmp.
struct EyeNow { int x, y, w, h, r, top, slope, bot; };
struct Frame {
    EyeNow eye[2];
    int brow_x[2], brow_y[2], brow_len[2], brow_tilt[2];
    int color;
    int pupil, pupil_x, pupil_y;
    int mouth_x, mouth_y, mouth_w, mouth_curve, mouth_open, mouth_skew;
    int extra;
    int amount;                                  // 0..100, how far a new extra has come in
    int tick;                                    // moves the animated extras
};
Frame s_frame = {};

void DrawEye(lv_layer_t* layer, const Frame& f, int i) {
    const EyeNow& e = f.eye[i];
    const lv_color_t color = lv_color_hex(f.color);
    const lv_color_t black = lv_color_black();
    const int left = e.x - e.w / 2, top = e.y - e.h / 2;

    if (f.extra & X_HEART) {
        if (e.h < 60) {                                          // blinking
            Box(layer, left, top, e.w, e.h, e.h / 2, color);
            return;
        }
        const int beat = (f.tick % 24 < 4) ? 8 : 0;              // a heartbeat about once a second
        const int w = (e.w + beat) * f.amount / 100;
        Heart(layer, e.x, e.y, w + 16, lv_color_mix(color, black, 70));
        Heart(layer, e.x, e.y, w, color);
        Disc(layer, e.x - w * 28 / 100, e.y - w * 20 / 100, w / 14, lv_color_white());
        return;
    }

    // Glow, then the eye itself.
    Box(layer, left - 14, top - 14, e.w + 28, e.h + 28, e.r + 14, color, 28);
    Box(layer, left - 6, top - 6, e.w + 12, e.h + 12, e.r + 6, color, 70);
    Box(layer, left, top, e.w, e.h, e.r, color);

    // Iris, pupil and the two spots of light that make him look alive.
    int pr = e.w * f.pupil / 200;
    const int ir = std::min(pr * 135 / 100, e.h / 2 - 6);
    if (f.pupil > 0 && ir > 8) {
        pr = std::min(pr, ir - 4);
        const int room_x = std::max(0, e.w / 2 - ir - 6), room_y = std::max(0, e.h / 2 - ir - 6);
        const int px = e.x + std::max(-room_x, std::min(room_x, f.pupil_x));
        const int py = e.y + std::max(-room_y, std::min(room_y, f.pupil_y));
        Disc(layer, px, py, ir, lv_color_mix(color, black, 150));
        Disc(layer, px, py, pr, lv_color_hex(0x1A0D02));
        Disc(layer, px - pr * 40 / 100, py - pr * 42 / 100, std::max(3, pr * 36 / 100), lv_color_white());
        Disc(layer, px + pr * 42 / 100, py + pr * 36 / 100, std::max(2, pr * 16 / 100), lv_color_white(), 200);
    }

    if (f.extra & X_SPIRAL) {
        const lv_color_t dark = lv_color_hex(0x16240A);
        const int turn = (f.tick * 22) % 360;
        const int way = (i == 0) ? turn : 360 - turn;
        const int size = std::min(e.w, e.h) / 2 - 10;
        for (int k = 0; k < 4; k++) {
            const int a = way + k * 95;
            Arc(layer, e.x, e.y, size - k * 15, 9, a, a + 250, dark);
        }
    }

    // Upper lid: black from above the eye down to a slanted line.
    const int cut = e.h * e.top / 100;
    if (cut > 0 || e.slope != 0) {
        const int inner = (i == 0) ? 1 : -1;                     // left eye: its inner end is on the right
        const int y_left = top + cut - inner * e.slope / 2;
        const int y_right = top + cut + inner * e.slope / 2;
        const int x1 = left - 16, x2 = left + e.w + 16;
        const int high = std::min(y_left, y_right), low = std::max(y_left, y_right);
        Box(layer, x1, top - 18, x2 - x1, high - (top - 18), 0, black);
        if (low > high) {
            const int x_low = (y_left > y_right) ? x1 : x2;
            Triangle(layer, x1, high - 1, x2, high - 1, x_low, low, black);
        }
    }
    // Lower lid: a big black circle that rises and leaves a smiling arch.
    if (e.bot > 0) {
        const int d = e.w * 16 / 10;
        const int edge = top + e.h - e.h * e.bot / 100;
        Box(layer, e.x - d / 2, edge, d, d, LV_RADIUS_CIRCLE, black);
    }
}

void DrawGlasses(lv_layer_t* layer, const Frame& f) {
    const lv_color_t rim = lv_color_hex(0x8C96AA), lens = lv_color_hex(0x161A24);
    const int down = -(100 - f.amount) * 3;                      // they slide on from above
    for (int i = 0; i < 2; i++) {
        const int cx = f.eye[i].x, cy = f.eye[i].y + down;
        Box(layer, cx - 92, cy - 66, 184, 126, 40, rim);
        Box(layer, cx - 85, cy - 59, 170, 112, 34, lens);
        Box(layer, cx - 66, cy + 20, 132, 12, 6, lv_color_hex(f.color), 60);   // his eyes glow through
        const int g = (f.tick * 6) % 340 - 80;                   // a glint passes now and then
        if (g > -55 && g < 55) Line(layer, cx + g - 14, cy + 34, cx + g + 22, cy - 40, 14, lv_color_hex(0x55607A));
        Line(layer, cx - 58, cy - 34, cx - 30, cy - 42, 9, lv_color_white());
    }
    Line(layer, f.eye[0].x + 86, f.eye[0].y - 30 + down, f.eye[1].x - 86, f.eye[1].y - 30 + down, 12, rim);
}

void DrawMouth(lv_layer_t* layer, const Frame& f) {
    const lv_color_t color = lv_color_hex(f.color);
    const int half = f.mouth_w / 2;
    if (half <= 0) return;
    if (f.mouth_open > 6) {                                      // open: filled, strip by strip
        for (int x = -half; x < half; x += 4) {
            const float u = (x + 2) / static_cast<float>(half);
            const float k = std::max(0.0f, 1.0f - u * u);
            const int y = f.mouth_y + static_cast<int>(f.mouth_curve * (k - 0.5f) * 0.6f + f.mouth_skew * u * 0.5f);
            const int down = 5 + static_cast<int>(f.mouth_open * sqrtf(k));
            const int up = static_cast<int>(f.mouth_open * 0.25f * sqrtf(k));
            Box(layer, f.mouth_x + x, y - up, 5, up + down, 2, color);
        }
        if (f.extra & X_TONGUE) {
            const int y = f.mouth_y + f.mouth_open;
            Box(layer, f.mouth_x - 4, y - 8, 46, 50, 22, lv_color_hex(0xFF5D7A));
            Line(layer, f.mouth_x + 19, y, f.mouth_x + 19, y + 24, 4, lv_color_hex(0xC93655));
        }
        return;
    }
    int x0 = 0, y0 = 0;                                          // closed: a curve of 8 short lines
    for (int n = 0; n <= 8; n++) {
        const float u = n / 4.0f - 1.0f;
        const int x = f.mouth_x + static_cast<int>(u * half);
        const int y = f.mouth_y + static_cast<int>(f.mouth_curve * (0.5f - u * u) + f.mouth_skew * u * 0.5f);
        if (n > 0) Line(layer, x0, y0, x, y, 12, color);
        x0 = x;
        y0 = y;
    }
}

void DrawFace(lv_layer_t* layer, const Frame& f) {
    const lv_color_t color = lv_color_hex(f.color);
    const lv_color_t water = lv_color_hex(0x8FD3FF);

    if (f.extra & X_BLUSH) {
        for (int i = 0; i < 2; i++) {
            const int x = f.eye[i].x + (i == 0 ? -22 : 22), y = f.eye[i].y + 116;
            Box(layer, x - 44, y - 17, 88, 34, LV_RADIUS_CIRCLE, lv_color_hex(0xFF4D7A), 70);
            for (int k = -1; k <= 1; k++) Line(layer, x + k * 20 - 4, y + 8, x + k * 20 + 6, y - 8, 5, lv_color_hex(0xFF7A9C));
        }
    }
    DrawEye(layer, f, 0);
    DrawEye(layer, f, 1);
    if (f.extra & X_GLASSES) DrawGlasses(layer, f);

    for (int i = 0; i < 2; i++) {                                // eyebrows
        const int inner = (i == 0) ? 1 : -1;
        const int half = f.brow_len[i] / 2;
        Line(layer, f.brow_x[i] - half, f.brow_y[i] - inner * f.brow_tilt[i] / 2,
             f.brow_x[i] + half, f.brow_y[i] + inner * f.brow_tilt[i] / 2, 20, color);
    }
    DrawMouth(layer, f);

    if (f.extra & X_TEARS) {
        for (int i = 0; i < 2; i++) {
            const int x = f.eye[i].x + (i == 0 ? -40 : 40);
            const int y0 = f.eye[i].y + f.eye[i].h / 2 + 14;
            Box(layer, x - 5, y0 - 26, 10, 60, 5, water, 110);
            Drop(layer, x, y0 + (f.tick * 7 + i * 60) % 150, 14, water);
        }
    }
    if (f.extra & X_SWEAT) Drop(layer, 440, 170 + (f.tick * 3) % 60, 17, water);
    if (f.extra & X_QUESTION) {
        const int y = 120 + ((f.tick % 40 < 20) ? f.tick % 40 : 40 - f.tick % 40) / 2;
        Arc(layer, 410, y, 34, 13, 180, 90, color);
        Line(layer, 410, y + 28, 410, y + 46, 13, color);
        Disc(layer, 410, y + 72, 9, color);
    }
    if (f.extra & X_ZZZ) {
        for (int k = 0; k < 3; k++) {
            const int p = (f.tick + k * 25) % 75;                // 0..74: rises, grows, goes
            const int s = 10 + p / 4, x = 350 + p, y = 210 - p * 18 / 10;
            Line(layer, x, y, x + s, y, 6, color);
            Line(layer, x + s, y, x, y + s, 6, color);
            Line(layer, x, y + s, x + s, y + s, 6, color);
        }
    }
    if (f.extra & X_KISS) {
        const int p = f.tick % 50;
        Heart(layer, 310 + p * 2, 560 - p * 4, 30 + p, lv_color_hex(0xFF3D6E));
    }
}

// ------------------------------------------------------------------ which part of the glass to redraw

// AREAS BEGIN
// Everything eye i draws: glow, lids, brow and blush.
lv_area_t EyeArea(const Frame& f, int i) {
    const EyeNow& e = f.eye[i];
    const int side = std::max(e.w / 2 + 18, e.bot > 0 ? e.w * 8 / 10 + 2 : 0);
    int x1 = e.x - side, x2 = e.x + side;
    int y1 = e.y - e.h / 2 - 20, y2 = e.y + e.h / 2 + 18;
    const int half = f.brow_len[i] / 2 + 13, tilt = abs(f.brow_tilt[i]) / 2 + 13;
    x1 = std::min(x1, f.brow_x[i] - half);
    x2 = std::max(x2, f.brow_x[i] + half);
    y1 = std::min(y1, f.brow_y[i] - tilt);
    y2 = std::max(y2, f.brow_y[i] + tilt);
    if (f.extra & X_BLUSH) {
        x1 = std::min(x1, e.x - 70);
        x2 = std::max(x2, e.x + 70);
        y2 = std::max(y2, e.y + 136);
    }
    return {x1, y1, x2, y2};
}

lv_area_t MouthArea(const Frame& f) {
    const int half = f.mouth_w / 2 + 10, bend = abs(f.mouth_curve) / 2 + abs(f.mouth_skew) / 2 + 10;
    return {f.mouth_x - half, f.mouth_y - bend - f.mouth_open / 4, f.mouth_x + half, f.mouth_y + bend + f.mouth_open};
}
// AREAS END

// Where the part was and where it is now, in one go.
void Redraw(lv_obj_t* obj, const lv_area_t& a, const lv_area_t& b) {
    const lv_area_t both = {std::min(a.x1, b.x1), std::min(a.y1, b.y1), std::max(a.x2, b.x2), std::max(a.y2, b.y2)};
    lv_obj_invalidate_area(obj, &both);
}

// Redraws only what differs between two pictures of the face.
void RedrawChanges(lv_obj_t* obj, const Frame& a, const Frame& b) {
    const int simple = X_BLUSH | X_BOUNCE | X_SHAKE;             // extras inside the areas above
    if (((a.extra | b.extra) & ~simple) != 0 || a.extra != b.extra) {
        const lv_area_t face = {0, 80, 479, 639};
        lv_obj_invalidate_area(obj, &face);
        return;
    }
    const bool all = a.color != b.color;
    const bool pupils = a.pupil != b.pupil || a.pupil_x != b.pupil_x || a.pupil_y != b.pupil_y;
    for (int i = 0; i < 2; i++) {
        if (all || pupils || memcmp(&a.eye[i], &b.eye[i], sizeof(EyeNow)) != 0 || a.brow_x[i] != b.brow_x[i] ||
            a.brow_y[i] != b.brow_y[i] || a.brow_len[i] != b.brow_len[i] || a.brow_tilt[i] != b.brow_tilt[i]) {
            Redraw(obj, EyeArea(a, i), EyeArea(b, i));
        }
    }
    if (all || a.mouth_x != b.mouth_x || a.mouth_y != b.mouth_y || a.mouth_w != b.mouth_w ||
        a.mouth_curve != b.mouth_curve || a.mouth_open != b.mouth_open || a.mouth_skew != b.mouth_skew) {
        Redraw(obj, MouthArea(a), MouthArea(b));
    }
}

// ------------------------------------------------------------------ objects on the screen

lv_obj_t* s_eyes = nullptr;
lv_obj_t* s_note = nullptr;
lv_obj_t* s_status = nullptr;
lv_obj_t* s_battery_text = nullptr;
lv_obj_t* s_battery_bar = nullptr;
constexpr int kRows = 7;
lv_obj_t* s_value[kRows] = {};
lv_obj_t* s_camera = nullptr;
lv_obj_t* s_camera_image = nullptr;
lv_obj_t* s_camera_text = nullptr;
lv_obj_t* s_clock = nullptr;
lv_obj_t* s_date = nullptr;
lv_obj_t* s_dots = nullptr;
lv_obj_t* s_dots_text = nullptr;

const lv_font_t* s_big = nullptr;                // notes and headings
const lv_font_t* s_small = nullptr;              // everything else

std::unique_ptr<LvglImage> s_picture;            // the snapshot being shown
int s_clock_shown = -1;                          // hours * 100 + minutes, -1 = not set
bool s_clock_colon = true;

void DrawEyesEvent(lv_event_t* e) { DrawFace(lv_event_get_layer(e), s_frame); }

// The clock numbers are drawn like a digital watch, so no huge font is needed.
void Digit(lv_layer_t* layer, int x, int y, int n, lv_color_t color) {
    static const uint8_t kSeg[10] = {0x3F, 0x06, 0x5B, 0x4F, 0x66, 0x6D, 0x7D, 0x07, 0x7F, 0x6F};
    static const int kAt[7][4] = {                // x1,y1,x2,y2 inside an 80 x 160 box: a b c d e f g
        {18, 0, 62, 0},   {76, 14, 76, 66}, {76, 94, 76, 146}, {18, 160, 62, 160},
        {4, 94, 4, 146},  {4, 14, 4, 66},   {18, 80, 62, 80}};
    for (int s = 0; s < 7; s++) {
        const bool on = n >= 0 ? (kSeg[n] >> s) & 1 : s == 6;
        Line(layer, x + kAt[s][0], y + kAt[s][1], x + kAt[s][2], y + kAt[s][3], 18,
             on ? color : lv_color_hex(0x17120A));
    }
}

void DrawClockEvent(lv_event_t* e) {
    lv_layer_t* layer = lv_event_get_layer(e);
    const lv_color_t color = lv_color_hex(0xFFB52E);
    const int t = s_clock_shown;
    Digit(layer, 22, 240, t < 0 ? -1 : t / 1000, color);
    Digit(layer, 126, 240, t < 0 ? -1 : (t / 100) % 10, color);
    Digit(layer, 274, 240, t < 0 ? -1 : (t / 10) % 10, color);
    Digit(layer, 378, 240, t < 0 ? -1 : t % 10, color);
    if (s_clock_colon) {
        Disc(layer, 240, 292, 11, color);
        Disc(layer, 240, 348, 11, color);
    }
}

Screen s_shown = Screen::Chat;                   // what is on the glass now

constexpr Screen kOrder[] = {Screen::Eyes, Screen::Status, Screen::Camera, Screen::Clock, Screen::Chat};
const char* const kScreenName[] = {"Eyes", "Status", "Camera", "Clock", "Chat"};
int OrderOf(Screen s) {
    for (int i = 0; i < 5; i++) {
        if (kOrder[i] == s) return i;
    }
    return 0;
}

void DrawDotsEvent(lv_event_t* e) {
    lv_layer_t* layer = lv_event_get_layer(e);
    lv_area_t a;
    lv_obj_get_coords(static_cast<lv_obj_t*>(lv_event_get_target(e)), &a);
    const int now = OrderOf(s_shown);
    for (int i = 0; i < 5; i++) {
        Disc(layer, 180 + i * 30, a.y1 + 46, i == now ? 9 : 5, lv_color_hex(i == now ? 0xFFB52E : 0x6A6A70));
    }
}

// A plain box with no border, padding or scrolling.
lv_obj_t* MakeBox(lv_obj_t* parent, int x, int y, int w, int h, bool black) {
    lv_obj_t* obj = lv_obj_create(parent);
    lv_obj_remove_style_all(obj);
    lv_obj_set_pos(obj, x, y);
    lv_obj_set_size(obj, w, h);
    lv_obj_remove_flag(obj, LV_OBJ_FLAG_SCROLLABLE);
    lv_obj_remove_flag(obj, LV_OBJ_FLAG_CLICKABLE);
    if (black) {
        lv_obj_set_style_bg_color(obj, lv_color_black(), 0);
        lv_obj_set_style_bg_opa(obj, LV_OPA_COVER, 0);
    }
    return obj;
}

lv_obj_t* MakeText(lv_obj_t* parent, int x, int y, int w, const lv_font_t* font, uint32_t color,
                   lv_text_align_t align, const char* text) {
    lv_obj_t* label = lv_label_create(parent);
    lv_obj_set_pos(label, x, y);
    lv_obj_set_width(label, w);
    lv_label_set_long_mode(label, LV_LABEL_LONG_WRAP);
    lv_obj_set_style_text_font(label, font, 0);
    lv_obj_set_style_text_color(label, lv_color_hex(color), 0);
    lv_obj_set_style_text_align(label, align, 0);
    lv_label_set_text(label, text);
    return label;
}

void Show(lv_obj_t* obj, bool on) {
    if (lv_obj_has_flag(obj, LV_OBJ_FLAG_HIDDEN) != on) return;  // already so
    if (on) {
        lv_obj_remove_flag(obj, LV_OBJ_FLAG_HIDDEN);
    } else {
        lv_obj_add_flag(obj, LV_OBJ_FLAG_HIDDEN);
    }
}

// Set a label only when the words change (saves redrawing).
void SetText(lv_obj_t* label, const char* text) {
    if (strcmp(lv_label_get_text(label), text) != 0) lv_label_set_text(label, text);
}

// ------------------------------------------------------------------ the face moves

// Where the face is now, on its way to the wished feeling.
struct Smooth {
    float eye[2][7];
    float brow[2][2];
    float mouth[4];
    float rgb[3];
    float pupil, gx, gy;
    float look_x = 0, look_y = 0;
    float amount = 100;
} s_now;

int s_feel = 0;
int64_t s_blink_at = 0, s_glance_at = 0;
float s_glance_x = 0, s_glance_y = 0;

// Move a number a part of the rest of the way towards its target.
void Towards(float& value, float target, float step) { value += (target - value) * step; }

// Move every number of the face towards feeling g (step 1 = jump there).
void MoveFace(const Feel& g, float step) {
    const Eye* eyes[2] = {&g.left, &g.right};
    for (int i = 0; i < 2; i++) {
        const Eye& e = *eyes[i];
        const int to[7] = {e.w, e.h, e.r, e.dy, e.top, e.slope, e.bot};
        for (int k = 0; k < 7; k++) Towards(s_now.eye[i][k], to[k], step);
    }
    Towards(s_now.brow[0][0], g.brow_left.gap, step);   Towards(s_now.brow[0][1], g.brow_left.tilt, step);
    Towards(s_now.brow[1][0], g.brow_right.gap, step);  Towards(s_now.brow[1][1], g.brow_right.tilt, step);
    Towards(s_now.mouth[0], g.mouth.w, step);           Towards(s_now.mouth[1], g.mouth.curve, step);
    Towards(s_now.mouth[2], g.mouth.open, step);        Towards(s_now.mouth[3], g.mouth.skew, step);
    Towards(s_now.rgb[0], (g.color >> 16) & 255, step);
    Towards(s_now.rgb[1], (g.color >> 8) & 255, step);
    Towards(s_now.rgb[2], g.color & 255, step);
    Towards(s_now.pupil, g.pupil, step);
    Towards(s_now.gx, g.gx, step);
    Towards(s_now.gy, g.gy, step);
}

// finger: screen position while the glass is touched, else -1.
void Animate(int finger_x, int finger_y) {
    const int64_t now = NowMs();
    Wishes w;
    {
        std::lock_guard<std::mutex> hold(s_lock);
        w = s_wish;
    }
    const DeviceState device = Application::GetInstance().GetDeviceState();
    const bool listening = device == kDeviceStateListening;
    const bool speaking = device == kDeviceStateSpeaking;

    int feel = w.lasting;
    if (now < w.voice_until) feel = w.voice;
    if (now < w.timed_until) feel = w.timed;
    if (feel != s_feel) {
        if ((kFeel[feel].extra & ~kFeel[s_feel].extra) != 0) s_now.amount = 0;
        s_feel = feel;
    }
    const Feel& g = kFeel[feel];

    MoveFace(g, 0.4f);                            // about 0.2 s to change
    Towards(s_now.amount, 100, 0.25f);

    // Where to look: the finger, else FaceLook, else little glances of his own.
    float lx, ly;
    if (finger_x >= 0) {
        lx = (finger_x - 240) / 200.0f;
        ly = (finger_y - 340) / 260.0f;
    } else if (now < w.look_until) {
        lx = w.look_x;
        ly = w.look_y;
    } else {
        if (now >= s_glance_at) {
            s_glance_at = now + Random(1200, 3800);
            const bool middle = Random(0, 9) < 4;
            s_glance_x = middle ? 0 : Random(-60, 60) / 100.0f;
            s_glance_y = middle ? 0 : Random(-40, 40) / 100.0f;
        }
        lx = s_glance_x + s_now.gx / 100.0f;
        ly = s_glance_y + s_now.gy / 100.0f;
    }
    lx = std::max(-1.0f, std::min(1.0f, lx));
    ly = std::max(-1.0f, std::min(1.0f, ly));
    Towards(s_now.look_x, lx, 0.35f);
    Towards(s_now.look_y, ly, 0.35f);

    // Blink every few seconds, sometimes twice. Closing and opening take 180 ms.
    float blink = 0;
    if (now >= s_blink_at) {
        const int64_t t = now - s_blink_at;
        if (t < 180) {
            blink = 1.0f - fabsf(static_cast<float>(t - 90)) / 90.0f;
        } else {
            s_blink_at = now + (Random(0, 6) == 0 ? 120 : Random(2000, 5500));
        }
    }

    const float breath = sinf((now % 4200) * 6.2832f / 4200);     // slow breathing
    const float clock = static_cast<float>(now % 100000);
    float move_x = 0, move_y = breath * 4;
    float talk = 0;
    if (speaking) {
        talk = 0.5f + 0.5f * sinf(clock * 0.019f) * sinf(clock * 0.0071f + 1);
        move_y += sinf(clock * 0.008f) * 3;
    }
    if (g.extra & X_BOUNCE) move_y -= fabsf(sinf(clock * 0.012f)) * 14;
    if (g.extra & X_SHAKE) move_x += ((now / 40) % 2) ? 4 : -4;
    if (g.extra & X_SWAY) {
        move_x += sinf(clock * 0.004f) * 18;
        move_y += cosf(clock * 0.004f) * 10;
    }

    Frame f = {};
    const float squint = listening ? 0.86f : 1.0f;               // he narrows his eyes to hear
    for (int i = 0; i < 2; i++) {
        const float* e = s_now.eye[i];
        const float side = (i == 0) ? -1.0f : 1.0f;
        // Looking sideways, the eye on that side gets a little bigger (it feels closer).
        const float near = 1.0f + side * s_now.look_x * 0.05f;
        EyeNow& out = f.eye[i];
        const float dizzy_y = (g.extra & X_SWAY) ? side * sinf(clock * 0.006f) * 14 : 0;
        out.x = lroundf(240 + side * 108 + s_now.look_x * 30 + move_x);
        out.y = lroundf(340 + e[3] + s_now.look_y * 28 + move_y + dizzy_y);
        out.w = lroundf(e[0] * near - breath * 1.5f);
        const float full_h = e[1] * near * squint;
        out.h = std::max(10, static_cast<int>(lroundf((full_h + breath * 3) * (1.0f - blink))));
        out.r = std::min(static_cast<int>(lroundf(e[2])), std::min(out.w, out.h) / 2);
        out.top = lroundf(e[4]);
        out.slope = lroundf(e[5] * (1.0f - blink));
        out.bot = lroundf(e[6] * (1.0f - blink));
        f.brow_x[i] = lroundf(out.x + s_now.look_x * 6);
        f.brow_y[i] = lroundf(340 + e[3] + s_now.look_y * 40 + move_y - full_h / 2 - s_now.brow[i][0]
                              - (listening ? 8 : 0) + blink * 12);
        f.brow_len[i] = lroundf(e[0] * 0.72f);
        f.brow_tilt[i] = lroundf(s_now.brow[i][1]);
    }
    f.color = (static_cast<int>(lroundf(s_now.rgb[0])) << 16) | (static_cast<int>(lroundf(s_now.rgb[1])) << 8) |
              static_cast<int>(lroundf(s_now.rgb[2]));
    f.pupil = lroundf(s_now.pupil);
    f.pupil_x = lroundf(s_now.look_x * 26);
    f.pupil_y = lroundf(s_now.look_y * 24);
    f.mouth_x = lroundf(240 + s_now.look_x * 14 + move_x);
    f.mouth_y = lroundf(542 + s_now.look_y * 10 + move_y);
    f.mouth_w = lroundf(s_now.mouth[0]);
    f.mouth_curve = lroundf(s_now.mouth[1]);
    f.mouth_open = lroundf(s_now.mouth[2] + talk * 30);
    f.mouth_skew = lroundf(s_now.mouth[3]);
    f.extra = g.extra;
    f.amount = lroundf(s_now.amount);
    const int moving = X_HEART | X_SPIRAL | X_TEARS | X_GLASSES | X_QUESTION | X_ZZZ | X_SWEAT | X_KISS;
    f.tick = (g.extra & moving) ? static_cast<int>((now / 40) % 3000000) : 0;

    if (memcmp(&f, &s_frame, sizeof(f)) != 0) {
        const Frame old = s_frame;
        s_frame = f;
        RedrawChanges(s_eyes, old, f);
    }

    // The line under the face: a note first, else what he is saying.
    std::string text;
    bool note = false;
    if (now < w.note_until) {
        text = w.note;
        note = true;
    } else if (!w.said.empty() && (speaking || now - w.said_at < 4000)) {
        text = w.said;
    }
    if (text.size() > 96) {                                      // keep it to about 3 lines
        size_t cut = 93;
        while (cut > 0 && (text[cut] & 0xC0) == 0x80) cut--;     // not inside a UTF-8 letter
        text = text.substr(0, cut) + "...";
    }
    const lv_font_t* font = (note && text.size() <= 34) ? s_big : s_small;
    if (lv_obj_get_style_text_font(s_note, LV_PART_MAIN) != font) lv_obj_set_style_text_font(s_note, font, 0);
    SetText(s_note, text.c_str());
}

// ------------------------------------------------------------------ the other screens

void UpdateStatus() {
    static int64_t next = 0;
    if (NowMs() < next) return;
    next = NowMs() + 500;
    const BodyState body = LinkState();
    const bool alive = LinkAlive();
    char text[96];

    int percent = 0;
    if (alive && body.batt > 1) {                                // 3S battery: 9.9 V empty, 12.6 V full
        percent = std::max(0, std::min(100, static_cast<int>((body.batt - 9.9f) / 2.7f * 100)));
        snprintf(text, sizeof(text), "Battery  %.1f V   %d%%", body.batt, percent);
    } else {
        snprintf(text, sizeof(text), "Battery  --");
    }
    SetText(s_battery_text, text);
    lv_bar_set_value(s_battery_bar, percent, LV_ANIM_OFF);
    lv_obj_set_style_bg_color(s_battery_bar, lv_color_hex(percent < 20 ? 0xFF4330 : 0x7ED957), LV_PART_INDICATOR);

    static const char* const kState[] = {"resting", "balancing", "fallen", "getting up"};
    SetText(s_value[0], alive && body.state >= 0 && body.state <= 3 ? kState[body.state] : "--");
    if (alive) snprintf(text, sizeof(text), "%.2f m/s", body.speed); else snprintf(text, sizeof(text), "--");
    SetText(s_value[1], text);
    if (!alive) snprintf(text, sizeof(text), "--");
    else if (body.front >= 8190) snprintf(text, sizeof(text), "clear");
    else if (body.front <= 0) snprintf(text, sizeof(text), "laser off");
    else snprintf(text, sizeof(text), "%.2f m", body.front / 1000.0f);
    SetText(s_value[2], text);
    if (alive) snprintf(text, sizeof(text), "%d g", static_cast<int>(body.load)); else snprintf(text, sizeof(text), "--");
    SetText(s_value[3], text);
    if (alive) snprintf(text, sizeof(text), "%.1f\xC2\xB0", body.slope); else snprintf(text, sizeof(text), "--");
    SetText(s_value[4], text);
    std::string wifi = ManualUrl();
    if (wifi.rfind("http://", 0) == 0) wifi = wifi.substr(7);
    if (!wifi.empty() && wifi.back() == '/') wifi.pop_back();
    if (wifi.empty()) wifi = "no Wi-Fi";
    if (BrainMode() == Mode::Manual) wifi += "\nPIN " + ManualPin();
    SetText(s_value[5], wifi.c_str());
    SetText(s_value[6], alive ? "connected" : "NOT connected");
    lv_obj_set_style_text_color(s_value[6], lv_color_hex(alive ? 0x7ED957 : 0xFF4330), 0);
}

void DropPicture() {
    if (!s_picture) return;
    lv_image_set_src(s_camera_image, nullptr);
    lv_image_cache_drop(s_picture->image_dsc());
    s_picture.reset();
}

// One snapshot each time the camera screen is opened.
void UpdateCamera() {
    if (s_picture) return;
    auto jpeg = CameraLatest();
    if (!jpeg || jpeg->data.empty()) return;
    uint8_t* pixels = nullptr;
    size_t len = 0, w = 0, h = 0, stride = 0;
    if (jpeg_to_image(jpeg->data.data(), jpeg->data.size(), &pixels, &len, &w, &h, &stride) != ESP_OK || w == 0) return;
    // LvglAllocatedImage frees the pixels when it is destroyed.
    s_picture = std::make_unique<LvglAllocatedImage>(pixels, len, static_cast<int>(w), static_cast<int>(h),
                                                     static_cast<int>(stride), LV_COLOR_FORMAT_RGB565);
    lv_image_set_src(s_camera_image, s_picture->image_dsc());
    lv_image_set_scale(s_camera_image, 256 * 480 / static_cast<int>(w));
    lv_obj_center(s_camera_image);
    SetText(s_camera_text, "What LEO saw");
}

void UpdateClock() {
    const time_t now = time(nullptr);
    struct tm t = {};
    localtime_r(&now, &t);
    const bool known = t.tm_year + 1900 >= 2025;                 // Xiaozhi sets the time from its server
    const int shown = known ? t.tm_hour * 100 + t.tm_min : -1;
    const bool colon = !known || (NowMs() / 1000) % 2 == 0;
    if (shown == s_clock_shown && colon == s_clock_colon) return;
    s_clock_shown = shown;
    s_clock_colon = colon;
    lv_obj_invalidate(s_clock);
    char text[48] = "waiting for the time";
    if (known) strftime(text, sizeof(text), "%A\n%d %B %Y", &t);
    SetText(s_date, text);
}

// ------------------------------------------------------------------ touch and the timer

lv_indev_t* FindTouch() {
    for (lv_indev_t* d = lv_indev_get_next(nullptr); d != nullptr; d = lv_indev_get_next(d)) {
        if (lv_indev_get_type(d) == LV_INDEV_TYPE_POINTER) return d;
    }
    return nullptr;
}

int64_t s_dots_until = 0;

// Screens Xiaozhi needs for itself: Wi-Fi set-up, activation code, updates.
bool XiaozhiNeedsScreen(DeviceState d) {
    return d == kDeviceStateUnknown || d == kDeviceStateStarting || d == kDeviceStateWifiConfiguring ||
           d == kDeviceStateActivating || d == kDeviceStateUpgrading || d == kDeviceStateAudioTesting ||
           d == kDeviceStateFatalError;
}

void StepScreen(int step) {
    std::lock_guard<std::mutex> hold(s_lock);
    s_wish.screen = kOrder[(OrderOf(s_wish.screen) + step + 5) % 5];
    s_wish.screen_until = 0;
    s_wish.screen_pinned = false;
    s_wish.screen_used = NowMs();
    s_dots_until = NowMs() + 2500;
}

// Swipe left or right, or hold for 2 seconds, to change the screen.
void Touch(int& finger_x, int& finger_y) {
    static bool down = false, used = false, moved = false;
    static int x0 = 0, y0 = 0, x = 0, y = 0;
    static int64_t since = 0;
    finger_x = finger_y = -1;
    lv_indev_t* touch = FindTouch();
    if (touch == nullptr) return;
    const int64_t now = NowMs();
    if (lv_indev_get_state(touch) == LV_INDEV_STATE_PRESSED) {
        lv_point_t p;
        lv_indev_get_point(touch, &p);
        x = p.x;
        y = p.y;
        if (!down) {
            down = true;
            used = moved = false;
            x0 = x;
            y0 = y;
            since = now;
        }
        if (abs(x - x0) > 30 || abs(y - y0) > 30) moved = true;
        if (!used && !moved && now - since >= 2000) {
            used = true;
            StepScreen(1);
        }
        finger_x = x;
        finger_y = y;
        std::lock_guard<std::mutex> hold(s_lock);
        s_wish.screen_used = now;
    } else if (down) {
        down = false;
        const int dx = x - x0, dy = y - y0;
        if (!used && abs(dx) > 80 && abs(dx) > abs(dy)) {
            StepScreen(dx < 0 ? 1 : -1);
        } else {
            s_dots_until = now + 1500;                           // a tap shows where you are
        }
    }
}

void Tick(lv_timer_t*) {
    const int64_t now = NowMs();
    int finger_x, finger_y;
    Touch(finger_x, finger_y);
    const bool manual = BrainMode() == Mode::Manual;
    Screen want;
    {
        std::lock_guard<std::mutex> hold(s_lock);
        if (s_wish.screen != Screen::Eyes) {
            const bool time_up = s_wish.screen_until != 0 && now >= s_wish.screen_until;
            const bool forgotten = s_wish.screen_until == 0 && !s_wish.screen_pinned && !manual &&
                                   now - s_wish.screen_used >= 30000;
            if (time_up || forgotten) {
                s_wish.screen = Screen::Eyes;
                s_wish.screen_until = 0;
                s_wish.screen_pinned = false;
            }
        }
        want = s_wish.screen;
        if (now < s_wish.preview_until) want = Screen::Chat;     // a picture to look at
    }
    if (XiaozhiNeedsScreen(Application::GetInstance().GetDeviceState())) want = Screen::Chat;

    if (want != s_shown) {
        if (s_shown == Screen::Camera) {
            CameraWant(false);
            DropPicture();
        }
        if (want == Screen::Camera) {
            SetText(s_camera_text, "Waking the camera...");
            CameraWant(true);
        }
        s_shown = want;
        Show(s_eyes, want == Screen::Eyes);
        Show(s_status, want == Screen::Status);
        Show(s_camera, want == Screen::Camera);
        Show(s_clock, want == Screen::Clock);
        if (want == Screen::Eyes) lv_obj_invalidate(s_eyes);
    }

    if (want == Screen::Eyes) {
        Animate(finger_x, finger_y);
    } else if (want == Screen::Status) {
        UpdateStatus();
    } else if (want == Screen::Camera) {
        UpdateCamera();
    } else if (want == Screen::Clock) {
        UpdateClock();
    }

    const bool dots = now < s_dots_until;
    if (dots) SetText(s_dots_text, kScreenName[OrderOf(want)]);
    Show(s_dots, dots);
}

void BuildScreens(const lv_font_t* text_font) {
    s_big = text_font;
    s_small = text_font;
    // Bigger letters if sdkconfig has them; other alphabets still come from Xiaozhi's font.
#if LV_FONT_MONTSERRAT_48
    static lv_font_t big;
    big = lv_font_montserrat_48;
    big.fallback = text_font;
    s_big = &big;
#endif
#if LV_FONT_MONTSERRAT_28
    static lv_font_t small;
    small = lv_font_montserrat_28;
    small.fallback = text_font;
    s_small = &small;
#endif
    lv_obj_t* screen = lv_screen_active();

    s_eyes = MakeBox(screen, 0, 0, 480, 800, true);
    lv_obj_add_event_cb(s_eyes, DrawEyesEvent, LV_EVENT_DRAW_MAIN, nullptr);
    s_note = MakeText(s_eyes, 20, 645, 440, s_small, 0xF2EBDD, LV_TEXT_ALIGN_CENTER, "");

    s_status = MakeBox(screen, 0, 0, 480, 800, true);
    MakeText(s_status, 30, 40, 420, s_big, 0xFFB52E, LV_TEXT_ALIGN_LEFT, "LEO");
    s_battery_text = MakeText(s_status, 30, 130, 420, s_small, 0xF2EBDD, LV_TEXT_ALIGN_LEFT, "Battery  --");
    s_battery_bar = lv_bar_create(s_status);
    lv_obj_set_pos(s_battery_bar, 30, 176);
    lv_obj_set_size(s_battery_bar, 420, 30);
    lv_bar_set_range(s_battery_bar, 0, 100);
    lv_obj_set_style_bg_color(s_battery_bar, lv_color_hex(0x26262C), 0);
    lv_obj_set_style_bg_opa(s_battery_bar, LV_OPA_COVER, 0);
    static const char* const kRowName[kRows] = {"State", "Speed", "In front", "On the tray", "Slope",
                                                "Wi-Fi", "Main board"};
    for (int i = 0; i < kRows; i++) {
        const int y = 250 + i * 66;
        MakeText(s_status, 30, y, 180, s_small, 0x8D8A84, LV_TEXT_ALIGN_LEFT, kRowName[i]);
        s_value[i] = MakeText(s_status, 210, y, 240, s_small, 0xF2EBDD, LV_TEXT_ALIGN_RIGHT, "--");
    }

    s_camera = MakeBox(screen, 0, 0, 480, 800, true);
    s_camera_image = lv_image_create(s_camera);
    s_camera_text = MakeText(s_camera, 20, 90, 440, s_small, 0xF2EBDD, LV_TEXT_ALIGN_CENTER, "");

    s_clock = MakeBox(screen, 0, 0, 480, 800, true);
    lv_obj_add_event_cb(s_clock, DrawClockEvent, LV_EVENT_DRAW_MAIN, nullptr);
    s_date = MakeText(s_clock, 20, 470, 440, s_small, 0xF2EBDD, LV_TEXT_ALIGN_CENTER, "");

    s_dots = MakeBox(screen, 0, 730, 480, 70, false);            // on top of every screen
    lv_obj_add_event_cb(s_dots, DrawDotsEvent, LV_EVENT_DRAW_MAIN, nullptr);
    s_dots_text = MakeText(s_dots, 0, 0, 480, s_small, 0x8D8A84, LV_TEXT_ALIGN_CENTER, "");

    Show(s_eyes, false);
    Show(s_status, false);
    Show(s_camera, false);
    Show(s_clock, false);
    Show(s_dots, false);
    MoveFace(kFeel[0], 1.0f);
    lv_timer_create(Tick, 40, nullptr);
}

}  // namespace

// ------------------------------------------------------------------ LeoDisplay

LeoDisplay::LeoDisplay(esp_lcd_panel_io_handle_t panel_io, esp_lcd_panel_handle_t panel, int width,
                       int height, int offset_x, int offset_y, bool mirror_x, bool mirror_y,
                       bool swap_xy)
    : MipiLcdDisplay(panel_io, panel, width, height, offset_x, offset_y, mirror_x, mirror_y, swap_xy) {}

void LeoDisplay::SetupUI() {
    if (setup_ui_called_) return;
    LcdDisplay::SetupUI();                       // Xiaozhi's chat screen (locks by itself)
    DisplayLockGuard lock(this);
    auto theme = static_cast<LvglTheme*>(current_theme_);
    BuildScreens(theme->text_font()->font());    // our layers go on top of it
}

bool LeoDisplay::SetEmotion(const char* emotion) {
    const bool shown = LcdDisplay::SetEmotion(emotion);
    const int feel = emotion != nullptr ? FindFeel(emotion) : -1;
    if (feel < 0) return shown;                  // icons like "gear": not a feeling
    std::lock_guard<std::mutex> hold(s_lock);
    if (feel == 0) {                             // "neutral": let the last feeling fade after 2 s
        s_wish.voice_until = std::min<int64_t>(s_wish.voice_until, NowMs() + 2000);
    } else {
        s_wish.voice = feel;
        s_wish.voice_until = NowMs() + 15000;
    }
    return true;
}

void LeoDisplay::SetChatMessage(const char* role, const char* content) {
    // Xiaozhi sends "% tool name..." when he uses a tool. That is not something he says: he looks thoughtful instead.
    if (role != nullptr && content != nullptr && strcmp(role, "assistant") == 0 && strncmp(content, "% ", 2) == 0) {
        SetEmotion("thinking");
        return;
    }
    LcdDisplay::SetChatMessage(role, content);
    if (role == nullptr || content == nullptr) return;
    const DeviceState device = Application::GetInstance().GetDeviceState();
    std::lock_guard<std::mutex> hold(s_lock);
    if (strcmp(role, "assistant") == 0) {
        s_wish.said = content;
        s_wish.said_at = NowMs();
    } else if (strcmp(role, "user") == 0) {
        s_wish.said.clear();
    } else if (content[0] != '\0' && !XiaozhiNeedsScreen(device)) {
        s_wish.note = content;                   // an error or a hint from Xiaozhi
        s_wish.note_until = NowMs() + 8000;
    }
}

void LeoDisplay::ClearChatMessages() {
    LcdDisplay::ClearChatMessages();
    std::lock_guard<std::mutex> hold(s_lock);
    s_wish.said.clear();
}

void LeoDisplay::SetPreviewImage(std::unique_ptr<LvglImage> image) {
    const bool has = image != nullptr;
    LcdDisplay::SetPreviewImage(std::move(image));
    std::lock_guard<std::mutex> hold(s_lock);
    s_wish.preview_until = has ? NowMs() + PREVIEW_IMAGE_DURATION_MS : 0;
}

void LeoDisplay::ShowNotification(const char* notification, int duration_ms) {
    LvglDisplay::ShowNotification(notification, duration_ms);
    if (notification != nullptr) FaceNote(notification, std::max(1, duration_ms / 1000));
}

// ------------------------------------------------------------------ the functions of leo_head.h
// They only write down the wish; the timer does the drawing.

void ScreenShow(Screen s, int seconds) {
    std::lock_guard<std::mutex> hold(s_lock);
    s_wish.screen = s;
    s_wish.screen_until = seconds > 0 ? NowMs() + seconds * 1000LL : 0;
    s_wish.screen_pinned = seconds <= 0;
    s_wish.screen_used = NowMs();
}

Screen ScreenNow() {
    std::lock_guard<std::mutex> hold(s_lock);
    return s_wish.screen;
}

bool FaceSet(const std::string& feeling, int ms) {
    const int feel = FindFeel(feeling);
    if (feel < 0) return false;
    std::lock_guard<std::mutex> hold(s_lock);
    if (ms > 0) {
        s_wish.timed = feel;
        s_wish.timed_until = NowMs() + ms;
    } else {
        s_wish.lasting = feel;
        s_wish.timed_until = 0;                  // show it at once
        s_wish.voice_until = 0;
    }
    return true;
}

void FaceLook(float x, float y) {
    std::lock_guard<std::mutex> hold(s_lock);
    s_wish.look_x = -std::max(-1.0f, std::min(1.0f, x));         // his left is the viewer's right
    s_wish.look_y = -std::max(-1.0f, std::min(1.0f, y));         // screen y grows downwards
    // Straight ahead: he glances by himself again. The brain only calls this when the direction changes.
    s_wish.look_until = (x == 0 && y == 0) ? 0 : NowMs() + 30000;
}

void FaceNote(const std::string& text, int seconds) {
    std::lock_guard<std::mutex> hold(s_lock);
    s_wish.note = text;
    s_wish.note_until = seconds > 0 ? NowMs() + seconds * 1000LL : INT64_MAX;     // 0 = stays
}
