/**
 * Immediate-mode graphics API built on top of TFT9341.
 * No full framebuffer is allocated; drawing commands go straight to the TFT.
 */
//% color=#8A55B5 icon="\uf03e" weight=70
namespace Graphics {
    const FONT_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ:.-! "
    const FONT_3X5 = [
        "111101101101111", "010110010010111", "111001111100111",
        "111001111001111", "101101111001001", "111100111001111",
        "111100111101111", "111001001001001", "111101111101111",
        "111101111001111", "010101111101101", "110101110101110",
        "111100100100111", "110101101101110", "111100110100111",
        "111100110100100", "111100101101111", "101101111101101",
        "111010010010111", "001001001101111", "101101110101101",
        "100100100100111", "101111111101101", "101111111111101",
        "010101101101010", "110101110100100", "010101101111011",
        "110101110101101", "111100111001111", "111010010010010",
        "101101101101111", "101101101101010", "101101111111101",
        "101101010101101", "101101010010010", "111001010100111",
        "000010010000010", "000000000000010", "000000111000000",
        "010010010000010", "000000000000000"
    ]

    /** Clear the display using an RGB565 color. */
    //% blockId=fox_gfx_clear block="graphics clear color %color"
    //% weight=100
    export function clear(color: number): void {
        TFT9341.fillScreen(color)
    }

    /** Draw a pixel. */
    //% blockId=fox_gfx_pixel block="graphics pixel x %x y %y color %color"
    //% weight=95
    export function pixel(x: number, y: number, color: number): void {
        TFT9341.drawPixel(x, y, color)
    }

    /** Draw a filled rectangle. */
    //% blockId=fox_gfx_fill_rect block="graphics filled rectangle x %x y %y width %width height %height color %color"
    //% weight=90
    export function fillRect(x: number, y: number, width: number, height: number, color: number): void {
        TFT9341.fillRect(x, y, width, height, color)
    }

    /** Draw an outlined rectangle. */
    //% blockId=fox_gfx_rect block="graphics rectangle x %x y %y width %width height %height color %color"
    //% weight=85
    export function rect(x: number, y: number, width: number, height: number, color: number): void {
        if (width <= 0 || height <= 0) return
        TFT9341.fillRect(x, y, width, 1, color)
        if (height > 1) TFT9341.fillRect(x, y + height - 1, width, 1, color)
        if (height > 2) {
            TFT9341.fillRect(x, y + 1, 1, height - 2, color)
            if (width > 1) TFT9341.fillRect(x + width - 1, y + 1, 1, height - 2, color)
        }
    }

    /** Draw a line using the integer Bresenham algorithm. */
    //% blockId=fox_gfx_line block="graphics line x1 %x1 y1 %y1 x2 %x2 y2 %y2 color %color"
    //% weight=80
    export function line(x1: number, y1: number, x2: number, y2: number, color: number): void {
        let dx = Math.abs(x2 - x1)
        let sx = x1 < x2 ? 1 : -1
        let dy = -Math.abs(y2 - y1)
        let sy = y1 < y2 ? 1 : -1
        let error = dx + dy
        while (true) {
            TFT9341.drawPixel(x1, y1, color)
            if (x1 == x2 && y1 == y2) break
            let twice = 2 * error
            if (twice >= dy) {
                error += dy
                x1 += sx
            }
            if (twice <= dx) {
                error += dx
                y1 += sy
            }
        }
    }

    /** Draw an outlined circle. */
    //% blockId=fox_gfx_circle block="graphics circle center x %x center y %y radius %radius color %color"
    //% radius.min=1
    //% weight=75
    export function circle(x: number, y: number, radius: number, color: number): void {
        if (radius < 1) return
        let px = radius
        let py = 0
        let err = 1 - radius
        while (px >= py) {
            TFT9341.drawPixel(x + px, y + py, color)
            TFT9341.drawPixel(x + py, y + px, color)
            TFT9341.drawPixel(x - py, y + px, color)
            TFT9341.drawPixel(x - px, y + py, color)
            TFT9341.drawPixel(x - px, y - py, color)
            TFT9341.drawPixel(x - py, y - px, color)
            TFT9341.drawPixel(x + py, y - px, color)
            TFT9341.drawPixel(x + px, y - py, color)
            py++
            if (err < 0) {
                err += 2 * py + 1
            } else {
                px--
                err += 2 * (py - px) + 1
            }
        }
    }

    /** Draw a filled circle using horizontal spans. */
    //% blockId=fox_gfx_fill_circle block="graphics filled circle center x %x center y %y radius %radius color %color"
    //% radius.min=1
    //% weight=70
    export function fillCircle(x: number, y: number, radius: number, color: number): void {
        if (radius < 1) return
        for (let dy = -radius; dy <= radius; dy++) {
            let span = Math.floor(Math.sqrt(radius * radius - dy * dy))
            TFT9341.fillRect(x - span, y + dy, span * 2 + 1, 1, color)
        }
    }

    /** Convert 8-bit red, green, and blue components into an RGB565 color. */
    //% blockId=fox_gfx_rgb565 block="RGB565 color red %red green %green blue %blue"
    //% red.min=0 red.max=255 green.min=0 green.max=255 blue.min=0 blue.max=255
    //% weight=65
    export function rgb565(red: number, green: number, blue: number): number {
        red = Math.max(0, Math.min(255, red))
        green = Math.max(0, Math.min(255, green))
        blue = Math.max(0, Math.min(255, blue))
        return ((red & 0xF8) << 8) | ((green & 0xFC) << 3) | (blue >> 3)
    }

    /** Draw uppercase letters, digits, colon, period, hyphen and exclamation mark using a compact 3x5 font. */
    //% blockId=fox_gfx_text block="graphics text %text x %x y %y color %color scale %scale"
    //% scale.min=1 scale.max=4 scale.defl=1
    //% weight=60
    export function text(text: string, x: number, y: number, color: number, scale: number = 1): void {
        if (scale < 1) scale = 1
        if (scale > 4) scale = 4
        const upper = text.toUpperCase()
        let cursorX = x
        for (let i = 0; i < upper.length; i++) {
            let character = upper.charAt(i)
            let index = FONT_CHARS.indexOf(character)
            if (index < 0) {
                cursorX += 4 * scale
                continue
            }
            let bits = FONT_3X5[index]
            for (let row = 0; row < 5; row++) {
                let column = 0
                while (column < 3) {
                    if (bits.charAt(row * 3 + column) == "1") {
                        let runStart = column
                        while (column < 3 && bits.charAt(row * 3 + column) == "1") column++
                        TFT9341.fillRect(cursorX + runStart * scale, y + row * scale, (column - runStart) * scale, scale, color)
                    } else {
                        column++
                    }
                }
            }
            cursorX += 4 * scale
        }
    }

    /** Return true if the TFT driver has initialized successfully. */
    //% blockId=fox_gfx_ready block="graphics display ready"
    //% weight=50
    export function isReady(): boolean {
        return TFT9341.isReady()
    }
}
