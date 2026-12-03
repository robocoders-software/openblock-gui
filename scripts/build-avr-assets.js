// Precompiles the Arduino AVR core and libraries for every chip the browser builder supports, with Arduino's own
// avr-gcc 7.3.0 (the same version as the WebAssembly compiler, so objects link). Output goes to
// static/avr-wasm/assets/chips/<chip>/ together with chip.json, which tells the browser builder the flags,
// objects, headers and libraries to use. Run `scripts/fetch-avr-wasm.sh` first (it provides the WebAssembly tools
// and the shared avr-libc headers), then: node scripts/build-avr-assets.js
const fs = require('fs');
const path = require('path');
const {execFileSync} = require('child_process');

const ARDUINO = path.join(__dirname, '../../openblock-link/tools/Arduino');
const GCC = path.join(ARDUINO, 'packages/arduino/tools/avr-gcc/7.3.0-atmel3.6.1-arduino7');
const HW = fs.readdirSync(path.join(ARDUINO, 'packages/arduino/hardware/avr')).map(v =>
    path.join(ARDUINO, 'packages/arduino/hardware/avr', v)).pop();
const OUT = path.join(__dirname, '../static/avr-wasm/assets');
const EXT = path.join(__dirname, '../../external-resources-v3/extensions');

// flash: bytes available to a sketch (flash size minus bootloader), used to reject programs that do not fit.
const CHIPS = [
    {id: 'atmega328p', mcu: 'atmega328p', arch: 'avr5', nflash: 1, ram: '0x800100', variant: 'standard',
        board: 'AVR_UNO', usb: [], flash: 32256},
    {id: 'atmega2560', mcu: 'atmega2560', arch: 'avr6', nflash: 4, ram: '0x800200', variant: 'mega',
        board: 'AVR_MEGA2560', usb: [], flash: 253952},
    {id: 'atmega32u4', mcu: 'atmega32u4', arch: 'avr5', nflash: 1, ram: '0x800100', variant: 'leonardo',
        board: 'AVR_LEONARDO', usb: ['-DUSB_VID=0x2341', '-DUSB_PID=0x8036', '-DUSB_MANUFACTURER="Unknown"',
            '-DUSB_PRODUCT="Arduino Leonardo"'], flash: 28672}
];

// Arduino libraries to precompile: name -> {src: [source files], inc: [include dirs], headers: [names]}.
const LIBS = {
    Servo: {root: path.join(ARDUINO, 'libraries/Servo/src'), src: ['avr/Servo.cpp'], inc: ['.', 'avr'],
        headers: ['Servo.h']},
    Wire: {root: path.join(HW, 'libraries/Wire/src'), src: ['Wire.cpp', 'utility/twi.c'], inc: ['.', 'utility'],
        headers: ['Wire.h']},
    SPI: {root: path.join(HW, 'libraries/SPI/src'), src: ['SPI.cpp'], inc: ['.'], headers: ['SPI.h']},
    SoftwareSerial: {root: path.join(HW, 'libraries/SoftwareSerial/src'), src: ['SoftwareSerial.cpp'], inc: ['.'],
        headers: ['SoftwareSerial.h']},
    EEPROM: {root: path.join(HW, 'libraries/EEPROM/src'), src: [], inc: ['.'], headers: ['EEPROM.h']}
};

const run = (cmd, args) => execFileSync(path.join(GCC, 'bin', cmd), args, {stdio: ['ignore', 'pipe', 'pipe']});
const ensure = d => fs.mkdirSync(d, {recursive: true});
const listFiles = (dir, exts) => fs.readdirSync(dir).filter(f => exts.some(e => f.endsWith(e)));
const headersOf = dir => {
    const out = [];
    const walk = d => fs.readdirSync(d, {withFileTypes: true}).forEach(e => {
        const p = path.join(d, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.(h|hpp|inc|tcc)$/.test(e.name) || e.name === 'new') out.push(path.relative(dir, p));
    });
    walk(dir);
    return out;
};

// Block extensions' Arduino libraries (external-resources-v3/extensions/<id>/lib/<Name>): any folder with C/C++ sources,
// precompiled per chip. A library whose sources do not build for a chip is left out of that chip, and programs that
// use it are built on the cloud instead. Very large libraries (U8g2 and its fonts) are left to the cloud.
const MAX_LIB_BYTES = 4 * 1024 * 1024;
const dirSize = d => fs.readdirSync(d, {withFileTypes: true}).reduce((n, e) => n + (e.isDirectory() ?
    dirSize(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).size), 0);
if (fs.existsSync(EXT)) {
    fs.readdirSync(EXT).forEach(ext => {
        const libDir = path.join(EXT, ext, 'lib');
        if (!fs.existsSync(libDir)) return;
        fs.readdirSync(libDir, {withFileTypes: true}).filter(e => e.isDirectory()).forEach(e => {
            const name = e.name.replace(/[^\w-]/g, '_');
            if (LIBS[name] || dirSize(path.join(libDir, e.name)) > MAX_LIB_BYTES) return;
            const top = path.join(libDir, e.name);
            const root = fs.existsSync(path.join(top, 'src')) ? path.join(top, 'src') : top;
            const inc = ['.', 'utility', 'avr'].filter(i => fs.existsSync(path.join(root, i)));
            const src = [];
            inc.forEach(i => listFiles(path.join(root, i), ['.c', '.cpp']).forEach(f => src.push(path.join(i, f))));
            const headers = [];
            inc.forEach(i => listFiles(path.join(root, i), ['.h']).forEach(f => headers.push(f)));
            if (headers.length) LIBS[name] = {root, src, inc, headers, extension: true};
        });
    });
}

const compile = (chip, src, obj, includes) => {
    const common = [`-mmcu=${chip.mcu}`, '-DF_CPU=16000000L', '-DARDUINO=10819', `-DARDUINO_${chip.board}`,
        '-DARDUINO_ARCH_AVR', ...chip.usb, '-Os', '-w', '-ffunction-sections', '-fdata-sections',
        ...includes.map(i => `-I${i}`)];
    if (src.endsWith('.cpp')) {
        run('avr-g++', ['-c', '-std=gnu++11', '-fpermissive', '-fno-exceptions', '-fno-threadsafe-statics',
            '-fno-rtti', '-fno-enforce-eh-specs', ...common, src, '-o', obj]);
    } else if (src.endsWith('.S')) {
        run('avr-gcc', ['-c', '-x', 'assembler-with-cpp', ...common, src, '-o', obj]);
    } else {
        run('avr-gcc', ['-c', '-std=gnu11', ...common, src, '-o', obj]);
    }
};

const copyHeaders = (fromDir, toDir, files) => files.forEach(f => {
    ensure(path.dirname(path.join(toDir, f)));
    fs.copyFileSync(path.join(fromDir, f), path.join(toDir, f));
});

// Header name -> library that provides it, and for each library the libraries its code includes.
const providers = {};
Object.keys(LIBS).forEach(name => LIBS[name].headers.forEach(h => {
    providers[path.basename(h)] = providers[path.basename(h)] || name;
}));
Object.keys(LIBS).forEach(name => {
    const lib = LIBS[name];
    const needs = new Set();
    [...lib.src.map(f => path.join(lib.root, f)), ...headersOf(lib.root).map(f => path.join(lib.root, f))]
        .forEach(f => {
            (fs.readFileSync(f, 'utf8').match(/^\s*#\s*include\s*[<"][^>"]+[>"]/gm) || []).forEach(l => {
                const owner = providers[path.basename(l.replace(/^[^<"]*[<"]|[>"]$/g, ''))];
                if (owner && owner !== name) needs.add(owner);
            });
        });
    lib.requires = Array.from(needs);
});
// Include directories of a library and of the libraries it needs (transitively).
const allIncludes = lib => {
    const seen = new Set();
    const dirs = [];
    const visit = l => {
        l.inc.forEach(i => dirs.push(path.join(l.root, i)));
        (l.requires || []).forEach(n => {
            if (!seen.has(n)) {
                seen.add(n);
                visit(LIBS[n]);
            }
        });
    };
    visit(lib);
    return dirs;
};

CHIPS.forEach(chip => {
    const dir = path.join(OUT, 'chips', chip.id);
    fs.rmSync(dir, {recursive: true, force: true});
    ensure(path.join(dir, 'objects'));
    const core = path.join(HW, 'cores/arduino');
    const variant = path.join(HW, 'variants', chip.variant);
    const includes = [core, variant];
    const config = {
        id: chip.id, mcu: chip.mcu, arch: chip.arch, nflash: chip.nflash, ram: chip.ram, flash: chip.flash,
        define: [`-D__AVR_${chip.mcu.replace('atmega', 'ATmega').replace('u4', 'U4').replace('p', 'P')}__`,
            `-D__AVR_DEVICE_NAME__=${chip.mcu}`, '-DF_CPU=16000000L', '-DARDUINO=10819', `-DARDUINO_${chip.board}`,
            '-DARDUINO_ARCH_AVR', ...chip.usb],
        objects: [], files: {}, libraries: {}
    };
    // Core
    listFiles(core, ['.c', '.cpp', '.S']).forEach(f => {
        const obj = `objects/core_${f}.o`;
        compile(chip, path.join(core, f), path.join(dir, obj), includes);
        config.objects.push(`/chips/${chip.id}/${obj}`);
    });
    headersOf(core).forEach(f => {
        ensure(path.dirname(path.join(dir, 'fs/core', f)));
        fs.copyFileSync(path.join(core, f), path.join(dir, 'fs/core', f));
        config.files[`/arduino/core/${f}`] = `/chips/${chip.id}/fs/core/${f}`;
    });
    ensure(path.join(dir, 'fs/variant'));
    fs.copyFileSync(path.join(variant, 'pins_arduino.h'), path.join(dir, 'fs/variant/pins_arduino.h'));
    config.files['/arduino/variant/pins_arduino.h'] = `/chips/${chip.id}/fs/variant/pins_arduino.h`;
    // Libraries: objects are linked only when the sketch (or a library it needs) includes the header.
    Object.keys(LIBS).forEach(name => {
        const lib = LIBS[name];
        const objects = [];
        try {
            lib.src.forEach(f => {
                const obj = `objects/lib_${name}_${f.replace(/[\\/]/g, '_')}.o`;
                compile(chip, path.join(lib.root, f), path.join(dir, obj), [...includes, ...allIncludes(lib)]);
                objects.push(`/chips/${chip.id}/${obj}`);
            });
        } catch (e) {
            console.log(`  ${chip.id}: skipping ${name} (does not build for this chip)`);
            return;
        }
        headersOf(lib.root).forEach(f => {
            const to = path.join(OUT, 'libs', name, f);
            ensure(path.dirname(to));
            fs.copyFileSync(path.join(lib.root, f), to);
            config.files[`/libraries/${name}/${f}`] = `/libs/${name}/${f}`;
        });
        config.libraries[name] = {headers: lib.headers, objects, requires: lib.requires || [],
            include: lib.inc.map(i => path.posix.join('/libraries', name, i))};
    });
    // Startup file, libraries and linker script from avr-libc/gcc for this architecture
    const avrLib = path.join(GCC, 'avr/lib', chip.arch);
    const gccLib = path.join(GCC, 'lib/gcc/avr/7.3.0', chip.arch);
    const copy = (from, to) => {
        fs.copyFileSync(from, path.join(dir, to));
        return `/chips/${chip.id}/${to}`;
    };
    config.crt = copy(path.join(avrLib, `crt${chip.mcu}.o`), 'crt.o');
    config.libs = {
        'libc.a': copy(path.join(avrLib, 'libc.a'), 'libc.a'),
        'libm.a': copy(path.join(avrLib, 'libm.a'), 'libm.a'),
        'libgcc.a': copy(path.join(gccLib, 'libgcc.a'), 'libgcc.a'),
        [`lib${chip.mcu}.a`]: copy(path.join(avrLib, `lib${chip.mcu}.a`), `lib${chip.mcu}.a`)
    };
    config.ldscript = copy(path.join(GCC, 'avr/lib/ldscripts', `${chip.arch}.xn`), 'ldscript.xn');
    fs.writeFileSync(path.join(dir, 'chip.json'), JSON.stringify(config));
    console.log(`${chip.id}: ${config.objects.length} core objects, ${Object.keys(LIBS).length} libraries`);
});

// The avr-libc and gcc headers are shared by every chip: reuse the list the WebAssembly package ships.
const old = JSON.parse(fs.readFileSync(path.join(OUT, 'manifest.json'), 'utf8'));
fs.writeFileSync(path.join(OUT, 'sysroot.json'),
    JSON.stringify(old.headerFiles.filter(f => f.startsWith('/sysroot/'))));
console.log('wrote sysroot.json');
