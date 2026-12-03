# ESP32 test plan

Run in **Chrome or Edge** at the dev URL (http://localhost:8601) or the deployed site. Web Serial and Web Bluetooth do not work in Safari/Firefox.
Tick each box and send me the result of anything that fails: what you did, what you saw, the browser console text (F12 > Console).

## Features built (what you are testing)

| Area | What it does |
|---|---|
| Live firmware (ESP32, S3 too) | Flash once, then blocks run live over USB, Bluetooth LE or Wi-Fi, no compile |
| Setup wizard | Plug in, install firmware, unplug, connect |
| Board menu (menu bar) | Firmware install/update, Wi-Fi join, compile settings, in live mode too |
| Connect dialog | USB, Bluetooth and Wi-Fi tiles; connected screen with firmware build, update button, Wi-Fi form and key |
| Handshake | Board reports build, features, max frame size; wrong protocol version is refused |
| Greyed blocks | Blocks the board or live mode cannot run are greyed with a tooltip (palette and workspace badge) |
| Core blocks | Pins, analog, PWM, servo, tone, timing, interrupts, touch, DAC, I2C, SPI, shift in/out |
| Extensions (live) | OLED/u8g2, LCD, DHT, DS18B20, ultrasonic, NeoPixel, 8-digit and 4-digit displays, 8x8 matrix, RFID MFRC522, IR receiver, APDS9960, MAX30102, MPU6050, MAX6675, PS2, TTS, SD, nRF24, L298N, stepper, Sharp IR, passive buzzer |
| Upload mode | Compile and flash a standalone program from the browser (unchanged path) |
| AI & ML tab | Machine Learning Environment (re-enabled today) |
| Reconnect | Heartbeat, lost-connection handling, auto reconnect, watches restored |

## Part A: Setup (do first)

- [ ] **A1 Open app.** Open the URL, click **Robotics**. Expect the editor, no console errors.
- [ ] **A2 Pick the board.** Click the device name in the menu bar, choose **ESP32** (not S3). Expect the device name to change.
- [ ] **A3 Wizard.** Open **Board** menu > **Set up a new board**. Plug the ESP32 in by USB. Follow the steps: pick the port, install firmware (log scrolls, ends "done"), unplug, replug.
  Note: if no port shows, hold BOOT while clicking connect, and check the cable carries data.
- [ ] **A4 Connect over USB.** Click the status button (says Unconnected), choose the **USB** tile, pick the port. Expect "Connected" and the firmware build number (ESP32 build 11).
- [ ] **A5 Program Mode.** The toggle should be on live (realtime) and the Upload button hidden or secondary.

## Part B: Core blocks over USB

Use the built-in LED on GPIO 2 unless noted. Click a block (or press the green flag) to run it.

- [ ] **B1 Digital write.** set pin 2 HIGH, then LOW. LED on, off.
- [ ] **B2 Blink loop.** forever: HIGH, wait 0.5, LOW, wait 0.5. Stop button ends it and the pin goes low.
- [ ] **B3 PWM.** analog write pin 2 value 128. LED half bright.
- [ ] **B4 Digital read.** Wire a button from GPIO 4 to GND, set pin 4 INPUT_PULLUP, show "read pin 4". Value flips on press (reports 0 when pressed).
- [ ] **B5 Analog read.** A potentiometer middle pin to GPIO 34, show "read analog 34". Value follows the knob (0 to 4095).
- [ ] **B6 Servo.** Servo signal on GPIO 13: set servo angle 0, 90, 180.
- [ ] **B7 Tone.** Buzzer on GPIO 25: play tone 440 for 1 s.
- [ ] **B8 Touch.** Touch a wire on GPIO 4 (touch pin T0): "touch read" drops when touched. Test a "when touched" event block if shown.
- [ ] **B9 Interrupt.** attach interrupt on the button pin: handler runs on each press.
- [ ] **B10 Timing.** Show millis, it increases.
- [ ] **B11 Stop all.** Press the stop button while something runs: outputs stop.

## Part C: Connection behaviour

- [ ] **C1 Unplug test.** Unplug USB while connected. Within about 3 s the status must show lost/disconnected and no stuck error loop.
- [ ] **C2 Reconnect.** Replug, connect again. Blocks work again.
- [ ] **C3 Reset.** Press the EN (reset) button on the board. The app should drop or recover and reconnect cleanly.
- [ ] **C4 Board menu update.** Board menu > **Update firmware** (or the button on the connected screen). It should flash and reconnect without a page reload.
- [ ] **C5 Wrong board.** Select Uno in the device menu while the ESP32 is plugged in and try connect. Expect a clear mismatch or no response, not a hang.

## Part D: Bluetooth

- [ ] **D1 Power from a charger.** Unplug from the PC, power the ESP32 from a USB charger.
- [ ] **D2 Connect BLE.** Status button > **Bluetooth** tile. The chooser should list a board named like the live firmware. Pick it.
- [ ] **D3 Run blocks.** Repeat B1, B3, B5 over Bluetooth. Note the speed.
- [ ] **D4 Mode.** Program Mode switches to live automatically. The app must not ask for a serial port.
- [ ] **D5 Drop.** Walk the board out of range or power it off. Status shows lost, reconnect works afterwards.

## Part E: Wi-Fi (http or localhost page only)

- [ ] **E1 Join Wi-Fi.** Connect by USB first. Connected screen > Wi-Fi form: enter your 2.4 GHz SSID and password, join. Expect the board IP and a **key** to be shown. Write both down.
- [ ] **E2 Connect Wi-Fi.** Disconnect, status button > **Wi-Fi** tile, enter the IP. If asked for the key, type it. Expect Connected.
- [ ] **E3 Run blocks.** Repeat B1 and B5.
- [ ] **E4 Wrong key.** Try with a wrong key: connection must be refused.
- [ ] **E5 https page.** Note: an https site cannot reach `ws://` so the Wi-Fi tile should be unavailable there. Expected, not a bug.

## Part F: Extensions (test only what you own; skip the rest)

For each: add the extension from the extension library, wire it, run its blocks. Report each as pass or fail.

- [ ] **F1 OLED (SSD1306 I2C, SDA 21, SCL 22):** init, print text, clear, draw.
- [ ] **F2 LCD 1602 I2C:** init, print, set cursor, backlight.
- [ ] **F3 DHT11/22:** read temperature and humidity.
- [ ] **F4 Ultrasonic HC-SR04:** read distance in cm.
- [ ] **F5 NeoPixel:** set pixel colour, set brightness, show.
- [ ] **F6 DS18B20:** read temperature.
- [ ] **F7 RFID MFRC522 (SPI):** read card UID, "when card present".
- [ ] **F8 IR receiver:** press a remote button, the code appears.
- [ ] **F9 TM1637 / 8-digit / 8x8 matrix:** display a number or pattern.
- [ ] **F10 MPU6050 / APDS9960 / MAX30102 / MAX6675:** read a value.
- [ ] **F11 L298N or stepper:** drive a motor forward, backward, stop.
- [ ] **F12 Buzzer/passive buzzer, Sharp IR, PS2, TTS, SD, nRF24:** only if you have them.

## Part G: Greyed blocks

- [ ] **G1** In live mode with the ESP32 connected, open an extension that is upload-only. Its blocks should be greyed with a tooltip, not run silently.
- [ ] **G2** Drag a greyed block onto the workspace. It should show a badge.
- [ ] **G3** Switch Program Mode to **Upload**. The same blocks become normal.

## Part H: Upload mode

- [ ] **H1** Program Mode > Upload, build a blink program, click **Upload**. The five-step dialog: compile, connect, flash.
- [ ] **H2** After the upload, the LED blinks with no PC running the page.
- [ ] **H3** Go back to live mode: reconnect works (the live firmware was overwritten, so the app should offer to reinstall it).

## Part I: AI & ML

- [ ] **I1** Home screen > **AI & ML**. The Machine Learning Environment opens with My Projects.
- [ ] **I2** Create New Project, add examples, train a small model. Report what breaks.
- [ ] **I3** "Use in Blocks" returns you to the editor with the ML blocks.

## Report format

For each failure send: step number, what you expected, what happened, the console error text, and which link (USB, Bluetooth, Wi-Fi).
