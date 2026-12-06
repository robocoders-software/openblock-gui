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
import LaptopIcon from '../connection-modal/laptop-icon.jsx';

import styles from './upload-progress.css';
import stepStyles from './upload-steps.css';

const PHASES = keyMirror({
    uploading: null,
    success: null,
    error: null,
    timeout: null,
    aborted: null
});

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

// The browser uploader's steps, grouped by where the work happens: on this computer (build), along the cable or
// radio link (send), on the board (start).
const ORDER = ['generate', 'prepare', 'connect', 'transfer', 'restart'];
const GROUPS = [['generate', 'prepare'], ['connect', 'transfer'], ['restart']];
const SETTLED = ['done', 'skipped', 'unconfirmed'];

const TITLES = {program: 'Uploading your program', live: 'Getting the board ready for Run'};
const DONE = {
    program: {title: 'Your program is on the board', text: 'It runs by itself now, even without this computer.'},
    live: {title: 'Ready to Run', text: 'Press Run to start your blocks on the board.'}
};
const KEEP = {
    cable: 'Keep the cable plugged in and this page open.',
    bluetooth: 'Keep the board close and this page open.',
    wifi: 'Keep the board switched on and this page open.'
};
const NODE = {ok: '✓', act: '!', off: '–'};

// The furthest step the upload has reached, and how far along the line the marker sits (0 laptop, 100 board).
const progressOf = (stages, percent) => {
    const id = ORDER.slice().reverse()
        .find(key => stages[key]) || 'generate';
    const step = stages[id] || {status: 'pending', detail: ''};
    let at = 0;
    if (id === 'connect') at = 6;
    if (id === 'transfer') at = step.status === 'done' ? 94 : 6 + ((percent || 0) * 0.88); // stops where it failed
    if (id === 'restart') at = 100;
    return {id, step, at};
};

// What is happening right now, in plain words. Connect and restart carry the uploader's own instructions
// (pick the board in the popup, double-tap RESET...), so those are shown as they come.
const sentenceFor = (id, step, percent, job) => {
    if (id === 'prepare') {
        return job === 'live' ? 'Getting the live program ready' :
            'Building your program. This takes about 20 seconds.';
    }
    if (id === 'connect') return step.detail || 'Connecting to the board';
    if (id === 'transfer') return percent === null ? 'Sending to the board' : `Sending to the board: ${percent}%`;
    if (id === 'restart') return step.detail || 'Starting the board';
    return 'Checking your program';
};

// Title, sentence, hint and colour for the whole window, from the phase and the steps.
const viewOf = props => {
    const job = (props.stages.job && props.stages.job.status) || 'program';
    const via = (props.stages.job && props.stages.job.detail) || 'cable';
    const {id, step, at} = progressOf(props.stages, props.percent);
    const done = DONE[job] || DONE.program;
    if (props.phase === PHASES.success && props.outcome === 'manual') {
        return {tone: 'act',
            at,
            title: 'Almost done',
            text: 'Drag code.uf2 onto the board drive to finish. ' +
            'Hold BOOTSEL while plugging the board in so the drive appears.'};
    }
    if (props.phase === PHASES.success && props.outcome === 'caveat') {
        return {tone: 'act',
            at: 100,
            title: done.title,
            text: 'The board did not show that it restarted. ' +
            'If nothing happens, press its RESET button.'};
    }
    if (props.phase === PHASES.success) return {tone: 'ok', at: 100, title: done.title, text: done.text};
    if (props.phase === PHASES.aborted) {
        return {tone: 'off', at, title: 'Upload cancelled', text: 'Nothing was changed on the board.'};
    }
    if (props.phase === PHASES.error || props.phase === PHASES.timeout) {
        const failed = ORDER.map(key => props.stages[key]).find(s => s && s.status === 'failed');
        return {
            tone: 'act',
            at,
            title: props.phase === PHASES.timeout ? 'The upload stopped answering' : 'The upload didn\'t finish',
            text: (failed && failed.detail) || 'The board stopped answering.',
            hint: props.recovery
        };
    }
    return {
        tone: 'busy',
        at,
        title: TITLES[job] || TITLES.program,
        text: sentenceFor(id, step, props.percent, job),
        hint: ['connect', 'transfer', 'restart'].includes(id) ? KEEP[via] : ''
    };
};

// Under each part of the line: done, happening now, failed, or still to come.
const groupState = (stages, group, phase) => {
    const states = group.map(key => (stages[key] ? stages[key].status : 'pending'));
    if (states.includes('failed')) return 'failed';
    if (states.every(s => SETTLED.includes(s))) return 'done';
    if (states.some(s => s !== 'pending') || (group.includes('connect') && stages.connect)) {
        return phase === PHASES.uploading ? 'active' : 'pending';
    }
    return 'pending';
};

const StagedUpload = props => {
    const view = viewOf(props);
    const job = (props.stages.job && props.stages.job.status) || 'program';
    const via = (props.stages.job && props.stages.job.detail) || 'cable';
    const labels = [job === 'live' ? 'Prepare' : 'Build', 'Send', 'Start'];
    const finished = props.phase !== PHASES.uploading;
    const failed = props.phase === PHASES.error || props.phase === PHASES.timeout;
    const countdown = (props.phase === PHASES.success || props.phase === PHASES.aborted) &&
        props.outcome !== 'caveat' && props.outcome !== 'manual' && props.autoCloseCount !== 0 ?
        ` (${props.autoCloseCount / 1000}s)` : '';
    return (
        <Box
            className={classNames(styles.body, stepStyles.run)}
            onClick={props.onStopAutoClose}
        >
            <div
                aria-live="polite"
                className={stepStyles.copy}
                role={failed ? 'alert' : 'status'}
            >
                <h3 className={stepStyles.title}>{view.title}</h3>
            </div>
            <div
                className={classNames(stepStyles.link, stepStyles[`tone-${view.tone}`],
                    via === 'bluetooth' && stepStyles.wireless)}
            >
                <LaptopIcon className={stepStyles.laptop} />
                <div className={stepStyles.wire}>
                    <div
                        className={stepStyles.fill}
                        style={{width: `${view.at}%`}}
                    />
                    <span
                        className={stepStyles.marker}
                        style={{left: `${view.at}%`}}
                    >
                        {NODE[view.tone] || ''}
                    </span>
                </div>
                <img
                    alt=""
                    className={stepStyles.board}
                    src={props.boardImageURL || props.connectionSmallIconURL}
                />
            </div>
            <ol
                aria-label="Upload steps"
                className={stepStyles.phases}
            >
                {GROUPS.map((group, i) => (
                    <li
                        className={stepStyles[`phase-${groupState(props.stages, group, props.phase)}`]}
                        key={labels[i]}
                    >
                        {labels[i]}
                    </li>
                ))}
            </ol>
            <div className={stepStyles.copy}>
                <p className={stepStyles.text}>{view.text}</p>
                {view.hint ? <p className={stepStyles.hint}>{view.hint}</p> : null}
            </div>
            <details
                className={stepStyles.details}
                key={failed ? 'open' : 'closed'}
                open={failed}
            >
                <summary>{'Show details'}</summary>
                <Terminal
                    className={stepStyles.terminal}
                    scrollableRef={props.scrollableRef}
                    text={props.text}
                    textClassName={stepStyles.terminalText}
                />
            </details>
            <div className={stepStyles.actions}>
                {!finished && props.abortEnabled ? (
                    <button
                        className={stepStyles.ghost}
                        onClick={props.onAbort}
                    >
                        {'Cancel'}
                    </button>
                ) : null}
                {finished ? (
                    <button
                        className={failed && props.onRetry ? stepStyles.ghost : stepStyles.primary}
                        onClick={props.onCancel}
                    >
                        {failed ? 'Close' : `Done${countdown}`}
                    </button>
                ) : null}
                {failed && props.onRetry ? (
                    <button
                        className={stepStyles.primary}
                        onClick={props.onRetry}
                    >
                        {'Try again'}
                    </button>
                ) : null}
            </div>
        </Box>
    );
};

StagedUpload.propTypes = {
    abortEnabled: PropTypes.bool,
    autoCloseCount: PropTypes.number,
    boardImageURL: PropTypes.string,
    connectionSmallIconURL: PropTypes.string,
    onAbort: PropTypes.func,
    onCancel: PropTypes.func,
    onRetry: PropTypes.func,
    onStopAutoClose: PropTypes.func,
    outcome: PropTypes.string,
    percent: PropTypes.number, // eslint-disable-line react/no-unused-prop-types
    phase: PropTypes.string,
    recovery: PropTypes.string, // eslint-disable-line react/no-unused-prop-types
    scrollableRef: PropTypes.object, // eslint-disable-line react/forbid-prop-types
    stages: PropTypes.object, // eslint-disable-line react/forbid-prop-types
    text: PropTypes.string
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
        {props.stages ? <StagedUpload {...props} /> : (<Box
            className={styles.body}
            onClick={props.onStopAutoClose}
        >
            {(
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
                {(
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
        </Box>)}
    </Modal>
);

UploadProgressComponent.propTypes = {
    boardImageURL: PropTypes.string,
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
