import PropTypes from 'prop-types';
import React from 'react';
import bindAll from 'lodash.bindall';

import {getCompileSettings, setCompileSettings} from 'openblock-vm/src/io/web-uploader';

import Box from '../components/box/box.jsx';
import Modal from './modal.jsx';
import styles from '../components/hardware-dialog/hardware-dialog.css';

// Where programs are built: in this browser (Uno/Nano) and/or on compile services.
class CompileSettings extends React.Component {
    constructor (props) {
        super(props);
        bindAll(this, ['handleChange', 'handleSave']);
        this.state = getCompileSettings();
    }
    handleChange (e) {
        const t = e.target;
        this.setState({[t.name]: t.type === 'checkbox' ? t.checked : t.value});
    }
    handleSave () {
        setCompileSettings(this.state);
        this.props.onClose();
    }
    render () {
        const {local, urls, key} = this.state;
        return (
            <Modal
                className={styles.modalContent}
                contentLabel="Compile settings"
                id="compileSettingsModal"
                onRequestClose={this.props.onClose}
            >
                <Box className={styles.body}>
                    <div className={styles.group}>
                        <label className={styles.switch}>
                            <input
                                checked={local}
                                name="local"
                                onChange={this.handleChange}
                                type="checkbox"
                            />
                            <span className={styles.switchTrack} />
                            <span className={styles.switchText}>{'Build Uno and Nano programs in this browser'}</span>
                        </label>
                        <div className={styles.help}>
                            {'Works without internet. Other boards, and programs that use extra libraries, still ' +
                                'build on a compile service.'}
                        </div>
                    </div>
                    <div className={styles.group}>
                        <label
                            className={styles.groupTitle}
                            htmlFor="compile-urls"
                        >{'Compile services'}</label>
                        <input
                            className={styles.field}
                            id="compile-urls"
                            name="urls"
                            onChange={this.handleChange}
                            placeholder="https://compile.example.com/compile"
                            value={urls}
                        />
                        <div className={styles.help}>
                            {'Separate several addresses with commas. They are tried in order. A service on this ' +
                                'computer (port 20113) is always tried last.'}
                        </div>
                    </div>
                    <div className={styles.group}>
                        <label
                            className={styles.groupTitle}
                            htmlFor="compile-key"
                        >{'Access key'}</label>
                        <input
                            className={styles.field}
                            id="compile-key"
                            name="key"
                            onChange={this.handleChange}
                            type="password"
                            value={key}
                        />
                        <div className={styles.help}>{'Only needed if your compile service asks for one.'}</div>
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

CompileSettings.propTypes = {
    onClose: PropTypes.func.isRequired
};

export default CompileSettings;
