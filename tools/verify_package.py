from pathlib import Path
import json
import re
import sys

root = Path(__file__).resolve().parents[1]
config = json.loads((root / "pxt.json").read_text(encoding="utf-8"))
missing = [item for item in config.get("files", []) if not (root / item).is_file()]
if missing:
    raise SystemExit("Missing pxt.json files: " + ", ".join(missing))

required_namespaces = {
    "LCD20x4": "src/lcd20x4.ts",
    "LonelyBinaryKeypad": "src/lonelybinary_keypad.ts",
    "TFT9341": "src/ili9341.ts",
    "Graphics": "src/graphics.ts",
    "PN532": "src/pn532.ts",
}
for namespace, rel in required_namespaces.items():
    source = (root / rel).read_text(encoding="utf-8")
    if not re.search(r"namespace\s+" + re.escape(namespace) + r"\s*\{", source):
        raise SystemExit(f"Namespace {namespace} missing from {rel}")
    if "//% block" not in source:
        raise SystemExit(f"No MakeCode block metadata found in {rel}")

graphics = (root / "src/graphics.ts").read_text(encoding="utf-8")
chars = re.search(r'const FONT_CHARS = "([^"]+)"', graphics).group(1)
font_block = re.search(r"const FONT_3X5 = \[(.*?)\n    \]", graphics, re.S).group(1)
patterns = re.findall(r'"([01]+)"', font_block)
if len(chars) != len(patterns):
    raise SystemExit(f"Graphics font mismatch: {len(chars)} characters but {len(patterns)} glyphs")
if any(len(pattern) != 15 for pattern in patterns):
    raise SystemExit("Graphics font contains a glyph that is not 3x5")

example = root / "examples/snake.ts"
if not example.is_file():
    raise SystemExit("Snake integration example is missing")

pn532 = (root / "src/pn532.ts").read_text(encoding="utf-8")
required_pn532_blocks = [
    "readCardUID", "tagType", "readFourPages", "readRawMemory",
    "writeRawMemory", "writePage", "readNdefHex", "readNdefText", "readNdefURL",
    "writeNdefHex", "writeNdefText", "writeNdefURL", "writeWiFi",
]
missing_pn532 = [name for name in required_pn532_blocks if not re.search(
    r"export function\s+" + re.escape(name) + r"\s*\(", pn532
)]
if missing_pn532:
    raise SystemExit("Missing PN532 blocks: " + ", ".join(missing_pn532))
if "activeCapacity" not in pn532 or "Math.min(capacity, 192)" not in pn532:
    raise SystemExit("PN532 tag-capacity / bounded-read checks are missing")
if "firstPageAfterUserMemory" not in pn532:
    raise SystemExit("PN532 page writes are not bounded to user memory")

pn532_example = root / "examples/pn532_ndef.ts"
if not pn532_example.is_file():
    raise SystemExit("PN532 NDEF integration example is missing")

print(f"Package JSON: OK ({len(config['files'])} files listed)")
print("Namespaces: OK (5 categories)")
print(f"Graphics font: OK ({len(chars)} glyphs, 3x5 each)")
print("Snake example: OK")
print(f"PN532 NDEF blocks: OK ({len(required_pn532_blocks)} APIs)")
print("PN532 capacity guards: OK (192-byte read cap and user-page write bounds)")
print("PN532 example: OK")
print("Static package checks passed. This does not replace an official PXT target compile or hardware test.")
