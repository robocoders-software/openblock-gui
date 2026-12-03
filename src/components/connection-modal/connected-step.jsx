import {FormattedMessage} from 'react-intl';
import PropTypes from 'prop-types';
import React from 'react';
import {firmwareManifest} from 'openblock-vm/src/io/web-uploader';
import {OPCODES, FEATURES} from 'openblock-vm/src/io/live/opcodes';
import {rememberWifiKey} from 'openblock-vm/src/io/websocket-link';

import Box from '../box/box.jsx';
import Dots from './dots.jsx';
import bluetoothIcon from './icons/bluetooth-white.svg';
import usbIcon from './icons/usb-white.svg';
import styles from './connection-modal.css';
import classNames from 'classnames';

const ConnectedStepView = props => (
    <Box className={styles.body}>
        <Box className={styles.activityArea}>
            <Box className={styles.centeredRow}>
                <div className={styles.peripheralActivity}>
                    <img
                        className={styles.peripheralActivityIcon}
                        src={props.connectionIconURL}
                    />
                    {props.isSerialport ? (
                        <img
                            className={styles.bluetoothConnectingIcon}
                            src={usbIcon}
                        />) :
                        (
                            <img
                                className={styles.bluetoothConnectingIcon}
                                src={bluetoothIcon}
                            />)}
                </div>
            </Box>
        </Box>
        <Box className={styles.bottomArea}>
            <Box className={classNames(styles.bottomAreaItem, styles.instructions)}>
                <FormattedMessage
                    defaultMessage="Connected"
                    description="Message indicating that a device was connected"
                    id="gui.connection.connected"
                />
                {props.detail ? (
                    <div style={{fontSize: '0.75rem', fontWeight: 400, marginTop: 4, opacity: 0.85}}>
                        {props.detail}
                    </div>
                ) : null}
                {props.wifi ? (
                    <div style={{fontSize: '0.75rem', fontWeight: 400, marginTop: 8}}>
                        <div style={{marginBottom: 4}}>{props.wifi.message}</div>
                        <input
                            disabled={props.wifi.busy}
                            placeholder="Wi-Fi name"
                            style={{marginRight: 4, width: '7rem'}}
                            value={props.wifi.ssid}
                            onChange={props.onWifiSsid}
                        />
                        <input
                            disabled={props.wifi.busy}
                            placeholder="Password"
                            style={{marginRight: 4, width: '7rem'}}
                            type="password"
                            value={props.wifi.pass}
                            onChange={props.onWifiPass}
                        />
                        <button
                            disabled={props.wifi.busy || !props.wifi.ssid}
                            onClick={props.onWifiJoin}
                        >
                            {props.wifi.busy ? 'Joining...' : 'Join Wi-Fi'}
                        </button>
                    </div>
                ) : null}
            </Box>
            <Dots
                success
                className={styles.bottomAreaItem}
                total={3}
            />
            <div className={classNames(styles.bottomAreaItem, styles.cornerButtons)}>
                {props.updateAvailable ? (
                    <button
                        className={styles.connectionButton}
                        onClick={props.onInstallFirmware}
                    >
                        {'Update firmware'}
                    </button>
                ) : null}
                <button
                    className={classNames(styles.redButton, styles.connectionButton)}
                    onClick={props.onDisconnect}
                >
                    <FormattedMessage
                        defaultMessage="Disconnect"
                        description="Button to disconnect the device"
                        id="gui.connection.disconnect"
                    />
                </button>
                <button
                    className={styles.connectionButton}
                    onClick={props.onCancel}
                >
                    <FormattedMessage
                        defaultMessage="Go to Editor"
                        description="Button to return to the editor"
                        id="gui.connection.go-to-editor"
                    />
                </button>
            </div>
        </Box>
    </Box>
);

ConnectedStepView.propTypes = {
    onWifiJoin: PropTypes.func,
    onWifiPass: PropTypes.func,
    onWifiSsid: PropTypes.func,
    wifi: PropTypes.shape({
        busy: PropTypes.bool,
        message: PropTypes.string,
        pass: PropTypes.string,
        ssid: PropTypes.string
    }),
    connectionIconURL: PropTypes.string.isRequired,
    detail: PropTypes.string,
    onInstallFirmware: PropTypes.func,
    updateAvailable: PropTypes.bool,
    isSerialport: PropTypes.bool,
    onCancel: PropTypes.func,
    onDisconnect: PropTypes.func
};

// The IP address (4 bytes after a joined flag) as text.
const ipText = reply => (reply && reply[0] ? `${reply[1]}.${reply[2]}.${reply[3]}.${reply[4]}` : '');
const WIFI_HINT = 'Use the Wi-Fi board tile to connect without a cable.';

// Says how the board is connected and which live firmware it runs, from its own handshake, and offers an update
// when the bundled firmware is newer.
class ConnectedStep extends React.Component {
    constructor (props) {
        super(props);
        this.state = {
            detail: '',
            updateAvailable: false,
            wifiCapable: false,
            ssid: '',
            pass: '',
            busy: false,
            wifiMessage: ''
        };
        this.refresh = this.refresh.bind(this);
        this.handleWifiJoin = this.handleWifiJoin.bind(this);
        this.handleWifiSsid = e => this.setState({ssid: e.target.value});
        this.handleWifiPass = e => this.setState({pass: e.target.value});
    }
    componentDidMount () {
        this._timer = window.setTimeout(() => this.refresh(), 300);
        this.props.vm.on('PERIPHERAL_REALTIME_CONNECT_SUCCESS', this.refresh);
    }
    componentWillUnmount () {
        window.clearTimeout(this._timer);
        this.props.vm.removeListener('PERIPHERAL_REALTIME_CONNECT_SUCCESS', this.refresh);
        this._gone = true;
    }
    refresh () {
        const {vm, deviceId} = this.props;
        const info = vm.getPeripheralInfo(deviceId);
        if (!info || !info.firmware) return;
        const option = vm.getWebUploadOption(deviceId);
        const how = {bluetooth: 'Bluetooth', wifi: 'Wi-Fi'}[info.transport] || 'USB cable';
        const build = info.firmware.build;
        const base = `${how}. Live firmware build ${build}`;
        const wifiCapable = !!(info.firmware.features & FEATURES.WIFI) && info.transport !== 'wifi';
        this.setState({wifiCapable});
        if (wifiCapable) this.askWifiStatus();
        this.setState({detail: `${base}.`, updateAvailable: false});
        if (!option || !option.firmware) return;
        firmwareManifest(option.firmware).then(manifest => {
            if (this._gone || !manifest) return;
            const newer = manifest.build > build;
            this.setState({
                detail: newer ? `${base}. Build ${manifest.build} is available.` : `${base}, up to date.`,
                updateAvailable: newer
            });
        });
    }
    askWifiStatus () {
        this.props.vm.sendPeripheralCommand(this.props.deviceId, OPCODES.WIFI_STATUS, [], {timeout: 3000}).then(r => {
            const ip = ipText(r);
            if (!this._gone) {
                this.setState({wifiMessage: ip ? `On Wi-Fi at ${ip}. ${WIFI_HINT}` :
                    'Not on Wi-Fi yet. Join a network to connect without a cable.'});
            }
        });
    }
    handleWifiJoin () {
        const text = value => {
            const bytes = Array.from(unescape(encodeURIComponent(value)), c => c.charCodeAt(0)).slice(0, 62);
            return [bytes.length, ...bytes];
        };
        // The key the board asks every Wi-Fi client for; kept here, and shown so another computer can be given it.
        const key = Array.from(window.crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0'))
            .join('');
        this.setState({busy: true, wifiMessage: 'Joining the network...'});
        this.props.vm.sendPeripheralCommand(this.props.deviceId, OPCODES.WIFI_SET,
            [...text(this.state.ssid), ...text(this.state.pass), ...text(key)], {timeout: 15000}).then(r => {
            if (this._gone) return;
            const ip = ipText(r);
            if (ip) rememberWifiKey(ip, key);
            this.setState({
                busy: false,
                wifiMessage: ip ? `On Wi-Fi at ${ip}. Key ${key}. ${WIFI_HINT}` :
                    'Could not join. Check the name and password (2.4 GHz networks only).'
            });
        });
    }
    render () {
        return (
            <ConnectedStepView
                {...this.props}
                detail={this.state.detail}
                updateAvailable={this.state.updateAvailable && !!this.props.canInstallFirmware}
                wifi={this.state.wifiCapable ? {
                    busy: this.state.busy,
                    message: this.state.wifiMessage,
                    pass: this.state.pass,
                    ssid: this.state.ssid
                } : null}
                onWifiJoin={this.handleWifiJoin}
                onWifiPass={this.handleWifiPass}
                onWifiSsid={this.handleWifiSsid}
            />
        );
    }
}

ConnectedStep.propTypes = {
    canInstallFirmware: PropTypes.bool,
    deviceId: PropTypes.string,
    vm: PropTypes.shape({
        getPeripheralInfo: PropTypes.func,
        sendPeripheralCommand: PropTypes.func,
        getWebUploadOption: PropTypes.func,
        on: PropTypes.func,
        removeListener: PropTypes.func
    })
};

export default ConnectedStep;
