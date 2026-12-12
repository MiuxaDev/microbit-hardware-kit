# API reference

## LCD20x4

| API | Purpose |
|---|---|
| `LCD20x4.initialize(address = 0x27)` | Initialize common PCF8574/HD44780 20x4 LCD |
| `LCD20x4.clear()` | Clear display |
| `LCD20x4.setCursor(row, column)` | Set 0-based cursor position |
| `LCD20x4.print(text)` | Print from current cursor |
| `LCD20x4.printAt(row, column, text)` | Print a clipped message at a position |
| `LCD20x4.setBacklight(enabled)` | Backlight control |
| `LCD20x4.showErrorMark()` | Show custom exclamation glyph |
| `LCD20x4.hideErrorMark()` | Clear error mark |
| `LCD20x4.isInitialized()` | Initialization state |

## LonelyBinaryKeypad

| API | Purpose |
|---|---|
| `LonelyBinaryKeypad.initialize(address = 0x20)` | Set PCF8574 adapter address |
| `LonelyBinaryKeypad.setMatrix(row1,row2,row3,row4)` | Set four 4-character logical rows |
| `LonelyBinaryKeypad.useSoftMembraneLayout()` | Select published soft membrane keymap |
| `LonelyBinaryKeypad.useHeavyDutyLayout()` | Select published heavy-duty keymap |
| `LonelyBinaryKeypad.readKey()` | Return pressed key or empty string |
| `LonelyBinaryKeypad.isPressed(key)` | Test currently pressed key |
| `LonelyBinaryKeypad.getLastError()` | Last scan/configuration error |
| `LonelyBinaryKeypad.address()` | Configured 7-bit I2C address |

## TFT9341

| API | Purpose |
|---|---|
| `TFT9341.configure(cs,dc,reset,mosi,miso,sck,frequency)` | Override default pins and SPI frequency |
| `TFT9341.initialize()` | Reset and initialize ILI9341 in 240x320 portrait mode |
| `TFT9341.readControllerID()` | Read ID using command 0xD3 |
| `TFT9341.fillRect(x,y,width,height,color)` | Buffered RGB565 rectangle fill |
| `TFT9341.drawPixel(x,y,color)` | Draw one pixel |
| `TFT9341.fillScreen(color)` | Fill full display |
| `TFT9341.isReady()` | Initialization state |
| `TFT9341.width()` / `height()` | Display dimensions |
| `TFT9341.getLastError()` | Last driver error text |

## Graphics

| API | Purpose |
|---|---|
| `Graphics.clear(color)` | Fill display |
| `Graphics.pixel(x,y,color)` | Draw pixel |
| `Graphics.fillRect(x,y,w,h,color)` | Filled rectangle |
| `Graphics.rect(x,y,w,h,color)` | Rectangle outline |
| `Graphics.line(x1,y1,x2,y2,color)` | Bresenham line |
| `Graphics.circle(x,y,r,color)` | Circle outline |
| `Graphics.fillCircle(x,y,r,color)` | Filled circle |
| `Graphics.rgb565(r,g,b)` | Convert 8-bit RGB to RGB565 |
| `Graphics.text(text,x,y,color,scale=1)` | Compact uppercase 3x5 text |
| `Graphics.isReady()` | TFT readiness |

## PN532

| API | Purpose |
|---|---|
| `PN532.initialize(address = 0x24)` | Read firmware and enter normal SAM reader mode |
| `PN532.firmwareVersion()` | Firmware version string |
| `PN532.readCardUID()` | Read one ISO14443A card UID as hex text |
| `PN532.setTimeout(milliseconds)` | Set command-response timeout |
| `PN532.isReady()` | Initialization state |
| `PN532.getLastError()` | Last protocol/transport error |

PN532 support currently uses I2C mode and ISO14443A polling only. See the NXP user manual and Adafruit's I2C implementation notes before extending the transport.
