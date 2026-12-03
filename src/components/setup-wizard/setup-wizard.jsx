import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';

import Box from '../box/box.jsx';
import Modal from '../../containers/modal.jsx';
import dialog from '../hardware-dialog/hardware-dialog.css';
import styles from './setup-wizard.css';

const TITLES = {
    plug: 'Plug in the board',
    install: 'Install the live program',
    power: 'Unplug the cable and power the board',
    connect: 'Connect'
};

const SetupWizardComponent = props => {
    const {steps, step, boardName, boardIcon, wireless, blocker} = props;
    const index = steps.indexOf(step);
    const body = {
        plug: (
            <p className={styles.text}>
                {`Connect your ${boardName} to this computer with a USB cable and leave it plugged in. ` +
                    'You only need to do this once for each board.'}
            </p>
        ),
        install: (
            <React.Fragment>
                <p className={styles.text}>
                    {'The board needs a small program that lets the blocks control it from this page. ' +
                        'Installing takes about a minute. Do not unplug the board while it runs.'}
                </p>
                {blocker ? <p className={styles.note}>{blocker}</p> : null}
            </React.Fragment>
        ),
        power: (
            <p className={styles.text}>
                {'Unplug the USB cable and power the board from a battery or a USB charger. ' +
                    'It starts the live program by itself.'}
            </p>
        ),
        connect: (
            <p className={styles.text}>
                {wireless ?
                    `Click Connect and choose "Bluetooth board"${wireless === 'wifi' ? ' or "Wi-Fi board"' : ''} ` +
                        'in the list. Over a cable, choose the board\'s port instead.' :
                    'Click Connect and choose your board in the list.'}
            </p>
        )
    }[step];
    return (
        <Modal
            className={dialog.modalContent}
            contentLabel="Set up your board"
            id="setupWizardModal"
            onRequestClose={props.onClose}
        >
            <Box className={dialog.body}>
                <ol className={styles.steps}>
                    {steps.map((key, i) => (
                        <li
                            className={classNames(styles.step, {
                                [styles.stepCurrent]: i === index,
                                [styles.stepDone]: i < index
                            })}
                            key={key}
                        >{`${i + 1}. ${TITLES[key]}`}</li>
                    ))}
                </ol>
                {boardIcon && (step === 'plug' || step === 'power') ? (
                    <img
                        alt=""
                        className={styles.board}
                        src={boardIcon}
                    />
                ) : null}
                <h3 className={styles.title}>{TITLES[step]}</h3>
                {body}
                <div className={styles.buttons}>
                    <button
                        className={styles.button}
                        disabled={index === 0}
                        onClick={props.onBack}
                        type="button"
                    >{'Back'}</button>
                    {step === 'install' ? (
                        <button
                            className={classNames(styles.button, styles.buttonPrimary)}
                            disabled={!!blocker}
                            onClick={props.onInstall}
                            type="button"
                        >{'Install'}</button>
                    ) : null}
                    {step === 'connect' ? (
                        <button
                            className={classNames(styles.button, styles.buttonPrimary)}
                            onClick={props.onConnect}
                            type="button"
                        >{'Connect'}</button>
                    ) : null}
                    {step === 'plug' || step === 'power' ? (
                        <button
                            className={classNames(styles.button, styles.buttonPrimary)}
                            onClick={props.onNext}
                            type="button"
                        >{'Next'}</button>
                    ) : null}
                </div>
            </Box>
        </Modal>
    );
};

SetupWizardComponent.propTypes = {
    blocker: PropTypes.string,
    boardIcon: PropTypes.string,
    boardName: PropTypes.string,
    onBack: PropTypes.func.isRequired,
    onClose: PropTypes.func.isRequired,
    onConnect: PropTypes.func.isRequired,
    onInstall: PropTypes.func.isRequired,
    onNext: PropTypes.func.isRequired,
    step: PropTypes.string.isRequired,
    steps: PropTypes.arrayOf(PropTypes.string).isRequired,
    wireless: PropTypes.string // '', 'ble' or 'wifi': the cable-free links the board has
};

export default SetupWizardComponent;
