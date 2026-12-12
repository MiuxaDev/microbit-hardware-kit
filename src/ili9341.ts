/**
 * ILI9341 SPI TFT driver for micro:bit MakeCode.
 * Defaults match the user's 2.8-inch 240x320 SPI TFT wiring.
 * Uses buffered SPI transfers for color fills instead of per-byte calls.
 */
//% color=#2676B8 icon="\uf26c" weight=80
namespace TFT9341 {
    let csPin = DigitalPin.P8
    let dcPin = DigitalPin.P16
    let resetPin = DigitalPin.P12
    let mosiPin = DigitalPin.P15
    let misoPin = DigitalPin.P14
    let sckPin = DigitalPin.P13
    let spiClock = 4000000

    let screenWidth = 240
    let screenHeight = 320
    let initialized = false
    let lastError = ""
    const CHUNK_BYTES = 1024
    let colorChunk = pins.createBuffer(CHUNK_BYTES)

    function command(value: number): void {
        pins.digitalWritePin(csPin, 0)
        pins.digitalWritePin(dcPin, 0)
        pins.spiWrite(value)
        pins.digitalWritePin(csPin, 1)
    }

    function register(value: number, data: number[]): void {
        pins.digitalWritePin(csPin, 0)
        pins.digitalWritePin(dcPin, 0)
        pins.spiWrite(value)
        pins.digitalWritePin(dcPin, 1)
        for (let i = 0; i < data.length; i++) pins.spiWrite(data[i])
        pins.digitalWritePin(csPin, 1)
    }

    function setWindow(x0: number, y0: number, x1: number, y1: number): void {
        register(0x2A, [
            (x0 >> 8) & 0xFF, x0 & 0xFF,
            (x1 >> 8) & 0xFF, x1 & 0xFF
        ])
        register(0x2B, [
            (y0 >> 8) & 0xFF, y0 & 0xFF,
            (y1 >> 8) & 0xFF, y1 & 0xFF
        ])
    }

    function resetController(): void {
        pins.digitalWritePin(csPin, 1)
        pins.digitalWritePin(resetPin, 1)
        basic.pause(10)
        pins.digitalWritePin(resetPin, 0)
        basic.pause(20)
        pins.digitalWritePin(resetPin, 1)
        basic.pause(120)
    }

    /** Configure TFT control pins and SPI pins. Call before initialize if using non-default wiring. */
    //% blockId=fox_tft_configure block="configure TFT CS %cs DC %dc RESET %reset MOSI %mosi MISO %miso SCK %sck SPI clock %frequency"
    //% frequency.min=100000 frequency.max=12000000 frequency.defl=4000000
    //% weight=100
    export function configure(cs: DigitalPin, dc: DigitalPin, reset: DigitalPin, mosi: DigitalPin, miso: DigitalPin, sck: DigitalPin, frequency: number = 4000000): void {
        csPin = cs
        dcPin = dc
        resetPin = reset
        mosiPin = mosi
        misoPin = miso
        sckPin = sck
        spiClock = frequency
    }

    /** Initialize an ILI9341 in portrait orientation at 240x320. */
    //% blockId=fox_tft_initialize block="initialize ILI9341 TFT"
    //% weight=95
    export function initialize(): void {
        initialized = false
        lastError = ""
        pins.spiPins(mosiPin, misoPin, sckPin)
        pins.spiFormat(8, 0)
        pins.spiFrequency(spiClock)
        pins.digitalWritePin(csPin, 1)
        pins.digitalWritePin(dcPin, 1)
        pins.digitalWritePin(resetPin, 1)
        resetController()

        command(0x01)
        basic.pause(150)
        register(0xEF, [0x03, 0x80, 0x02])
        register(0xCF, [0x00, 0xC1, 0x30])
        register(0xED, [0x64, 0x03, 0x12, 0x81])
        register(0xE8, [0x85, 0x00, 0x78])
        register(0xCB, [0x39, 0x2C, 0x00, 0x34, 0x02])
        register(0xF7, [0x20])
        register(0xEA, [0x00, 0x00])
        register(0xC0, [0x23])
        register(0xC1, [0x10])
        register(0xC5, [0x3E, 0x28])
        register(0xC7, [0x86])
        register(0x36, [0x48])
        register(0x3A, [0x55])
        register(0xB1, [0x00, 0x18])
        register(0xB6, [0x08, 0x82, 0x27])
        register(0xF2, [0x00])
        register(0x26, [0x01])
        register(0xE0, [
            0x0F, 0x31, 0x2B, 0x0C, 0x0E, 0x08, 0x4E, 0xF1,
            0x37, 0x07, 0x10, 0x03, 0x0E, 0x09, 0x00
        ])
        register(0xE1, [
            0x00, 0x0E, 0x14, 0x03, 0x11, 0x07, 0x31, 0xC1,
            0x48, 0x08, 0x0F, 0x0C, 0x31, 0x36, 0x0F
        ])
        command(0x11)
        basic.pause(120)
        command(0x29)
        basic.pause(20)
        initialized = true
        screenWidth = 240
        screenHeight = 320
    }

    /** Read the controller ID using command 0xD3. Returns 0x009341 on a typical ILI9341. */
    //% blockId=fox_tft_read_id block="read TFT controller ID"
    //% weight=80
    export function readControllerID(): number {
        if (!initialized) return 0
        pins.digitalWritePin(csPin, 0)
        pins.digitalWritePin(dcPin, 0)
        pins.spiWrite(0xD3)
        pins.digitalWritePin(dcPin, 1)
        pins.spiWrite(0x00) // dummy
        let version = pins.spiWrite(0x00)
        let manufacturer = pins.spiWrite(0x00)
        let model = pins.spiWrite(0x00)
        pins.digitalWritePin(csPin, 1)
        return ((version & 0xFF) << 16) | ((manufacturer & 0xFF) << 8) | (model & 0xFF)
    }

    /** Fill a rectangle using buffered SPI transfers. Coordinates are clipped to the display. */
    //% blockId=fox_tft_fill_rect block="TFT fill rectangle x %x y %y width %width height %height color %color"
    //% weight=70
    export function fillRect(x: number, y: number, width: number, height: number, color: number): void {
        if (!initialized || width <= 0 || height <= 0) return
        let x0 = Math.max(0, x)
        let y0 = Math.max(0, y)
        let x1 = Math.min(screenWidth - 1, x + width - 1)
        let y1 = Math.min(screenHeight - 1, y + height - 1)
        if (x0 > x1 || y0 > y1) return

        const pixelCount = (x1 - x0 + 1) * (y1 - y0 + 1)
        const chunkPixels = CHUNK_BYTES >> 1
        const fullChunks = Math.floor(pixelCount / chunkPixels)
        const remainder = pixelCount % chunkPixels
        const high = (color >> 8) & 0xFF
        const low = color & 0xFF

        // Small rectangles usually fit entirely in the tail buffer.
        // Do not rebuild the 1024-byte reusable chunk unless it will be sent.
        if (fullChunks > 0) {
            for (let i = 0; i < CHUNK_BYTES; i += 2) {
                colorChunk.setUint8(i, high)
                colorChunk.setUint8(i + 1, low)
            }
        }

        // Keep a non-empty buffer object for targets that reject zero-length buffers.
        let tail = pins.createBuffer(remainder > 0 ? remainder * 2 : 1)
        for (let i = 0; i < remainder; i++) {
            tail.setUint8(i * 2, high)
            tail.setUint8(i * 2 + 1, low)
        }

        setWindow(x0, y0, x1, y1)
        pins.digitalWritePin(csPin, 0)
        pins.digitalWritePin(dcPin, 0)
        pins.spiWrite(0x2C)
        pins.digitalWritePin(dcPin, 1)

        for (let chunk = 0; chunk < fullChunks; chunk++) {
            pins.spiTransfer(colorChunk, null)
        }
        if (remainder > 0) pins.spiTransfer(tail, null)
        pins.digitalWritePin(csPin, 1)
    }

    /** Draw one pixel. */
    //% blockId=fox_tft_pixel block="TFT draw pixel x %x y %y color %color"
    //% weight=65
    export function drawPixel(x: number, y: number, color: number): void {
        fillRect(x, y, 1, 1, color)
    }

    /** Fill the complete display with a color. */
    //% blockId=fox_tft_fill_screen block="TFT fill screen color %color"
    //% weight=60
    export function fillScreen(color: number): void {
        fillRect(0, 0, screenWidth, screenHeight, color)
    }

    /** Return true after the display initialization sequence has been sent. */
    //% blockId=fox_tft_ready block="TFT initialized"
    //% weight=50
    export function isReady(): boolean {
        return initialized
    }

    /** Return the display width in pixels. */
    //% blockId=fox_tft_width block="TFT width"
    //% weight=40
    export function width(): number { return screenWidth }

    /** Return the display height in pixels. */
    //% blockId=fox_tft_height block="TFT height"
    //% weight=39
    export function height(): number { return screenHeight }

    /** Return the most recent driver error text. */
    //% blockId=fox_tft_error block="TFT last error"
    //% weight=30
    export function getLastError(): string { return lastError }
}
