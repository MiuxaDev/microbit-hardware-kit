"""Independent packet and response-frame checks for the PN532 driver."""


def pn532_command_frame(command, parameters):
    data = [0xD4, command] + list(parameters)
    length = len(data)
    checksum = (-sum(data)) & 0xFF
    return [0x00, 0x00, 0xFF, length, (-length) & 0xFF] + data + [checksum, 0x00]


def pn532_response_frame(command, payload):
    data = [0xD5, (command + 1) & 0xFF] + list(payload)
    length = len(data)
    checksum = (-sum(data)) & 0xFF
    return [0x00, 0x00, 0xFF, length, (-length) & 0xFF] + data + [checksum, 0x00]


def validate_response(frame, command):
    if len(frame) < 9 or frame[:3] != [0x00, 0x00, 0xFF]:
        return False
    data_length = frame[3]
    if (data_length + frame[4]) & 0xFF:
        return False
    if len(frame) < data_length + 7:
        return False
    if sum(frame[5:6 + data_length]) & 0xFF:
        return False
    if frame[6 + data_length] != 0:
        return False
    return data_length >= 2 and frame[5] == 0xD5 and frame[6] == ((command + 1) & 0xFF)


# Host command frame vectors.
firmware_command = pn532_command_frame(0x02, [])
assert firmware_command == [0x00, 0x00, 0xFF, 0x02, 0xFE, 0xD4, 0x02, 0x2A, 0x00], firmware_command

sam_command = pn532_command_frame(0x14, [0x01, 0x14, 0x01])
assert sam_command[3] == 5 and sum(sam_command[5:-1]) & 0xFF == 0, sam_command

poll_command = pn532_command_frame(0x4A, [0x01, 0x00])
assert poll_command[3] == 4 and sum(poll_command[5:-1]) & 0xFF == 0, poll_command

# PN532 response frame vectors: firmware, SAM config, no card, sample 4-byte UID.
firmware_response = pn532_response_frame(0x02, [0x32, 0x01, 0x06, 0x07])
sam_response = pn532_response_frame(0x14, [])
no_card_response = pn532_response_frame(0x4A, [0x00])
uid_response = pn532_response_frame(0x4A, [0x01, 0x01, 0x00, 0x04, 0x08, 0x04, 0xDE, 0xAD, 0xBE, 0xEF])

assert len(firmware_response) == 13 and validate_response(firmware_response, 0x02)
assert len(sam_response) == 9 and validate_response(sam_response, 0x14)
assert len(no_card_response) == 10 and validate_response(no_card_response, 0x4A)
assert validate_response(uid_response, 0x4A)
assert uid_response[7] == 1 and uid_response[12] == 4
assert uid_response[13:17] == [0xDE, 0xAD, 0xBE, 0xEF]

# Corruption must be detected.
bad_checksum = uid_response.copy()
bad_checksum[-2] ^= 0x01
assert not validate_response(bad_checksum, 0x4A)

print("PN532 command frame/checksum vectors: OK")
print("PN532 firmware/SAM/no-card/UID response vectors: OK")
print("PN532 invalid-checksum rejection vector: OK")
