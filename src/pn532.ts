/**
 * PN532 NFC/RFID reader over I2C.
 * Default 7-bit address: 0x24. Set the breakout's interface selector to I2C.
 * Supports firmware identification, SAM normal-mode configuration, and
 * ISO14443A passive-target UID polling.
 */
//% color=#A35D32 icon="\uf2c2" weight=60
namespace PN532 {
    let deviceAddress = 0x24
    let initialized = false
    let lastError = ""
    let timeoutMs = 800
    let firmware = ""

    function readStatus(): number {
        return pins.i2cReadNumber(deviceAddress, NumberFormat.UInt8LE, false) & 0xFF
    }

    function waitReady(timeout: number): boolean {
        const started = control.millis()
        while (control.millis() - started < timeout) {
            if (readStatus() == 0x01) return true
            basic.pause(10)
        }
        lastError = "PN532 response timeout"
        return false
    }

    /** Read a PN532 frame, excluding the I2C status byte. */
    function readFrame(frameLength: number): Buffer {
        // The I2C read begins with one status byte followed by frameLength bytes.
        const raw = pins.i2cReadBuffer(deviceAddress, frameLength + 1, false)
        if (raw.length < frameLength + 1) {
            lastError = "PN532 returned a short I2C frame"
            return pins.createBuffer(0)
        }
        if (raw.getUint8(0) != 0x01) {
            lastError = "PN532 was not ready while reading frame"
            return pins.createBuffer(0)
        }
        const frame = pins.createBuffer(frameLength)
        for (let i = 0; i < frameLength; i++) {
            frame.setUint8(i, raw.getUint8(i + 1))
        }
        return frame
    }

    function buildCommand(command: number, parameters: number[]): Buffer {
        const dataLength = parameters.length + 2 // TFI + command + parameters
        const packet = pins.createBuffer(dataLength + 7)
        packet.setUint8(0, 0x00)
        packet.setUint8(1, 0x00)
        packet.setUint8(2, 0xFF)
        packet.setUint8(3, dataLength)
        packet.setUint8(4, (0x100 - dataLength) & 0xFF)
        packet.setUint8(5, 0xD4) // host-to-PN532 direction
        packet.setUint8(6, command & 0xFF)

        let checksum = (0xD4 + command) & 0xFF
        for (let i = 0; i < parameters.length; i++) {
            const value = parameters[i] & 0xFF
            packet.setUint8(7 + i, value)
            checksum = (checksum + value) & 0xFF
        }
        packet.setUint8(5 + dataLength, (0x100 - checksum) & 0xFF)
        packet.setUint8(6 + dataLength, 0x00)
        return packet
    }

    function isAck(frame: Buffer): boolean {
        return frame.length >= 6 &&
            frame.getUint8(0) == 0x00 &&
            frame.getUint8(1) == 0x00 &&
            frame.getUint8(2) == 0xFF &&
            frame.getUint8(3) == 0x00 &&
            frame.getUint8(4) == 0xFF &&
            frame.getUint8(5) == 0x00
    }

    /** Validate the PN532 frame's length checksum, data checksum, postamble and command. */
    function validateResponse(frame: Buffer, command: number): boolean {
        if (frame.length < 9) {
            lastError = "PN532 response frame was too short"
            return false
        }
        if (
            frame.getUint8(0) != 0x00 ||
            frame.getUint8(1) != 0x00 ||
            frame.getUint8(2) != 0xFF
        ) {
            lastError = "PN532 response preamble was invalid"
            return false
        }

        const dataLength = frame.getUint8(3)
        if (
            ((dataLength + frame.getUint8(4)) & 0xFF) != 0 ||
            frame.length < dataLength + 7
        ) {
            lastError = "PN532 response length checksum was invalid"
            return false
        }

        let checksum = 0
        for (let i = 5; i < 5 + dataLength + 1; i++) {
            checksum = (checksum + frame.getUint8(i)) & 0xFF
        }
        if (checksum != 0 || frame.getUint8(6 + dataLength) != 0x00) {
            lastError = "PN532 response data checksum or postamble was invalid"
            return false
        }

        if (
            dataLength < 2 ||
            frame.getUint8(5) != 0xD5 ||
            frame.getUint8(6) != ((command + 1) & 0xFF)
        ) {
            lastError = "PN532 response did not match the requested command"
            return false
        }
        return true
    }

    /** Send one command, receive its ACK, then read a response with the given maximum data length. */
    function sendCommand(command: number, parameters: number[], responseDataLength: number): Buffer {
        lastError = ""
        const packet = buildCommand(command, parameters)
        pins.i2cWriteBuffer(deviceAddress, packet, false)

        // Every PN532 command is followed by a six-byte ACK frame.
        if (!waitReady(timeoutMs)) return pins.createBuffer(0)
        const ack = readFrame(6)
        if (!isAck(ack)) {
            if (!lastError) lastError = "PN532 ACK frame was invalid"
            return pins.createBuffer(0)
        }

        // Response data includes TFI and response command (two bytes).
        // A normal frame occupies dataLength + 7 bytes, so reserve
        // responseDataLength + 2 + 7 bytes for the full response frame.
        if (!waitReady(timeoutMs)) return pins.createBuffer(0)
        const response = readFrame(responseDataLength + 9)
        if (!validateResponse(response, command)) return pins.createBuffer(0)
        return response
    }

    /** Initialize the PN532 on I2C, verify firmware, and configure normal SAM reader mode. */
    //% blockId=fox_pn532_initialize block="initialize PN532 at I2C address %address"
    //% address.min=0 address.max=127 address.defl=36
    //% weight=100
    export function initialize(address: number = 0x24): boolean {
        deviceAddress = address & 0x7F
        initialized = false
        lastError = ""
        firmware = ""

        // GetFirmwareVersion returns four data bytes after TFI + response code.
        const version = sendCommand(0x02, [], 4)
        if (version.length < 13) {
            if (!lastError) lastError = "PN532 firmware response was incomplete"
            return false
        }
        firmware = "" + version.getUint8(8) + "." + version.getUint8(9)

        // SAMConfiguration: normal mode, timeout 0x14, IRQ enabled.
        const sam = sendCommand(0x14, [0x01, 0x14, 0x01], 0)
        if (sam.length < 9) {
            if (!lastError) lastError = "PN532 SAM configuration response was incomplete"
            return false
        }

        initialized = true
        lastError = ""
        return true
    }

    /** Return the PN532 firmware version string, for example 1.6. */
    //% blockId=fox_pn532_firmware block="PN532 firmware version"
    //% weight=90
    export function firmwareVersion(): string {
        return firmware
    }

    /** Scan for one ISO14443A / MIFARE card and return its UID as uppercase hexadecimal. Empty means no card. */
    //% blockId=fox_pn532_read_uid block="read NFC card UID"
    //% weight=80
    export function readCardUID(): string {
        if (!initialized) {
            lastError = "PN532 is not initialized"
            return ""
        }

        // Maximum response payload is 64 bytes, matching common PN532 drivers.
        const response = sendCommand(0x4A, [0x01, 0x00], 64)
        if (response.length < 10) return ""

        const frameDataLength = response.getUint8(3)
        const targetCount = response.getUint8(7)
        if (targetCount == 0) {
            lastError = "No card present"
            return ""
        }

        // Response layout: D5 4B NbTg Tg SENS_RES(2) SEL_RES NFCIDLength NFCID...
        if (frameDataLength < 8) {
            lastError = "PN532 target response was incomplete"
            return ""
        }
        const uidLength = response.getUint8(12)
        if (uidLength < 1 || uidLength > 10 || frameDataLength < 8 + uidLength) {
            lastError = "PN532 returned an invalid UID length"
            return ""
        }

        const hex = "0123456789ABCDEF"
        let result = ""
        for (let i = 0; i < uidLength; i++) {
            const value = response.getUint8(13 + i)
            if (i > 0) result += " "
            result += hex.charAt((value >> 4) & 0x0F) + hex.charAt(value & 0x0F)
        }
        lastError = ""
        return result
    }

    /** Set the maximum wait time for a PN532 response in milliseconds. */
    //% blockId=fox_pn532_timeout block="set PN532 response timeout %milliseconds ms"
    //% milliseconds.min=100 milliseconds.max=5000 milliseconds.defl=800
    //% weight=70
    export function setTimeout(milliseconds: number): void {
        timeoutMs = Math.max(100, Math.min(5000, milliseconds))
    }

    /** Return true after the PN532 has passed initialization. */
    //% blockId=fox_pn532_ready block="PN532 initialized"
    //% weight=60
    export function isReady(): boolean {
        return initialized
    }

    /** Return the most recent PN532 error. No-card is reported as a non-error for normal polling. */
    //% blockId=fox_pn532_error block="PN532 last error"
    //% weight=50
    export function getLastError(): string {
        return lastError == "No card present" ? "" : lastError
    }
}
