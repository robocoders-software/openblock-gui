// A board on the cable gets a newer live program by itself, right after it connects (containers/hardware-header),
// when its install reuses the open port: no popup, no button to press. Boards that need a hand step first
// (double-tap RESET: Leonardo, Makey Makey, Uno R4 Minima; BOOTSEL: the Pico family) and boards on Bluetooth
// show an update button instead: the popup they need may only open from a click.
const SELF_UPDATING = ['esp32', 'esp32s3', 'esp8266', 'avr', 'avr2', 'samba', 'k210', 'microbit'];

const updatesItself = (option, info) => !!(option && option.webUpload && info && info.transport === 'usb' &&
    SELF_UPDATING.includes(option.webUpload.kind));

export default updatesItself;
