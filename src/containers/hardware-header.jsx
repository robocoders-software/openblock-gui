import PropTypes from 'prop-types';
import React from 'react';
import bindAll from 'lodash.bindall';

import {connect} from 'react-redux';
import {compose} from 'redux';
import {injectIntl} from 'react-intl';

import VM from 'openblock-vm';
import {TEST_SKETCH, PREBUILT_BLINK, firmwareStatus, adminMode} from 'openblock-vm/src/io/web-uploader';
import webUploadBlocker from '../lib/web-upload-support';

import {setStageSize} from '../reducers/stage-size';
import {STAGE_SIZE_MODES, STAGE_DISPLAY_SIZES} from '../lib/layout-constants';
import {openUploadProgress} from '../reducers/modals';
import {showAlertWithTimeout} from '../reducers/alerts';

import BoardTools from './board-tools.jsx';
import HardwareHeaderComponent from '../components/hardware-header/hardware-header.jsx';

class HardwareHeader extends React.Component {
    constructor (props) {
        super(props);
        bindAll(this, [
            'handleUpload',
            'handleRun',
            'handleStop',
            'handleTest',
            'handleUpdateFirmware',
            'renderHeader'
        ]);
        this.state = {firmwareOutdated: false};
    }

    componentDidMount () {
        this.checkFirmware();
    }

    componentDidUpdate (prevProps) {
        if (prevProps.deviceId !== this.props.deviceId) this.checkFirmware();
    }

    checkFirmware () {
        const option = this.props.vm.getWebUploadOption(this.props.deviceId);
        firmwareStatus(option).then(status => this.setState({firmwareOutdated: status === 'outdated'}));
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

    // Live mode: run the blocks on the connected board ("when Arduino begin" and green flag scripts).
    handleRun () {
        if (this.props.vm.getPeripheralIsConnected(this.props.deviceId)) this.props.vm.greenFlag();
        else this.props.onNoPeripheralIsConnected();
    }
    handleStop () {
        this.props.vm.stopAll();
    }

    // Flash a built-in blink (no compile service) to check the cable and board.
    handleTest () {
        this.props.vm.uploadToPeripheral(this.props.deviceId, TEST_SKETCH);
        this.props.onOpenUploadProgress();
    }

    renderHeader (tools) {
        const {option, isEsp, hasWifiUpload} = tools;
        const canWeb = !!option && typeof navigator !== 'undefined' && !!navigator.serial;
        return (
            <HardwareHeaderComponent
                onOpenFlasher={isEsp ? tools.onOpenFlasher : null}
                firmwareOutdated={this.state.firmwareOutdated}
                onUpdateFirmware={this.handleUpdateFirmware}
                onOpenCompile={option && adminMode() ? tools.onOpenCompile : null}
                webUploadBlocker={option ? webUploadBlocker() : ''}
                onTest={canWeb && PREBUILT_BLINK[option.fqbn] ? this.handleTest : null}
                onOpenWifi={hasWifiUpload ? tools.onOpenWifi : null}
                onUpload={this.handleUpload}
                onRun={this.props.isRealtimeMode ? this.handleRun : null}
                onStop={this.handleStop}
                webUploadReady={!this.props.peripheralName && this.props.vm.canWebUpload(this.props.deviceId)}
                {...this.props}
            />
        );
    }

    render () {
        return (
            <BoardTools
                deviceId={this.props.deviceId}
                vm={this.props.vm}
            >
                {this.renderHeader}
            </BoardTools>
        );
    }
}

HardwareHeader.propTypes = {
    codeEditorValue: PropTypes.string,
    deviceId: PropTypes.string,
    isRealtimeMode: PropTypes.bool,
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
    isRealtimeMode: state.scratchGui.programMode.isRealtimeMode,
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
