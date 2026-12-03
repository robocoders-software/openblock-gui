import PropTypes from 'prop-types';
import React from 'react';
import bindAll from 'lodash.bindall';

import {getWifiSettings, setWifiSettings} from 'openblock-vm/src/io/web-uploader';

import Box from '../components/box/box.jsx';
import Modal from './modal.jsx';
import styles from '../components/hardware-dialog/hardware-dialog.css';

const MODES = [
    ['usb', 'USB cable'],
    ['wifi', 'Wi-Fi'],
    ['ble', 'Bluetooth']
];

// Cable-free uploads: a board that already runs the update service takes new programs over Wi-Fi or Bluetooth.
class WifiSettings extends React.Component {
    constructor (props) {
        super(props);
        bindAll(this, ['handleChange', 'handleSave']);
        this.state = getWifiSettings();
    }
    handleChange (e) {
        this.setState({[e.target.name]: e.target.value});
    }
    handleSave () {
        setWifiSettings({
            mode: this.state.mode,
            embed: this.state.embed,
            ssid: this.state.ssid.trim(),
            pass: this.state.pass,
            key: this.state.key,
            ip: this.state.ip.trim()
        });
        this.props.onClose();
    }
    render () {
        const {mode, embed, ssid, pass, key, ip} = this.state;
        const {ble} = this.props;
        return (
            <Modal
                className={styles.modalContent}
                contentLabel="Wi-Fi and Bluetooth upload"
                id="wifiSettingsModal"
                onRequestClose={this.props.onClose}
            >
                <Box className={styles.body}>
                    <div className={styles.group}>
                        <div className={styles.groupTitle}>{'Upload with'}</div>
                        <div
                            className={styles.segment}
                            role="radiogroup"
                        >
                            {MODES.filter(([id]) => ble || id !== 'ble').map(([id, label]) => (
                                <label
                                    className={styles.segmentItem}
                                    key={id}
                                >
                                    <input
                                        checked={mode === id}
                                        name="mode"
                                        onChange={this.handleChange}
                                        type="radio"
                                        value={id}
                                    />
                                    <span className={styles.segmentLabel}>{label}</span>
                                </label>
                            ))}
                        </div>
                        <div className={styles.help}>
                            {'Wireless upload works after the board has run one program with the update service ' +
                                'built in. Set that up below, upload once over USB, then switch to Wi-Fi or Bluetooth.'}
                        </div>
                    </div>
                    <div className={styles.group}>
                        <label
                            className={styles.groupTitle}
                            htmlFor="wifi-embed"
                        >{'Build the update service into my programs'}</label>
                        <select
                            className={styles.field}
                            disabled={mode !== 'usb'}
                            id="wifi-embed"
                            name="embed"
                            onChange={this.handleChange}
                            value={mode === 'usb' ? embed : mode}
                        >
                            <option value="none">{'No, USB only'}</option>
                            <option value="wifi">{'Wi-Fi update'}</option>
                            {ble ? <option value="ble">{'Bluetooth update'}</option> : null}
                        </select>
                        <div className={styles.help}>
                            {'Wi-Fi and Bluetooth updates cannot be in the same program.'}
                        </div>
                    </div>
                    <div className={styles.group}>
                        <div className={styles.groupTitle}>{'Wi-Fi network (2.4 GHz)'}</div>
                        <div className={styles.row}>
                            <input
                                aria-label="Wi-Fi name"
                                className={styles.field}
                                name="ssid"
                                onChange={this.handleChange}
                                placeholder="Wi-Fi name"
                                value={ssid}
                            />
                            <input
                                aria-label="Wi-Fi password"
                                className={styles.field}
                                name="pass"
                                onChange={this.handleChange}
                                placeholder="Wi-Fi password"
                                type="password"
                                value={pass}
                            />
                        </div>
                        <div className={styles.help}>
                            {'Saved in this browser and built into your program.'}
                        </div>
                    </div>
                    <div className={styles.group}>
                        <div className={styles.groupTitle}>{'Board'}</div>
                        <div className={styles.row}>
                            <input
                                aria-label="Board IP address"
                                className={styles.field}
                                name="ip"
                                onChange={this.handleChange}
                                placeholder="IP address, e.g. 192.168.1.50"
                                value={ip}
                            />
                            <input
                                aria-label="Update password"
                                className={styles.field}
                                name="key"
                                onChange={this.handleChange}
                                placeholder="Update password (optional)"
                                type="password"
                                value={key}
                            />
                        </div>
                        <div className={styles.help}>
                            {'The board prints its IP address in the serial monitor after it joins Wi-Fi. An update ' +
                                'password stops other people on your network from uploading to the board.'}
                        </div>
                    </div>
                    <div className={styles.actions}>
                        <button
                            className={styles.primary}
                            onClick={this.handleSave}
                            type="button"
                        >{'Save changes'}</button>
                        <button
                            className={styles.secondary}
                            onClick={this.props.onClose}
                            type="button"
                        >{'Cancel'}</button>
                    </div>
                </Box>
            </Modal>
        );
    }
}

WifiSettings.propTypes = {
    ble: PropTypes.bool,
    onClose: PropTypes.func.isRequired
};

export default WifiSettings;
