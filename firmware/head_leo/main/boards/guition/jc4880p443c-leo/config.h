// LEO's head: Guition JC4880P443C_I_W (ESP32-P4). Pins and sizes.
#ifndef _BOARD_CONFIG_H_
#define _BOARD_CONFIG_H_

#include <driver/gpio.h>

// --- sound: one ES8311 chip for microphone and speaker (no ES7210) ---
#define AUDIO_INPUT_SAMPLE_RATE  24000
#define AUDIO_OUTPUT_SAMPLE_RATE 24000

#define AUDIO_I2S_GPIO_MCLK GPIO_NUM_13
#define AUDIO_I2S_GPIO_BCLK GPIO_NUM_12
#define AUDIO_I2S_GPIO_WS   GPIO_NUM_10
#define AUDIO_I2S_GPIO_DOUT GPIO_NUM_9
#define AUDIO_I2S_GPIO_DIN  GPIO_NUM_48

#define AUDIO_CODEC_PA_PIN      GPIO_NUM_11      // amplifier enable
#define AUDIO_CODEC_I2C_SDA_PIN GPIO_NUM_7       // shared with touch and camera
#define AUDIO_CODEC_I2C_SCL_PIN GPIO_NUM_8
#define AUDIO_CODEC_ES8311_ADDR ES8311_CODEC_DEFAULT_ADDR

// --- screen: ST7701, MIPI-DSI, portrait ---
#define DISPLAY_WIDTH    480
#define DISPLAY_HEIGHT   800
#define DISPLAY_SWAP_XY  false
#define DISPLAY_MIRROR_X false
#define DISPLAY_MIRROR_Y false
#define DISPLAY_OFFSET_X 0
#define DISPLAY_OFFSET_Y 0

#define PIN_NUM_LCD_RST                 GPIO_NUM_5
#define DISPLAY_BACKLIGHT_PIN           GPIO_NUM_23
#define DISPLAY_BACKLIGHT_OUTPUT_INVERT false

#define LCD_MIPI_DSI_LANE_NUM          2
#define LCD_MIPI_DSI_LANE_BITRATE_MBPS 750
#define MIPI_DSI_PHY_PWR_LDO_CHAN      3
#define MIPI_DSI_PHY_PWR_LDO_VOLTAGE_MV 2500

#define TOUCH_RST_PIN GPIO_NUM_3                 // GT911 screen touch

// --- buttons ---
#define BOOT_BUTTON_GPIO  GPIO_NUM_35            // on the board only; wire nothing to it
#define TOUCH_SENSOR_GPIO GPIO_NUM_30            // TTP223 on his head, high = touched

// --- serial line to the main board ---
#define LEO_UART_TX_PIN GPIO_NUM_28
#define LEO_UART_RX_PIN GPIO_NUM_29

#endif  // _BOARD_CONFIG_H_
