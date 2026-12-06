import PropTypes from 'prop-types';
import React from 'react';
import bindAll from 'lodash.bindall';

import {connect} from 'react-redux';
import {compose} from 'redux';
import {injectIntl} from 'react-intl';

import VM from 'openblock-vm';
import {firmwareStatus, firmwareManifest} from 'openblock-vm/src/io/web-uploader';
import webUploadBlocker from '../lib/web-upload-support';
import updatesItself from '../lib/live-update';

import {setStageSize} from '../reducers/stage-size';
import {STAGE_SIZE_MODES, STAGE_DISPLAY_SIZES} from '../lib/layout-constants';
import {openUploadProgress} from '../reducers/modals';
import {showAlertWithTimeout} from '../reducers/alerts';

import HardwareHeaderComponent from '../components/hardware-header/hardware-header.jsx';

class HardwareHeader extends React.Component {
    constructor (props) {
        super(props);
        bindAll(this, [
            'handleUpload',
            'handleRun',
            'handleStop',
            'handleUploadDone',
            'handleUpdateFirmware',
            'handleLiveReady'
        ]);
        this.state = {firmwareOutdated: false, runBusy: false};
    }

    componentDidMount () {
        this.checkFirmware();
        this.props.vm.on('PERIPHERAL_UPLOAD_SUCCESS', this.handleUploadDone);
        this.props.vm.on('PERIPHERAL_UPLOAD_ERROR', this.handleUploadDone);
        this.props.vm.on('PERIPHERAL_REALTIME_CONNECT_SUCCESS', this.handleLiveReady);
    }

    componentDidUpdate (prevProps) {
        if (prevProps.deviceId !== this.props.deviceId) this.checkFirmware();
    }

    componentWillUnmount () {
        this.props.vm.removeListener('PERIPHERAL_UPLOAD_SUCCESS', this.handleUploadDone);
        this.props.vm.removeListener('PERIPHERAL_UPLOAD_ERROR', this.handleUploadDone);
        this.props.vm.removeListener('PERIPHERAL_REALTIME_CONNECT_SUCCESS', this.handleLiveReady);
    }

    // After Run put the live program back on the board, run the blocks (the board restarts first).
    handleUploadDone (aborted) {
        this.checkFirmware();
        const runNext = this._runAfterInstall && aborted === false;
        this._runAfterInstall = false;
        if (runNext) window.setTimeout(this.handleRun, 2000);
    }


    checkFirmware () {
        const option = this.props.vm.getWebUploadOption(this.props.deviceId);
        firmwareStatus(option).then(status => this.setState({firmwareOutdated: status === 'outdated'}));
    }

    // The board answered: compare its live firmware build with the one this app ships. An ESP32 on the cable gets
    // the new one right away (no popup needed, about a minute): older builds lack Bluetooth pairing and still
    // advertise the old name. Other boards show the "Update firmware" chip. Tried once per board and session.
    handleLiveReady () {
        const {vm, deviceId} = this.props;
        const info = vm.getPeripheralInfo(deviceId);
        const option = vm.getWebUploadOption(deviceId);
        if (!info || !info.firmware || !option || !option.firmware) return;
        firmwareManifest(option.firmware).then(manifest => {
            if (!manifest || !(manifest.build > info.firmware.build) || deviceId !== this.props.deviceId) return;
            this.setState({firmwareOutdated: true});
            const key = `${deviceId}:${info.firmware.build}`;
            if (!updatesItself(option, info) || (this._autoUpdated || {})[key]) return;
            this._autoUpdated = Object.assign({}, this._autoUpdated, {[key]: true});
            this.handleUpdateFirmware();
        });
    }

    handleUpdateFirmware () {
        this.props.vm.uploadFirmwareToPeripheral(this.props.deviceId);
        this.props.onOpenUploadProgress();
    }

    handleUpload () {
        if (this.props.peripheralName || this.props.vm.canWebUpload(this.props.deviceId)) {
            const blocklyBlockCanvas = document.querySelector('.blocklyWorkspace .blocklyBlockCanvas');
            if (blocklyBlockCanvas.childNodes.length === 0) {
                this.props.onWorkspaceIsEmpty();
            } else {
                this.props.vm.uploadToPeripheral(this.props.deviceId, this.props.codeEditorValue);
                this.props.onOpenUploadProgress();
            }
        } else if (webUploadBlocker()) {
            this.props.onWebSerialUnsupported();
        } else {
            this.props.onNoPeripheralIsConnected();
        }
    }

    // Run the blocks live on the connected board ("when Arduino begin" and green flag scripts). A board that runs an
    // uploaded program gets the live program put back first (after asking: it replaces that program), then runs.
    handleRun () {
        const {vm, deviceId} = this.props;
        if (!vm.getPeripheralIsConnected(deviceId)) {
            this.props.onNoPeripheralIsConnected();
            return;
        }
        this.setState({runBusy: true});
        vm.runtime.startLive(deviceId)
            .then(() => {
                this.setState({runBusy: false});
                vm.greenFlag();
            }, e => {
                this.setState({runBusy: false});
                // 'LOST': the app already showed why (not paired, connection gone). 'TIMEOUT': say so.
                if (e.code === 'TIMEOUT') window.alert(e.message); // eslint-disable-line no-alert
                if (e.code !== 'NO_LIVE') return;
                // Over USB the board runs an uploaded program: put the live program back, then run.
                // eslint-disable-next-line no-alert
                if (!window.confirm('To use Run, your board needs its live program back. This replaces the ' +
                    'program you uploaded and takes about a minute (a few minutes without the cable). ' +
                    'Continue?')) return;
                this._runAfterInstall = true;
                this.handleUpdateFirmware();
            });
    }
    handleStop () {
        this.props.vm.stopAll();
    }

    render () {
        const option = this.props.vm.getWebUploadOption(this.props.deviceId);
        return (
            <HardwareHeaderComponent
                firmwareOutdated={this.state.firmwareOutdated}
                onUpdateFirmware={this.handleUpdateFirmware}
                webUploadBlocker={option ? webUploadBlocker() : ''}
                onUpload={this.handleUpload}
                onRun={this.handleRun}
                onStop={this.handleStop}
                runBusy={this.state.runBusy}
                webUploadReady={!this.props.peripheralName && this.props.vm.canWebUpload(this.props.deviceId)}
                {...this.props}
            />
        );
    }
}

HardwareHeader.propTypes = {
    codeEditorValue: PropTypes.string,
    deviceId: PropTypes.string,
    onNoPeripheralIsConnected: PropTypes.func.isRequired,
    onWebSerialUnsupported: PropTypes.func.isRequired,
    onOpenUploadProgress: PropTypes.func,
    onWorkspaceIsEmpty: PropTypes.func.isRequired,
    peripheralName: PropTypes.string,
    stageSize: PropTypes.oneOf(Object.keys(STAGE_DISPLAY_SIZES)).isRequired,
    vm: PropTypes.instanceOf(VM).isRequired
};

const mapStateToProps = state => ({
    codeEditorValue: state.scratchGui.code.codeEditorValue,
    deviceId: state.scratchGui.device.deviceId,
    peripheralName: state.scratchGui.connectionModal.peripheralName
});

const mapDispatchToProps = dispatch => ({
    onNoPeripheralIsConnected: () => showAlertWithTimeout(dispatch, 'connectAPeripheralFirst'),
    onWebSerialUnsupported: () => showAlertWithTimeout(dispatch, 'webSerialUnsupported'),
    onSetStageLarge: () => dispatch(setStageSize(STAGE_SIZE_MODES.large)),
    onSetStageSmall: () => dispatch(setStageSize(STAGE_SIZE_MODES.small)),
    onSetStageHide: () => dispatch(setStageSize(STAGE_SIZE_MODES.hide)),
    onOpenUploadProgress: () => dispatch(openUploadProgress()),
    onWorkspaceIsEmpty: () => showAlertWithTimeout(dispatch, 'workspaceIsEmpty')
});

export default compose(
    injectIntl,
    connect(
        mapStateToProps,
        mapDispatchToProps
    )
)(HardwareHeader);
