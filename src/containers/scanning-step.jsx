import PropTypes from 'prop-types';
import React from 'react';
import bindAll from 'lodash.bindall';
import ScanningStepComponent from '../components/connection-modal/scanning-step.jsx';
import VM from 'openblock-vm';
import {getWifiSettings, setWifiSettings} from 'openblock-vm/src/io/web-uploader';

// The "Bluetooth board" tile (openblock-vm browser-serial BLE_ID): it gets a step-by-step guide before Chrome's popup.
const BLE_ID = '__webble__';

class ScanningStep extends React.Component {
    constructor (props) {
        super(props);
        bindAll(this, [
            'handlePeripheralListUpdate',
            'handlePeripheralScanTimeout',
            'handleClickListAll',
            'handleRefresh',
            'handleConnecting',
            'handleGuideBack',
            'handleGuideSearch',
            'handleChoose'
        ]);
        this.state = {
            scanning: true,
            peripheralList: [],
            guide: null // {peripheralId, name} while the cable-free guide is shown
        };
    }
    componentDidMount () {
        this.scanForPeripheral(this.props.isListAll);
        this.props.vm.on(
            'PERIPHERAL_LIST_UPDATE', this.handlePeripheralListUpdate);
        this.props.vm.on(
            'PERIPHERAL_SCAN_TIMEOUT', this.handlePeripheralScanTimeout);
    }
    componentWillUnmount () {
        // @todo: stop the peripheral scan here
        this.props.vm.removeListener(
            'PERIPHERAL_LIST_UPDATE', this.handlePeripheralListUpdate);
        this.props.vm.removeListener(
            'PERIPHERAL_SCAN_TIMEOUT', this.handlePeripheralScanTimeout);
    }
    scanForPeripheral (listAll) {
        this.props.vm.scanForPeripheral(this.props.deviceId, listAll);
    }
    handlePeripheralScanTimeout () {
        this.setState({
            scanning: false,
            peripheralList: []
        });
    }
    handlePeripheralListUpdate (newList) {
        // TODO: sort peripherals by signal strength? so they don't jump around
        const peripheralArray = Object.keys(newList).map(id =>
            newList[id]
        );
        this.setState({peripheralList: peripheralArray});
    }
    handleClickListAll () {
        this.props.onClickListAll(!this.props.isListAll);
        this.scanForPeripheral(!this.props.isListAll);
        this.setState({
            scanning: true,
            peripheralList: []
        });
    }
    handleConnecting (peripheralId, name) {
        if (peripheralId === BLE_ID) this.setState({guide: {peripheralId, name}});
        else this.props.onConnecting(peripheralId, name);
    }
    // "With cable" / "Without cable" in the browser. Upload (and putting the live program back) then go the same
    // way: over USB, or over Bluetooth (also after the board restarted into an uploaded program).
    handleChoose (e) {
        const id = e.currentTarget.getAttribute('data-id');
        setWifiSettings(Object.assign(getWifiSettings(), {mode: id === BLE_ID ? 'ble' : 'usb'}));
        this.handleConnecting(id, id === BLE_ID ? 'Bluetooth board' : 'USB board');
    }
    handleGuideBack () {
        this.setState({guide: null});
    }
    // Runs inside the button's click, so Chrome may open its Bluetooth popup.
    handleGuideSearch () {
        this.props.onConnecting(this.state.guide.peripheralId, this.state.guide.name);
    }
    handleRefresh () {
        this.scanForPeripheral(this.props.isListAll);
        this.setState({
            scanning: true,
            peripheralList: []
        });
    }
    render () {
        return (
            <ScanningStepComponent
                connectionSmallIconURL={this.props.connectionSmallIconURL}
                isSerialport={this.props.isSerialport}
                isListAll={this.props.isListAll}
                peripheralList={this.state.peripheralList}
                phase={this.state.phase}
                scanning={this.state.scanning}
                title={this.props.deviceId}
                deviceId={this.props.deviceId}
                onConnected={this.props.onConnected}
                guide={!!this.state.guide}
                onConnecting={this.handleConnecting}
                onGuideBack={this.handleGuideBack}
                onGuideSearch={this.handleGuideSearch}
                onClickListAll={this.handleClickListAll}
                onRefresh={this.handleRefresh}
                onChoose={this.handleChoose}
            />
        );
    }
}

ScanningStep.propTypes = {
    connectionSmallIconURL: PropTypes.string,
    isSerialport: PropTypes.bool.isRequired,
    isListAll: PropTypes.bool.isRequired,
    deviceId: PropTypes.string.isRequired,
    onConnected: PropTypes.func.isRequired,
    onConnecting: PropTypes.func.isRequired,
    onClickListAll: PropTypes.func.isRequired,
    vm: PropTypes.instanceOf(VM).isRequired
};

export default ScanningStep;
