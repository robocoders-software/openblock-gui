import React from 'react';
import {FormattedMessage} from 'react-intl';
import PropTypes from 'prop-types';
import classNames from 'classnames';
import keyMirror from 'keymirror';

import Ansi from 'ansi-to-react';
import ScrollableFeed from 'react-scrollable-feed';

import Box from '../box/box.jsx';
import Modal from '../../containers/modal.jsx';
import Dots from '../connection-modal/dots.jsx';

import styles from './upload-progress.css';
import stepStyles from './upload-steps.css';

const PHASES = keyMirror({
    uploading: null,
    success: null,
    error: null,
    timeout: null,
    aborted: null
});

// The five steps every browser upload shows, whatever the board.
const STEPS = [
    ['generate', 'Generate'],
    ['prepare', 'Prepare'],
    ['connect', 'Connect'],
    ['transfer', 'Transfer'],
    ['restart', 'Restart']
];
const NODE_GLYPH = {done: '\u2713', unconfirmed: '!', failed: '\u2715', skipped: '\u2013'};

const StepWire = ({stages, percent}) => (
    <ol
        aria-label="Upload steps"
        className={stepStyles.steps}
        style={{listStyle: 'none', margin: 0}}
    >
        {STEPS.map(([id, label], index) => {
            const s = stages[id] || {status: 'pending', detail: ''};
            const state = stepStyles[`step${s.status[0].toUpperCase()}${s.status.slice(1)}`];
            return (
                <li
                    className={classNames(stepStyles.step, state)}
                    key={id}
                >
                    <div className={stepStyles.node}>{NODE_GLYPH[s.status] || index + 1}</div>
                    <div className={stepStyles.label}>{label}</div>
                    <div className={stepStyles.detail}>
                        {s.detail}
                        {id === 'transfer' && s.status === 'active' && percent !== null ? (
                            <div className={stepStyles.bar}>
                                <div
                                    className={stepStyles.barFill}
                                    style={{width: `${percent}%`}}
                                />
                            </div>
                        ) : null}
                    </div>
                </li>
            );
        })}
    </ol>
);

StepWire.propTypes = {
    percent: PropTypes.number,
    stages: PropTypes.object // eslint-disable-line react/forbid-prop-types
};

const legacyTrack = {width: 240, height: 8, background: '#d9e3f2', borderRadius: 4, overflow: 'hidden'};

const Terminal = props => (
    <Box className={props.className}>
        <ScrollableFeed
            className={props.textClassName}
            ref={props.scrollableRef}
        >
            <Ansi>
                {props.text}
            </Ansi>
        </ScrollableFeed>
    </Box>
);

Terminal.propTypes = {
    className: PropTypes.string,
    scrollableRef: PropTypes.object, // eslint-disable-line react/forbid-prop-types
    text: PropTypes.string,
    textClassName: PropTypes.string
};

// What happened and what to do next, under the step wire.
const Banner = props => {
    if (props.phase === PHASES.success && props.outcome === 'clean') {
        return (
            <div
                className={stepStyles.banner}
                role="status"
            >
                <div className={stepStyles.bannerTitle}>
                    <FormattedMessage
                        defaultMessage="Uploaded and verified. Board restarted."
                        description="Prompt for upload success"
                        id="gui.uploadProgress.uploadVerified"
                    />
                </div>
            </div>
        );
    }
    if (props.phase === PHASES.success && props.outcome === 'caveat') {
        return (
            <div
                className={classNames(stepStyles.banner, stepStyles.bannerCaveat)}
                role="status"
            >
                <div className={stepStyles.bannerTitle}>
                    <FormattedMessage
                        defaultMessage="Program transferred and verified."
                        description="Upload finished but the restart was not confirmed"
                        id="gui.uploadProgress.uploadTransferred"
                    />
                </div>
                <div className={stepStyles.bannerBody}>
                    <FormattedMessage
                        defaultMessage={'The restart could not be confirmed. Check the board\'s light or press ' +
                            'its RESET button.'}
                        description="What to do when the restart was not seen"
                        id="gui.uploadProgress.uploadUnconfirmed"
                    />
                </div>
            </div>
        );
    }
    if (props.phase === PHASES.success && props.outcome === 'manual') {
        return (
            <div
                className={classNames(stepStyles.banner, stepStyles.bannerCaveat)}
                role="status"
            >
                <div className={stepStyles.bannerTitle}>
                    <FormattedMessage
                        defaultMessage="File downloaded."
                        description="Upload finished by a manual file copy"
                        id="gui.uploadProgress.uploadManual"
                    />
                </div>
                <div className={stepStyles.bannerBody}>
                    {'Drag code.uf2 onto the board drive to finish. Hold BOOTSEL while plugging the board in so the ' +
                        'drive appears.'}
                </div>
            </div>
        );
    }
    if (props.phase === PHASES.error || props.phase === PHASES.timeout) {
        return (
            <div
                className={classNames(stepStyles.banner, stepStyles.bannerError)}
                role="alert"
            >
                <div className={stepStyles.bannerTitle}>
                    {props.phase === PHASES.timeout ? (
                        <FormattedMessage
                            defaultMessage="The upload stopped answering."
                            description="Prompt for upload timeout"
                            id="gui.uploadProgress.uploadTimeoutBanner"
                        />
                    ) : (
                        <FormattedMessage
                            defaultMessage="The upload did not finish."
                            description="Prompt for upload error"
                            id="gui.uploadProgress.uploadErrorBanner"
                        />
                    )}
                </div>
                {props.recovery ? <div className={stepStyles.bannerBody}>{props.recovery}</div> : null}
            </div>
        );
    }
    if (props.phase === PHASES.aborted) {
        return (
            <div
                className={classNames(stepStyles.banner, stepStyles.bannerCaveat)}
                role="status"
            >
                <div className={stepStyles.bannerTitle}>
                    <FormattedMessage
                        defaultMessage="Upload cancelled."
                        description="Prompt for upload aborted"
                        id="gui.uploadProgress.uploadAbortedBanner"
                    />
                </div>
            </div>
        );
    }
    return null;
};

Banner.propTypes = {
    outcome: PropTypes.string,
    phase: PropTypes.string,
    recovery: PropTypes.string
};

const UploadProgressComponent = props => (
    <Modal
        className={styles.modalContent}
        contentLabel={props.name}
        headerClassName={styles.header}
        headerImage={props.connectionSmallIconURL}
        id="connectionModal"
        onHelp={props.onHelp}
        onRequestClose={props.onStopAutoClose}
        shouldCloseOnOverlayClick
        closeButtonVisible={false}
    >
        <Box
            className={styles.body}
            onClick={props.onStopAutoClose}
        >
            {props.stages ? (
                <React.Fragment>
                    <StepWire
                        percent={props.percent}
                        stages={props.stages}
                    />
                    <Banner
                        outcome={props.outcome}
                        phase={props.phase}
                        recovery={props.recovery}
                    />
                    <details
                        className={stepStyles.details}
                        key={props.phase === PHASES.error || props.phase === PHASES.timeout ? 'open' : 'closed'}
                        open={props.phase === PHASES.error || props.phase === PHASES.timeout}
                    >
                        <summary>{'Details'}</summary>
                        <Terminal
                            className={stepStyles.terminal}
                            scrollableRef={props.scrollableRef}
                            text={props.text}
                            textClassName={stepStyles.terminalText}
                        />
                    </details>
                </React.Fragment>
            ) : (
                <React.Fragment>
                    <Terminal
                        className={styles.terminalWarper}
                        scrollableRef={props.scrollableRef}
                        text={props.text}
                        textClassName={styles.terminalText}
                    />
                    {props.phase === PHASES.uploading && (props.stage || props.percent !== null) ? (
                        <Box className={styles.bottomAreaItem}>
                            <div style={{fontSize: '0.75rem', marginBottom: 4}}>
                                {props.stage === 'compiling' ? (
                                    <FormattedMessage
                                        defaultMessage="Step 1 of 2: compiling"
                                        description="Browser upload stage: cloud compile"
                                        id="gui.uploadProgress.stageCompiling"
                                    />
                                ) : (
                                    <FormattedMessage
                                        defaultMessage="Step 2 of 2: uploading to the board"
                                        description="Browser upload stage: flashing"
                                        id="gui.uploadProgress.stageUploading"
                                    />
                                )}
                            </div>
                            <div style={legacyTrack}>
                                <div
                                    style={{
                                        width: `${props.stage === 'compiling' ? 100 : props.percent || 0}%`,
                                        height: '100%',
                                        background: '#4c97ff',
                                        opacity: props.stage === 'compiling' ? 0.4 : 1
                                    }}
                                />
                            </div>
                        </Box>
                    ) : (
                        <Dots
                            className={styles.bottomAreaItem}
                            counter={0}
                            total={3}
                        />
                    )}
                </React.Fragment>
            )}
            <Box className={styles.bottomArea}>
                {props.stages ? null : (
                    <Box className={classNames(styles.bottomAreaItem, styles.instructions)}>
                        {props.phase === PHASES.uploading ? (
                            <FormattedMessage
                                defaultMessage="Uploading"
                                description="Prompt for upload in progress"
                                id="gui.uploadProgress.uploading"
                            />
                        ) : null}
                        {props.phase === PHASES.success ? (
                            <FormattedMessage
                                defaultMessage="Upload success"
                                description="Prompt for upload success"
                                id="gui.uploadProgress.uploadSuccess"
                            />
                        ) : null}
                        {props.phase === PHASES.error ? (
                            <FormattedMessage
                                defaultMessage="Upload error"
                                description="Prompt for upload error"
                                id="gui.uploadProgress.uploadError"
                            />
                        ) : null}
                        {props.phase === PHASES.timeout ? (
                            <FormattedMessage
                                defaultMessage="Upload timeout"
                                description="Prompt for upload timeout"
                                id="gui.uploadProgress.uploadTimeout"
                            />
                        ) : null}
                        {props.phase === PHASES.aborted ? (
                            <FormattedMessage
                                defaultMessage="Upload aborted"
                                description="Prompt for upload aborted"
                                id="gui.uploadProgress.uploadAborted"
                            />
                        ) : null}
                    </Box>
                )}
                <Box style={{flexDirection: 'row', display: 'flex', alignItems: 'center'}}>
                    {(props.phase === PHASES.error || props.phase === PHASES.timeout) && props.onRetry ? (
                        <button
                            className={styles.connectionButton}
                            onClick={props.onRetry}
                        >
                            <FormattedMessage
                                defaultMessage="Try again"
                                description="Button to repeat a failed upload"
                                id="gui.uploadProgress.retry"
                            />
                        </button>
                    ) : null}
                    {
                        (props.phase === PHASES.uploading && props.abortEnabled) ?
                            <button
                                className={styles.connectionButton}
                                onClick={props.onAbort}
                            >
                                <FormattedMessage
                                    defaultMessage="Cancel upload"
                                    description="Button in bottom to abort upload process"
                                    id="gui.uploadProgress.abort"
                                />
                            </button> :
                            <button
                                className={styles.connectionButton}
                                onClick={props.onCancel}
                                disabled={props.phase === PHASES.uploading}
                            >
                                <FormattedMessage
                                    defaultMessage="Close"
                                    description="Button in bottom to close after upload"
                                    id="gui.uploadProgress.close"
                                />
                                &nbsp;
                                {((props.phase === PHASES.success ||
                                    props.phase === PHASES.aborted) &&
                                    props.outcome !== 'caveat' && props.outcome !== 'manual' &&
                                    props.autoCloseCount !== 0) ?
                                    `(${props.autoCloseCount / 1000}s)` : null}
                            </button>
                    }
                </Box>
            </Box>
        </Box>
    </Modal>
);

UploadProgressComponent.propTypes = {
    connectionSmallIconURL: PropTypes.string,
    name: PropTypes.node,
    abortEnabled: PropTypes.bool.isRequired,
    autoCloseCount: PropTypes.number.isRequired,
    onAbort: PropTypes.func.isRequired,
    onCancel: PropTypes.func.isRequired,
    onHelp: PropTypes.func.isRequired,
    onStopAutoClose: PropTypes.func.isRequired,
    text: PropTypes.string.isRequired,
    phase: PropTypes.oneOf(Object.keys(PHASES)).isRequired,
    percent: PropTypes.number,
    stage: PropTypes.string,
    stages: PropTypes.object, // eslint-disable-line react/forbid-prop-types
    recovery: PropTypes.string,
    outcome: PropTypes.oneOf(['clean', 'caveat', 'manual']),
    onRetry: PropTypes.func,
    scrollableRef: PropTypes.object // eslint-disable-line react/forbid-prop-types
};

UploadProgressComponent.defaultProps = {
};

export {
    UploadProgressComponent as default,
    PHASES
};
