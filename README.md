# micro:bit Hardware Kit

A modular MakeCode extension pack for the BBC micro:bit. Import this GitHub repository once in MakeCode to add five toolbox categories:

- `LCD20x4` — common HD44780 20x4 character LCDs with PCF8574 I2C backpacks.
- `LonelyBinaryKeypad` — Lonely Binary 4x4 PCF8574 I2C matrix keypad, with configurable row mapping.
- `TFT9341` — ILI9341 240x320 SPI TFT driver with buffered RGB565 fills.
- `Graphics` — immediate-mode drawing primitives built on `TFT9341`.
- `PN532` — PN532 I2C initialization, ISO14443A UID/type detection, Type 2 tag memory access, and NDEF read/write helpers (text, URL, Wi-Fi WSC, and custom NDEF).

The TypeScript source is split into separate files under `src/`. This is one MakeCode extension package with several independent namespaces, so it can be imported through a single GitHub URL and avoids inter-extension dependency chains.

## Publish the ZIP to your GitHub account

The ZIP includes `Publish-To-GitHub.ps1`. It extracts the package, checks for Git and GitHub CLI, opens GitHub's browser-based authentication flow when needed, creates a new **public** repository, and pushes the project. It refuses to overwrite an existing repository or local destination.

The script does not ask for or store your GitHub password or token. It uses the official GitHub CLI browser sign-in flow. Discord is unrelated to publishing a MakeCode extension; the optional `-OpenDiscordLogin` switch only opens Discord's official login page in your browser. Discord sign-in is not automated and is not needed for this project.

## Import into MakeCode

1. Publish this repository as a **public** GitHub repository.
2. Open <https://makecode.microbit.org/>.
3. Create a project and open **Extensions** from the gear menu.
4. Paste the GitHub repository URL, for example `https://github.com/YOUR-USERNAME/microbit-hardware-kit`.
5. Import it. The five namespaces become available in JavaScript/TypeScript and their exported APIs are annotated for the Blocks toolbox.

GitHub-hosted MakeCode extensions are loaded by the editor from the repository. See the official [MakeCode extensions guide](https://makecode.com/extensions) and [GitHub extension authoring guide](https://makecode.com/extensions/github-authoring).

## Default hardware wiring

The defaults are based on the micro:bit V2.21 setup used while this kit was designed.

### Shared I2C bus

| Signal | micro:bit |
|---|---|
| SDA | P20 |
| SCL | P19 |
| Keypad address | `0x20` |
| 20x4 LCD address | `0x27` |
| PN532 address | `0x24` (7-bit) |

All I2C devices share P19/P20. The PCF8574 keypad is rated for 100 kHz I2C; the default micro:bit I2C configuration is appropriate. Ensure every device's SDA/SCL pull-ups are at a voltage safe for the micro:bit's 3.3V GPIO. Do not connect a 5V-pulled-up I2C bus directly to the micro:bit.

### ILI9341 SPI TFT

| TFT signal | micro:bit |
|---|---|
| CS | P8 |
| DC | P16 |
| RESET | P12 |
| MOSI / SDI | P15 |
| MISO / SDO | P14 |
| SCK | P13 |

The default TFT SPI clock is 4 MHz. The driver starts in portrait orientation at 240x320. Check the actual TFT board's VCC selector and power requirements before connecting it. The SPI signal level must be compatible with 3.3V micro:bit GPIO.

### PN532

Set the PN532 breakout's interface selector to **I2C**. The driver uses the 7-bit address `0x24`; the NXP manual also shows the address in 8-bit bus notation. The PN532 can share P19/P20 with the keypad and LCD as long as addresses do not conflict and all I2C pull-ups are safe for 3.3V logic.

## Quick start: all devices

```typescript
LCD20x4.initialize(0x27)
LCD20x4.printAt(0, 0, "Hardware kit ready")

LonelyBinaryKeypad.initialize(0x20)
LonelyBinaryKeypad.useSoftMembraneLayout()

TFT9341.initialize()
Graphics.clear(0x0000)
Graphics.text("HELLO MICROBIT", 20, 20, 0xFFFF, 2)

if (PN532.initialize(0x24)) {
    LCD20x4.printAt(1, 0, "PN532 ready")
}
```

## Keypad mapping

The PCF8574 adapter is a 4x4 keypad interface. The supplied matrix rows are the characters returned for the four logical rows produced by the Lonely Binary scan algorithm.

Soft membrane layout:

```typescript
LonelyBinaryKeypad.setMatrix("DCBA", "#963", "0852", "*741")
```

Heavy-duty layout:

```typescript
LonelyBinaryKeypad.setMatrix("D#0*", "C987", "B654", "A321")
```

For a custom keypad, supply four strings of four characters. `readKey()` returns an empty string when no key is pressed.

## Graphics model

`Graphics` is immediate-mode, not a full framebuffer. It sends drawing operations to the TFT driver and does not reserve a 240x320x2-byte frame buffer. `TFT9341.fillRect()` sends RGB565 pixels in reusable 1024-byte SPI chunks. This is suitable for small microcontroller RAM, although tiny shapes made of many individual pixels still involve multiple display-window commands.

Example:

```typescript
TFT9341.initialize()
Graphics.clear(0x0000)
Graphics.fillRect(10, 10, 40, 30, 0x07E0)
Graphics.rect(60, 10, 50, 40, 0xF800)
Graphics.line(10, 60, 200, 150, 0xFFFF)
Graphics.fillCircle(120, 200, 20, 0x001F)
Graphics.text("SCORE 12", 10, 280, 0xFFFF, 2)
```

## PN532 support scope

The PN532 driver targets I2C-mode readers and ISO14443A passive-tag polling. It includes firmware query, normal SAM reader configuration, ACK/response frame validation, UID and SAK-based tag information, Type 2 user-memory reads/writes, and NDEF helpers.

Supported MakeCode blocks include:

- Scan a card and read its UID; identify the reported ISO14443A tag family.
- Read four consecutive Type 2 user-memory pages as hexadecimal bytes.
- Read the first NDEF message as hexadecimal, or decode its first Text or URI record.
- Write a Text record, URI record, Wi-Fi Simple Configuration (WSC) record, or a custom NDEF message supplied as hexadecimal bytes.
- Write a single four-byte Type 2 user-memory page and inspect the last error.
- Read and write raw Type 2 user-memory bytes as hexadecimal, without choosing a specialized NDEF format.

NDEF and page operations require a Type 2 tag with a valid Capability Container, such as a compatible NTAG21x or Ultralight-family tag. MIFARE Classic sector operations and ISO-DEP / Type 4 APDU operations are not implemented. The NDEF reader is deliberately bounded to the first 192 bytes to limit RAM and I2C traffic on the micro:bit. Text and URI convenience blocks currently decode printable ASCII; use the hexadecimal NDEF blocks for other payloads. `writeNdefHex()` accepts a complete custom NDEF message, so advanced users can encode multiple records in one message. `readRawMemory()` and `writeRawMemory()` expose raw Type 2 user-memory bytes without NDEF parsing. Raw reads use page counts in multiples of four; raw writes accept complete four-byte pages. Writes are checked against the tag's advertised user-memory capacity and do not write outside that area. A tag may still reject a write if its memory is locked or read-only.

The Wi-Fi block creates a WPA2-Personal/AES WSC NDEF record. It accepts a printable ASCII SSID (1–32 characters) and WPA2 password (8–63 characters); it does not configure every Wi-Fi security mode. Only write Wi-Fi details to a tag you control, and treat the tag as containing a password once written.

A card scan returns an uppercase hexadecimal UID string separated by spaces, or an empty string when there is no card. A UID is an identifier, not a secure authentication mechanism. The driver waits for PN532 ACK/ready responses and uses the configured command timeout rather than relying on fixed arbitrary delays. The source changes have not yet been tested on a physical PN532 reader; verify with your exact breakout before relying on writes.

## Example project

See [`examples/snake.ts`](examples/snake.ts) for a compact Snake game using the hardware APIs. Copy it into the `main.ts` file of a MakeCode project after importing this extension.

## Development notes for AI contributors

Read `AGENTS.md` before changing code. Keep drivers modular, retain the default wiring unless asked to change it, and do not claim hardware verification unless the code has actually been run on the user's physical modules.

## Current validation status

This bundle has passed local TypeScript checking against a lightweight MakeCode API declaration shim, package-structure checks, graphics-font consistency checks, and PN532 command-frame checksum vectors. Those checks are not equivalent to an official PXT micro:bit target build. This environment has not completed an official PXT target compile or tested the extension on physical hardware. The LCD/keypad/TFT defaults are based on the wiring already used in the project; PN532 I2C transaction timing and response handling still need a physical reader test against the exact breakout and its interface-mode selector.
