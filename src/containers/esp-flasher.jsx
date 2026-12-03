import PropTypes from 'prop-types';
import React from 'react';
import bindAll from 'lodash.bindall';
import classNames from 'classnames';

import {EspSession, prebuiltFirmware} from 'openblock-vm/src/io/web-uploader';

import Box from '../components/box/box.jsx';
import Modal from './modal.jsx';
import FIRMWARES from '../lib/esp-firmwares';
import styles from '../components/upload-progress/upload-progress.css';

// Apply a chunk of esptool output to the terminal text: "\r" rewinds to the start of the line.
const applyChunk = (text, chunk) => {
    let out = text;
    chunk.split(/(\r|\n)/).forEach(tok => {
        if (tok === '\n') out += '\n';
        else if (tok === '\r') out = out.slice(0, out.lastIndexOf('\n') + 1);
        else out += tok;
    });
    return out;
};

class EspFlasher extends React.Component {
    constructor (props) {
        super(props);
        bindAll(this, [
            'handleConnect', 'handleDisconnect', 'handleErase', 'handleProgram', 'log',
            'handleSelect'
        ]);
        this.session = new EspSession(this.log);
        // The board's port when it was already connected; otherwise the browser asks (or reuses an allowed board).
        this.session.port = props.port || null;
        this.termRef = React.createRef();
        const options = FIRMWARES.filter(f => f.kinds.indexOf(props.option.webUpload.kind) !== -1);
        this.state = {
            text: 'ESP firmware flasher. Click Connect, pick your board\'s USB port, then Program.\n',
            connected: false,
            busy: false,
            options,
            firmwareId: options.length ? options[0].id : ''
        };
    }
    componentWillUnmount () {
        this.session.disconnect().catch(() => {});
    }
    log (chunk) {
        this.setState(s => ({text: applyChunk(s.text, chunk)}), () => {
            if (this.termRef.current) this.termRef.current.scrollTop = this.termRef.current.scrollHeight;
        });
    }
    async run (fn, keepConnected = true) {
        this.setState({busy: true});
        try {
            await fn();
        } catch (e) {
            this.log(`\nError: ${e.message || e}\n`);
            if (!keepConnected) this.setState({connected: false});
        }
        this.setState({busy: false});
    }
    handleSelect (e) {
        this.setState({firmwareId: e.target.value});
    }
    handleConnect () {
        // requestPort() inside connect() needs this click's user activation.
        this.run(async () => {
            await this.session.connect(this.props.port || null);
            this.setState({connected: true});
        }, false);
    }
    handleDisconnect () {
        this.run(async () => {
            await this.session.disconnect();
            this.setState({connected: false});
            this.log('Disconnected.\n');
        });
    }
    handleErase () {
        this.run(() => this.session.erase());
    }
    handleProgram () {
        this.run(async () => {
            const fw = this.state.options.find(f => f.id === this.state.firmwareId);
            const kind = this.props.option.webUpload.kind;
            this.log(`Loading "${fw.name}"...\n`);
            const files = await prebuiltFirmware(fw.dir, kind);
            await this.session.program(files, kind);
            await this.session.reset();
            this.log('Done. The board has been reset and is running the new firmware.\n' +
                'Close this window to see its output in the console.\n');
            // reset() leaves the stub; reconnect on the next action.
            await this.session.disconnect();
            this.setState({connected: false});
        });
    }
    render () {
        const {connected, busy, options, firmwareId, text} = this.state;
        return (
            <Modal
                className={styles.modalContent}
                contentLabel="ESP Firmware Flasher"
                headerClassName={styles.header}
                id="espFlasherModal"
                onRequestClose={this.props.onClose}
            >
                <Box className={styles.body}>
                    <Box style={{padding: '1rem 1.5rem 0'}}>
                        <div style={{fontSize: '0.8rem', fontWeight: 600, marginBottom: 6}}>{'Select Firmware:'}</div>
                        <select
                            disabled={busy}
                            onChange={this.handleSelect}
                            style={{width: '100%', padding: '0.5rem', borderRadius: 6}}
                            value={firmwareId}
                        >
                            {options.map(f => (
                                <option
                                    key={f.id}
                                    value={f.id}
                                >{f.name}</option>
                            ))}
                        </select>
                    </Box>
                    <Box
                        className={styles.terminalWarper}
                        style={{margin: '1rem 1.5rem'}}
                    >
                        <pre
                            ref={this.termRef}
                            style={{
                                margin: 0,
                                padding: '0.75rem',
                                height: '100%',
                                overflow: 'auto',
                                background: '#000',
                                color: '#fff',
                                fontSize: '0.75rem',
                                boxSizing: 'border-box'
                            }}
                        >{text}</pre>
                    </Box>
                    <Box
                        className={styles.bottomArea}
                        style={{flexDirection: 'row', justifyContent: 'center'}}
                    >
                        {connected ? (
                            <button
                                className={classNames(styles.connectionButton)}
                                disabled={busy}
                                onClick={this.handleDisconnect}
                            >{'Disconnect'}</button>
                        ) : (
                            <button
                                className={classNames(styles.connectionButton)}
                                disabled={busy}
                                onClick={this.handleConnect}
                            >{'Connect'}</button>
                        )}
                        <button
                            className={classNames(styles.connectionButton)}
                            disabled={busy || !connected}
                            onClick={this.handleErase}
                        >{'Erase'}</button>
                        <button
                            className={classNames(styles.connectionButton)}
                            disabled={busy || !connected}
                            onClick={this.handleProgram}
                        >{'Program'}</button>
                    </Box>
                </Box>
            </Modal>
        );
    }
}

EspFlasher.propTypes = {
    onClose: PropTypes.func.isRequired,
    port: PropTypes.object, // eslint-disable-line react/forbid-prop-types
    option: PropTypes.shape({
        webUpload: PropTypes.shape({kind: PropTypes.string})
    }).isRequired
};

export default EspFlasher;
