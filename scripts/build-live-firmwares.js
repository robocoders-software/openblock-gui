// Builds the one-time "live mode" firmware into static/firmwares/<kind>-live/: openblock-live (ESP32, ESP32-S3) and
// openblock-live-avr (every other board), both with the extension commands of openblock-live-shared.
//   node scripts/build-live-firmwares.js [esp32 esp32s3 esp8266]
// Uses the arduino-cli and board packages of openblock-link (run the compile service once so its config exists).
const fs = require('fs');
const os = require('os');
const path = require('path');
const {spawnSync} = require('child_process');

const root = path.join(__dirname, '..', '..');
const cli = path.join(root, 'openblock-link', 'tools', 'Arduino', 'arduino-cli');
const config = path.join(process.env.COMPILE_DATA_PATH || path.join(os.tmpdir(), 'openblock-compile'),
    'arduino', 'arduino-cli.yaml');
// Arduino libraries of the block extensions the live firmware drives (LCD, OLED, RFID, sensors, displays, PWM driver).
const extLib = (ext, lib) => path.join(root, 'external-resources-v3', 'extensions', ext, 'lib', lib);
const liveLibraries = [extLib('dht', 'DHT_sensor_library'), extLib('lcd', 'Arduino-LiquidCrystal-I2C-library'),
    ...['Adafruit_BusIO', 'Adafruit_GFX_Library', 'Adafruit_SSD1306'].map(l => extLib('oled', l)),
    extLib('mfrc522', 'MFRC522'),
    extLib('ds18b20', 'OneWire'), extLib('ds18b20', 'DallasTemperature'),
    extLib('max6675', 'MAX6675_library'),
    extLib('mpu6050', 'Adafruit_MPU6050'), extLib('mpu6050', 'Adafruit_Unified_Sensor'),
    extLib('pca9685', 'PCA9685_16-Channel_PWM_Driver_Module_Library'),
    extLib('shiftDigitDisplay', 'ShiftDisplay'), extLib('fourDigitClockDisplay', 'Grove_4Digital_Display'),
    extLib('eightDigitDisplay', 'DigitLedDisplay'), extLib('u8g2', 'U8g2'),
    extLib('eitghtTimesEightMatirxDisplay', 'arduino-Max72xxPanel'), extLib('apds9960', 'Arduino_APDS9960'),
    extLib('max30102', 'SparkFun_MAX3010x_Pulse_and_Proximity_Sensor_Library'), extLib('ps2', 'Arduino-PS2X-ESP32'),
    extLib('nrf24l01', 'NRFLite'),
    extLib('passiveBuzzer', 'Buzzer'), extLib('sharpIR', 'SharpIR')];

// Libraries of the AVR live firmware (core profile: DHT, NeoPixel, LCD; Servo comes with the core).
const avrLibraries = [extLib('dht', 'DHT_sensor_library'), extLib('mpu6050', 'Adafruit_Unified_Sensor'),
    extLib('rgbLedStrip', 'Adafruit_NeoPixel'), ...liveLibraries.filter(l => !/Unified_Sensor/.test(l))];
// A 256 byte receive buffer, so a burst of commands survives a slow one (pulseIn, NeoPixel show).
const avrFlags = size => ['--build-property', `compiler.cpp.extra_flags=-DSERIAL_RX_BUFFER_SIZE=${size}`];

// Wi-Fi live link (LiveWifi.h) needs the WebSockets library; it is only compiled for boards that have Wi-Fi.
const wifiLib = path.join(os.homedir(), 'Documents', 'Arduino', 'libraries', 'WebSockets');
const wifiLibs = fs.existsSync(wifiLib) ? ['--library', wifiLib] : [];

const BOARDS = {
    uno: {sketch: 'live-avr', fqbn: 'arduino:avr:uno', files: ['code.ino.hex']},
    nano: {sketch: 'live-avr', fqbn: 'arduino:avr:nano:cpu=atmega328old', files: ['code.ino.hex']},
    leonardo: {sketch: 'live-avr', fqbn: 'arduino:avr:leonardo', files: ['code.ino.hex']},
    // Raspberry Pi Pico boards: UF2 images (the Pico is flashed by copying the file to its BOOTSEL drive).
    pico: {sketch: 'live-avr', fqbn: 'rp2040:rp2040:rpipico:flash=2097152_0,freq=133,usbstack=picosdk', files: ['code.ino.uf2']},
    picow: {sketch: 'live-avr', fqbn: 'rp2040:rp2040:rpipicow:flash=2097152_0,freq=133,usbstack=picosdk,ipbtstack=ipv4btcble', files: ['code.ino.uf2']},
    pico2: {sketch: 'live-avr', fqbn: 'rp2040:rp2040:rpipico2:flash=4194304_0,arch=arm,freq=150,usbstack=picosdk', files: ['code.ino.uf2']},
    pico2w: {sketch: 'live-avr', fqbn: 'rp2040:rp2040:rpipico2w:flash=4194304_0,arch=arm,freq=150,usbstack=picosdk,ipbtstack=ipv4btcble', files: ['code.ino.uf2']},
    // Uno R4 (Renesas): .bin images, flashed over DFU (Minima) or SAM-BA (WiFi).
    unor4minima: {sketch: 'live-avr', fqbn: 'arduino:renesas_uno:minima', files: ['code.ino.bin']},
    unor4wifi: {sketch: 'live-avr', fqbn: 'arduino:renesas_uno:unor4wifi', files: ['code.ino.bin']},
    makeymakey: {sketch: 'live-avr', fqbn: 'SparkFun:avr:makeymakey', files: ['code.ino.hex']},
    // K210 (Maix Dock / M1 variant). The Maixduino variant does not build with the installed core, so it has no image.
    k210: {sketch: 'live-avr', fqbn: 'Maixduino:k210:m1:toolsloc=default,clksrc=400,burn_baudrate=2000000,burn_tool_firmware=dan', files: ['code.ino.bin']},
    mega: {sketch: 'live-avr', fqbn: 'arduino:avr:mega:cpu=atmega2560', files: ['code.ino.hex']},
    esp32: {sketch: 'live', fqbn: 'esp32:esp32:esp32:PartitionScheme=huge_app,FlashMode=qio,FlashFreq=80,FlashSize=4M',
        files: ['code.ino.bootloader.bin', 'code.ino.partitions.bin', 'boot_app0.bin', 'code.ino.bin']},
    esp32s3: {sketch: 'live', fqbn: 'esp32:esp32:esp32s3:PartitionScheme=huge_app,FlashMode=qio,FlashSize=4M,USBMode=hwcdc,CDCOnBoot=cdc',
        files: ['code.ino.bootloader.bin', 'code.ino.partitions.bin', 'boot_app0.bin', 'code.ino.bin']},
    esp8266: {sketch: 'live-avr', fqbn: 'esp8266:esp8266:generic:baud=460800', files: ['code.ino.bin']}
};

spawnSync('node', [path.join(__dirname, 'gen-live-opcodes.js')]);
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'live-fw-'));
const sketches = {};
const sketchDir = which => {
    if (sketches[which]) return sketches[which];
    const name = {live: 'openblock-live', 'live-avr': 'openblock-live-avr'}[which];
    const dir = path.join(work, which, name);
    fs.mkdirSync(dir, {recursive: true});
    fs.cpSync(path.join(root, name), dir, {recursive: true});
    ['LiveWifi.h', 'LiveExt.h'].forEach(h => fs.copyFileSync(path.join(root, 'openblock-live-shared', h), path.join(dir, h)));
    sketches[which] = dir;
    return dir;
};

const kinds = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(BOARDS);
kinds.forEach(kind => {
    const {fqbn, files, sketch: which} = BOARDS[kind];
    const sketch = sketchDir(which);
    const base = path.basename(sketch);
    const build = path.join(work, kind);
    const r = spawnSync(cli, ['compile', '--fqbn', fqbn,
        ...(which === 'live' ? [...liveLibraries.flatMap(l => ['--library', l]), ...wifiLibs] : []),
        ...(which === 'live-avr' ? [...avrLibraries.flatMap(l => ['--library', l]), ...wifiLibs,
            // The AVR boards have no SD library of their own; the others ship theirs.
            ...(/^(arduino|SparkFun):avr/.test(fqbn) ? ['--library', extLib('sdCard', 'SD')] : []),
            // 2 KB boards (Uno, Nano) get a 128 byte buffer, the Mega 256.
            ...(fqbn.startsWith('arduino:avr') ? avrFlags(/mega/.test(fqbn) ? 256 : 128) : [])] : []),
        '--warnings=none', '--build-path', build, '--config-file', config, sketch], {encoding: 'utf8'});
    if (r.status !== 0) {
        console.error(`${kind}: build failed\n${(r.stdout + r.stderr).split('\n').filter(l => /error|region|undefined reference|overflow|section/i.test(l))
            .slice(0, 12).join('\n')}`);
        process.exit(1);
    }
    // Flash and RAM use as the compiler reports them (a board near 100% will not hold the program).
    (r.stdout.match(/(Sketch uses|Global variables use)[^\n]*/g) || []).forEach(line => console.log(`${kind}: ${line}`));
    // An image that fills the program slot leaves no room for the board's own needs: refuse it (warn from 90 %).
    const used = /Sketch uses \d+ bytes \((\d+)%\)/.exec(r.stdout);
    if (used && Number(used[1]) >= 95) {
        console.error(`${kind}: the image uses ${used[1]}% of the program slot (limit 95%). Remove an extension from its profile.`);
        process.exit(1);
    }
    if (used && Number(used[1]) >= 90) console.warn(`${kind}: warning, ${used[1]}% of the program slot is used.`);
    const out = path.join(__dirname, '..', 'static', 'firmwares', `${kind}-live`);
    fs.mkdirSync(out, {recursive: true});
    files.forEach(name => {
        // The bootloader/partition/boot_app0 images are named after the sketch ("ConfigurableFirmata.ino.*").
        const from = fs.existsSync(path.join(build, name)) ? name : name.replace('code.ino', `${base}.ino`);
        if (name === 'boot_app0.bin') {
            const found = spawnSync('find', [path.join(root, 'openblock-link', 'tools', 'Arduino', 'packages', 'esp32'),
                '-name', 'boot_app0.bin'], {encoding: 'utf8'}).stdout.split('\n')[0];
            fs.copyFileSync(found, path.join(out, name));
        } else {
            fs.copyFileSync(path.join(build, from), path.join(out, name));
        }
    });
    // The browser compares the build number the board reports (HELLO) with this one.
    const sketchFile = path.join(root, which === 'live-avr' ? 'openblock-live-avr' : 'openblock-live',
        `${which === 'live-avr' ? 'openblock-live-avr' : 'openblock-live'}.ino`);
    fs.writeFileSync(path.join(out, 'manifest.json'),
        JSON.stringify({build: Number(/#define FW_BUILD (\d+)/.exec(fs.readFileSync(sketchFile, 'utf8'))[1])}));
    console.log(kind, files.map(n => `${n} ${fs.statSync(path.join(out, n)).size}`).join(', '));
});
