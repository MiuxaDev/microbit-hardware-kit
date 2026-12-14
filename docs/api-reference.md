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
| `PN532.readCardUID()` | Scan for one ISO14443A tag and return its UID as hex text |
| `PN532.tagType()` | Return a best-effort SAK-based tag family description |
| `PN532.readFourPages(page)` | Read 16 bytes from four consecutive Type 2 user-memory pages as hex |
| `PN532.readRawMemory(page, pageCount)` | Read raw user-memory bytes as hex; page count must be a multiple of four |
| `PN532.writeRawMemory(page, hex)` | Write arbitrary raw bytes to user memory; data must contain complete four-byte pages |
| `PN532.writePage(page, hex)` | Write exactly four bytes to a Type 2 user-memory page |
| `PN532.readNdefHex()` | Read the first NDEF message as hexadecimal bytes |
| `PN532.readNdefRecordType()` | Return the first NDEF record type, such as `T`, `U`, or a MIME type |
| `PN532.readNdefText()` | Decode the first NDEF Text record (printable ASCII) |
| `PN532.readNdefURL()` | Decode the first NDEF URI record (printable ASCII) |
| `PN532.writeNdefHex(hex)` | Write a complete custom NDEF message as hex, including multiple records (up to 190 message bytes) |
| `PN532.writeNdefText(text)` | Write a printable-ASCII NDEF Text record |
| `PN532.writeNdefURL(url)` | Write a printable-ASCII NDEF URI record |
| `PN532.writeWiFi(ssid, password)` | Write WPA2-Personal/AES Wi-Fi WSC NDEF configuration |
| `PN532.setTimeout(milliseconds)` | Set PN532 command-response timeout |
| `PN532.isReady()` | Initialization state |
| `PN532.getLastError()` | Last protocol/transport error |

Type 2 page/NDEF operations require a valid Capability Container and are bounded by its advertised user-memory size. NDEF reading is capped at 192 bytes. The convenience text and URL decoders currently support printable ASCII; use hexadecimal NDEF APIs for other data. MIFARE Classic sector authentication and ISO-DEP / Type 4 APDU operations are not implemented. The Wi-Fi helper supports WPA2-Personal with AES only. The driver uses PN532 ACK/ready handling and the configured command timeout; physical timing and write behavior still require validation on the target breakout.
