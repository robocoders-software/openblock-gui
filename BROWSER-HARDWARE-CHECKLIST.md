# Browser hardware system: what we built and what to check

Tick each box as you test it. "Sim" means it only ran against a simulated board or a fake port. "Real" means it has run on real hardware. At the moment only ESP32 USB upload has run on a real board, so everything else needs you.

How to test: run the GUI (`http://127.0.0.1:8601`) in Chrome or Edge, and the compile service (`npm run compile-server` in `openblock-link`, port 20113). Check it with `curl http://127.0.0.1:20113/health`.

One-time setup in `openblock-gui`: `node scripts/build-extension-catalog.js` (the block extensions list and their files, so no Link app or resource server is needed) and `node scripts/build-live-firmwares.js` (the live firmware images).

---

## 1. ESP32 (start here)

Connect the board with a data cable. Choose **ESP32** in the device library.

### 1.1 Connect (no Link app)
- [ ] The connection dialog shows **USB board** and **Other USB device** (no Link error in the console)
- [ ] Clicking **USB board** opens Chrome's picker listing only your board (no `cu.Bluetooth...` or `cu.debug-console`)
- [ ] After picking, the dialog says Connected and the header shows "USB board"
- [ ] Picking a system port through **Other USB device** is refused with "That is a system port, not a USB board"
- [ ] Cancelling the picker shows "No board was chosen. Plug your board in with a data cable, then try again."
- [ ] Unplugging the cable shows the "lost connection" message
- [ ] **Disconnect** works and you can connect again

### 1.2 Upload a blink (the five steps)
Build a blink program with blocks (LED pin 2), then click **Upload**.
- [ ] The wire shows Generate, Prepare, Connect, Transfer, Restart, and fills green
- [ ] Prepare shows "Build finished" (and "Waiting in the build queue" if you click twice quickly)
- [ ] The Transfer step shows a progress bar
- [ ] The banner says "Uploaded and verified. Board restarted." (or the amber "not confirmed" text if no boot message was seen)
- [ ] The LED blinks
- [ ] Uploading the same program again says "reused a saved build" in Details
- [ ] The Details section shows the full log

### 1.3 Serial monitor (the console panel under the code)
- [ ] The toolbar has no Monitor button; the console panel under the code is the monitor
- [ ] Click the connection button in the header, then **Connect** on "USB board (CP2102)": it connects with no popup (if the board was allowed before)
- [ ] Open the console's gear menu and choose the speed your program uses (for example 115200): `Serial.println` output appears
- [ ] **Clear**, pause, Hex form, Auto scroll and the line-ending choice work
- [ ] Type text in the Send box and press Send or Enter: a sketch that reads serial input receives it

### 1.4 Upload while connected
- [ ] Connect through the dialog, then click **Upload**: no second picker, the upload finishes
- [ ] After the upload the connection is still shown as connected and data flows again

### 1.5 Errors and recovery
- [ ] A program with a compile error shows the compiler line (`code.ino:LINE:COL: error: ...`) and a "What to try" hint, with **Try again**
- [ ] Unplugging during the upload gives "The board was unplugged during the upload"
- [ ] Choosing the wrong chip (for example the ESP32-S3 device with an ESP32 board) says "This board is an ESP32, but the selected device is an ESP32-S3"
- [ ] **Cancel upload** during the build stops it and the next upload works
- [ ] **Try again** after a failure repeats the same upload
- [ ] Stop the compile service: the error says the compile service could not be reached

### 1.6 Compile settings (admin only: open the page once with `?admin=1`, then Settings, then Compile)
- [ ] The dialog opens and saves
- [ ] Put a dead address first (`http://127.0.0.1:20199/compile`) and keep the real one second: the upload still builds, with a note about the unavailable service
- [ ] With the service started as `ACCESS_KEY=test npm run compile-server`, an upload without the key says it needs an access key; with the key saved it works

### 1.7 Firmware dialog (Settings, then Firmware)
- [ ] The dialog opens; with the board already connected, **Connect** works (no "port already open" error); **Program** writes the prebuilt test firmware (no compile service needed: stop it to check); the LED blinks; closing the dialog brings the live connection back

### 1.8 Wi-Fi update
- [ ] Settings, then Wi-Fi and Bluetooth: save the Wi-Fi name, password, and "Wi-Fi update" under "Build the update service into my programs"
- [ ] Upload once over USB; the serial monitor shows the IP address
- [ ] Enter the IP, set **Upload with** to Wi-Fi, upload: it finishes and the restart is confirmed
- [ ] A wrong update password is refused ("Wrong update password")
- [ ] With the GUI on https, the message explains plain-http boards are blocked

### 1.9 Bluetooth update
- [ ] Build in the "Bluetooth update", upload over USB, switch to Bluetooth, pick "OpenBlock ESP32", upload
- [ ] The result says the restart cannot be confirmed (expected)

### 1.10 Extension library
- [ ] Add the LCD (or another library) extension, use its blocks, upload: it builds on the compile service

### 1.11c Live mode, ESP32-S3 (same firmware as the ESP32, Bluetooth through NimBLE)
Setup: `node scripts/build-live-firmwares.js esp32s3` once.
- [ ] Settings, Firmware, Live mode flashes the S3 (it writes the 3 MB app partition table too)
- [ ] Connect over USB in Live mode (the S3's native USB port), then pin, PWM, analog (GPIO numbers), servo blocks
- [ ] Unplug USB, power the board, connect over Bluetooth ("Bluetooth board" tile): the same blocks work
- [ ] Extension blocks only appear for boards the extension lists; the S3 is on none of them yet, so it has the base blocks only

### 1.11d Live mode, Raspberry Pi Pico / Pico W / Pico 2 / Pico 2 W (USB; Bluetooth on the W models)
Setup: `node scripts/build-live-firmwares.js pico picow pico2 pico2w` once (UF2 images in `static/firmwares/<board>-live/`).
- [ ] Settings, Firmware, Live mode: hold BOOTSEL while plugging the board in, pick the RPI-RP2 drive in the popup; the board restarts on its own
- [ ] Connect over USB in Live mode: connected within a few seconds (no reset on connect)
- [ ] Digital write (GP25 LED on Pico, external LED on W), digital read, analog read on GP26-28, PWM, servo
- [ ] Extension blocks that fit: DHT, Ultrasonic, Passive Buzzer, RGB LED Strip, 1602 LCD (only those that list the Pico as supported)
- [ ] Switch to Upload mode and back: still connects
- [ ] Pico W / Pico 2 W only: unplug USB, power the board, connect with the "Bluetooth board" tile (the board advertises as "OpenBlock Pico"): the same blocks work
- [ ] Pico / Pico 2 (no radio) have USB only

### 1.11e Live mode, Arduino Uno R4 Minima / Uno R4 WiFi (USB only)
Setup: `node scripts/build-live-firmwares.js unor4minima unor4wifi` once.
- [ ] Settings, Firmware, Live mode on the Minima: double-tap RESET (LED fades), pick the board in the WebUSB popup; the flash finishes and the board restarts
- [ ] Settings, Firmware, Live mode on the WiFi: pick the port; the board is reset into its bootloader by the browser, flashed, and restarted
- [ ] Connect over USB in Live mode: connected within a few seconds
- [ ] Digital write (LED on pin 13), digital read, analog read A0 (pin 14), PWM, servo
- [ ] Extension blocks that fit: DHT, Ultrasonic, Passive Buzzer, RGB LED Strip (max 200 pixels), 1602 LCD (only those that list the R4 as supported)
- [ ] R4 WiFi only: unplug USB, power the board, connect with the "Bluetooth board" tile (advertises as "OpenBlock R4"); if it never shows up, the board's radio firmware may need the Arduino "update firmware" step first

### 1.11f Live mode, ESP8266 / NodeMCU (USB only, same core firmware as the Uno)
Setup: `node scripts/build-live-firmwares.js esp8266` once.
- [ ] Settings, Firmware, Live mode flashes the board (esptool), then Live mode connects within a few seconds (the board is reset on connect)
- [ ] Digital write (LED on GPIO2, it is active low), digital read, analog read A0 (0-1023), PWM (0-255), servo
- [ ] Extension blocks that fit: DHT, Ultrasonic, Passive Buzzer, RGB LED Strip, 1602 LCD
- [ ] Switch to Upload mode and back: still connects
- [ ] Wi-Fi live mode: see 1.11h (the ESP8266 has no Bluetooth)

### 1.11g Live mode panel (connect dialog)
Setup: `node scripts/build-live-firmwares.js <boards>` writes `manifest.json` (firmware build) next to each image.
- [ ] Connect dialog, no board found or first time: an "Install live firmware" button flashes the live firmware (the dialog closes and the upload progress opens)
- [ ] After connecting in Live mode, the Connected screen says "USB cable" or "Bluetooth" and "Live firmware build N, up to date"
- [ ] Flash an older build (or bump `FW_BUILD` and rebuild only the image): the Connected screen says "Build M is available" and shows "Update firmware"; the button closes the connection and flashes
- [ ] Add an extension that has no live blocks (for example insert source code) while in Live mode: a warning says it only works in Upload mode
- [ ] Extensions with live blocks (DHT, LCD, ...) show no warning

### 1.11h Wi-Fi live mode (ESP32, ESP32-S3, ESP8266, Pico W, Pico 2 W)
Setup: serve the GUI over http or open it on localhost (https pages cannot open ws:// connections, so the Wi-Fi tile is hidden there).
- [ ] Connect over USB or Bluetooth in Live mode: the Connected screen shows "Join Wi-Fi" with a name and password field (2.4 GHz network)
- [ ] Join: the screen answers "On Wi-Fi at <ip>"; unplug and power-cycle the board: it rejoins by itself (credentials are stored)
- [ ] Disconnect, open the connect dialog: a "Wi-Fi board" tile appears; click it, enter the IP: blocks run live over Wi-Fi (same checks as 1.11)
- [ ] The Connected screen says "Wi-Fi"; unplugging the router or powering off the board shows the lost-connection message within a few seconds
- [ ] A wrong password shows "Could not join" after about 10 seconds and the board keeps working over USB

### 1.11i Makey Makey, K210 (Maix Dock), micro:bit
Setup: `node scripts/build-live-firmwares.js makeymakey k210` once; the micro:bit program is `static/firmwares/microbit-live/main.py`.
- [ ] Makey Makey: Settings, Firmware, Live mode (double-tap RESET, pick the bootloader port), then connect in Live mode; digital write/read work on the Makey Makey's pins
- [ ] Maix Dock / K210 (the Maixduino variant has no live image: it does not build with the installed core): flash the live firmware (kflash), connect in Live mode, digital write/read; DHT, ultrasonic, NeoPixel only
- [ ] micro:bit (needs MicroPython installed first): Live firmware writes `main.py` through the REPL; replug, connect in Live mode; digital write/read, PWM (0-1023 slider), analog read (0-1023), servo on a pin
- [ ] micro:bit blocks other than the four pin blocks are Upload-only (display, buttons, sensors, radio)

### 1.11j Extension blocks on the other boards, new extensions
Setup: `node scripts/build-extension-catalog.js` and `node scripts/build-live-firmwares.js` (images now carry extension commands; the build prints flash and RAM use).
- [ ] Mega 2560: OLED, u8g2, RFID, MPU6050, SD card, nRF24, PS2 and the displays work live (same checks as 1.11)
- [ ] ESP8266: the same set (no IR receiver); SD card and PS2 are the least tested
- [ ] Uno / Nano / Leonardo: DS18B20, MAX6675, TM1637, shift and MAX7219 digits, buzzer ringtone, Sharp IR, TCS3200 (calibrate white and black first), software serial, stepper; Uno has about 1 KB of RAM left: use few at once
- [ ] ESP32 and ESP32-S3: RFID `verify key`, `read block`, `write block`, `set key`, `write key to sector`; u8g2 with a Chinese font and a Chinese string
- [ ] ESP32-S3 now lists the extensions (add one in Upload mode and upload it as well)
- [ ] L298N motor driver and passive buzzer on the ESP32 / ESP32-S3 (they were not listed before)
- [ ] New Stepper extension: `init stepper` (ULN2003 on 4 pins, or STEP/DIR), `move N steps at R rpm` returns when the motor is done, `release`; negative steps go backwards; the connection stays up during a long move; Upload mode builds the same program without a library
- [ ] A ringtone block plays the whole melody; the connection does not drop while it plays
- [ ] Extensions without live blocks (insert source code, cooperative scheduler) still show the Upload-only warning

### 1.11l Extensions on Uno R4 and Pico
Setup: rebuild the catalog and images (the extensions now list the R4 and Pico boards, in Upload mode too).
- [ ] Uno R4 Minima / WiFi: add OLED, a display, DHT, MPU6050; use them live, then upload the same program (Upload mode builds with the extension libraries)
- [ ] Pico / Pico W / Pico 2 / Pico 2 W: the same, plus SD card and PS2 on one of them
- [ ] R4 has no SD card and PS2 extension; Pico has no IR receiver and text-to-speech (they are not listed there)

### 1.11k Protocol parts: events, buses, compatibility
- [ ] "attach interrupt pin ... executes" in Live mode (Uno pin 3, ESP32 any pin): pressing a button runs the blocks inside; "detach interrupt" and the stop button end it; unplug and reconnect keeps it working
- [ ] ESP32 / ESP32-S3: "read touch pin" returns a number that changes when you touch the pad; "set DAC pin" (ESP32 pin 25 or 26) changes a voltage
- [ ] A button on a board with the live firmware does not need any firmware change to be watched on another pin
- [ ] Long text on the LCD, OLED, SD card and text-to-speech blocks (more than 60 characters) arrives complete
- [ ] Over Bluetooth, a long NeoPixel strip (up to 1000 pixels on the ESP32) lights up; the first command after connecting is not slower than before
- [ ] Flash an old image (before this build) and connect: the app says the protocol or build differs only when the protocol number differs; a block of an extension the image lacks shows "A block needs a part this board's live firmware lacks" once
- [ ] The build script refuses an image that fills 95% of the program slot (try adding extensions to the Uno profile)

### 1.11m Setup wizard, Board menu, greyed blocks
- [ ] Menu bar: a **Board** menu next to the connection status, in Live mode and in Upload mode (Set up a new board, Install live firmware; ESP boards also Firmware tools and Wi-Fi and Bluetooth)
- [ ] Connect dialog: "Set up a new board" and "Install live firmware" buttons appear for boards that can be flashed from the browser
- [ ] Wizard on a USB-only board (Uno): three steps (plug in, install, connect); Install runs the upload progress dialog and, when it ends cleanly, the wizard comes back at "Connect"; Connect opens the connect dialog
- [ ] Wizard on a board with Bluetooth or Wi-Fi (ESP32, Pico W): four steps, with "Unplug the cable and power the board" before Connect
- [ ] Closing the wizard (X) or aborting the install leaves nothing half-done; Back and Next move between steps
- [ ] In Live mode with a board connected: the palette shows the blocks of extensions the firmware lacks greyed out and they cannot be dragged (for example the OLED blocks on an Uno); Upload-only extensions (insert source code, cooperative scheduler) are greyed in Live mode even without a board
- [ ] A greyed block already in the workspace (open an old project) is faded and its tooltip says "only works in Upload mode" or "firmware cannot run this block"; reconnecting another board updates the greying

### 1.11b Live mode, Arduino Uno / Nano / Mega 2560 (one-time firmware over USB, blocks run from the browser)
Setup: `node scripts/build-live-firmwares.js uno nano mega leonardo` once (images land in `static/firmwares/<board>-live/`).
- [ ] Settings, Firmware, Live mode: the flash dialog finishes on each board (Uno 115200, Nano old bootloader 57600, Mega)
- [ ] Connect over USB in Live mode: the status turns connected within 7 seconds (the board resets when the port opens)
- [ ] Digital write (LED on pin 13), digital read (button), analog read (A0 on a pot), PWM on a ~ pin, servo
- [ ] Extension blocks that fit: DHT, Ultrasonic, Passive Buzzer, RGB LED Strip (max 48 pixels Uno/Nano, 120 Mega), 1602 LCD
- [ ] Blocks of other extensions (OLED, RFID, ...) say nothing live on these boards; they work in Upload mode
- [ ] Unplug USB: the status shows lost within about 3 seconds; replug and connect again works
- [ ] Switch to Upload mode and upload a program, then back to Live mode: still connects
- [ ] Leonardo: Settings, Firmware, Live mode asks you to double-tap RESET and pick the bootloader port; after it finishes, connect in Live mode (no reset on connect, so it is quick); analog read on A0 reads the right pin (A0 is pin 18 on this chip)
- [ ] Makey Makey still uses Upload mode only

### 1.11 Live mode, ESP32 (one-time firmware, then blocks run from the browser)
Every board's live firmware speaks the same command protocol: **openblock-live** (ESP32, ESP32-S3) and **openblock-live-avr** (all other boards); the browser sends one command per block (docs: `openblock-vm/docs/live-protocol.md`). The old Firmata firmware is gone.
- [ ] Settings, Firmware: pick **Live mode (blocks run on the board)**, Connect, Program. It finishes without the compile service
- [ ] Switch Program Mode to **Live**. The header shows connected within a few seconds over USB
- [ ] `set pin IO2 mode output` and `set digital pin IO2 out high/low` switch the LED
- [ ] PWM on IO2 dims the LED; digital read of a GPIO (button to GND with pull-up) changes; analog read of IO34 returns 0 to 4095
- [ ] Servo block moves a servo on a free pin
- [ ] Unplug the cable while live: the "lost connection" message appears; plug in and connect again
- [ ] Switch to Upload mode, upload a program, switch back to Live: the board answers again only after you flash the live firmware again (an upload replaces it)
- [ ] Settings, Firmware while live: no "port already open"; closing it reconnects
- [ ] Extension blocks run live too (add the extension first: DHT Sensor, Ultrasonic, Passive Buzzer, RGB LED Strip, 1602 LCD, OLED, RC522 RFID, IR Remote Receiver, DS18B20, MAX6675, MPU6050, PCA9685, shift/TM1637/MAX7219 digit displays, u8g2, 8x8 matrix, APDS9960, MAX30102, PS2, Chinese TTS, SD card, nRF24L01): `dht init` then read temperature/humidity; ultrasonic distance in cm and inch; buzzer plays a note and waits its length; LED strip `init`, `set pixel`, `fill`, `brightness`, `show`; LCD `init` (0x27), print text at a position, backlight; OLED `init` (128x64, 0x3c), draw a shape and text, then `refresh` (nothing shows until refresh); scroll and stop scroll; RC522 `init` (SDA 5, RST 22, SPI on 18/19/23), tap a card: card present, read serial, card id as hex, card type; IR receiver `init` (signal pin), press a key on an NEC remote: `data available` goes true once per press and `received command` gives its code (the cheap Arduino kit remote is NEC); each new extension: `init`, then one read or one visible effect (probe temperature, accelerometer values, servo on the PCA9685, digits on each display, a shape then `refresh` on u8g2 and the matrix, a gesture or proximity reading). The live image now uses the 3 MB app partition ("huge app"), so flash it with the live firmware dialog (it writes the partition table too) before testing
- [ ] Not live yet: OLED, stepper, IR, RFID, motor driver and the rest of the extensions (they stay Upload-only). Leonardo, Uno R4 and Pico still use Upload mode

### 1.12 Live mode over Bluetooth (ESP32: flash once over USB, then no cable)
Chrome or Edge on a computer with Bluetooth.
- [ ] Flash the live firmware over USB (it is a new image: it advertises as "OpenBlock Live")
- [ ] Unplug USB and power the board from a charger or power bank
- [ ] Connection dialog: **Bluetooth board**, pick "OpenBlock Live". The page switches to Live mode by itself and shows connected
- [ ] The same blocks as 1.11 work over Bluetooth
- [ ] Switching the board off shows the "lost connection" message; power it on and connect again
- [ ] The USB connection still works with the same image
- [ ] ESP8266 has no Bluetooth live mode yet (ESP32-S3 has, see 1.11c)

---

## 2. Other boards (tick when tested on hardware)

| Board | Connect | Upload | Notes |
|---|---|---|---|
| Arduino Uno | [ ] | [ ] | read-back verify, "restarted" result |
| Arduino Nano | [ ] | [ ] | old-bootloader speed 57600 |
| Arduino Mega 2560 | [ ] | [ ] | STK500v2 |
| Arduino Leonardo | [ ] | [ ] | double-tap RESET twice |
| Makey Makey | [ ] | [ ] | shares the Leonardo upload, id check relaxed |
| Uno R4 Minima | [ ] | [ ] | WebUSB, double-tap RESET, Windows may need a driver |
| Uno R4 WiFi | [ ] | [ ] | 1200-baud touch then bootloader commands |
| ESP32-S3 | [ ] | [ ] | chip check |
| ESP8266 | [ ] | [ ] | Wi-Fi update only |
| Pico / Pico W / Pico 2 / Pico 2 W | [ ] | [ ] | drive picker, board-family check |
| micro:bit | [ ] | [ ] | needs MicroPython already installed |
| K210 (Maix M1, Maixduino) | [ ] | [ ] | fast speed falls back to 115200 |

For each Arduino-family board also check:
- [ ] **Test board** button flashes the built-in blink with no compile service (Uno, Nano, Mega, Leonardo)
- [ ] Live mode: connect, switch the **Program Mode** toggle to live, move a pin block, the LED reacts
- [ ] Upload Firmware: "A newer live-mode firmware is available" appears after a firmware change and **Update firmware** works
- [ ] After upload the live connection returns

---

## 3. Compile service

- [ ] `/health` returns queue, cached builds and uptime
- [ ] Repeat builds are served from the cache in milliseconds
- [ ] Two uploads at once show the queue position
- [ ] The build timeout stops a slow build (`BUILD_TIMEOUT_MS=4000`)
- [ ] `ACCESS_KEY` blocks requests without the key
- [ ] `RATE_LIMIT_PER_MIN` returns "too many builds" after the limit
- [ ] Behind your VPS proxy, `TRUST_PROXY=1` keeps one limit per student
- [ ] An `#include "/etc/passwd"` sketch is refused
- [ ] Docker image builds with `npm run sync-extension-libs` first, and installs the AVR, ESP32, ESP8266, Pico, R4, SparkFun and Maixduino cores
- [ ] Failover: two services in the address list, stop the first, uploads still build

## 3b. Build routing (automatic, students see no setting)
- [ ] The Prepare step says where it built: "Built on the RoboCoders cloud", "Built in your browser" or "Reused your last build"
- [ ] Uploading the same program twice reuses the build (any board), also after reloading the page
- [ ] A program with Wi-Fi credentials built in is never reused from the browser cache
- [ ] With every compile service stopped, an Uno or Nano program still builds in the browser; an ESP32 program says the compile service could not be reached
- [ ] Students see no Settings menu on an Uno; with `?admin=1` it shows Compile

## 4. Browser builds (AVR boards; off by default until you test each board, admin switch `localStorage.setItem('openblock.localCompile','1')`)
Set up once: `sh scripts/fetch-avr-wasm.sh` then `node scripts/build-avr-assets.js` in `openblock-gui` (about 2 minutes, makes `static/avr-wasm`).
- [ ] Uno: a blink and a Servo program build with the compile service stopped, flash, and behave like the cloud build
- [ ] Nano: same
- [ ] Mega 2560: same
- [ ] Leonardo: same (needs the double-tap RESET as usual)
- [ ] A program with the LCD, OLED, DHT or DS18B20 extension builds in the browser on each of these boards
- [ ] A program using a library not precompiled (or U8g2) is built on the cloud automatically
- [ ] Builds take about a second after the first one on each chip
- [ ] When all four boards pass, tell me and I will switch them on by default

## 5. Screens and messages
- [ ] Toolbar: Upload, Test board, Settings menu, status dot, stage-size buttons all fit
- [ ] Settings menu items open Compile, Firmware, Wi-Fi and Bluetooth
- [ ] Firefox or Safari shows "No browser upload" and the Link app still works there
- [ ] A plain-http page (not localhost) shows the https message
- [ ] The upload dialog shows the right wire colours: green done, amber not confirmed, red failed
- [ ] Wi-Fi dialog shows no Bluetooth option for the ESP8266

---

- [ ] Android Chrome (WebUSB fallback): Connect lists only USB CDC boards (Uno R3, Leonardo, R4, ESP32-S3 native USB, Pico); CP210x/CH340 boards are not supported there
- [ ] No request to cdn.jsdelivr.net when flashing an ESP (esptool-js is served from `static/esptool`)

## 6. Everything we built (for reference)

**Browser upload (no Link app):** Uno, Nano, Mega 2560, Leonardo, Makey Makey, Uno R4 Minima (WebUSB), Uno R4 WiFi, ESP32, ESP32-S3, ESP8266, Pico family (drive copy), micro:bit (MicroPython), K210.
**Safety checks:** flash read-back (Uno, Nano, Mega, Leonardo), MD5 (ESP and wireless), file size (micro:bit), CRC (R4 WiFi), chip and board-family checks, port picker limited to USB boards.
**Five-step upload dialog:** generate, prepare, connect, transfer and verify, restart and confirm; separate "verified" and "restarted" results; recovery hints; Try again.
**Connection without Link:** browser port picker, already-allowed boards, unplug detection, live mode, serial monitor.
**Wireless:** Wi-Fi updates (ESP32, ESP32-S3, ESP8266) and Bluetooth updates (ESP32, S3), with an optional password, size and MD5 checks.
**Compile service:** hosted or local, build cache, queue positions, access key, rate limit, health check, failover list, extension libraries, Docker image, per-build timeout.
**Extras:** built-in Test board blink, firmware-outdated warning, Compile settings dialog, browser compile for Uno and Nano (WebAssembly), Firefox and Safari hint.
