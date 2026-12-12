/**
 * Lonely Binary 4x4 matrix keypad over a PCF8574 I2C adapter.
 * The adapter is read with the two-port-nibble scan used by Lonely Binary.
 * Mapping rows are supplied in the scanner's logical row/column order.
 */
//% color=#B8860B icon="\uf11b" weight=90
namespace LonelyBinaryKeypad {
    let deviceAddress = 0x20
    let matrixRows: string[] = ["DCBA", "#963", "0852", "*741"]
    let configured = false
    let lastError = ""

    function readPort(mask: number): number {
        pins.i2cWriteNumber(deviceAddress, mask, NumberFormat.UInt8LE, false)
        return pins.i2cReadNumber(deviceAddress, NumberFormat.UInt8LE, false)
    }

    function oneLowIndex(value: number): number {
        if (value == 0x0E) return 0
        if (value == 0x0D) return 1
        if (value == 0x0B) return 2
        if (value == 0x07) return 3
        return -1
    }

    /** Configure the adapter address. The standard 4x4 adapter defaults to 0x20. */
    //% blockId=fox_keypad_init block="initialize Lonely Binary keypad at I2C address %address"
    //% address.min=0 address.max=127 address.defl=32
    //% weight=100
    export function initialize(address: number = 0x20): void {
        deviceAddress = address & 0x7F
        configured = true
        lastError = ""
        useSoftMembraneLayout()
    }

    /** Set the four logical rows of the 4x4 keypad. Each row must contain four characters. */
    //% blockId=fox_keypad_matrix block="set keypad matrix row 1 %row1 row 2 %row2 row 3 %row3 row 4 %row4"
    //% weight=90
    export function setMatrix(row1: string, row2: string, row3: string, row4: string): void {
        if (row1.length != 4 || row2.length != 4 || row3.length != 4 || row4.length != 4) {
            lastError = "Each keypad matrix row must be exactly 4 characters"
            return
        }
        matrixRows = [row1, row2, row3, row4]
        lastError = ""
    }

    /** Load the published Lonely Binary soft membrane key layout. */
    //% blockId=fox_keypad_soft_layout block="use soft membrane keypad layout"
    //% weight=80
    export function useSoftMembraneLayout(): void {
        matrixRows = ["DCBA", "#963", "0852", "*741"]
    }

    /** Load the published Lonely Binary heavy-duty keypad layout. */
    //% blockId=fox_keypad_heavy_layout block="use heavy-duty keypad layout"
    //% weight=79
    export function useHeavyDutyLayout(): void {
        matrixRows = ["D#0*", "C987", "B654", "A321"]
    }

    /** Read the currently pressed key. Returns an empty string when no key is pressed. */
    //% blockId=fox_keypad_read_key block="read keypad key"
    //% weight=70
    export function readKey(): string {
        if (!configured) {
            lastError = "Keypad is not initialized"
            return ""
        }

        const upper = (readPort(0xF0) >> 4) & 0x0F
        const lower = readPort(0x0F) & 0x0F

        if (upper == 0x0F || lower == 0x0F) return ""

        const column = oneLowIndex(upper)
        const row = oneLowIndex(lower)

        // More than one key, or an unsupported electrical state.
        if (column < 0 || row < 0) {
            lastError = "Multiple keys pressed or invalid keypad scan"
            return ""
        }

        lastError = ""
        return matrixRows[row].charAt(column)
    }

    /** Return true if the requested character is currently pressed. */
    //% blockId=fox_keypad_is_pressed block="key %key is pressed"
    //% weight=60
    export function isPressed(key: string): boolean {
        return readKey() == key
    }

    /** Return the last keypad configuration or scan error, or an empty string. */
    //% blockId=fox_keypad_last_error block="keypad last error"
    //% weight=50
    export function getLastError(): string {
        return lastError
    }

    /** Return the configured 7-bit I2C address. */
    //% blockId=fox_keypad_address block="keypad I2C address"
    //% weight=40
    export function address(): number {
        return deviceAddress
    }
}
