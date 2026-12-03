import PropTypes from 'prop-types';
import React from 'react';
import bindAll from 'lodash.bindall';

import VM from 'openblock-vm';

import CompileSettings from './compile-settings.jsx';
import EspFlasher from './esp-flasher.jsx';
import WifiSettings from './wifi-settings.jsx';

/**
 * The dialogs of the board tools (firmware flasher, Wi-Fi and Bluetooth upload, compile settings) and the state that
 * opens them. The hardware header and the Board menu both show them: this is the one place that knows how.
 * `children` is called with {option, isEsp, hasWifiUpload, onOpenFlasher, onOpenWifi, onOpenCompile} and renders
 * whatever opens the tools.
 */
class BoardTools extends React.Component {
    constructor (props) {
        super(props);
        bindAll(this, ['handleOpenFlasher', 'handleCloseFlasher', 'handleOpenWifi', 'handleCloseWifi',
            'handleOpenCompile', 'handleCloseCompile']);
        this.state = {flasherOpen: false, flasherPort: null, wifiOpen: false, compileOpen: false};
    }
    // The live connection holds the port open: it is released while the flasher runs and reopened after.
    async handleOpenFlasher () {
        const {port, resume} = await this.props.vm.pausePeripheralLink(this.props.deviceId);
        this._resumeLink = resume;
        this.setState({flasherOpen: true, flasherPort: port});
    }
    handleCloseFlasher () {
        this.setState({flasherOpen: false, flasherPort: null});
        if (this._resumeLink) this._resumeLink();
        this._resumeLink = null;
    }
    handleOpenWifi () {
        this.setState({wifiOpen: true});
    }
    handleCloseWifi () {
        this.setState({wifiOpen: false});
    }
    handleOpenCompile () {
        this.setState({compileOpen: true});
    }
    handleCloseCompile () {
        this.setState({compileOpen: false});
    }
    render () {
        const {vm, deviceId} = this.props;
        const option = deviceId ? vm.getWebUploadOption(deviceId) : null;
        const serial = typeof navigator !== 'undefined' && !!navigator.serial;
        const isEsp = !!option && option.webUpload.kind.indexOf('esp') === 0 && serial;
        // Wi-Fi updates for the ESP32 family and the ESP8266; Bluetooth updates only for the ESP32 family.
        const hasWifiUpload = isEsp && ['esp32', 'esp32s3', 'esp8266'].indexOf(option.webUpload.kind) !== -1;
        return (
            <React.Fragment>
                {this.state.compileOpen ? <CompileSettings onClose={this.handleCloseCompile} /> : null}
                {this.state.wifiOpen && hasWifiUpload ? (
                    <WifiSettings
                        ble={option.webUpload.kind !== 'esp8266'}
                        onClose={this.handleCloseWifi}
                    />
                ) : null}
                {this.state.flasherOpen && isEsp ? (
                    <EspFlasher
                        option={option}
                        port={this.state.flasherPort}
                        onClose={this.handleCloseFlasher}
                    />
                ) : null}
                {this.props.children({
                    option,
                    isEsp,
                    hasWifiUpload,
                    onOpenFlasher: this.handleOpenFlasher,
                    onOpenWifi: this.handleOpenWifi,
                    onOpenCompile: this.handleOpenCompile
                })}
            </React.Fragment>
        );
    }
}

BoardTools.propTypes = {
    children: PropTypes.func.isRequired,
    deviceId: PropTypes.string,
    vm: PropTypes.instanceOf(VM).isRequired
};

export default BoardTools;
