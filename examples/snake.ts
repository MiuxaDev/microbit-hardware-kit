// Example: Snake using the Microbit Hardware Kit extension.
// Import the extension into a MakeCode micro:bit project, then paste this into main.ts.
// Controls: 2=up, 4=left, 8=down, 6=right, #=restart.

const LCD_ADDRESS = 0x27
const KEYPAD_ADDRESS = 0x20
const COLS = 20
const ROWS = 24
const CELL = 12
const TOP = 32
const BG = 0x0841
const BODY = 0x07E0
const HEAD = 0xAFE0
const APPLE = 0xF800
const WHITE = 0xFFFF

let snakeX: number[] = []
let snakeY: number[] = []
let appleX = 0
let appleY = 0
let score = 0
let dx = 0
let dy = 0
let nextDX = 0
let nextDY = 0
let hasTurn = false
let interval = 170
let lastMove = 0
let lastKey = ""
let ended = false
let hardwareError = false

function cell(x: number, y: number, color: number): void {
    Graphics.fillRect(x * CELL + 1, TOP + y * CELL + 1, CELL - 2, CELL - 2, color)
}

function drawApple(): void {
    Graphics.fillCircle(appleX * CELL + 6, TOP + appleY * CELL + 6, 4, APPLE)
    Graphics.fillRect(appleX * CELL + 7, TOP + appleY * CELL + 1, 3, 3, 0x07E0)
}

function occupied(x: number, y: number): boolean {
    for (let i = 0; i < snakeX.length; i++) {
        if (snakeX[i] == x && snakeY[i] == y) return true
    }
    return false
}

function randomBetween(minimum: number, maximum: number): number {
    return Math.randomRange(minimum, maximum)
}

function placeApple(): boolean {
    for (let attempt = 0; attempt < 150; attempt++) {
        const x = randomBetween(0, COLS - 1)
        const y = randomBetween(0, ROWS - 1)
        if (!occupied(x, y)) {
            appleX = x
            appleY = y
            return true
        }
    }
    for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
            if (!occupied(x, y)) {
                appleX = x
                appleY = y
                return true
            }
        }
    }
    return false
}

function drawScore(): void {
    Graphics.fillRect(0, 0, 240, 32, 0x10A3)
    Graphics.text("SCORE " + score, 6, 10, WHITE, 2)
}

function drawHead(): void {
    const x = snakeX[0] * CELL
    const y = TOP + snakeY[0] * CELL
    cell(snakeX[0], snakeY[0], HEAD)
    if (dx > 0) {
        Graphics.fillRect(x + 7, y + 3, 2, 2, 0x0000)
        Graphics.fillRect(x + 7, y + 8, 2, 2, 0x0000)
    } else if (dx < 0) {
        Graphics.fillRect(x + 3, y + 3, 2, 2, 0x0000)
        Graphics.fillRect(x + 3, y + 8, 2, 2, 0x0000)
    } else if (dy < 0) {
        Graphics.fillRect(x + 3, y + 3, 2, 2, 0x0000)
        Graphics.fillRect(x + 8, y + 3, 2, 2, 0x0000)
    } else if (dy > 0) {
        Graphics.fillRect(x + 3, y + 7, 2, 2, 0x0000)
        Graphics.fillRect(x + 8, y + 7, 2, 2, 0x0000)
    }
}

function startGame(): void {
    snakeX = [10, 9, 8]
    snakeY = [12, 12, 12]
    appleX = 0
    appleY = 0
    score = 0
    dx = 0
    dy = 0
    nextDX = 0
    nextDY = 0
    hasTurn = false
    interval = 170
    ended = false

    Graphics.clear(BG)
    drawScore()

    if (!placeApple()) {
        reportHardwareError("No free apple cell")
        return
    }
    drawApple()
    for (let i = snakeX.length - 1; i > 0; i--) cell(snakeX[i], snakeY[i], BODY)
    drawHead()
    lastMove = control.millis()
    serial.writeLine("Snake ready: press 2, 4, 8 or 6")
}

function reportHardwareError(message: string): void {
    hardwareError = true
    serial.writeLine("HARDWARE / GAME ERROR: " + message)
    LCD20x4.showErrorMark()
}

function inputKey(key: string): void {
    if (ended) {
        if (key == "#") startGame()
        return
    }
    if (hasTurn) return

    let ndx = 0
    let ndy = 0
    if (key == "2") ndy = -1
    else if (key == "4") ndx = -1
    else if (key == "8") ndy = 1
    else if (key == "6") ndx = 1
    else return

    if ((dx != 0 || dy != 0) && ndx == -dx && ndy == -dy) return
    nextDX = ndx
    nextDY = ndy
    hasTurn = true
}

function tick(): void {
    if (dx == 0 && dy == 0 && !hasTurn) return
    if (hasTurn) {
        dx = nextDX
        dy = nextDY
        hasTurn = false
    }

    const nx = snakeX[0] + dx
    const ny = snakeY[0] + dy
    const eating = nx == appleX && ny == appleY

    if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) {
        ended = true
        Graphics.fillRect(42, 130, 156, 60, 0x7800)
        Graphics.text("GAME OVER", 68, 144, WHITE, 2)
        Graphics.text("# TO RESTART", 67, 169, WHITE, 1)
        return
    }

    let collisionCount = snakeX.length - (eating ? 0 : 1)
    for (let i = 0; i < collisionCount; i++) {
        if (snakeX[i] == nx && snakeY[i] == ny) {
            ended = true
            Graphics.fillRect(42, 130, 156, 60, 0x7800)
            Graphics.text("GAME OVER", 68, 144, WHITE, 2)
            Graphics.text("# TO RESTART", 67, 169, WHITE, 1)
            return
        }
    }

    const oldHeadX = snakeX[0]
    const oldHeadY = snakeY[0]
    const oldTailX = snakeX[snakeX.length - 1]
    const oldTailY = snakeY[snakeY.length - 1]

    if (eating) {
        snakeX.push(oldTailX)
        snakeY.push(oldTailY)
    }

    for (let i = snakeX.length - 1; i > 0; i--) {
        snakeX[i] = snakeX[i - 1]
        snakeY[i] = snakeY[i - 1]
    }
    snakeX[0] = nx
    snakeY[0] = ny

    if (!eating) cell(oldTailX, oldTailY, BG)
    if (snakeX.length > 1) cell(oldHeadX, oldHeadY, BODY)
    drawHead()

    if (eating) {
        score++
        interval = Math.max(75, 170 - Math.floor(score / 4) * 8)
        drawScore()
        if (!placeApple()) {
            ended = true
            Graphics.clear(0x07E0)
            Graphics.text("YOU WIN", 76, 145, WHITE, 2)
            return
        }
        drawApple()
    }
}

// Hardware startup.
LCD20x4.initialize(LCD_ADDRESS)
LonelyBinaryKeypad.initialize(KEYPAD_ADDRESS)
LonelyBinaryKeypad.useSoftMembraneLayout()
TFT9341.initialize()

if (!TFT9341.isReady()) {
    reportHardwareError("TFT initialization failed")
} else {
    startGame()
}

basic.forever(function () {
    if (hardwareError) {
        basic.pause(100)
        return
    }

    const key = LonelyBinaryKeypad.readKey()
    if (key != lastKey) {
        if (key != "") {
            serial.writeLine("KEY: " + key)
            inputKey(key)
        }
        lastKey = key
    }

    if (!ended && control.millis() - lastMove >= interval) {
        lastMove = control.millis()
        tick()
    }
    basic.pause(15)
})
