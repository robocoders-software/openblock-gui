import {FormattedMessage} from 'react-intl';
import PropTypes from 'prop-types';
import React from 'react';
import classNames from 'classnames';

import Box from '../box/box.jsx';
import PeripheralTile from './peripheral-tile.jsx';
import Dots from './dots.jsx';

import radarIcon from './icons/searching.png';
import refreshIcon from './icons/refresh.svg';

import styles from './connection-modal.css';

const isMac = typeof navigator !== 'undefined' && /Mac/.test(navigator.platform || '');

// Shown after "Connect" on the Bluetooth board: what has to be true before Chrome's popup, and what to pick in it.
const BluetoothGuide = props => (
    <Box className={styles.body}>
        <div className={styles.guide}>
            <h3 className={styles.guideTitle}>{'Connect without a cable'}</h3>
            <ol className={styles.guideSteps}>
                <li className={classNames(styles.guideStep, {[styles.guideStepDone]: props.isRealtimeMode})}>
                    <div className={styles.guideStepText}>
                        <strong>{props.isRealtimeMode ? 'Live mode is on.' : 'Turn on Live mode.'}</strong>
                        {' Your blocks run on the board as soon as you click them.'}
                    </div>
                    {props.isRealtimeMode ? null : (
                        <button
                            className={styles.guideAction}
                            onClick={props.onSwitchToLive}
                            type="button"
                        >{'Switch to Live'}</button>
                    )}
                </li>
                <li className={styles.guideStep}>
                    <div className={styles.guideStepText}>
                        <strong>{'The board has the live firmware.'}</strong>
                        {' It is installed once, over USB. Done already? Go on.'}
                    </div>
                    {props.canInstallFirmware ? (
                        <button
                            className={styles.guideAction}
                            onClick={props.onInstallFirmware}
                            type="button"
                        >{'Install it'}</button>
                    ) : null}
                </li>
                <li className={styles.guideStep}>
                    <div className={styles.guideStepText}>
                        <strong>{'Unplug the USB cable and power the board another way.'}</strong>
                        {' A phone charger, a power bank or a battery. Keep it within a few metres.'}
                    </div>
                </li>
                <li className={styles.guideStep}>
                    <div className={styles.guideStepText}>
                        <strong>{'Click "Find my board", pick "OpenBlock Live" and click Pair.'}</strong>
                        {' Chrome shows the list at the top of the window.'}
                    </div>
                </li>
            </ol>
            <p className={styles.guideHelp}>
                {'Not in the list? Press the board\'s EN (reset) button, wait 3 seconds and try again.'}
                {isMac ? ' On a Mac, also allow Chrome in System Settings, Privacy & Security, Bluetooth.' : ''}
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
                disabled={!props.isRealtimeMode}
                onClick={props.onGuideSearch}
                title={props.isRealtimeMode ? '' : 'Switch to Live first'}
                type="button"
            >{'Find my board'}</button>
        </Box>
    </Box>
);

BluetoothGuide.propTypes = {
    canInstallFirmware: PropTypes.bool,
    isRealtimeMode: PropTypes.bool,
    onGuideBack: PropTypes.func,
    onGuideSearch: PropTypes.func,
    onInstallFirmware: PropTypes.func,
    onSwitchToLive: PropTypes.func
};

const ScanningStep = props => (props.guide ? <BluetoothGuide {...props} /> : (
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
                {props.peripheralList.some(p => p.peripheralId === '__webble__') ? (
                    'Cable plugged in? Choose "USB board". No cable? Choose "Bluetooth board".'
                ) : (typeof navigator !== 'undefined' && navigator.serial) ? (
                    <FormattedMessage
                        defaultMessage="Choose your board. Your browser asks which USB port to use. Nothing to install."
                        description="Prompt for choosing a board when the browser connects directly"
                        id="gui.connection.scanning.instructionsBrowser"
                    />
                ) : (
                    <FormattedMessage
                        defaultMessage="Select your device in the list above."
                        description="Prompt for choosing a device to connect to"
                        id="gui.connection.scanning.instructions"
                    />
                )}
            </Box>
            <Dots
                className={styles.bottomAreaItem}
                counter={0}
                total={3}
            />
            {props.canInstallFirmware ? (
                <button
                    className={classNames(styles.bottomAreaItem, styles.connectionButton)}
                    onClick={props.onStartWizard}
                    title="Plug in, install the live program, unplug, connect: step by step."
                >
                    {'Set up a new board'}
                </button>
            ) : null}
            {props.canInstallFirmware ? (
                <button
                    className={classNames(styles.bottomAreaItem, styles.connectionButton)}
                    onClick={props.onInstallFirmware}
                    title="First time with this board? Install the live-mode program once over USB."
                >
                    {'Install live firmware'}
                </button>
            ) : null}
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
));

ScanningStep.propTypes = {
    canInstallFirmware: PropTypes.bool,
    guide: PropTypes.bool,
    onInstallFirmware: PropTypes.func,
    onStartWizard: PropTypes.func,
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

ScanningStep.defaultProps = {
    peripheralList: [],
    scanning: true
};

export default ScanningStep;
