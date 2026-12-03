import {inDesktopApp} from 'openblock-vm/src/io/serial-fallback';

// Why browser upload cannot work on this page: '' (it can, or the desktop app uploads through its Link app),
// 'insecure' (needs https) or 'browser' (no Web Serial).
export default () => {
    if (typeof navigator === 'undefined' || navigator.serial || inDesktopApp) return '';
    return typeof window !== 'undefined' && window.isSecureContext === false ? 'insecure' : 'browser';
};
