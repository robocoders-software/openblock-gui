// State of the first-run setup wizard (plug in, install, unplug, connect). The wizard closes while the firmware is
// installed (the upload progress dialog takes over), so its place is kept here.
const START = 'scratch-gui/setup-wizard/start';
const SET_STEP = 'scratch-gui/setup-wizard/setStep';
const INSTALLED = 'scratch-gui/setup-wizard/installed';
const STOP = 'scratch-gui/setup-wizard/stop';
const INSTALLING = 'scratch-gui/setup-wizard/installing';
const INSTALL_ENDED = 'scratch-gui/setup-wizard/installEnded';

const initialState = {
    active: false, // true from the first step until the wizard is finished or closed
    installing: false, // true only while an install started by the wizard runs (so no other upload is taken for it)
    step: 'plug', // 'plug' | 'install' | 'power' | 'connect'
    hasPowerStep: false // boards that can connect without the cable (Bluetooth, Wi-Fi) have an "unplug" step
};

const reducer = function (state, action) {
    if (typeof state === 'undefined') state = initialState;
    switch (action.type) {
    case START:
        return {active: true, installing: false, step: 'plug', hasPowerStep: action.hasPowerStep};
    case SET_STEP:
        return Object.assign({}, state, {step: action.step});
    case INSTALLED:
        return Object.assign({}, state, {installing: false, step: state.hasPowerStep ? 'power' : 'connect'});
    case INSTALLING:
        return Object.assign({}, state, {installing: true});
    case INSTALL_ENDED:
        return Object.assign({}, state, {installing: false});
    case STOP:
        return initialState;
    default:
        return state;
    }
};

const startSetupWizard = hasPowerStep => ({type: START, hasPowerStep: !!hasPowerStep});
const setSetupWizardStep = step => ({type: SET_STEP, step});
const setupWizardInstalled = () => ({type: INSTALLED});
const stopSetupWizard = () => ({type: STOP});
const setupWizardInstalling = () => ({type: INSTALLING});
const setupWizardInstallEnded = () => ({type: INSTALL_ENDED});

export {
    reducer as default,
    initialState as setupWizardInitialState,
    startSetupWizard,
    setSetupWizardStep,
    setupWizardInstalled,
    stopSetupWizard,
    setupWizardInstalling,
    setupWizardInstallEnded
};
