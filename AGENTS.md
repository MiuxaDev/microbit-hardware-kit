# AI contributor instructions

## Project structure

- `src/lcd20x4.ts`: HD44780 + PCF8574 20x4 LCD driver.
- `src/lonelybinary_keypad.ts`: Lonely Binary PCF8574 4x4 keypad driver and configurable key layout.
- `src/ili9341.ts`: ILI9341 SPI display driver.
- `src/graphics.ts`: immediate-mode graphics API built on `TFT9341`.
- `src/pn532.ts`: PN532 over I2C.
- `examples/snake.ts`: integration example.

## Non-negotiable requirements

1. Keep every hardware driver in its own source file and namespace.
2. Expose stable, documented functions with MakeCode `//% block` annotations.
3. Preserve the default micro:bit V2.21 pin assignments unless the user explicitly requests a change.
4. Preserve the shared I2C bus: P20 SDA and P19 SCL.
5. Preserve the ILI9341 default SPI mapping: P15 MOSI, P14 MISO, P13 SCK, P8 CS, P16 DC, P12 RESET.
6. Do not allocate a full 240x320 RGB565 framebuffer. The micro:bit does not have enough RAM for that alongside the runtime.
7. Keep TFT bulk pixel writes buffered with `pins.spiTransfer()` and reuse the chunk buffer.
8. Do not redraw the full screen every game frame. Update only changed regions where possible.
9. The keypad default soft membrane layout is `DCBA`, `#963`, `0852`, `*741`. Heavy-duty layout is `D#0*`, `C987`, `B654`, `A321`.
10. Keep PN532 I2C address in 7-bit form (`0x24` by default), not 8-bit address notation.
11. Handle missing/invalid device state without silently reporting success. Keep a readable last-error API where appropriate.
12. Never claim compile or hardware tests were performed unless the specific tests actually ran and passed.
13. Update README/API documentation and the Snake example when public APIs change.
14. Avoid adding dependencies unless they are necessary and documented.

## Coding style

- Prefer small, named helper functions.
- Keep internal helpers unexported; export only public APIs.
- Include JSDoc comments and MakeCode block metadata for public functions.
- Keep API names consistent and beginner-friendly.
- Use bounded loops and avoid large transient buffers.
- Preserve source compatibility where possible; breaking API changes need a clear reason.
