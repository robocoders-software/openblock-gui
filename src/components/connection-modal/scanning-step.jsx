import {FormattedMessage} from 'react-intl';
import PropTypes from 'prop-types';
import React from 'react';
import classNames from 'classnames';

import Box from '../box/box.jsx';
import PeripheralTile from './peripheral-tile.jsx';

import radarIcon from './icons/searching.png';
import refreshIcon from './icons/refresh.svg';

import styles from './connection-modal.css';

const isMac = typeof navigator !== 'undefined' && /Mac/.test(navigator.platform || '');

// What each Bluetooth board is called in Chrome's popup (the live firmware's name), and how to restart it.
const RESTART_EN = 'Press the board\'s EN button';
const RESTART_POWER = 'Unplug the board\'s power and plug it back in';
const BLE_BOARDS = {
    arduinoEsp32: {name: 'RoboCoders Live', restart: RESTART_EN},
    arduinoEsp32S3: {name: 'RoboCoders Live', restart: RESTART_EN},
    arduinoRaspberryPiPicoW: {name: 'RoboCoders Pico', restart: RESTART_POWER},
    arduinoRaspberryPiPico2W: {name: 'RoboCoders Pico', restart: RESTART_POWER},
    arduinoUnoR4Wifi: {name: 'RoboCoders R4', restart: 'Press the board\'s RESET button'}
};

// Shown after "Connect" on the Bluetooth board: what has to be true before Chrome's popup, and what to pick in it.
const BluetoothGuide = props => {
    const board = BLE_BOARDS[props.deviceId] || {name: null, restart: 'Restart the board'};
    return (<Box className={styles.body}>
        <div className={styles.guide}>
            <h3 className={styles.guideTitle}>{'Connect without a cable'}</h3>
            <ol className={styles.guideSteps}>
                <li className={styles.guideStep}>
                    <div className={styles.guideStepText}>
                        <strong>{'Pair this laptop once with the USB cable.'}</strong>
                        {' Skip this if it has connected to this board by cable before.'}
                    </div>
                </li>
                <li className={styles.guideStep}>
                    <div className={styles.guideStepText}>
                        <strong>{'Power the board with a charger or a battery'}</strong>
                        {' and keep it close.'}
                    </div>
                </li>
                <li className={styles.guideStep}>
                    <div className={styles.guideStepText}>
                        <strong>
                            {board.name ?
                                `Click "Find my board", pick "${board.name}" and click Pair.` :
                                'Click "Find my board", pick the name that starts with "RoboCoders" and click Pair.'}
                        </strong>
                    </div>
                </li>
            </ol>
            <p className={styles.guideHelp}>
                {`Not in the list? ${board.restart}, then try again.`}
                {isMac ? ' On a Mac, allow Chrome under System Settings, Privacy & Security, Bluetooth.' : ''}
            </p>
        </div>
        <Box className={classNames(styles.bottomArea, styles.guideButtons)}>
            <button
                className={classNames(styles.connectionButton, styles.guideBack)}
                onClick={props.onGuideBack}
                type="button"
            >{'Back'}</button>
            <button
                className={styles.connectionButton}
                onClick={props.onGuideSearch}
                type="button"
            >{'Find my board'}</button>
        </Box>
    </Box>);
};

BluetoothGuide.propTypes = {
    deviceId: PropTypes.string,
    onGuideBack: PropTypes.func,
    onGuideSearch: PropTypes.func
};

// Browser link ids (openblock-vm browser-serial): the USB picker, Bluetooth, and boards this site may already use.
const PICKER_ID = '__webserial__';
const BLE_ID = '__webble__';
const GRANTED_PREFIX = 'granted:';
const isGranted = p => String(p.peripheralId).indexOf(GRANTED_PREFIX) === 0;

// "With cable": the board Chrome already remembers (no popup), or the port picker when there is none or several.
const cableId = list => {
    const granted = list.filter(isGranted);
    if (granted.length === 1) return granted[0].peripheralId;
    const anyUsb = list.find(p => p.peripheralId === '__webserial_other__'); // "Show all connectable devices"
    return anyUsb ? anyUsb.peripheralId : PICKER_ID;
};

// In the browser: one question, with or without a cable. Each button carries the link id.
const CableChoice = props => (
    <Box className={styles.body}>
        <div className={styles.choices}>
            <button
                className={styles.choice}
                data-id={cableId(props.peripheralList)}
                onClick={props.onChoose}
                type="button"
            >
                <img
                    alt=""
                    className={styles.choiceImage}
                    src={props.connectionSmallIconURL}
                />
                <strong className={styles.choiceTitle}>{'With cable'}</strong>
                <span className={styles.choiceText}>{'Plug the board into this computer'}</span>
            </button>
            {props.peripheralList.some(p => p.peripheralId === BLE_ID) ? (
                <button
                    className={styles.choice}
                    data-id={BLE_ID}
                    onClick={props.onChoose}
                    type="button"
                >
                    <img
                        alt=""
                        className={styles.choiceImage}
                        src={props.connectionSmallIconURL}
                    />
                    <strong className={styles.choiceTitle}>{'Without cable'}</strong>
                    <span className={styles.choiceText}>{'Bluetooth, board on a charger or battery'}</span>
                </button>
            ) : null}
        </div>
    </Box>
);

CableChoice.propTypes = {
    connectionSmallIconURL: PropTypes.string,
    onChoose: PropTypes.func,
    peripheralList: PropTypes.arrayOf(PropTypes.shape({peripheralId: PropTypes.string}))
};

// Once Chrome remembers a board, the list holds that board instead of the picker: still the browser's list.
const isBrowserList = list => list.some(p => p.peripheralId === PICKER_ID || p.peripheralId === BLE_ID ||
    p.peripheralId === '__webserial_other__' || isGranted(p));

// The Link app (desktop): its list of ports.
const ScanningList = props => (
    <Box className={styles.body}>
        {props.isSerialport ? (
            <Box className={classNames(styles.bodyHeadArea)}>
                <div className={styles.listAll}>
                    <FormattedMessage
                        defaultMessage="Show all connectable devices"
                        description="Button in prompt for show all connectable devices"
                        id="gui.connection.scanning.listAll"
                    />
                </div>
                <div className={styles.checkBox}>
                    <input
                        type="checkbox"
                        name="hexform"
                        checked={props.isListAll}
                        onChange={props.onClickListAll}
                    />
                </div>
            </Box>
        ) : null}
        <Box className={styles.activityArea}>
            {props.scanning ? (
                props.peripheralList.length === 0 ? (
                    <div className={styles.activityAreaInfo}>
                        <div className={styles.centeredRow}>
                            <img
                                className={classNames(styles.radarSmall, styles.radarSpin)}
                                src={radarIcon}
                            />
                            <FormattedMessage
                                defaultMessage="Looking for devices"
                                description="Text shown while scanning for devices"
                                id="gui.connection.scanning.lookingforperipherals"
                            />
                        </div>
                    </div>
                ) : (
                    <div className={styles.peripheralTilePane}>
                        {props.peripheralList.map(peripheral =>
                            (<PeripheralTile
                                connectionSmallIconURL={props.connectionSmallIconURL}
                                key={peripheral.peripheralId}
                                name={peripheral.name}
                                note={peripheral.note}
                                peripheralId={peripheral.peripheralId}
                                rssi={peripheral.rssi}
                                isSerialport={props.isSerialport}
                                onConnecting={props.onConnecting}
                            />)
                        )}
                    </div>
                )
            ) : (
                <Box className={styles.instructions}>
                    <FormattedMessage
                        defaultMessage="No devices found"
                        description="Text shown when no devices could be found"
                        id="gui.connection.scanning.noPeripheralsFound"
                    />
                </Box>
            )}
        </Box>
        <Box className={styles.bottomArea}>
            <Box className={classNames(styles.bottomAreaItem, styles.instructions)}>
                <FormattedMessage
                    defaultMessage="Select your device in the list above."
                    description="Prompt for choosing a device to connect to"
                    id="gui.connection.scanning.instructions"
                />
            </Box>
            <button
                className={classNames(styles.bottomAreaItem, styles.connectionButton)}
                onClick={props.onRefresh}
            >
                <FormattedMessage
                    defaultMessage="Refresh"
                    description="Button in prompt for starting a search"
                    id="gui.connection.search"
                />
                <img
                    className={styles.buttonIconRight}
                    src={refreshIcon}
                />
            </button>
        </Box>
    </Box>
);

const ScanningStep = props => {
    if (props.guide) return <BluetoothGuide {...props} />;
    if (isBrowserList(props.peripheralList)) return <CableChoice {...props} />;
    return <ScanningList {...props} />;
};

ScanningStep.propTypes = {
    guide: PropTypes.bool,
    onChoose: PropTypes.func,
    connectionSmallIconURL: PropTypes.string,
    isListAll: PropTypes.bool.isRequired,
    isSerialport: PropTypes.bool,
    onClickListAll: PropTypes.func.isRequired,
    onConnecting: PropTypes.func,
    onRefresh: PropTypes.func,
    peripheralList: PropTypes.arrayOf(PropTypes.shape({
        name: PropTypes.string,
        rssi: PropTypes.number,
        peripheralId: PropTypes.string
    })),
    scanning: PropTypes.bool.isRequired
};

ScanningList.propTypes = ScanningStep.propTypes;

ScanningStep.defaultProps = {
    peripheralList: [],
    scanning: true
};

export default ScanningStep;
