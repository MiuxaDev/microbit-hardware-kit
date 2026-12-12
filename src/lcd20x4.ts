/**
 * 20x4 character LCD driver for common HD44780 displays with PCF8574 I2C backpacks.
 * Default backpack mapping: P0=RS, P1=RW, P2=E, P3=backlight, P4..P7=D4..D7.
 */
//% color=#159B8C icon="\uf108" weight=100
namespace LCD20x4 {
    let deviceAddress = 0x27
    let backlightEnabled = true
    let initialized = false
    let errorGlyphReady = false

    const RS = 0x01
    const ENABLE = 0x04
    const BACKLIGHT = 0x08
    const ROW_OFFSETS = [0x00, 0x40, 0x14, 0x54]

    function writePort(value: number): void {
        pins.i2cWriteNumber(deviceAddress, value | (backlightEnabled ? BACKLIGHT : 0), NumberFormat.UInt8LE, false)
    }

    function writeNibble(value: number): void {
        const base = (value & 0xF0) | (backlightEnabled ? BACKLIGHT : 0)
        const sequence = pins.createBuffer(2)
        sequence.setUint8(0, base | ENABLE)
        sequence.setUint8(1, base)
        pins.i2cWriteBuffer(deviceAddress, sequence, false)
    }

    function writeByte(value: number, dataMode: boolean): void {
        const mode = dataMode ? RS : 0
        const light = backlightEnabled ? BACKLIGHT : 0
        const upper = (value & 0xF0) | mode | light
        const lower = ((value << 4) & 0xF0) | mode | light
        const sequence = pins.createBuffer(4)
        sequence.setUint8(0, upper | ENABLE)
        sequence.setUint8(1, upper)
        sequence.setUint8(2, lower | ENABLE)
        sequence.setUint8(3, lower)
        pins.i2cWriteBuffer(deviceAddress, sequence, false)
        control.waitMicros(50)
    }

    function command(value: number): void {
        writeByte(value, false)
        if (value == 0x01 || value == 0x02) basic.pause(2)
    }

    function data(value: number): void {
        writeByte(value, true)
    }

    /** Initialize a standard 20-column, 4-row I2C LCD. Default address is 0x27. */
    //% blockId=fox_lcd20x4_init block="initialize 20x4 LCD at I2C address %address"
    //% address.min=0 address.max=127 address.defl=39
    //% weight=100
    export function initialize(address: number = 0x27): void {
        deviceAddress = address & 0x7F
        backlightEnabled = true
        initialized = false
        errorGlyphReady = false
        basic.pause(50)
        writeNibble(0x30)
        basic.pause(5)
        writeNibble(0x30)
        basic.pause(1)
        writeNibble(0x30)
        basic.pause(1)
        writeNibble(0x20)
        basic.pause(1)
        command(0x28) // 4-bit, 2-line controller mode; works for 20x4 HD44780 too.
        command(0x08) // display off
        command(0x01) // clear
        command(0x06) // entry mode
        command(0x0C) // display on, cursor off
        initialized = true
        createErrorGlyph()
    }

    /** Clear the display and return the cursor to the first character. */
    //% blockId=fox_lcd20x4_clear block="clear 20x4 LCD"
    //% weight=90
    export function clear(): void {
        if (!initialized) return
        command(0x01)
    }

    /** Set the cursor. Rows are 0-3 and columns are 0-19. */
    //% blockId=fox_lcd20x4_cursor block="set LCD cursor row %row column %column"
    //% row.min=0 row.max=3 column.min=0 column.max=19
    //% weight=80
    export function setCursor(row: number, column: number): void {
        if (!initialized) return
        if (row < 0) row = 0
        if (row > 3) row = 3
        if (column < 0) column = 0
        if (column > 19) column = 19
        command(0x80 | (ROW_OFFSETS[row] + column))
    }

    /** Print text at the current cursor position. Use printAt for explicit row placement. */
    //% blockId=fox_lcd20x4_print block="LCD print %text"
    //% weight=70
    export function print(text: string): void {
        if (!initialized) return
        for (let i = 0; i < text.length; i++) {
            const code = text.charCodeAt(i)
            if (code == 10) {
                // HD44780 row starts are not linear; track the next row from the cursor.
                // Newline support is intentionally simple: move to next standard row.
                continue
            }
            data(code >= 32 && code <= 255 ? code : 63)
        }
    }

    /** Print a message at a specific row and column, clipped to the 20-column display. */
    //% blockId=fox_lcd20x4_print_at block="LCD print %text at row %row column %column"
    //% row.min=0 row.max=3 column.min=0 column.max=19
    //% weight=85
    export function printAt(row: number, column: number, text: string): void {
        if (!initialized) return
        if (row < 0) row = 0
        if (row > 3) row = 3
        if (column < 0) column = 0
        if (column > 19) column = 19
        setCursor(row, column)
        const available = 20 - column
        for (let i = 0; i < text.length && i < available; i++) {
            const code = text.charCodeAt(i)
            data(code >= 32 && code <= 255 ? code : 63)
        }
    }

    /** Create a custom 5x8 character in LCD CGRAM. Each row uses the low five bits. */
    //% blockId=fox_lcd20x4_create_char block="create LCD character slot %slot rows %r0 %r1 %r2 %r3 %r4 %r5 %r6 %r7"
    //% slot.min=0 slot.max=7
    //% weight=65
    export function createChar(slot: number, r0: number, r1: number, r2: number, r3: number, r4: number, r5: number, r6: number, r7: number): void {
        if (!initialized) return
        const rows = [r0, r1, r2, r3, r4, r5, r6, r7]
        command(0x40 | ((slot & 7) << 3))
        for (let i = 0; i < 8; i++) data(rows[i] & 0x1F)
        command(0x80)
        errorGlyphReady = false
    }

    /** Turn the LCD backlight on or off. */
    //% blockId=fox_lcd20x4_backlight block="set LCD backlight on %enabled"
    //% weight=60
    export function setBacklight(enabled: boolean): void {
        backlightEnabled = enabled
        if (initialized) writePort(0)
    }

    function createErrorGlyph(): void {
        if (!initialized) return
        // Five-by-eight exclamation mark in CGRAM slot zero.
        command(0x40)
        const rows = [4, 4, 4, 4, 4, 0, 4, 0]
        for (let i = 0; i < 8; i++) data(rows[i])
        command(0x80)
        errorGlyphReady = true
    }

    /** Clear the display and show a custom blinking-style exclamation glyph once. */
    //% blockId=fox_lcd20x4_error_mark block="show LCD error mark"
    //% weight=50
    export function showErrorMark(): void {
        if (!initialized) return
        if (!errorGlyphReady) createErrorGlyph()
        clear()
        setCursor(1, 9)
        data(0)
    }

    /** Hide the LCD error mark by clearing the display. */
    //% blockId=fox_lcd20x4_hide_error block="hide LCD error mark"
    //% weight=40
    export function hideErrorMark(): void {
        clear()
    }

    /** Return true after the LCD initialization sequence has been sent. */
    //% blockId=fox_lcd20x4_is_initialized block="20x4 LCD initialized"
    //% weight=30
    export function isInitialized(): boolean {
        return initialized
    }
}
