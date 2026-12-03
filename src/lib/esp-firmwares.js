// Firmware images the flasher dialog can program, prebuilt in static/firmwares/<dir>/ (rebuild them with
// scripts/build-esp-firmwares.js and scripts/build-live-firmwares.js), so it works with no compile service.
// Each entry's kinds must match the device's webUpload.kind.
const FIRMWARES = [
    {id: 'live-esp32', name: 'Live mode (blocks run on the board)', kinds: ['esp32'], dir: 'esp32-live'},
    {id: 'live-esp32s3', name: 'Live mode (blocks run on the board)', kinds: ['esp32s3'], dir: 'esp32s3-live'},
    {id: 'live-esp8266', name: 'Live mode (blocks run on the board)', kinds: ['esp8266'], dir: 'esp8266-live'},
    {id: 'blink-esp32', name: 'Test firmware: blink LED (GPIO2)', kinds: ['esp32'], dir: 'esp32-blink'},
    {id: 'blink-esp32s3', name: 'Test firmware: blink LED (GPIO2)', kinds: ['esp32s3'], dir: 'esp32s3-blink'},
    {id: 'blink-esp8266', name: 'Test firmware: blink LED (GPIO2)', kinds: ['esp8266'], dir: 'esp8266-blink'}
];

export default FIRMWARES;
