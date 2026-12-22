// LEO's face and screens. His eyes are the normal screen; Xiaozhi's chat screen stays
// working underneath. The functions other files call (ScreenShow, FaceSet, FaceLook,
// FaceNote) are declared in leo_head.h and written in leo_face.cc.
// NOT COMPILED OR TRIED ON THE BOARD YET.
#pragma once

#include "display/lcd_display.h"
#include "leo_head.h"

class LeoDisplay : public MipiLcdDisplay {
public:
    LeoDisplay(esp_lcd_panel_io_handle_t panel_io, esp_lcd_panel_handle_t panel, int width,
               int height, int offset_x, int offset_y, bool mirror_x, bool mirror_y,
               bool swap_xy);

    // Each one does Xiaozhi's normal work first, then tells the face about it.
    void SetupUI() override;
    bool SetEmotion(const char* emotion) override;
    void SetChatMessage(const char* role, const char* content) override;
    void ClearChatMessages() override;
    void SetPreviewImage(std::unique_ptr<LvglImage> image) override;
    using LvglDisplay::ShowNotification;
    void ShowNotification(const char* notification, int duration_ms = 3000) override;
};
