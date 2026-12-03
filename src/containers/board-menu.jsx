import PropTypes from 'prop-types';
import React from 'react';
import bindAll from 'lodash.bindall';
import {connect} from 'react-redux';

import VM from 'openblock-vm';
import {adminMode} from 'openblock-vm/src/io/web-uploader';

import {openSetupWizard, openUploadProgress} from '../reducers/modals';
import {startSetupWizard} from '../reducers/setup-wizard';

import BoardTools from './board-tools.jsx';
import MoreMenu from '../components/hardware-header/more-menu.jsx';
import styles from '../components/menu-bar/menu-bar.css';

// "Board" menu of the menu bar: board setup and the firmware, Wi-Fi and compile settings, in live mode as well as in
// upload mode (the hardware header under the stage only shows in upload mode).
class BoardMenu extends React.Component {
    constructor (props) {
        super(props);
        bindAll(this, ['handleWizard', 'handleInstall', 'renderMenu']);
    }
    handleWizard () {
        const option = this.props.vm.getWebUploadOption(this.props.deviceId);
        this.props.onStartWizard(!!(option && (option.liveBle || option.liveWifi)));
    }
    handleInstall () {
        this.props.vm.uploadFirmwareToPeripheral(this.props.deviceId);
        this.props.onOpenUploadProgress();
    }
    renderMenu (tools) {
        const {option, isEsp, hasWifiUpload} = tools;
        if (!option || typeof navigator === 'undefined' || !navigator.serial) return null;
        const items = [
            {label: 'Set up a new board', hint: 'Plug in, install, connect: step by step', onClick: this.handleWizard},
            option.firmware && {
                label: 'Install live firmware',
                hint: 'Put the live program on the board, or update it',
                onClick: this.handleInstall
            },
            isEsp && {label: 'Firmware tools', hint: 'Flash a ready-made ESP program', onClick: tools.onOpenFlasher},
            hasWifiUpload && {label: 'Wi-Fi and Bluetooth', hint: 'Upload without a cable', onClick: tools.onOpenWifi},
            adminMode() && {label: 'Compile', hint: 'Where programs are built', onClick: tools.onOpenCompile}
        ].filter(Boolean);
        return (
            <div className={styles.boardMenu}>
                <MoreMenu
                    items={items}
                    label="Board"
                />
            </div>
        );
    }
    render () {
        return (
            <BoardTools
                deviceId={this.props.deviceId}
                vm={this.props.vm}
            >
                {this.renderMenu}
            </BoardTools>
        );
    }
}

BoardMenu.propTypes = {
    deviceId: PropTypes.string,
    onOpenUploadProgress: PropTypes.func.isRequired,
    onStartWizard: PropTypes.func.isRequired,
    vm: PropTypes.instanceOf(VM).isRequired
};

const mapStateToProps = state => ({
    deviceId: state.scratchGui.device.deviceId
});

const mapDispatchToProps = dispatch => ({
    onOpenUploadProgress: () => dispatch(openUploadProgress()),
    onStartWizard: hasPowerStep => {
        dispatch(startSetupWizard(hasPowerStep));
        dispatch(openSetupWizard());
    }
});

export default connect(
    mapStateToProps,
    mapDispatchToProps
)(BoardMenu);
