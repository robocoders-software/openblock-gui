import React from 'react';
import PropTypes from 'prop-types';
import Box from '../box/box.jsx';
import Button from '../button/button.jsx';
import classNames from 'classnames';
import {defineMessages, FormattedMessage, intlShape} from 'react-intl';

import {STAGE_DISPLAY_SIZES} from '../../lib/layout-constants';
import {getStageDimensions} from '../../lib/screen-utils.js';


import styles from './hardware-header.css';

import largeStageIcon from './icon--large-stage.svg';
import smallStageIcon from './icon--small-stage.svg';
import hideStageIcon from './icon--hide-stage.svg';
import uploadIcon from './icon--upload.svg';
import runIcon from '../green-flag/icon--green-flag.svg';
import stopIcon from '../stop-all/icon--stop-all.svg';

const messages = defineMessages({
    uploadMessage: {
        defaultMessage: 'Upload',
        description: 'Button to upload program',
        id: 'gui.hardwareHeader.upload'
    },
    largeStageSizeMessage: {
        defaultMessage: 'Switch to large stage',
        description: 'Button to upload code to device alt',
        id: 'gui.stageHeader.codeStageSizeLarge'
    },
    smallStageSizeMessage: {
        defaultMessage: 'Switch to small stage',
        description: 'Button to change stage size to small',
        id: 'gui.stageHeader.codeStageSizeSmall'
    },
    hideStageSizeMessage: {
        defaultMessage: 'Hide stage',
        description: 'Button to hide stage',
        id: 'gui.stageHeader.hideStage'
    }
});

const HardwareHeaderComponent = props => {
    const {
        onSetStageLarge,
        onSetStageSmall,
        onSetStageHide,
        onRun,
        onStop,
        runBusy,
        onUpdateFirmware,
        onUpload,
        firmwareOutdated,
        webUploadBlocker,
        stageSize,
        webUploadReady
    } = props;
    const stageDimensions = getStageDimensions(stageSize === STAGE_DISPLAY_SIZES.hide ?
        STAGE_DISPLAY_SIZES.small : stageSize, null);
    return (
        <Box
            className={classNames(
                styles.hardwareHeaderWrapper
            )}
            style={{width: stageDimensions.width + 2}}
        >
            <div className={styles.uploadGroup}>
                {/* One screen for both: Run drives the board live, Upload flashes the program onto it. */}
                <button
                    className={styles.primaryButton}
                    disabled={runBusy}
                    onClick={onRun}
                    title="Run your blocks on the board now, straight from this page"
                    type="button"
                >
                    <img
                        alt=""
                        className={classNames(styles.uploadIcon, styles.iconOnFill)}
                        draggable={false}
                        src={runIcon}
                    />
                    {runBusy ? 'Checking board...' : 'Run'}
                </button>
                <button
                    className={styles.quietButton}
                    onClick={onStop}
                    title="Stop the blocks"
                    type="button"
                >
                    <img
                        alt=""
                        className={styles.uploadIcon}
                        draggable={false}
                        src={stopIcon}
                    />
                    {'Stop'}
                </button>
                <button
                    className={classNames(styles.primaryButton, styles.uploadAction)}
                    onClick={onUpload}
                    title="Put the program on the board so it runs by itself, without this page"
                    type="button"
                >
                    <img
                        alt=""
                        className={classNames(styles.uploadIcon, styles.iconOnFill)}
                        draggable={false}
                        src={uploadIcon}
                    />
                    <FormattedMessage
                        defaultMessage="Upload"
                        description="Button to upload program"
                        id="gui.hardwareHeader.upload"
                    />
                </button>
                {webUploadBlocker ? (
                    <span
                        className={classNames(styles.status, styles.statusOff)}
                        title={webUploadBlocker === 'insecure' ?
                            'Browser upload needs https. Open this page over https, or use the Link app.' :
                            'This browser cannot upload directly. Use Chrome, Edge or Opera, or the Link app.'}
                    >
                        <span className={styles.statusDot} />
                        {'No browser upload'}
                    </span>
                ) : null}
                {firmwareOutdated ? (
                    <button
                        className={classNames(styles.status, styles.statusWarn, styles.statusButton)}
                        onClick={onUpdateFirmware}
                        title="A newer live-mode firmware is available. Click to update the board."
                        type="button"
                    >
                        <span className={styles.statusDot} />
                        {'Update firmware'}
                    </button>
                ) : null}
                {webUploadReady && !webUploadBlocker ? (
                    <span
                        aria-label="Browser upload is ready"
                        className={classNames(styles.status, styles.statusOn)}
                        role="img"
                        title="Uploads go straight from this browser. Pick your board when you click Upload."
                    >
                        <span className={styles.statusDot} />
                    </span>
                ) : null}
            </div>
            <div className={styles.stageSizeToggleGroup}>
                <div>
                    <Button
                        className={classNames(
                            styles.stageButton,
                            styles.stageButtonFirst,
                            (stageSize === STAGE_DISPLAY_SIZES.small) ? null : styles.stageButtonToggledOff
                        )}
                        onClick={onSetStageSmall}
                    >
                        <img
                            alt={props.intl.formatMessage(messages.smallStageSizeMessage)}
                            className={styles.stageButtonIcon}
                            draggable={false}
                            src={smallStageIcon}
                        />
                    </Button>
                </div>
                <div>
                    <Button
                        className={classNames(
                            styles.stageButton,
                            styles.stageButtonLast,
                            (stageSize === STAGE_DISPLAY_SIZES.large) ? null : styles.stageButtonToggledOff
                        )}
                        onClick={onSetStageLarge}
                    >
                        <img
                            alt={props.intl.formatMessage(messages.largeStageSizeMessage)}
                            className={styles.stageButtonIcon}
                            draggable={false}
                            src={largeStageIcon}
                        />
                    </Button>
                </div>
            </div>
            <div className={styles.stageHideGroup}>
                <div>
                    <Button
                        className={classNames(
                            styles.stageButton,
                            (stageSize === STAGE_DISPLAY_SIZES.hide) ? null : styles.stageButtonToggledOff
                        )}
                        onClick={onSetStageHide}
                    >
                        <img
                            alt={props.intl.formatMessage(messages.hideStageSizeMessage)}
                            className={styles.stageButtonIcon}
                            draggable={false}
                            src={hideStageIcon}
                        />
                    </Button>
                </div>
            </div>
        </Box>
    );
};

HardwareHeaderComponent.propTypes = {
    intl: intlShape,
    onRun: PropTypes.func,
    onStop: PropTypes.func,
    runBusy: PropTypes.bool,
    onUpdateFirmware: PropTypes.func,
    firmwareOutdated: PropTypes.bool,
    webUploadBlocker: PropTypes.string,
    onUpload: PropTypes.func.isRequired,
    webUploadReady: PropTypes.bool,
    onSetStageLarge: PropTypes.func.isRequired,
    onSetStageSmall: PropTypes.func.isRequired,
    onSetStageHide: PropTypes.func.isRequired,
    stageSize: PropTypes.oneOf(Object.keys(STAGE_DISPLAY_SIZES)).isRequired
};

export default HardwareHeaderComponent;
