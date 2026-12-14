// PN532 NDEF quick test for a micro:bit with an I2C PN532 breakout.
// Keep a Type 2 tag near the reader while pressing the buttons.

let lastUid = ""

if (PN532.initialize(0x24)) {
    basic.showString("READY")
} else {
    basic.showString("PN532 ERR")
    basic.showString(PN532.getLastError())
}

input.onButtonPressed(Button.A, function () {
    lastUid = PN532.readCardUID()
    if (lastUid.length == 0) {
        basic.showString("NO TAG")
    } else {
        basic.showString(lastUid)
        basic.showString(PN532.tagType())
    }
})

input.onButtonPressed(Button.B, function () {
    const text = PN532.readNdefText()
    if (text.length == 0) {
        basic.showString("NO TEXT")
        basic.showString(PN532.getLastError())
    } else {
        basic.showString(text)
    }
})

input.onButtonPressed(Button.AB, function () {
    if (PN532.writeNdefText("Hello from micro:bit")) {
        basic.showString("WRITTEN")
    } else {
        basic.showString("WRITE ERR")
        basic.showString(PN532.getLastError())
    }
})
