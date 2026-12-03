// Builds the prebuilt ESP firmware images in static/firmwares/ with the compile service (run once, commit the output).
//   node scripts/build-esp-firmwares.js [http://127.0.0.1:20113/compile]
const fs = require('fs');
const path = require('path');

const url = process.argv[2] || 'http://127.0.0.1:20113/compile';
const sketch = require('../src/lib/esp-test-sketch');
const boards = {
    esp32: ['esp32:esp32:esp32:PartitionScheme=default,FlashMode=qio,FlashFreq=80,FlashSize=4M', ['code.ino.bootloader.bin', 'code.ino.partitions.bin', 'boot_app0.bin', 'code.ino.bin']],
    esp32s3: ['esp32:esp32:esp32s3:PartitionScheme=default,FlashMode=qio,FlashSize=4M,USBMode=hwcdc', ['code.ino.bootloader.bin', 'code.ino.partitions.bin', 'boot_app0.bin', 'code.ino.bin']],
    esp8266: ['esp8266:esp8266:generic:baud=460800', ['code.ino.bin']]
};

(async () => {
    for (const [kind, [fqbn, names]] of Object.entries(boards)) {
        const res = await fetch(url, {method: 'POST', headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({code: sketch, fqbn, libraries: []})});
        const json = JSON.parse((await res.text()).trim().split('\n').pop());
        if (!json.ok) throw new Error(`${kind}: ${json.error}`);
        const dir = path.join(__dirname, '..', 'static', 'firmwares', `${kind}-blink`);
        fs.mkdirSync(dir, {recursive: true});
        names.forEach(n => fs.writeFileSync(path.join(dir, n), Buffer.from(json.files[n], 'base64')));
        console.log(kind, names.map(n => `${n} ${fs.statSync(path.join(dir, n)).size}`).join(', '));
    }
})().catch(e => {
    console.error(e.message);
    process.exit(1);
});
