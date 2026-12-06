# RoboCoders live-mode program for the micro:bit (MicroPython). Same frames as the other boards (see
# openblock-vm/docs/live-protocol.md): [len][opcode hi][opcode lo][reqId][payload...] over the USB serial port.
# Pin, PWM, analog, tone and servo commands only; the micro:bit's own blocks stay in Upload mode.
from microbit import *
import music

BUILD = 2
PINS = (pin0, pin1, pin2, pin3, pin4, pin5, pin6, pin7, pin8, pin9, pin10, pin11, pin12, pin13, pin14, pin15, pin16)
uart.init(115200)


def reply(op, rid, payload=b''):
    uart.write(bytes([3 + len(payload), op >> 8, op & 255, rid]) + payload)


def pin_of(n):
    return PINS[n] if n < len(PINS) else None


def handle(op, rid, a):
    p = pin_of(a[0]) if a else None
    if op == 0x0001:  # HELLO: proto, build, board 11, features PINS|SOUND|SERVO
        name = b'RoboCoders micro:bit'
        reply(op, rid, bytes([1, BUILD, 0, 11, 7, 0, 0, 0, len(name)]) + name)
    elif op == 0x0002:  # PING
        reply(op, rid)
    elif op == 0x0003:  # RESET
        music.stop()
        reply(op, rid)
    elif op == 0x0101 and p is not None and len(a) >= 2:  # PIN_MODE
        p.set_pull(p.PULL_UP if a[1] == 2 else p.NO_PULL)
        reply(op, rid)
    elif op == 0x0102 and p is not None and len(a) >= 2:  # DIGITAL_WRITE
        p.write_digital(1 if a[1] else 0)
        reply(op, rid)
    elif op == 0x0103:  # DIGITAL_READ
        reply(op, rid, bytes([p.read_digital() if p else 0]))
    elif op == 0x0104:  # ANALOG_READ (10 bit)
        v = p.read_analog() if p else 0
        reply(op, rid, bytes([v & 255, v >> 8]))
    elif op == 0x0105 and p is not None and len(a) >= 2:  # ANALOG_WRITE: 0-255 to the 0-1023 duty range
        p.write_analog(a[1] * 1023 // 255)
        reply(op, rid)
    elif op == 0x0301 and p is not None and len(a) >= 5:  # TONE
        music.pitch(a[1] | (a[2] << 8), (a[3] | (a[4] << 8)) or -1, pin=p, wait=False)
        reply(op, rid)
    elif op == 0x0302:  # NO_TONE
        music.stop()
        reply(op, rid)
    elif op == 0x0401 and p is not None and len(a) >= 2:  # SERVO_WRITE: 20 ms period, 0.6-2.4 ms pulse
        p.set_analog_period(20)
        p.write_analog((600 + min(a[1], 180) * 10) * 1023 // 20000)
        reply(op, rid)
    else:  # unknown or unsupported: an empty answer so the browser does not wait for its timeout
        reply(op, rid)


buf = b''
last = running_time()
while True:
    if uart.any():
        buf += uart.read()
        last = running_time()
    while len(buf) >= 1 and len(buf) >= 1 + buf[0]:
        n = buf[0]
        if n >= 3:
            handle((buf[1] << 8) | buf[2], buf[3], buf[4:1 + n])
        buf = buf[1 + n:]
    if buf and running_time() - last > 500:  # a frame that stalled half-way must not block the next ones
        buf = b''
    sleep(1)
