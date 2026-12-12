// Minimal ambient declarations for local TypeScript syntax/type checks only.
// The official MakeCode PXT compiler remains the authoritative target compiler.
declare enum DigitalPin {
    P0, P1, P2, P3, P4, P5, P6, P7, P8, P9, P10,
    P11, P12, P13, P14, P15, P16, P19, P20
}
declare enum NumberFormat { UInt8LE }
interface Buffer {
    readonly length: number
    getUint8(offset: number): number
    setUint8(offset: number, value: number): void
}
declare namespace pins {
    function createBuffer(length: number): Buffer
    function i2cWriteNumber(address: number, value: number, format: NumberFormat, repeated?: boolean): void
    function i2cReadNumber(address: number, format: NumberFormat, repeated?: boolean): number
    function i2cWriteBuffer(address: number, buffer: Buffer, repeated?: boolean): void
    function i2cReadBuffer(address: number, length: number, repeated?: boolean): Buffer
    function digitalWritePin(pin: DigitalPin, value: number): void
    function spiPins(mosi: DigitalPin, miso: DigitalPin, sck: DigitalPin): void
    function spiFormat(bits: number, mode: number): void
    function spiFrequency(frequency: number): void
    function spiWrite(value: number): number
    function spiTransfer(command: Buffer, response: Buffer | null): void
}
declare namespace control {
    function waitMicros(microseconds: number): void
    function millis(): number
}
declare namespace basic {
    function pause(milliseconds: number): void
    function forever(handler: () => void): void
}
declare namespace serial {
    function writeLine(value: string): void
}
interface Math {
    randomRange(min: number, max: number): number
}
