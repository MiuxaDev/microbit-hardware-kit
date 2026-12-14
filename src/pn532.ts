/**
 * PN532 NFC/RFID reader over I2C.
 * Default 7-bit address: 0x24. Set the breakout's interface selector to I2C.
 * Supports firmware identification, SAM normal-mode configuration, and
 * ISO14443A passive-target UID polling.
 */
//% color=#A35D32 icon="\uf2c2" weight=60 block="NFC PN532"
//% groups='["Setup","Read","Write","Status","Advanced"]'
namespace PN532 {
    let deviceAddress = 0x24
    let initialized = false
    let lastError = ""
    let timeoutMs = 800
    let firmware = ""
    let activeTarget = 1
    let activeSelRes = 0
    let activeUid = ""
    let activeCapacity = 0
    let lastActionOk = false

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

    function initializeDevice(address: number): boolean {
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

    /**
     * Initialize the PN532 on I2C, verify firmware, and configure normal SAM reader mode.
     * Use "last action succeeded" or "PN532 last error" afterwards to check the result.
     */
    //% blockId=fox_pn532_initialize block="initialize PN532 at I2C address %address"
    //% address.min=0 address.max=127 address.defl=36
    //% group="Setup" weight=100
    export function initialize(address: number = 0x24): void {
        lastActionOk = initializeDevice(address)
    }

    /** Return the PN532 firmware version string, for example 1.6. */
    //% blockId=fox_pn532_firmware block="PN532 firmware version"
    //% group="Setup" weight=90
    export function firmwareVersion(): string {
        return firmware
    }

    /** Return true if the last initialize or write action worked. */
    //% blockId=fox_pn532_last_ok block="NFC last action succeeded"
    //% group="Status" weight=100
    export function lastActionSucceeded(): boolean {
        return lastActionOk
    }

    /** Return true when a card or tag is currently in range of the reader. */
    //% blockId=fox_pn532_tag_present block="NFC tag detected"
    //% group="Read" weight=100
    export function tagDetected(): boolean {
        return readCardUID().length > 0
    }

    /** Scan for one ISO14443A / MIFARE card and return its UID as uppercase hexadecimal. Empty means no card. */
    //% blockId=fox_pn532_read_uid block="read NFC card UID"
    //% group="Read" weight=95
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
            activeUid = ""
            activeCapacity = 0
            lastError = "No card present"
            return ""
        }

        // Response layout: D5 4B NbTg Tg SENS_RES(2) SEL_RES NFCIDLength NFCID...
        if (frameDataLength < 8) {
            lastError = "PN532 target response was incomplete"
            return ""
        }
        activeTarget = response.getUint8(8)
        activeSelRes = response.getUint8(11)
        activeCapacity = 0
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
        activeUid = result
        lastError = ""
        return result
    }

    /** Set the maximum wait time for a PN532 response in milliseconds. */
    //% blockId=fox_pn532_timeout block="set PN532 response timeout %milliseconds ms"
    //% milliseconds.min=100 milliseconds.max=5000 milliseconds.defl=800
    //% group="Setup" weight=80 advanced=true
    export function setTimeout(milliseconds: number): void {
        timeoutMs = Math.max(100, Math.min(5000, milliseconds))
    }

    /** Return true after the PN532 has passed initialization. */
    //% blockId=fox_pn532_ready block="PN532 initialized"
    //% group="Setup" weight=85
    export function isReady(): boolean {
        return initialized
    }

    /** Return the most recent PN532 error. No-card is reported as a non-error for normal polling. */
    //% blockId=fox_pn532_error block="PN532 last error"
    //% group="Status" weight=90
    export function getLastError(): string {
        return lastError == "No card present" ? "" : lastError
    }


    // Type 2 tag operations use InDataExchange. A read command returns four
    // consecutive 4-byte pages; a write command updates exactly one page.

    function byteToHex(value: number): string {
        const digits = "0123456789ABCDEF"
        return digits.charAt((value >> 4) & 0x0F) + digits.charAt(value & 0x0F)
    }

    function hexToNibble(value: string): number {
        const digits = "0123456789ABCDEF"
        return digits.indexOf(value.toUpperCase())
    }

    function isHexSeparator(ch: string): boolean {
        return ch == " " || ch == ":" || ch == "," || ch == "-" ||
            ch == "\t" || ch == "\n" || ch == "\r"
    }

    // MakeCode's static TypeScript has no regular expressions, so separators
    // are stripped with a plain loop.
    function parseHexBytes(value: string): Buffer {
        let clean = ""
        for (let i = 0; i < value.length; i++) {
            const ch = value.charAt(i)
            if (!isHexSeparator(ch)) clean += ch
        }
        if (clean.length == 0 || (clean.length & 1) != 0) return pins.createBuffer(0)
        const result = pins.createBuffer(clean.length >> 1)
        for (let i = 0; i < result.length; i++) {
            const high = hexToNibble(clean.charAt(i * 2))
            const low = hexToNibble(clean.charAt(i * 2 + 1))
            if (high < 0 || low < 0) return pins.createBuffer(0)
            result.setUint8(i, (high << 4) | low)
        }
        return result
    }

    function bytesToHex(value: Buffer, length: number): string {
        let result = ""
        for (let i = 0; i < length && i < value.length; i++) {
            result += byteToHex(value.getUint8(i))
        }
        return result
    }

    function requireType2(): boolean {
        if (!initialized) {
            lastError = "PN532 is not initialized"
            return false
        }
        if (activeUid.length == 0) {
            lastError = "Scan a Type 2 tag first"
            return false
        }
        if (activeSelRes == 0x08 || activeSelRes == 0x18) {
            lastError = "This is a MIFARE Classic tag; Type 2 page commands do not apply"
            return false
        }
        if (activeSelRes == 0x20) {
            lastError = "This is an ISO-DEP tag; Type 4 APDU commands are not implemented"
            return false
        }
        return true
    }

    function readType2FourPages(startPage: number): Buffer {
        if (!requireType2()) return pins.createBuffer(0)
        if (startPage < 0 || startPage > 252) {
            lastError = "Start page must be between 0 and 252"
            return pins.createBuffer(0)
        }
        const response = sendCommand(0x40, [activeTarget, 0x30, startPage], 17)
        if (response.length < 26) {
            if (!lastError) lastError = "Type 2 read response was incomplete"
            return pins.createBuffer(0)
        }
        if (response.getUint8(7) != 0x00) {
            lastError = "Type 2 tag rejected the read command"
            return pins.createBuffer(0)
        }
        const result = pins.createBuffer(16)
        for (let i = 0; i < 16; i++) result.setUint8(i, response.getUint8(8 + i))
        lastError = ""
        return result
    }

    function type2UserCapacity(): number {
        if (activeCapacity > 0) return activeCapacity
        const cc = readType2FourPages(0)
        if (cc.length != 16 || cc.getUint8(12) != 0xE1) {
            lastError = "Tag has no valid Type 2 Capability Container"
            return 0
        }
        const capacity = cc.getUint8(14) * 8
        if (capacity < 16) {
            lastError = "Type 2 tag reports an invalid user-memory size"
            return 0
        }
        activeCapacity = capacity
        return capacity
    }

    function writeType2Page(page: number, bytes: Buffer): boolean {
        if (!requireType2()) return false
        const capacity = type2UserCapacity()
        if (capacity == 0) return false
        const firstPageAfterUserMemory = 4 + Math.ceil(capacity / 4)
        if (page < 4 || page >= firstPageAfterUserMemory) {
            lastError = "Page is outside the tag's writable user-memory area"
            return false
        }
        if (bytes.length != 4) {
            lastError = "A Type 2 page must contain exactly 4 bytes"
            return false
        }
        const response = sendCommand(0x40, [
            activeTarget, 0xA2, page,
            bytes.getUint8(0), bytes.getUint8(1),
            bytes.getUint8(2), bytes.getUint8(3)
        ], 1)
        if (response.length < 10) {
            if (!lastError) lastError = "Type 2 write response was incomplete"
            return false
        }
        if (response.getUint8(7) != 0x00) {
            lastError = "Type 2 tag rejected the write command"
            return false
        }
        lastError = ""
        return true
    }

    function findNdefMessage(raw: Buffer): Buffer {
        let offset = 0
        while (offset < raw.length) {
            const type = raw.getUint8(offset)
            if (type == 0xFE) break
            if (type == 0x00) {
                offset++
                continue
            }
            if (offset + 1 >= raw.length) break
            let length = raw.getUint8(offset + 1)
            let headerLength = 2
            if (length == 0xFF) {
                if (offset + 3 >= raw.length) break
                length = raw.getUint8(offset + 2) * 256 + raw.getUint8(offset + 3)
                headerLength = 4
            }
            if (type == 0x03) {
                if (length < 1 || offset + headerLength + length > raw.length) {
                    lastError = "NDEF TLV length is invalid or exceeds the read limit"
                    return pins.createBuffer(0)
                }
                const message = pins.createBuffer(length)
                for (let i = 0; i < length; i++) {
                    message.setUint8(i, raw.getUint8(offset + headerLength + i))
                }
                return message
            }
            offset += headerLength + length
        }
        lastError = "No NDEF message found in the Type 2 tag"
        return pins.createBuffer(0)
    }

    function readNdefBuffer(): Buffer {
        if (!requireType2()) return pins.createBuffer(0)
        // Read at most 192 bytes to keep RAM use and I2C traffic bounded.
        // The Capability Container prevents reads beyond smaller Type 2 tags.
        const capacity = type2UserCapacity()
        if (capacity == 0) return pins.createBuffer(0)
        const bytesToRead = Math.min(capacity, 192)
        const raw = pins.createBuffer(bytesToRead)
        const blocks = Math.ceil(bytesToRead / 16)
        for (let block = 0; block < blocks; block++) {
            const part = readType2FourPages(4 + block * 4)
            if (part.length != 16) return pins.createBuffer(0)
            const count = Math.min(16, bytesToRead - block * 16)
            for (let i = 0; i < count; i++) raw.setUint8(block * 16 + i, part.getUint8(i))
        }
        return findNdefMessage(raw)
    }

    function firstRecord(message: Buffer): Buffer {
        if (message.length < 3) {
            lastError = "NDEF message is empty or incomplete"
            return pins.createBuffer(0)
        }
        const flags = message.getUint8(0)
        const typeLength = message.getUint8(1)
        let offset = 2
        let payloadLength = 0
        if ((flags & 0x10) != 0) {
            if (offset >= message.length) return pins.createBuffer(0)
            payloadLength = message.getUint8(offset++)
        } else {
            if (offset + 4 > message.length) return pins.createBuffer(0)
            payloadLength = message.getUint8(offset) * 0x1000000 +
                message.getUint8(offset + 1) * 0x10000 +
                message.getUint8(offset + 2) * 0x100 +
                message.getUint8(offset + 3)
            offset += 4
        }
        if ((flags & 0x08) != 0 && offset >= message.length) {
            lastError = "NDEF record ID length is missing"
            return pins.createBuffer(0)
        }
        const idLength = (flags & 0x08) != 0 ? message.getUint8(offset++) : 0
        const endType = offset + typeLength
        const endId = endType + idLength
        const endPayload = endId + payloadLength
        if (endPayload > message.length || endType > message.length) {
            lastError = "NDEF record length exceeds the message"
            return pins.createBuffer(0)
        }
        const record = pins.createBuffer(3 + typeLength + payloadLength)
        record.setUint8(0, flags)
        record.setUint8(1, typeLength)
        record.setUint8(2, payloadLength)
        for (let i = 0; i < typeLength; i++) record.setUint8(3 + i, message.getUint8(offset + i))
        for (let i = 0; i < payloadLength; i++) {
            record.setUint8(3 + typeLength + i, message.getUint8(endId + i))
        }
        return record
    }

    function recordType(record: Buffer): string {
        let result = ""
        const typeLength = record.getUint8(1)
        for (let i = 0; i < typeLength; i++) result += String.fromCharCode(record.getUint8(3 + i))
        return result
    }

    function recordPayloadOffset(record: Buffer): number {
        return 3 + record.getUint8(1)
    }

    function asciiBytes(value: string): number[] {
        const result: number[] = []
        for (let i = 0; i < value.length; i++) {
            const code = value.charCodeAt(i)
            if (code < 0x20 || code > 0x7E) return []
            result.push(code)
        }
        return result
    }

    function writeNdefBytes(message: number[]): boolean {
        if (!requireType2()) return false
        if (message.length < 1 || message.length > 190) {
            lastError = "NDEF message must contain 1..190 bytes"
            return false
        }
        const capacity = type2UserCapacity()
        if (capacity == 0) return false
        if (message.length + 3 > capacity) {
            lastError = "NDEF message is too large for this tag's user memory"
            return false
        }
        const tlv: number[] = [0x03, message.length]
        for (let i = 0; i < message.length; i++) tlv.push(message[i] & 0xFF)
        tlv.push(0xFE)
        let page = 4
        for (let offset = 0; offset < tlv.length; offset += 4) {
            const pageData = pins.createBuffer(4)
            for (let i = 0; i < 4; i++) {
                pageData.setUint8(i, offset + i < tlv.length ? tlv[offset + i] : 0x00)
            }
            if (!writeType2Page(page++, pageData)) return false
        }
        lastError = ""
        return true
    }

    function pushWscAttribute(output: number[], id: number, value: number[]): void {
        // MakeCode's Array.push accepts a single value per call.
        output.push((id >> 8) & 0xFF)
        output.push(id & 0xFF)
        output.push((value.length >> 8) & 0xFF)
        output.push(value.length & 0xFF)
        for (let i = 0; i < value.length; i++) output.push(value[i] & 0xFF)
    }

    /** Return a tag technology summary based on its ISO14443A SAK value. */
    //% blockId=fox_pn532_tag_type block="NFC tag type"
    //% group="Read" weight=92
    export function tagType(): string {
        if (activeUid.length == 0) {
            lastError = "Scan a card first"
            return ""
        }
        if (activeSelRes == 0x08) return "MIFARE Classic 1K"
        if (activeSelRes == 0x18) return "MIFARE Classic 4K"
        if (activeSelRes == 0x20) return "ISO-DEP / Type 4 capable"
        if (activeSelRes == 0x00) return "ISO14443A Type 2 candidate"
        return "ISO14443A (SAK " + byteToHex(activeSelRes) + ")"
    }

    /** Read 16 bytes from four consecutive Type 2 pages (start page must be divisible by four). */
    //% blockId=fox_pn532_read_pages block="read 4 NFC pages starting at %page"
    //% page.min=0 page.max=252 page.defl=4
    //% group="Advanced" weight=70
    export function readFourPages(page: number): string {
        if (!requireType2()) return ""
        const capacity = type2UserCapacity()
        if (capacity == 0) return ""
        const firstPageAfterUserMemory = 4 + Math.ceil(capacity / 4)
        if (page < 4 || page + 3 >= firstPageAfterUserMemory) {
            lastError = "Read range must stay inside the tag's user-memory pages"
            return ""
        }
        const data = readType2FourPages(page)
        return data.length == 16 ? bytesToHex(data, 16) : ""
    }

    /** Read raw Type 2 user memory as hexadecimal. Page count must be a multiple of four. */
    //% blockId=fox_pn532_read_raw_memory block="read raw NFC memory from page %page for %pageCount pages"
    //% page.min=4 page.max=252 page.defl=4
    //% pageCount.min=4 pageCount.max=48 pageCount.defl=4
    //% group="Advanced" weight=68
    export function readRawMemory(page: number, pageCount: number): string {
        if (!requireType2()) return ""
        const capacity = type2UserCapacity()
        if (capacity == 0) return ""
        if (page < 4 || pageCount < 4 || (pageCount & 3) != 0) {
            lastError = "Start at user page 4 or later; page count must be a positive multiple of four"
            return ""
        }
        const firstPageAfterUserMemory = 4 + Math.ceil(capacity / 4)
        if (page + pageCount > firstPageAfterUserMemory) {
            lastError = "Raw read range exceeds this tag's user memory"
            return ""
        }
        let result = ""
        for (let offset = 0; offset < pageCount; offset += 4) {
            const data = readType2FourPages(page + offset)
            if (data.length != 16) return ""
            result += bytesToHex(data, 16)
        }
        lastError = ""
        return result
    }

    /** Write raw Type 2 user memory from hexadecimal bytes. Input must contain complete four-byte pages. */
    //% blockId=fox_pn532_write_raw_memory block="write raw NFC memory at page %page hex %data"
    //% page.min=4 page.max=255 page.defl=4
    //% group="Advanced" weight=58
    export function writeRawMemory(page: number, data: string): void {
        lastActionOk = writeRawMemoryInternal(page, data)
    }

    function writeRawMemoryInternal(page: number, data: string): boolean {
        if (!requireType2()) return false
        const bytes = parseHexBytes(data)
        if (bytes.length == 0 || (bytes.length & 3) != 0) {
            lastError = "Raw memory data must be hex bytes in complete four-byte pages"
            return false
        }
        const capacity = type2UserCapacity()
        if (capacity == 0) return false
        const firstPageAfterUserMemory = 4 + Math.ceil(capacity / 4)
        const pageCount = bytes.length >> 2
        if (page < 4 || page + pageCount > firstPageAfterUserMemory) {
            lastError = "Raw write range exceeds this tag's user memory"
            return false
        }
        for (let offset = 0; offset < bytes.length; offset += 4) {
            const pageData = pins.createBuffer(4)
            for (let i = 0; i < 4; i++) pageData.setUint8(i, bytes.getUint8(offset + i))
            if (!writeType2Page(page + (offset >> 2), pageData)) return false
        }
        lastError = ""
        return true
    }

    /** Write exactly four bytes, supplied as eight hexadecimal characters, to a Type 2 user page. */
    //% blockId=fox_pn532_write_page block="write NFC page %page with hex %data"
    //% page.min=4 page.max=255 page.defl=4
    //% group="Advanced" weight=56
    export function writePage(page: number, data: string): void {
        lastActionOk = writePageInternal(page, data)
    }

    function writePageInternal(page: number, data: string): boolean {
        const bytes = parseHexBytes(data)
        if (bytes.length != 4) {
            lastError = "Page data must be exactly 8 hexadecimal characters"
            return false
        }
        return writeType2Page(page, bytes)
    }

    /** Read the first NDEF message as hexadecimal bytes. Reads at most 192 bytes of tag memory. */
    //% blockId=fox_pn532_read_ndef_hex block="read NFC NDEF message as hex"
    //% group="Advanced" weight=80
    export function readNdefHex(): string {
        const message = readNdefBuffer()
        return message.length > 0 ? bytesToHex(message, message.length) : ""
    }

    /** Return the type field of the first NDEF record, such as T, U, or a MIME type. */
    //% blockId=fox_pn532_ndef_type block="NFC NDEF record type"
    //% group="Read" weight=86
    export function readNdefRecordType(): string {
        const message = readNdefBuffer()
        if (message.length == 0) return ""
        const record = firstRecord(message)
        return record.length > 0 ? recordType(record) : ""
    }

    /** Read the first well-known NDEF Text record. Text decoding is ASCII-only. */
    //% blockId=fox_pn532_read_ndef_text block="read NFC NDEF text"
    //% group="Read" weight=90
    export function readNdefText(): string {
        const message = readNdefBuffer()
        if (message.length == 0) return ""
        const record = firstRecord(message)
        if (record.length == 0 || recordType(record) != "T") {
            lastError = "First NDEF record is not a Text record"
            return ""
        }
        const payload = recordPayloadOffset(record)
        const payloadLength = record.getUint8(2)
        if (payloadLength < 1) {
            lastError = "NDEF Text payload is empty"
            return ""
        }
        const languageLength = record.getUint8(payload) & 0x3F
        if (languageLength + 1 > payloadLength) {
            lastError = "NDEF Text language field is invalid"
            return ""
        }
        let result = ""
        for (let i = payload + 1 + languageLength; i < payload + payloadLength; i++) {
            const value = record.getUint8(i)
            if (value > 0x7F) {
                lastError = "This block currently decodes ASCII text only"
                return ""
            }
            result += String.fromCharCode(value)
        }
        lastError = ""
        return result
    }

    /** Read the first well-known NDEF URI record. */
    //% blockId=fox_pn532_read_ndef_url block="read NFC NDEF URL"
    //% group="Read" weight=88
    export function readNdefURL(): string {
        const message = readNdefBuffer()
        if (message.length == 0) return ""
        const record = firstRecord(message)
        if (record.length == 0 || recordType(record) != "U" || record.getUint8(2) < 1) {
            lastError = "First NDEF record is not a URI record"
            return ""
        }
        const payload = recordPayloadOffset(record)
        const prefixes = ["", "http://www.", "https://www.", "http://", "https://"]
        const code = record.getUint8(payload)
        let result = code < prefixes.length ? prefixes[code] : ""
        for (let i = payload + 1; i < payload + record.getUint8(2); i++) {
            const value = record.getUint8(i)
            if (value > 0x7F) {
                lastError = "This block currently decodes ASCII URLs only"
                return ""
            }
            result += String.fromCharCode(value)
        }
        lastError = ""
        return result
    }

    /** Write a complete NDEF message supplied as hexadecimal bytes. Supports Type 2 tags with up to 190 message bytes. */
    //% blockId=fox_pn532_write_ndef_hex block="write NFC NDEF message hex %data"
    //% group="Advanced" weight=60
    export function writeNdefHex(data: string): void {
        lastActionOk = writeNdefHexInternal(data)
    }

    function writeNdefHexInternal(data: string): boolean {
        const bytes = parseHexBytes(data)
        if (bytes.length == 0) {
            lastError = "NDEF input must be an even-length hexadecimal byte string"
            return false
        }
        const values: number[] = []
        for (let i = 0; i < bytes.length; i++) values.push(bytes.getUint8(i))
        return writeNdefBytes(values)
    }

    /** Write an ASCII NDEF Text record. */
    //% blockId=fox_pn532_write_ndef_text block="write NFC text %text"
    //% group="Write" weight=100
    export function writeNdefText(text: string): void {
        lastActionOk = writeNdefTextInternal(text)
    }

    function writeNdefTextInternal(text: string): boolean {
        const values = asciiBytes(text)
        if (values.length != text.length || text.length > 180) {
            lastError = "Text must be printable ASCII and at most 180 characters"
            return false
        }
        const message: number[] = [0xD1, 0x01, values.length + 3, 0x54, 0x02, 0x65, 0x6E]
        for (let i = 0; i < values.length; i++) message.push(values[i])
        return writeNdefBytes(message)
    }

    /** Write an ASCII NDEF URI record. */
    //% blockId=fox_pn532_write_ndef_url block="write NFC URL %url"
    //% group="Write" weight=95
    export function writeNdefURL(url: string): void {
        lastActionOk = writeNdefURLInternal(url)
    }

    function writeNdefURLInternal(url: string): boolean {
        let prefix = ""
        let prefixCode = 0
        if (url.indexOf("http://www.") == 0) { prefix = "http://www."; prefixCode = 1 }
        else if (url.indexOf("https://www.") == 0) { prefix = "https://www."; prefixCode = 2 }
        else if (url.indexOf("http://") == 0) { prefix = "http://"; prefixCode = 3 }
        else if (url.indexOf("https://") == 0) { prefix = "https://"; prefixCode = 4 }
        const suffix = url.substring(prefix.length)
        const values = asciiBytes(suffix)
        if (values.length != suffix.length || suffix.length > 180) {
            lastError = "URL must be printable ASCII and at most 180 characters after its prefix"
            return false
        }
        const message: number[] = [0xD1, 0x01, values.length + 1, 0x55, prefixCode]
        for (let i = 0; i < values.length; i++) message.push(values[i])
        return writeNdefBytes(message)
    }

    /** Write a Wi-Fi Simple Configuration (WSC) NDEF record for WPA2-Personal/AES. */
    //% blockId=fox_pn532_write_wifi block="write Wi-Fi NFC config SSID %ssid password %password"
    //% group="Write" weight=90
    export function writeWiFi(ssid: string, password: string): void {
        lastActionOk = writeWiFiInternal(ssid, password)
    }

    function writeWiFiInternal(ssid: string, password: string): boolean {
        const ssidBytes = asciiBytes(ssid)
        const passwordBytes = asciiBytes(password)
        if (ssid.length < 1 || ssid.length > 32 || ssidBytes.length != ssid.length) {
            lastError = "SSID must be 1..32 printable ASCII characters"
            return false
        }
        if (password.length < 8 || password.length > 63 || passwordBytes.length != password.length) {
            lastError = "WPA2 password must be 8..63 printable ASCII characters"
            return false
        }

        const credential: number[] = []
        pushWscAttribute(credential, 0x1026, [0x01]) // Network Index
        pushWscAttribute(credential, 0x1045, ssidBytes) // SSID
        pushWscAttribute(credential, 0x1003, [0x00, 0x20]) // WPA2-Personal
        pushWscAttribute(credential, 0x100F, [0x00, 0x08]) // AES
        pushWscAttribute(credential, 0x1027, passwordBytes) // Network Key
        pushWscAttribute(credential, 0x1020, [0, 0, 0, 0, 0, 0]) // MAC Address

        const wsc: number[] = []
        pushWscAttribute(wsc, 0x104A, [0x10]) // WSC Version 1.0
        pushWscAttribute(wsc, 0x100E, credential) // Credential

        const mime = "application/vnd.wfa.wsc"
        const message: number[] = [0xD2, mime.length, wsc.length]
        for (let i = 0; i < mime.length; i++) message.push(mime.charCodeAt(i))
        for (let i = 0; i < wsc.length; i++) message.push(wsc[i])
        return writeNdefBytes(message)
    }

}
