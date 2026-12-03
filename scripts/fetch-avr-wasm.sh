#!/bin/sh
# Downloads @horang-corp/avr-gcc-wasm (GPL-3.0 compiler binaries, see THIRD_PARTY_NOTICES.md) into static/avr-wasm/
# for in-browser AVR compiling, plus our builder. Then run `node scripts/build-avr-assets.js` for the per-chip assets.
# (Uno/Nano, Mega 2560, Leonardo). Enable per browser: localStorage.setItem('openblock.localCompile', '1').
set -e
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
(cd "$tmp" && npm pack @horang-corp/avr-gcc-wasm@0.2.0 --silent && tar xzf ./*.tgz)
rm -rf static/avr-wasm && mkdir -p static/avr-wasm
cp -R "$tmp"/package/index.js "$tmp"/package/worker.js "$tmp"/package/firmware-builder.js \
  "$tmp"/package/tools "$tmp"/package/assets "$tmp"/package/THIRD_PARTY_NOTICES.md static/avr-wasm/
cp scripts/avr-wasm/builder.mjs scripts/avr-wasm/worker.mjs static/avr-wasm/
rm -rf "$tmp"
