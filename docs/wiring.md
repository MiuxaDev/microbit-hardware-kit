# Wiring notes

## micro:bit shared I2C

- P20: SDA
- P19: SCL
- GND: common ground

Devices in this project default to these 7-bit addresses:

- Lonely Binary PCF8574 keypad: `0x20`
- 20x4 PCF8574 LCD backpack: `0x27`
- PN532 I2C: `0x24`

The PCF8574 adapter is rated up to 100 kHz I2C. Use 3.3V pull-ups on the bus. If an LCD backpack or PN532 board has pull-ups to 5V, use an appropriate bidirectional I2C level shifter or change/remove the pull-ups according to the board documentation.

## ILI9341 TFT

- P8: CS
- P16: DC
- P12: RESET
- P15: MOSI / SDI
- P14: MISO / SDO
- P13: SCK

Default SPI mode 0, 8-bit transfers, 4 MHz clock. TFT logic signals must be 3.3V-compatible. Supply voltage depends on the exact breakout board and its regulator/jumper configuration; do not infer it from the controller chip alone.

## PN532

Set the board's interface switch/jumpers to I2C. The PN532 user manual describes the device address as `0x48` in 8-bit bus notation; common libraries use `0x24` as the 7-bit address passed to I2C APIs. This extension uses `0x24` by default.
