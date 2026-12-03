// Why browser upload cannot work on this page: '' (it can), 'insecure' (needs https) or 'browser' (no Web Serial).
export default () => {
    if (typeof navigator === 'undefined' || navigator.serial) return '';
    return typeof window !== 'undefined' && window.isSecureContext === false ? 'insecure' : 'browser';
};
