// LEO's camera: one task owns the sensor. Voice ("what do you see"), tracking and the
// joystick page all take small JPEG pictures from it (see CameraStart / CameraLatest / CameraWant in leo_head.h).
#pragma once

#include <memory>
#include <mutex>
#include <string>

#include "camera.h"
#include "leo_head.h"

// What Xiaozhi sees as "the camera" (its take_photo voice tool uses Capture and Explain).
class LeoCamera : public Camera {
public:
    void SetExplainUrl(const std::string& url, const std::string& token) override;
    bool Capture() override;
    bool SetHMirror(bool enabled) override;
    bool SetVFlip(bool enabled) override;
    bool SetSwapBytes(bool enabled) override;
    std::expected<std::string, std::string> Explain(const std::string& question) override;
    std::expected<std::string, std::string> Explain(const std::string& question,
                                                    const std::string& url,
                                                    const std::string& token) override;

private:
    std::mutex lock_;
    std::shared_ptr<const Jpeg> shot_;       // the picture Capture() took
    std::string url_;
    std::string token_;
};

Camera* LeoCameraObject();                   // give this to Board::GetCamera()
