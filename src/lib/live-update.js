// An ESP32 on the cable gets a newer live program by itself, right after it connects (containers/hardware-header):
// the port is already open, so no popup is needed. Other boards, and Bluetooth, show an update button instead.
const updatesItself = (option, info) => !!(option && option.webUpload && info && info.transport === 'usb' &&
    ['esp32', 'esp32s3'].includes(option.webUpload.kind));

export default updatesItself;
