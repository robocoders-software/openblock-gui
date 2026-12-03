// Builds an Arduino AVR sketch to Intel HEX in the browser with the avr-gcc WebAssembly tools (tools/*.mjs).
// One chip per call: the chip's flags, precompiled Arduino core, libraries and headers come from
// assets/chips/<chip>/chip.json (see scripts/build-avr-assets.js). The sketch is compiled, assembled and linked
// with the core and only the libraries it includes, so unused code is dropped by --gc-sections.
import createCc1plus from "./tools/cc1plus.mjs";
import createAvrAs from "./tools/avr-as.mjs";
import createAvrLd from "./tools/avr-ld.mjs";
import createObjcopy from "./tools/avr-objcopy.mjs";

const TOOL_WASM = {cc1plus: "cc1plus.wasm", "avr-as": "avr-as.wasm", "avr-ld": "avr-ld.wasm",
  "avr-objcopy": "avr-objcopy.wasm"};
const INITIAL_MEMORY = 4 * 1024 * 1024;

let base = new URL("./", import.meta.url);
const cache = new Map();

const assetUrl = (path) => new URL(`assets${path}`, base);
const getBytes = (path) => {
  if (!cache.has(path)) {
    cache.set(path, fetch(assetUrl(path)).then(async (res) => {
      if (!res.ok) throw new Error(`Failed to fetch ${path}: ${res.status}`);
      return new Uint8Array(await res.arrayBuffer());
    }));
  }
  return cache.get(path);
};
const getJson = async (path) => JSON.parse(new TextDecoder().decode(await getBytes(path)));

const ensureDir = (fs, dir) => {
  let cur = "";
  for (const part of dir.split("/").filter(Boolean)) {
    cur += `/${part}`;
    try { fs.mkdir(cur); } catch (e) { /* exists */ }
  }
};
const writeFile = (fs, path, data) => {
  ensureDir(fs, path.split("/").slice(0, -1).join("/"));
  fs.writeFile(path, data);
};

async function runTool(name, factory, args, setup, outputPath, stderr) {
  const mod = await factory({
    noInitialRun: true,
    locateFile: (p) => new URL(`tools/${p.endsWith(".wasm") ? TOOL_WASM[name] : p}`, base).href,
    print() {},
    printErr(line) { if (line) stderr.push(`[${name}] ${line}`); },
  });
  await setup(mod.FS);
  try {
    mod.callMain(args);
  } catch (error) {
    const message = String(error?.message || error);
    if (error?.status !== 0 && !/exit\(0\)/.test(message)) {
      throw new Error(`${name} failed: ${message}\n${stderr.slice(-12).join("\n")}`);
    }
  }
  try {
    return mod.FS.readFile(outputPath);
  } catch (error) {
    throw new Error(`${name} did not produce ${outputPath}\n${stderr.slice(-12).join("\n")}`);
  }
}

const hexBytes = (hex) => {
  let total = 0;
  for (const line of hex.split(/\r?\n/)) {
    if (line[0] === ":" && line.slice(7, 9) === "00") total += parseInt(line.slice(1, 3), 16);
  }
  return total;
};

/**
 * @param {{source: string, chip: string, assetsBase?: string}} options
 * @returns {Promise<{hex: string, flashBytes: number, fitsTarget: boolean, libraries: string[], stderr: string[]}>}
 */
export async function buildSketch({source, chip, assetsBase}) {
  if (assetsBase) base = new URL(assetsBase, typeof self !== "undefined" && self.location ? self.location.href : import.meta.url);
  const cfg = await getJson(`/chips/${chip}/chip.json`);
  const sysroot = await getJson("/sysroot.json");
  const stderr = [];

  // Libraries the sketch includes (by header name) and the libraries those need.
  const provider = {};
  for (const name of Object.keys(cfg.libraries)) {
    for (const h of cfg.libraries[name].headers) provider[h] = provider[h] || name;
  }
  const picked = new Set();
  const visit = (name) => {
    if (picked.has(name) || !cfg.libraries[name]) return;
    picked.add(name);
    (cfg.libraries[name].requires || []).forEach(visit);
  };
  for (const m of source.matchAll(/#\s*include\s*[<"]([^>"]+)[>"]/g)) {
    const name = provider[m[1].split("/").pop()];
    if (name) visit(name);
  }
  const wanted = Array.from(picked);
  const includeDirs = wanted.flatMap((name) => cfg.libraries[name].include);

  const ccArgs = [
    "-quiet", "-imultilib", cfg.arch, ...cfg.define,
    "-isystem", "/sysroot/gcc/include", "-isystem", "/sysroot/avr/include",
    "-I", "/arduino/core", "-I", "/arduino/variant", ...includeDirs.flatMap((d) => ["-I", d]),
    "/build/sketch.cpp", `-mn-flash=${cfg.nflash}`, "-mno-skip-bug", "-quiet", "-dumpbase", "sketch.cpp",
    `-mmcu=${cfg.arch}`, "-auxbase-strip", "/build/sketch.s", "-Os", "-std=gnu++11", "-fpermissive",
    "-fno-exceptions", "-fno-threadsafe-statics", "-fno-rtti", "-fno-enforce-eh-specs", "-ffunction-sections",
    "-fdata-sections", "-o", "/build/sketch.s",
  ];

  const assembly = await runTool("cc1plus", createCc1plus, ccArgs, async (fs) => {
    const paths = [
      ...sysroot.map((p) => [p, `/fs${p}`]),
      ...Object.entries(cfg.files).filter(([v]) => v.startsWith("/arduino/") ||
        wanted.some((name) => v.startsWith(`/libraries/${name}/`))).map(([v, a]) => [v, a]),
    ];
    await Promise.all(paths.map(async ([virtual, asset]) => writeFile(fs, virtual, await getBytes(asset))));
    writeFile(fs, "/build/sketch.cpp", source);
  }, "/build/sketch.s", stderr);

  const object = await runTool("avr-as", createAvrAs,
    [`-mmcu=${cfg.arch}`, "-mno-skip-bug", "-o", "/build/sketch.o", "/build/sketch.s"],
    (fs) => writeFile(fs, "/build/sketch.s", assembly), "/build/sketch.o", stderr);

  const objects = [...cfg.objects, ...wanted.flatMap((name) => cfg.libraries[name].objects)];
  const libNames = Object.keys(cfg.libs);
  const elf = await runTool("avr-ld", createAvrLd, [
    "-m", cfg.arch, "-Tdata", cfg.ram, "--gc-sections", "-o", "/build/sketch.elf", "/crt.o", "/build/sketch.o",
    ...objects.map((o, i) => `/o${i}.o`), "-L/libs", "-lm", "--start-group", "-lgcc", "-lm", "-lc",
    `-l${libNames.find((n) => n.startsWith("libatmega")).slice(3, -2)}`, "--end-group",
  ], async (fs) => {
    writeFile(fs, "/crt.o", await getBytes(cfg.crt.replace(/^/, "")));
    writeFile(fs, "/build/sketch.o", object);
    writeFile(fs, `/ldscripts/${cfg.arch}.xn`, await getBytes(cfg.ldscript));
    await Promise.all(objects.map(async (o, i) => writeFile(fs, `/o${i}.o`, await getBytes(o))));
    await Promise.all(libNames.map(async (n) => writeFile(fs, `/libs/${n}`, await getBytes(cfg.libs[n]))));
  }, "/build/sketch.elf", stderr);

  const hexBin = await runTool("avr-objcopy", createObjcopy,
    ["-O", "ihex", "-R", ".eeprom", "/build/sketch.elf", "/build/sketch.hex"],
    (fs) => writeFile(fs, "/build/sketch.elf", elf), "/build/sketch.hex", stderr);

  const hex = new TextDecoder().decode(hexBin);
  const flashBytes = hexBytes(hex);
  return {hex, flashBytes, fitsTarget: flashBytes <= cfg.flash, libraries: wanted, stderr};
}
