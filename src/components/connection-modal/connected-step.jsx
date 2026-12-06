import {FormattedMessage} from 'react-intl';
import PropTypes from 'prop-types';
import React from 'react';
import {firmwareManifest} from 'openblock-vm/src/io/web-uploader';
import {OPCODES, FEATURES} from 'openblock-vm/src/io/live/opcodes';
import {rememberWifiKey} from 'openblock-vm/src/io/websocket-link';
import updatesItself from '../../lib/live-update';

import Box from '../box/box.jsx';
import LaptopIcon from './laptop-icon.jsx';
import styles from './connection-modal.css';
import classNames from 'classnames';

// What the board can do right now, in the student's words, and the one thing to do about it.
// tone: busy (something is happening), ok, act (needs the student), off (no answer).
// cableOnly: on Bluetooth, but the board (Pico W, Pico 2 W, Uno R4 WiFi) only takes a new live program by cable.
const timeFor = via => (via === 'bluetooth' ? 'a few minutes' : 'about a minute');
const installText = (start, doing, via, cableOnly) => (cableOnly ?
    `${start} Plug the board into this laptop with the USB cable to install it. Your blocks stay in the editor.` :
    `${start} ${doing} takes ${timeFor(via)}, and your blocks stay in the editor.`);
const STATES = {
    checking: {tone: 'busy', title: 'Checking your board', text: () => 'This takes a few seconds.'},
    ready: {
        tone: 'ok',
        title: 'Ready to Run',
        text: (via, cableOnly, paired) => `Your blocks run on the board when you press Run.${paired && via === 'usb' ?
            ' This laptop is paired, so it can also connect without the cable.' : ''}`
    },
    notPaired: {
        tone: 'act',
        title: 'This laptop isn\'t paired with the board',
        text: () => 'Connect the board to this laptop with the USB cable once. After that, this laptop can ' +
            'connect without the cable.',
        action: 'cable',
        label: 'Use the cable'
    },
    updating: {
        tone: 'busy',
        title: 'Updating your board',
        text: () => 'Installing the newer live program. Keep the cable plugged in; it takes about a minute.'
    },
    outdated: {
        tone: 'act',
        title: 'Update available',
        text: (via, cableOnly) => installText('A newer live program is ready for this board.', 'Updating', via,
            cableOnly),
        action: 'install',
        label: 'Update the board'
    },
    program: {
        tone: 'act',
        // Also a board whose last install was cut off: it answers nothing either, and the same install fixes it.
        title: 'Your board needs its live program',
        text: (via, cableOnly) => installText('It is running an uploaded program, or an earlier install did not ' +
            'finish.', 'Putting the live program back', via, cableOnly),
        action: 'install',
        label: 'Get ready for Run'
    },
    // Connected, but the live program did not start (another firmware version, no live program, no answer).
    lost: {
        tone: 'off',
        title: 'Run isn\'t available',
        text: (via, cableOnly, paired, reason) => reason,
        action: 'retry',
        label: 'Check again'
    },
    gone: {
        tone: 'off',
        title: 'The board disconnected',
        text: () => 'Connect again to keep going. Your blocks stay in the editor.',
        action: 'cable',
        label: 'Connect again'
    },
    silent: {
        tone: 'off',
        title: 'The board isn\'t answering',
        text: via => (via === 'bluetooth' ?
            'Check that the board is switched on and close to this computer, then check again.' :
            'Check that the board is switched on and the cable is plugged in, then check again.'),
        action: 'retry',
        label: 'Check again'
    }
};
const VIA = {usb: 'By cable', bluetooth: 'Over Bluetooth', wifi: 'Over Wi-Fi'};
const NODE = {ok: '✓', act: '!', off: '?'};

// This laptop's key: on the laptop once the board trusts it, outlined when the board refused it over Bluetooth.
const KeyBadge = ({missing}) => (
    <span
        className={classNames(styles.keyBadge, missing && styles.keyBadgeMissing)}
        role="img"
        aria-label={missing ? 'Not paired' : 'Paired'}
        title={missing ? 'This laptop is not paired with the board' : 'This laptop is paired with the board'}
    >
        <svg
            aria-hidden="true"
            viewBox="2.5 4.5 20 15"
        >
            <circle
                cx="7.5"
                cy="12"
                r="3.5"
            />
            <path d="M11 12h10M17.5 12v3.5M21 12v2.5" />
        </svg>
    </span>
);

KeyBadge.propTypes = {
    missing: PropTypes.bool
};

// Laptop, the link (a cable, or a dashed radio link) in the colour of the board's state, and the board.
const BoardLink = props => (
    <div
        className={classNames(styles.boardLink, styles[`tone-${props.tone}`],
            props.via === 'bluetooth' && styles.wireless)}
    >
        <span className={styles.linkLaptopEnd}>
            <LaptopIcon className={styles.linkLaptop} />
            {props.pairing ? <KeyBadge missing={props.pairing === 'missing'} /> : null}
        </span>
        <div className={styles.linkWire}>
            <span className={styles.linkNode}>{NODE[props.tone] || ''}</span>
            <span className={styles.linkVia}>{VIA[props.via] || ''}</span>
        </div>
        <img
            alt=""
            className={styles.linkBoard}
            src={props.connectionIconURL}
        />
    </div>
);

BoardLink.propTypes = {
    connectionIconURL: PropTypes.string,
    pairing: PropTypes.oneOf(['paired', 'missing']),
    tone: PropTypes.string,
    via: PropTypes.string
};

const ConnectedStepView = props => {
    const state = STATES[props.status] || STATES.checking;
    const action = state.action === 'install' && !props.canInstallFirmware ? null : state.action;
    return (
        <Box className={classNames(styles.body, styles.connectedBody)}>
            <BoardLink
                connectionIconURL={props.connectionIconURL}
                pairing={(props.status === 'notPaired' && 'missing') ||
                    (props.paired && props.status !== 'checking' ? 'paired' : null)}
                tone={props.status ? state.tone : 'off'}
                via={props.via}
            />
            <div
                aria-live="polite"
                className={styles.stateCopy}
                role="status"
            >
                <h3 className={styles.stateTitle}>{props.status ? state.title : 'Connected'}</h3>
                {props.status ? (
                    <p className={styles.stateText}>
                        {state.text(props.via, props.cableOnly, props.paired, props.reason)}
                    </p>
                ) : null}
            </div>
            {props.wifi && props.status === 'ready' ? (
                <details className={styles.wifiMore}>
                    <summary>{'Connect over Wi-Fi instead'}</summary>
                    <div className={styles.wifiForm}>
                        <div>{props.wifi.message}</div>
                        <input
                            aria-label="Wi-Fi name"
                            disabled={props.wifi.busy}
                            placeholder="Wi-Fi name"
                            value={props.wifi.ssid}
                            onChange={props.onWifiSsid}
                        />
                        <input
                            aria-label="Wi-Fi password"
                            disabled={props.wifi.busy}
                            placeholder="Password"
                            type="password"
                            value={props.wifi.pass}
                            onChange={props.onWifiPass}
                        />
                        <button
                            className={styles.ghostButton}
                            disabled={props.wifi.busy || !props.wifi.ssid}
                            onClick={props.onWifiJoin}
                        >
                            {props.wifi.busy ? 'Joining...' : 'Join Wi-Fi'}
                        </button>
                    </div>
                </details>
            ) : null}
            <div className={styles.stateActions}>
                {props.status === 'notPaired' || props.status === 'gone' ? null : ( // the link is already closed
                    <button
                        className={styles.quietButton}
                        onClick={props.onDisconnect}
                    >
                        <FormattedMessage
                            defaultMessage="Disconnect"
                            description="Button to disconnect the device"
                            id="gui.connection.disconnect"
                        />
                    </button>
                )}
                <div className={styles.stateButtons}>
                    <button
                        className={action ? styles.ghostButton : styles.connectionButton}
                        onClick={props.onCancel}
                    >
                        <FormattedMessage
                            defaultMessage="Go to Editor"
                            description="Button to return to the editor"
                            id="gui.connection.go-to-editor"
                        />
                    </button>
                    {action ? (
                        <button
                            className={styles.connectionButton}
                            onClick={{retry: props.onRetry, cable: props.onScanning}[action] ||
                                props.onInstallFirmware}
                        >
                            {state.label}
                        </button>
                    ) : null}
                </div>
            </div>
        </Box>
    );
};

ConnectedStepView.propTypes = {
    canInstallFirmware: PropTypes.bool,
    connectionIconURL: PropTypes.string.isRequired,
    onCancel: PropTypes.func,
    onDisconnect: PropTypes.func,
    onInstallFirmware: PropTypes.func,
    onRetry: PropTypes.func,
    onWifiJoin: PropTypes.func,
    onWifiPass: PropTypes.func,
    onWifiSsid: PropTypes.func,
    status: PropTypes.string,
    via: PropTypes.string,
    cableOnly: PropTypes.bool,
    paired: PropTypes.bool,
    reason: PropTypes.string,
    onScanning: PropTypes.func,
    wifi: PropTypes.shape({
        busy: PropTypes.bool,
        message: PropTypes.string,
        pass: PropTypes.string,
        ssid: PropTypes.string
    })
};

// The IP address (4 bytes after a joined flag) as text.
const ipText = reply => (reply && reply[0] ? `${reply[1]}.${reply[2]}.${reply[3]}.${reply[4]}` : '');
const WIFI_HINT = 'Use the Wi-Fi board tile to connect without a cable.';

// Asks the board whether it can Run (the live handshake) and says so in one line: ready, being updated, or running
// an uploaded program (then one button puts the live program back). Nothing to press when it is ready.
class ConnectedStep extends React.Component {
    constructor (props) {
        super(props);
        this.state = {
            status: 'checking',
            paired: false,
            wifiCapable: false,
            ssid: '',
            pass: '',
            busy: false,
            wifiMessage: ''
        };
        this.refresh = this.refresh.bind(this);
        this.handleNoLive = this.handleNoLive.bind(this);
        this.handleCheck = this.handleCheck.bind(this);
        this.handleWifiJoin = this.handleWifiJoin.bind(this);
        this.handleWifiSsid = e => this.setState({ssid: e.target.value});
        this.handleWifiPass = e => this.setState({pass: e.target.value});
    }
    componentDidMount () {
        this.props.vm.on('PERIPHERAL_REALTIME_CONNECT_SUCCESS', this.refresh);
        this.props.vm.runtime.on('PERIPHERAL_LIVE_UNAVAILABLE', this.handleNoLive); // raised by the runtime only
        this.handleCheck();
    }
    componentWillUnmount () {
        this.props.vm.removeListener('PERIPHERAL_REALTIME_CONNECT_SUCCESS', this.refresh);
        this.props.vm.runtime.removeListener('PERIPHERAL_LIVE_UNAVAILABLE', this.handleNoLive);
        this._gone = true;
    }
    // Resolves at once when the board already answered; otherwise asks it (a few seconds, 15 at most).
    handleCheck () {
        const {vm, deviceId} = this.props;
        const info = vm.getPeripheralInfo(deviceId);
        const option = vm.getWebUploadOption(deviceId);
        const kind = option && option.webUpload ? option.webUpload.kind : '';
        this.setState({
            status: 'checking',
            via: info ? info.transport : '',
            // Only the ESP32 boards take a new live program over Bluetooth.
            cableOnly: !!info && info.transport === 'bluetooth' && !['esp32', 'esp32s3'].includes(kind)
        });
        vm.runtime.startLive(deviceId).then(this.refresh, e => {
            if (this._gone) return;
            if (e.code === 'NO_LIVE') this.setState({status: 'program'});
            else if (e.code === 'NOT_PAIRED') this.setState({status: 'notPaired', paired: false});
            else if (e.code === 'TIMEOUT') this.setState({status: 'silent'});
            else {
                const status = vm.getPeripheralIsConnected(deviceId) ? 'lost' : 'gone';
                this.setState({status, reason: e.message});
            }
        });
    }
    refresh () {
        const {vm, deviceId} = this.props;
        const info = vm.getPeripheralInfo(deviceId);
        if (!info || !info.firmware) return;
        this.setState({via: info.transport, paired: !!info.paired});
        const option = vm.getWebUploadOption(deviceId);
        const wifiCapable = !!(info.firmware.features & FEATURES.WIFI) && info.transport !== 'wifi';
        this.setState({wifiCapable});
        if (wifiCapable) this.askWifiStatus();
        const manifest = option && option.firmware ? firmwareManifest(option.firmware) : Promise.resolve(null);
        manifest.then(m => {
            if (this._gone) return;
            if (!m || !(m.build > info.firmware.build)) this.setState({status: 'ready'});
            else this.setState({status: updatesItself(option, info) ? 'updating' : 'outdated'});
        });
    }
    handleNoLive (data) {
        if (!this._gone && (!data || data.deviceId === this.props.deviceId)) this.setState({status: 'program'});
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
                status={this.state.status}
                via={this.state.via}
                cableOnly={this.state.cableOnly}
                paired={this.state.paired}
                reason={this.state.reason}
                onRetry={this.handleCheck}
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
        getPeripheralIsConnected: PropTypes.func,
        sendPeripheralCommand: PropTypes.func,
        getWebUploadOption: PropTypes.func,
        on: PropTypes.func,
        removeListener: PropTypes.func,
        runtime: PropTypes.shape({on: PropTypes.func, removeListener: PropTypes.func, startLive: PropTypes.func})
    })
};

export default ConnectedStep;
