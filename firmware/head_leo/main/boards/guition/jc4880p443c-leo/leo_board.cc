// LEO's head as a Xiaozhi board: screen, screen touch, sound, camera, and the start of LEO's own parts.
#include "wifi_board.h"
#include "codecs/es8311_audio_codec.h"
#include "application.h"
#include "button.h"
#include "config.h"
#include "leo_ai.h"
#include "leo_camera.h"
#include "leo_face.h"
#include "leo_head.h"

#include <driver/i2c_master.h>
#include <esp_lcd_mipi_dsi.h>
#include <esp_lcd_panel_io.h>
#include <esp_lcd_panel_ops.h>
#include <esp_lcd_st7701.h>
#include <esp_lcd_touch_gt911.h>
#include <esp_ldo_regulator.h>
#include <esp_log.h>
#include <esp_lvgl_port.h>
#include <esp_timer.h>
#include <freertos/FreeRTOS.h>
#include <freertos/task.h>

#define TAG "LeoBoard"

// Start commands for this exact screen (from Guition's demo, as used by odudex/Kern, MIT).
// LCD_DATA makes a permanent array, because C++ does not allow the C shortcut (uint8_t[]){...}.
#define LCD_DATA(...) ([]() -> const uint8_t* { static const uint8_t d[] = {__VA_ARGS__}; return d; }())

static const st7701_lcd_init_cmd_t kLcdInit[] = {
    {0xFF, LCD_DATA(0x77, 0x01, 0x00, 0x00, 0x13), 5, 0},
    {0xEF, LCD_DATA(0x08), 1, 0},
    {0xFF, LCD_DATA(0x77, 0x01, 0x00, 0x00, 0x10), 5, 0},
    {0xC0, LCD_DATA(0x63, 0x00), 2, 0},
    {0xC1, LCD_DATA(0x0D, 0x02), 2, 0},
    {0xC2, LCD_DATA(0x10, 0x08), 2, 0},
    {0xCC, LCD_DATA(0x10), 1, 0},
    {0xB0, LCD_DATA(0x80, 0x09, 0x53, 0x0C, 0xD0, 0x07, 0x0C, 0x09, 0x09, 0x28, 0x06, 0xD4, 0x13, 0x69, 0x2B, 0x71), 16, 0},
    {0xB1, LCD_DATA(0x80, 0x94, 0x5A, 0x10, 0xD3, 0x06, 0x0A, 0x08, 0x08, 0x25, 0x03, 0xD3, 0x12, 0x66, 0x6A, 0x0D), 16, 0},
    {0xFF, LCD_DATA(0x77, 0x01, 0x00, 0x00, 0x11), 5, 0},
    {0xB0, LCD_DATA(0x5D), 1, 0},
    {0xB1, LCD_DATA(0x58), 1, 0},
    {0xB2, LCD_DATA(0x87), 1, 0},
    {0xB3, LCD_DATA(0x80), 1, 0},
    {0xB5, LCD_DATA(0x4E), 1, 0},
    {0xB7, LCD_DATA(0x85), 1, 0},
    {0xB8, LCD_DATA(0x21), 1, 0},
    {0xB9, LCD_DATA(0x10, 0x1F), 2, 0},
    {0xBB, LCD_DATA(0x03), 1, 0},
    {0xBC, LCD_DATA(0x00), 1, 0},
    {0xC1, LCD_DATA(0x78), 1, 0},
    {0xC2, LCD_DATA(0x78), 1, 0},
    {0xD0, LCD_DATA(0x88), 1, 0},
    {0xE0, LCD_DATA(0x00, 0x3A, 0x02), 3, 0},
    {0xE1, LCD_DATA(0x04, 0xA0, 0x00, 0xA0, 0x05, 0xA0, 0x00, 0xA0, 0x00, 0x40, 0x40), 11, 0},
    {0xE2, LCD_DATA(0x30, 0x00, 0x40, 0x40, 0x32, 0xA0, 0x00, 0xA0, 0x00, 0xA0, 0x00, 0xA0, 0x00), 13, 0},
    {0xE3, LCD_DATA(0x00, 0x00, 0x33, 0x33), 4, 0},
    {0xE4, LCD_DATA(0x44, 0x44), 2, 0},
    {0xE5, LCD_DATA(0x09, 0x2E, 0xA0, 0xA0, 0x0B, 0x30, 0xA0, 0xA0, 0x05, 0x2A, 0xA0, 0xA0, 0x07, 0x2C, 0xA0, 0xA0), 16, 0},
    {0xE6, LCD_DATA(0x00, 0x00, 0x33, 0x33), 4, 0},
    {0xE7, LCD_DATA(0x44, 0x44), 2, 0},
    {0xE8, LCD_DATA(0x08, 0x2D, 0xA0, 0xA0, 0x0A, 0x2F, 0xA0, 0xA0, 0x04, 0x29, 0xA0, 0xA0, 0x06, 0x2B, 0xA0, 0xA0), 16, 0},
    {0xEB, LCD_DATA(0x00, 0x00, 0x4E, 0x4E, 0x00, 0x00, 0x00), 7, 0},
    {0xEC, LCD_DATA(0x08, 0x01), 2, 0},
    {0xED, LCD_DATA(0xB0, 0x2B, 0x98, 0xA4, 0x56, 0x7F, 0xFF, 0xFF, 0xFF, 0xFF, 0xF7, 0x65, 0x4A, 0x89, 0xB2, 0x0B), 16, 0},
    {0xEF, LCD_DATA(0x08, 0x08, 0x08, 0x45, 0x3F, 0x54), 6, 0},
    {0xFF, LCD_DATA(0x77, 0x01, 0x00, 0x00, 0x00), 5, 0},
    {0x11, nullptr, 0, 120},   // leave sleep
    {0x29, nullptr, 0, 20},    // screen on
};

// The touch sensor on his head. Short tap = 1, held for 1 s = 2, two taps = 3.
// A short tap is only reported after 300 ms without a second one.
static void TouchSensorTask(void*) {
    const int64_t kLong = 1000000, kGap = 300000;   // microseconds
    bool down = false, last = false, long_sent = false, tap_waiting = false, second_tap = false;
    int64_t down_at = 0, up_at = 0;
    while (true) {
        const bool level = gpio_get_level(TOUCH_SENSOR_GPIO) == 1;
        const int64_t now = esp_timer_get_time();
        // debounce: believe a change only when two reads in a row agree
        if (level == last && level != down) {
            down = level;
            if (down) {
                down_at = now;
                long_sent = false;
                second_tap = tap_waiting;           // started soon enough after the first
                tap_waiting = false;
            } else if (!long_sent) {
                if (second_tap) {
                    BrainTouched(3);
                } else {
                    tap_waiting = true;
                    up_at = now;
                }
            }
        }
        last = level;
        if (down && !long_sent && now - down_at >= kLong) {
            long_sent = true;
            BrainTouched(2);
        }
        if (tap_waiting && !down && now - up_at >= kGap) {
            tap_waiting = false;
            BrainTouched(1);
        }
        vTaskDelay(pdMS_TO_TICKS(20));
    }
}

class LeoBoard : public WifiBoard {
private:
    i2c_master_bus_handle_t i2c_bus_ = nullptr;
    Button boot_button_;
    LcdDisplay* display_ = nullptr;
    bool manual_started_ = false;

    void InitializeI2c() {
        i2c_master_bus_config_t cfg = {
            .i2c_port = I2C_NUM_1,
            .sda_io_num = AUDIO_CODEC_I2C_SDA_PIN,
            .scl_io_num = AUDIO_CODEC_I2C_SCL_PIN,
            .clk_source = I2C_CLK_SRC_DEFAULT,
            .glitch_ignore_cnt = 7,
            .intr_priority = 0,
            .trans_queue_depth = 0,
            .flags = {
                .enable_internal_pullup = 1,
            },
        };
        ESP_ERROR_CHECK(i2c_new_master_bus(&cfg, &i2c_bus_));
    }

    // Pull a reset pin low, let it go, and wait.
    void PulseReset(gpio_num_t pin, int wait_ms) {
        gpio_config_t cfg = {};
        cfg.pin_bit_mask = 1ULL << pin;
        cfg.mode = GPIO_MODE_OUTPUT;
        ESP_ERROR_CHECK(gpio_config(&cfg));
        gpio_set_level(pin, 0);
        vTaskDelay(pdMS_TO_TICKS(10));
        gpio_set_level(pin, 1);
        vTaskDelay(pdMS_TO_TICKS(wait_ms));
    }

    void InitializeLcd() {
        // power for the MIPI wires
        static esp_ldo_channel_handle_t phy_power = nullptr;
        esp_ldo_channel_config_t ldo_cfg = {
            .chan_id = MIPI_DSI_PHY_PWR_LDO_CHAN,
            .voltage_mv = MIPI_DSI_PHY_PWR_LDO_VOLTAGE_MV,
        };
        ESP_ERROR_CHECK(esp_ldo_acquire_channel(&ldo_cfg, &phy_power));

        // We reset the screen ourselves: it needs 120 ms before the first command,
        // and the driver waits less than that.
        PulseReset(PIN_NUM_LCD_RST, 120);

        esp_lcd_dsi_bus_handle_t dsi_bus = nullptr;
        esp_lcd_dsi_bus_config_t bus_cfg = {
            .bus_id = 0,
            .num_data_lanes = LCD_MIPI_DSI_LANE_NUM,
            .lane_bit_rate_mbps = LCD_MIPI_DSI_LANE_BITRATE_MBPS,
        };
        ESP_ERROR_CHECK(esp_lcd_new_dsi_bus(&bus_cfg, &dsi_bus));

        esp_lcd_panel_io_handle_t io = nullptr;
        esp_lcd_dbi_io_config_t dbi_cfg = {
            .virtual_channel = 0,
            .lcd_cmd_bits = 8,
            .lcd_param_bits = 8,
        };
        ESP_ERROR_CHECK(esp_lcd_new_panel_io_dbi(dsi_bus, &dbi_cfg, &io));

        esp_lcd_dpi_panel_config_t dpi_cfg = {
            .dpi_clk_src = MIPI_DSI_DPI_CLK_SRC_DEFAULT,
            .dpi_clock_freq_mhz = 28,
            .in_color_format = LCD_COLOR_FMT_RGB565,
            .out_color_format = LCD_COLOR_FMT_RGB565,
            .num_fbs = 1,
            .video_timing = {
                .h_size = DISPLAY_WIDTH,
                .v_size = DISPLAY_HEIGHT,
                .hsync_pulse_width = 12,
                .hsync_back_porch = 42,
                .hsync_front_porch = 42,
                .vsync_pulse_width = 2,
                .vsync_back_porch = 8,
                .vsync_front_porch = 166,
            },
        };
        st7701_vendor_config_t vendor_cfg = {
            .init_cmds = kLcdInit,
            .init_cmds_size = sizeof(kLcdInit) / sizeof(kLcdInit[0]),
            .mipi_config = {
                .dsi_bus = dsi_bus,
                .dpi_config = &dpi_cfg,
            },
            .flags = {
                .use_mipi_interface = 1,
            },
        };
        const esp_lcd_panel_dev_config_t dev_cfg = {
            .rgb_ele_order = LCD_RGB_ELEMENT_ORDER_RGB,
            .bits_per_pixel = 16,
            .reset_gpio_num = GPIO_NUM_NC,   // done above
            .vendor_config = &vendor_cfg,
        };
        esp_lcd_panel_handle_t panel = nullptr;
        ESP_ERROR_CHECK(esp_lcd_new_panel_st7701(io, &dev_cfg, &panel));
        ESP_ERROR_CHECK(esp_lcd_panel_reset(panel));
        ESP_ERROR_CHECK(esp_lcd_panel_init(panel));

        display_ = new LeoDisplay(io, panel, DISPLAY_WIDTH, DISPLAY_HEIGHT, DISPLAY_OFFSET_X,
                                  DISPLAY_OFFSET_Y, DISPLAY_MIRROR_X, DISPLAY_MIRROR_Y,
                                  DISPLAY_SWAP_XY);
    }

    // The screen's own touch. LEO works without it, so a missing chip is not an error.
    void InitializeTouch() {
        PulseReset(TOUCH_RST_PIN, 60);
        uint8_t address = ESP_LCD_TOUCH_IO_I2C_GT911_ADDRESS;
        if (i2c_master_probe(i2c_bus_, address, 100) != ESP_OK) {
            address = ESP_LCD_TOUCH_IO_I2C_GT911_ADDRESS_BACKUP;
            if (i2c_master_probe(i2c_bus_, address, 100) != ESP_OK) {
                ESP_LOGE(TAG, "screen touch chip not found");
                return;
            }
        }
        esp_lcd_panel_io_i2c_config_t io_cfg = {
            .dev_addr = address,
            .control_phase_bytes = 1,
            .dc_bit_offset = 0,
            .lcd_cmd_bits = 16,
            .flags = {
                .disable_control_phase = 1,
            },
        };
        io_cfg.scl_speed_hz = 400 * 1000;
        esp_lcd_panel_io_handle_t io = nullptr;
        ESP_ERROR_CHECK(esp_lcd_new_panel_io_i2c(i2c_bus_, &io_cfg, &io));

        esp_lcd_touch_config_t touch_cfg = {
            .x_max = DISPLAY_WIDTH,
            .y_max = DISPLAY_HEIGHT,
            .rst_gpio_num = GPIO_NUM_NC,     // reset was done above, before looking for the address
            .int_gpio_num = GPIO_NUM_NC,
            .levels = {
                .reset = 0,
                .interrupt = 0,
            },
            .flags = {
                .swap_xy = 0,
                .mirror_x = 0,
                .mirror_y = 0,
            },
        };
        esp_lcd_touch_handle_t touch = nullptr;
        ESP_ERROR_CHECK(esp_lcd_touch_new_i2c_gt911(io, &touch_cfg, &touch));
        const lvgl_port_touch_cfg_t port_cfg = {
            .disp = lv_display_get_default(),
            .handle = touch,
        };
        lvgl_port_add_touch(&port_cfg);
    }

    void InitializeButtons() {
        boot_button_.OnClick([this]() {
            auto& app = Application::GetInstance();
            if (app.GetDeviceState() == kDeviceStateStarting) {
                EnterWifiConfigMode();
                return;
            }
            app.ToggleChatState();
        });
    }

    void InitializeTouchSensor() {
        gpio_config_t cfg = {};
        cfg.pin_bit_mask = 1ULL << TOUCH_SENSOR_GPIO;
        cfg.mode = GPIO_MODE_INPUT;
        cfg.pull_down_en = GPIO_PULLDOWN_ENABLE;   // reads "not touched" when nothing is wired
        ESP_ERROR_CHECK(gpio_config(&cfg));
        xTaskCreate(TouchSensorTask, "leo_touch", 4096, nullptr, 3, nullptr);
    }

public:
    LeoBoard() : boot_button_(BOOT_BUTTON_GPIO) {
        InitializeI2c();
        InitializeLcd();
        InitializeTouch();
        InitializeButtons();

        LinkStart();
        BrainStart();
        if (!CameraStart(i2c_bus_)) {
            ESP_LOGE(TAG, "camera did not start");
        }
        BrainRegisterTools();
        AiStart();
        InitializeTouchSensor();

        GetBacklight()->RestoreBrightness();
    }

    // The application gives us its function for network news. We put our own in front of it,
    // so that the joystick page starts the first time Wi-Fi is connected.
    virtual void SetNetworkEventCallback(NetworkEventCallback callback) override {
        WifiBoard::SetNetworkEventCallback(
            [this, callback](NetworkEvent event, const std::string& data) {
                if (callback) {
                    callback(event, data);
                }
                if (event == NetworkEvent::Connected && !manual_started_) {
                    manual_started_ = true;
                    Application::GetInstance().Schedule([]() { ManualStart(); });
                }
            });
    }

    virtual AudioCodec* GetAudioCodec() override {
        static Es8311AudioCodec codec(
            i2c_bus_, I2C_NUM_1, AUDIO_INPUT_SAMPLE_RATE, AUDIO_OUTPUT_SAMPLE_RATE,
            AUDIO_I2S_GPIO_MCLK, AUDIO_I2S_GPIO_BCLK, AUDIO_I2S_GPIO_WS, AUDIO_I2S_GPIO_DOUT,
            AUDIO_I2S_GPIO_DIN, AUDIO_CODEC_PA_PIN, AUDIO_CODEC_ES8311_ADDR);
        return &codec;
    }

    virtual Display* GetDisplay() override { return display_; }

    virtual Camera* GetCamera() override { return LeoCameraObject(); }

    virtual Backlight* GetBacklight() override {
        static PwmBacklight backlight(DISPLAY_BACKLIGHT_PIN, DISPLAY_BACKLIGHT_OUTPUT_INVERT);
        return &backlight;
    }

    // LEO reports no temperature.
    virtual bool GetTemperature(float& esp32temp) override { return false; }
};

DECLARE_BOARD(LeoBoard);
