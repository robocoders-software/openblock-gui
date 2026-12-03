import PropTypes from 'prop-types';
import React from 'react';
import bindAll from 'lodash.bindall';
import {connect} from 'react-redux';

import VM from 'openblock-vm';
import webUploadBlocker from '../lib/web-upload-support';

import SetupWizardComponent from '../components/setup-wizard/setup-wizard.jsx';
import {closeSetupWizard, openConnectionModal, openUploadProgress} from '../reducers/modals';
import {setSetupWizardStep, setupWizardInstalling, stopSetupWizard} from '../reducers/setup-wizard';

const NO_BROWSER_INSTALL = 'This browser cannot install the program directly. Use Chrome or Edge.';

// Steps of the first-run flow. Boards that can connect without the cable have a step to unplug it.
const stepsFor = hasPowerStep => (hasPowerStep ? ['plug', 'install', 'power', 'connect'] :
    ['plug', 'install', 'connect']);

class SetupWizard extends React.Component {
    constructor (props) {
        super(props);
        bindAll(this, ['handleBack', 'handleNext', 'handleInstall', 'handleConnect', 'handleClose']);
    }
    handleBack () {
        const steps = stepsFor(this.props.hasPowerStep);
        this.props.onStep(steps[Math.max(0, steps.indexOf(this.props.step) - 1)]);
    }
    handleNext () {
        const steps = stepsFor(this.props.hasPowerStep);
        this.props.onStep(steps[Math.min(steps.length - 1, steps.indexOf(this.props.step) + 1)]);
    }
    // The upload progress dialog takes over; when it ends cleanly it brings the wizard back (see UploadProgress).
    handleInstall () {
        this.props.onInstalling();
        this.props.vm.uploadFirmwareToPeripheral(this.props.deviceId);
        this.props.onClose(false);
        this.props.onOpenUploadProgress();
    }
    handleConnect () {
        this.props.onClose(true);
        this.props.onOpenConnectionModal();
    }
    handleClose () {
        this.props.onClose(true);
    }
    render () {
        const option = this.props.vm.getWebUploadOption(this.props.deviceId);
        const device = this.props.deviceData.find(d => d.deviceId === this.props.deviceId);
        let wireless = '';
        if (option && option.liveBle) wireless = 'ble';
        if (option && option.liveWifi) wireless = 'wifi';
        return (
            <SetupWizardComponent
                blocker={webUploadBlocker() ? NO_BROWSER_INSTALL : ''}
                boardIcon={device && device.connectionSmallIconURL}
                boardName={device ? device.name : 'board'}
                step={this.props.step}
                steps={stepsFor(this.props.hasPowerStep)}
                wireless={wireless}
                onBack={this.handleBack}
                onClose={this.handleClose}
                onConnect={this.handleConnect}
                onInstall={this.handleInstall}
                onNext={this.handleNext}
            />
        );
    }
}

SetupWizard.propTypes = {
    deviceData: PropTypes.arrayOf(PropTypes.shape({
        connectionSmallIconURL: PropTypes.string,
        deviceId: PropTypes.string,
        name: PropTypes.node
    })).isRequired,
    deviceId: PropTypes.string.isRequired,
    hasPowerStep: PropTypes.bool,
    onClose: PropTypes.func.isRequired,
    onInstalling: PropTypes.func.isRequired,
    onOpenConnectionModal: PropTypes.func.isRequired,
    onOpenUploadProgress: PropTypes.func.isRequired,
    onStep: PropTypes.func.isRequired,
    step: PropTypes.string.isRequired,
    vm: PropTypes.instanceOf(VM).isRequired
};

const mapStateToProps = state => ({
    deviceData: state.scratchGui.deviceData.deviceData,
    deviceId: state.scratchGui.device.deviceId,
    hasPowerStep: state.scratchGui.setupWizard.hasPowerStep,
    step: state.scratchGui.setupWizard.step
});

const mapDispatchToProps = dispatch => ({
    // finished: false while the firmware installs (the wizard comes back afterwards), true to leave the flow.
    onClose: finished => {
        dispatch(closeSetupWizard());
        if (finished) dispatch(stopSetupWizard());
    },
    onInstalling: () => dispatch(setupWizardInstalling()),
    onOpenConnectionModal: () => dispatch(openConnectionModal()),
    onOpenUploadProgress: () => dispatch(openUploadProgress()),
    onStep: step => dispatch(setSetupWizardStep(step))
});

export default connect(
    mapStateToProps,
    mapDispatchToProps
)(SetupWizard);
