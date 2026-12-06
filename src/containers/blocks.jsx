import bindAll from 'lodash.bindall';
import debounce from 'lodash.debounce';
import defaultsDeep from 'lodash.defaultsdeep';
import makeToolboxXML from '../lib/make-toolbox-xml';
import {featureOfBlock, UPLOAD_ONLY} from 'openblock-vm/src/io/live/opcodes';
import PropTypes from 'prop-types';
import React from 'react';
import VMScratchBlocks from '../lib/blocks';
import VM from 'openblock-vm';
import MessageBoxType from '../lib/message-box.js';

import log from '../lib/log.js';
import Prompt from './prompt.jsx';
import BlocksComponent from '../components/blocks/blocks.jsx';
import ExtensionLibrary from './extension-library.jsx';
import DeviceLibrary from './device-library.jsx';
import extensionData from '../lib/libraries/extensions/index.jsx';
import CustomProcedures from './custom-procedures.jsx';
import errorBoundaryHOC from '../lib/error-boundary-hoc.jsx';
import {BLOCKS_DEFAULT_SCALE, STAGE_DISPLAY_SIZES} from '../lib/layout-constants';
import DropAreaHOC from '../lib/drop-area-hoc.jsx';
import DragConstants from '../lib/drag-constants';
import defineDynamicBlock from '../lib/define-dynamic-block';
import {getGeneratorNameFromDeviceType} from '../lib/code-generator';

import {connect} from 'react-redux';
import {updateToolbox, setIsUpdating} from '../reducers/toolbox';
import {showAlertWithTimeout} from '../reducers/alerts';
import {activateColorPicker} from '../reducers/color-picker';
import {closeExtensionLibrary, openSoundRecorder, openConnectionModal, closeDeviceLibrary} from '../reducers/modals';
import {activateCustomProcedures, deactivateCustomProcedures} from '../reducers/custom-procedures';
import {updateMetrics} from '../reducers/workspace-metrics';
import {setCodeEditorValue} from '../reducers/code';
import {setDeviceId, setDeviceName, setDeviceType} from '../reducers/device';
import {setSupportSwitchMode} from '../reducers/program-mode';
import {setBaudrate} from '../reducers/hardware-console';

import {
    activateTab,
    SOUNDS_TAB_INDEX
} from '../reducers/editor-tab';

const addFunctionListener = (object, property, callback) => {
    const oldFn = object[property];
    object[property] = function (...args) {
        const result = oldFn.apply(this, args);
        callback.apply(this, result);
        return result;
    };
};

const DroppableBlocks = DropAreaHOC([
    DragConstants.BACKPACK_CODE
])(BlocksComponent);

class Blocks extends React.Component {
    constructor (props) {
        super(props);
        this.ScratchBlocks = VMScratchBlocks(props.vm);
        bindAll(this, [
            'attachVM',
            'detachVM',
            'getToolboxXML',
            'handleBlocksInfoUpdate',
            'handleCategorySelected',
            'handleConnectionModalStart',
            'handleDeviceExtensionAdded',
            'handleExtensionNoLive',
            'handleFeatureMissing',
            'handleLiveBoardChange',
            'handleDeviceExtensionRemoved',
            'handleDeviceSelected',
            'handleDrop',
            'handleScratchExtensionAdded',
            'handleScratchExtensionRemoved',
            'handleStatusButtonUpdate',
            'handleOpenSoundRecorder',
            'handlePromptStart',
            'handlePromptCallback',
            'handlePromptClose',
            'handleToolboxUploadFinish',
            'handleCustomProceduresClose',
            'onCodeNeedUpdate',
            'onScriptGlowOn',
            'onScriptGlowOff',
            'onBlockGlowOn',
            'onBlockGlowOff',
            'onProgramModeUpdate',
            'onTargetsUpdate',
            'onVisualReport',
            'onActivateColorPicker',
            'onWorkspaceUpdate',
            'onWorkspaceMetricsChange',
            'setBlocks',
            'setLocale',
            'workspaceToCode'
        ]);
        this.ScratchBlocks.prompt = this.handlePromptStart;
        this.ScratchBlocks.statusButtonCallback = this.handleConnectionModalStart;
        this.ScratchBlocks.recordSoundCallback = this.handleOpenSoundRecorder;
        this.ScratchBlocks.alert = message => {
            this.props.onShowMessageBox(MessageBoxType.alert, message);
        };

        this.state = {
            prompt: null
        };
        this._pendingToolboxReset = false;
        this._lastEditingTargetId = null;
        this._renderReadyRaf = null;
        this._handleNewProject = () => { this._pendingToolboxReset = true; };
        this.onTargetsUpdate = debounce(this.onTargetsUpdate, 100);
        this.toolboxUpdateQueue = [];
        // Cache the serialized JSON for each registered block type so we can
        // skip re-registering blocks whose definition hasn't changed (avoids
        // "overwrites prior definition" warnings on BLOCKSINFO_UPDATE).
        this._blockJsonRegistry = {};
    }
    componentDidMount () {
        this.ScratchBlocks.FieldColourSlider.activateEyedropper_ = this.onActivateColorPicker;
        this.ScratchBlocks.Procedures.externalProcedureDefCallback = this.props.onActivateCustomProcedures;
        this.ScratchBlocks.ScratchMsgs.setLocale(this.props.locale);

        const workspaceConfig = defaultsDeep({},
            Blocks.defaultOptions,
            this.props.options,
            {rtl: this.props.isRtl, toolbox: this.props.toolboxXML}
        );
        this.workspace = this.ScratchBlocks.inject(this.blocks, workspaceConfig);

        // Register buttons under new callback keys for creating variables,
        // lists, and procedures from extensions.

        const toolboxWorkspace = this.workspace.getFlyout().getWorkspace();

        const varListButtonCallback = type =>
            (() => this.ScratchBlocks.Variables.createVariable(this.workspace, null, type));
        const procButtonCallback = () => {
            this.ScratchBlocks.Procedures.createProcedureDefCallback_(this.workspace);
        };

        toolboxWorkspace.registerButtonCallback('MAKE_A_VARIABLE', varListButtonCallback(''));
        toolboxWorkspace.registerButtonCallback('MAKE_A_LIST', varListButtonCallback('list'));
        toolboxWorkspace.registerButtonCallback('MAKE_A_PROCEDURE', procButtonCallback);

        // Store the xml of the toolbox that is actually rendered.
        // This is used in componentDidUpdate instead of prevProps, because
        // the xml can change while e.g. on the costumes tab.
        this._renderedToolboxXML = this.props.toolboxXML;

        // Store the programmode.
        // This is used in componentDidUpdate to control should update toolbox xml.
        this._programMode = this.props.isRealtimeMode;

        // Creat a flag to control insert spaces that have no actual function after a device is added,
        // to forcefully update the blocks in the flyout area. In order to avoid the problem of the
        // rendering of the flyout blocks is not triggered because the contents of the toolbox are
        // exactly the same when the device blocks have the same opcode but different drop - down menus.
        this.deviceFakeToolboxHead = '';

        // we actually never want the workspace to enable "refresh toolbox" - this basically re-renders the
        // entire toolbox every time we reset the workspace.  We call updateToolbox as a part of
        // componentDidUpdate so the toolbox will still correctly be updated
        this.setToolboxRefreshEnabled = this.workspace.setToolboxRefreshEnabled.bind(this.workspace);
        this.workspace.setToolboxRefreshEnabled = () => {
            this.setToolboxRefreshEnabled(false);
        };

        // @todo change this when blockly supports UI events
        addFunctionListener(this.workspace, 'translate', this.onWorkspaceMetricsChange);
        addFunctionListener(this.workspace, 'zoom', this.onWorkspaceMetricsChange);

        this.attachVM();
        // Only update blocks/vm locale when visible to avoid sizing issues
        // If locale changes while not visible it will get handled in didUpdate
        if (this.props.isVisible) {
            this.setLocale();
            // When the component mounts with isVisible=true (e.g. first entry from
            // the home screen), componentDidUpdate's isVisible:false→true path never
            // fires, so the resize + toolbox refresh it contains are skipped. Blockly's
            // inject() also runs before the browser has laid out the container, leaving
            // the workspace and flyout SVG sized to 0×0 — so the block palette renders
            // empty. A fixed timeout is unreliable: on a slow machine the container can
            // still be 0×0 when it fires, and then nothing re-measures afterwards.
            // Instead, wait deterministically until the container actually has layout.
            this._ensureWorkspaceRendered();
        }
    }
    /**
     * Robustly finalize the Blockly workspace/flyout layout after first mount.
     * Polls on animation frames until the container has non-zero dimensions
     * (i.e. the browser has laid it out), then forces a resize + toolbox refresh
     * so the palette and flyout render correctly regardless of machine speed.
     * Falls back after a capped number of frames so it can never loop forever.
     */
    _ensureWorkspaceRendered (attempt = 0) {
        const MAX_ATTEMPTS = 600; // ~10s at 60fps — generous headroom for slow machines
        // Bail if the component unmounted or the workspace was disposed mid-loop.
        if (!this.workspace || !this.blocks) {
            this._renderReadyRaf = null;
            return;
        }
        const rect = this.blocks.getBoundingClientRect();
        const hasLayout = rect.width > 0 && rect.height > 0;
        if (hasLayout) {
            this._renderReadyRaf = null;
            // Container is laid out — re-measure Blockly and repopulate the toolbox.
            if (typeof this.ScratchBlocks.svgResize === 'function') {
                this.ScratchBlocks.svgResize(this.workspace);
            }
            window.dispatchEvent(new Event('resize'));
            this.requestToolboxUpdate();
            // Guarantee the flyout isn't blank: if no category is selected yet,
            // open Motion (always the first built-in category).
            requestAnimationFrame(() => {
                if (this.workspace && this.workspace.toolbox_ &&
                    !this.workspace.toolbox_.getSelectedCategoryId()) {
                    try {
                        this.workspace.toolbox_.setSelectedCategoryById('motion');
                    } catch (_) { /* category not present yet — next update handles it */ }
                }
            });
            // The flyout is built once here, often before the web font finishes loading, which
            // leaves width-sensitive blocks (notably the ML category) compressed. Rebuild it once
            // the font is ready so the cached flyout is measured correctly — even if the user
            // never re-enters the category (clicking it only scrolls).
            this._remeasureFlyout();
            return;
        }
        if (attempt >= MAX_ATTEMPTS) {
            this._renderReadyRaf = null;
            return;
        }
        this._renderReadyRaf = requestAnimationFrame(() => this._ensureWorkspaceRendered(attempt + 1));
    }
    shouldComponentUpdate (nextProps, nextState) {
        return (
            this.state.prompt !== nextState.prompt ||
            this.props.isVisible !== nextProps.isVisible ||
            this._renderedToolboxXML !== nextProps.toolboxXML ||
            this.props.extensionLibraryVisible !== nextProps.extensionLibraryVisible ||
            this.props.customProceduresVisible !== nextProps.customProceduresVisible ||
            this.props.locale !== nextProps.locale ||
            this.props.anyModalVisible !== nextProps.anyModalVisible ||
            this.props.stageSize !== nextProps.stageSize ||
            this.props.isRealtimeMode !== nextProps.isRealtimeMode ||
            this.props.isCodeEditorLocked !== nextProps.isCodeEditorLocked
        );
    }
    componentDidUpdate (prevProps) {
        // If any modals are open, call hideChaff to close z-indexed field editors
        if (this.props.anyModalVisible && !prevProps.anyModalVisible) {
            this.ScratchBlocks.hideChaff();
        }

        // If program mode changed, call functio to update the toolbox
        if (this.props.isRealtimeMode !== this._programMode) {
            // Clear possible errors witch print in to code editor.
            this.props.onSetCodeEditorValue('');
            this.onProgramModeUpdate();
            this.onCodeNeedUpdate(); // the code view shows in both modes when a board is selected
        }

        // Only rerender the toolbox when the blocks are visible and the xml is
        // different from the previously rendered toolbox xml.
        // Do not check against prevProps.toolboxXML because that may not have been rendered.
        if (this.props.isVisible && this.props.toolboxXML !== this._renderedToolboxXML) {
            this.requestToolboxUpdate();
        }

        if (this.props.isCodeEditorLocked && this.props.isCodeEditorLocked !== prevProps.isCodeEditorLocked) {
            this.onCodeNeedUpdate();
        }

        if (this.props.isVisible === prevProps.isVisible) {
            if (this.props.stageSize !== prevProps.stageSize) {
                // force workspace to redraw for the new stage size
                window.dispatchEvent(new Event('resize'));
            }
            return;
        }
        // @todo hack to resize blockly manually in case resize happened while hidden
        // @todo hack to reload the workspace due to gui bug #413
        if (this.props.isVisible) { // Scripts tab
            this.workspace.setVisible(true);
            if (prevProps.locale !== this.props.locale || this.props.locale !== this.props.vm.getLocale()) {
                // call setLocale if the locale has changed, or changed while the blocks were hidden.
                // vm.getLocale() will be out of sync if locale was changed while not visible
                this.setLocale();
            } else {
                this.props.vm.refreshWorkspace();
                this.requestToolboxUpdate();
            }

            window.dispatchEvent(new Event('resize'));
        } else {
            this.workspace.setVisible(false);
        }
    }
    componentWillUnmount () {
        this.detachVM();
        this.workspace.dispose();
        clearTimeout(this.toolboxUpdateTimeout);
        clearTimeout(this.getXMLAndUpdateToolboxTimeout);
        clearTimeout(this._remeasureTimer);
        clearTimeout(this._remeasureSecondTimer);
        if (this._renderReadyRaf) {
            cancelAnimationFrame(this._renderReadyRaf);
            this._renderReadyRaf = null;
        }
        if (this._remeasureRaf) {
            cancelAnimationFrame(this._remeasureRaf);
            this._remeasureRaf = null;
        }
    }
    requestToolboxUpdate () {
        clearTimeout(this.toolboxUpdateTimeout);
        this.toolboxUpdateTimeout = setTimeout(() => {
            this.updateToolbox();
        }, 0);
    }
    setLocale (refreshWorkspace = true) {
        this.ScratchBlocks.ScratchMsgs.setLocale(this.props.locale);
        this.props.vm.setLocale(this.props.locale, this.props.messages)
            .then(() => {
                this.workspace.getFlyout().setRecyclingEnabled(false);
                if (refreshWorkspace) {
                    this.props.vm.refreshWorkspace();
                }
                this.requestToolboxUpdate();
                this.withToolboxUpdates(() => {
                    this.workspace.getFlyout().setRecyclingEnabled(true);
                });
            });
    }
    onProgramModeUpdate () {
        if (this.props.isRealtimeMode) {
            this.ScratchBlocks.ProgramMode.setProgramMode(this.ScratchBlocks.ProgramMode.REALTIME);
        } else {
            this.ScratchBlocks.ProgramMode.setProgramMode(this.ScratchBlocks.ProgramMode.UPLOAD);
        }
        this._programMode = this.props.isRealtimeMode;
        const toolboxXML = this.getToolboxXML();
        if (toolboxXML) {
            this.props.updateToolboxState(toolboxXML);
        }
        this.markWorkspaceUnsupported();
    }
    updateToolbox () {
        this.toolboxUpdateTimeout = false;

        this.props.onToolboxWillUpdate();

        const categoryId = this._pendingToolboxReset
            ? null
            : this.workspace.toolbox_.getSelectedCategoryId();
        const offset = this._pendingToolboxReset
            ? 0
            : this.workspace.toolbox_.getCategoryScrollOffset();
        // Recycled flyout blocks keep their old disabled state (scratch-blocks reads the attribute only for new
        // blocks), so rebuild them once when the live-mode greying changed.
        const greyed = xml => ((xml || '').match(/<block type="[^"]+" disabled="true"/g) || []).join();
        const greyingChanged = greyed(this.props.toolboxXML) !== greyed(this._renderedToolboxXML);
        if (greyingChanged) this.workspace.getFlyout().setRecyclingEnabled(false);
        this.workspace.updateToolbox(this.props.toolboxXML);
        this._renderedToolboxXML = this.props.toolboxXML;

        // In order to catch any changes that mutate the toolbox during "normal runtime"
        // (variable changes/etc), re-enable toolbox refresh.
        // Using the setter function will rerender the entire toolbox which we just rendered.
        this.workspace.toolboxRefreshEnabled_ = true;

        if (this._pendingToolboxReset) {
            this._pendingToolboxReset = false;
            // Select Motion (always the first category) so the flyout isn't blank on
            // new project load. setFlyoutScrollPos(0) alone only scrolls the sidebar;
            // it never opens a category, leaving the blocks area visually empty.
            this.workspace.toolbox_.setSelectedCategoryById('motion');
        } else if (categoryId) {
            // workspace.updateToolbox() rebuilds the toolbox and may reset the selected
            // category to null. Explicitly re-select the previously active category so
            // the flyout re-renders with up-to-date block content (e.g. after switching
            // from Stage to Sprite, or after an ML extension toolbox update).
            // setSelectedCategoryById both restores the sidebar highlight AND re-renders
            // the flyout — unlike refreshToolboxSelection_() which shows nothing when
            // updateToolbox() cleared the selection.
            this.workspace.toolbox_.setSelectedCategoryById(categoryId);

            // Extension categories (ML models, etc.) include FieldImage icons and
            // VALUE_INPUT shadow blocks whose dimensions aren't finalized until after
            // the browser paints.  Re-select after two animation frames so Scratch
            // Blocks can re-measure and fix any compressed blocks.
            // Skipped for built-in categories to avoid unnecessary flyout rebuilds on
            // every variable change.
            const BUILTIN_CATEGORIES = new Set([
                'motion', 'looks', 'sound', 'events', 'control',
                'sensing', 'operators', 'data', 'myBlocks', 'images'
            ]);
            if (!BUILTIN_CATEGORIES.has(categoryId)) {
                requestAnimationFrame(() => {
                    requestAnimationFrame(() => {
                        if (this.workspace &&
                            this.workspace.toolbox_.getSelectedCategoryId() === categoryId) {
                            this.workspace.toolbox_.setSelectedCategoryById(categoryId);
                        }
                    });
                });
            }
        }

        if (greyingChanged) this.workspace.getFlyout().setRecyclingEnabled(true);

        const queue = this.toolboxUpdateQueue;
        this.toolboxUpdateQueue = [];
        queue.forEach(fn => fn());
    }

    withToolboxUpdates (fn) {
        // if there is a queued toolbox update, we need to wait
        if (this.toolboxUpdateTimeout) {
            this.toolboxUpdateQueue.push(fn);
        } else {
            fn();
        }
    }

    attachVM () {
        this.workspace.addChangeListener(this.props.vm.blockListener);
        // New or loaded blocks get the live-mode badge too.
        this.workspace.addChangeListener(event => {
            if (event.type === 'create') this.markWorkspaceUnsupportedSoon();
        });
        this.flyoutWorkspace = this.workspace
            .getFlyout()
            .getWorkspace();
        this.flyoutWorkspace.addChangeListener(this.props.vm.flyoutBlockListener);
        this.flyoutWorkspace.addChangeListener(this.props.vm.monitorBlockListener);
        this.props.vm.addListener('SCRIPT_GLOW_ON', this.onScriptGlowOn);
        this.props.vm.addListener('SCRIPT_GLOW_OFF', this.onScriptGlowOff);
        this.props.vm.addListener('BLOCK_GLOW_ON', this.onBlockGlowOn);
        this.props.vm.addListener('BLOCK_GLOW_OFF', this.onBlockGlowOff);
        this.props.vm.addListener('VISUAL_REPORT', this.onVisualReport);
        this.props.vm.addListener('workspaceUpdate', this.onWorkspaceUpdate);
        this.props.vm.addListener('targetsUpdate', this.onTargetsUpdate);
        this.props.vm.addListener('SCRATCH_EXTENSION_ADDED', this.handleScratchExtensionAdded);
        this.props.vm.addListener('SCRATCH_EXTENSION_REMOVED', this.handleScratchExtensionRemoved);
        this.props.vm.addListener('DEVICE_EXTENSION_ADDED', this.handleDeviceExtensionAdded);
        this.props.vm.addListener('DEVICE_EXTENSION_REMOVED', this.handleDeviceExtensionRemoved);
        this.props.vm.addListener('DEVICE_EXTENSION_NO_LIVE', this.handleExtensionNoLive);
        this.props.vm.addListener('LIVE_FEATURE_MISSING', this.handleFeatureMissing);
        this.props.vm.addListener('PERIPHERAL_REALTIME_CONNECT_SUCCESS', this.handleLiveBoardChange);
        this.props.vm.addListener('PERIPHERAL_DISCONNECTED', this.handleLiveBoardChange);
        this.props.vm.addListener('BLOCKSINFO_UPDATE', this.handleBlocksInfoUpdate);
        this.props.vm.addListener('PERIPHERAL_CONNECTED', this.handleStatusButtonUpdate);
        this.props.vm.addListener('PERIPHERAL_DISCONNECTED', this.handleStatusButtonUpdate);
        this.props.vm.addListener('CODE_NEED_UPDATE', this.onCodeNeedUpdate);
        this.props.vm.addListener('TOOLBOX_UPLOAD_FINISH', this.handleToolboxUploadFinish);
        window.addEventListener('robocoders:new-project', this._handleNewProject);
    }
    detachVM () {
        window.removeEventListener('robocoders:new-project', this._handleNewProject);
        this.props.vm.removeListener('SCRIPT_GLOW_ON', this.onScriptGlowOn);
        this.props.vm.removeListener('SCRIPT_GLOW_OFF', this.onScriptGlowOff);
        this.props.vm.removeListener('BLOCK_GLOW_ON', this.onBlockGlowOn);
        this.props.vm.removeListener('BLOCK_GLOW_OFF', this.onBlockGlowOff);
        this.props.vm.removeListener('VISUAL_REPORT', this.onVisualReport);
        this.props.vm.removeListener('workspaceUpdate', this.onWorkspaceUpdate);
        this.props.vm.removeListener('targetsUpdate', this.onTargetsUpdate);
        this.props.vm.removeListener('SCRATCH_EXTENSION_ADDED', this.handleScratchExtensionAdded);
        this.props.vm.removeListener('SCRATCH_EXTENSION_REMOVED', this.handleScratchExtensionRemoved);
        this.props.vm.removeListener('DEVICE_EXTENSION_ADDED', this.handleDeviceExtensionAdded);
        this.props.vm.removeListener('DEVICE_EXTENSION_NO_LIVE', this.handleExtensionNoLive);
        this.props.vm.removeListener('LIVE_FEATURE_MISSING', this.handleFeatureMissing);
        this.props.vm.removeListener('PERIPHERAL_REALTIME_CONNECT_SUCCESS', this.handleLiveBoardChange);
        this.props.vm.removeListener('PERIPHERAL_DISCONNECTED', this.handleLiveBoardChange);
        this.props.vm.removeListener('DEVICE_EXTENSION_REMOVED', this.handleDeviceExtensionRemoved);
        this.props.vm.removeListener('BLOCKSINFO_UPDATE', this.handleBlocksInfoUpdate);
        this.props.vm.removeListener('PERIPHERAL_CONNECTED', this.handleStatusButtonUpdate);
        this.props.vm.removeListener('PERIPHERAL_DISCONNECTED', this.handleStatusButtonUpdate);
        this.props.vm.removeListener('CODE_NEED_UPDATE', this.onCodeNeedUpdate);
        this.props.vm.removeListener('TOOLBOX_UPLOAD_FINISH', this.handleToolboxUploadFinish);
    }

    updateToolboxBlockValue (id, value) {
        this.withToolboxUpdates(() => {
            const block = this.workspace
                .getFlyout()
                .getWorkspace()
                .getBlockById(id);
            if (block) {
                block.inputList[0].fieldRow[0].setValue(value);
            }
        });
    }

    onTargetsUpdate () {
        if (this.props.vm.editingTarget && this.workspace.getFlyout()) {
            ['glide', 'move', 'set'].forEach(prefix => {
                this.updateToolboxBlockValue(`${prefix}x`, Math.round(this.props.vm.editingTarget.x).toString());
                this.updateToolboxBlockValue(`${prefix}y`, Math.round(this.props.vm.editingTarget.y).toString());
            });

            // When the editing target changes (sprite added, sprite selected, sprite deleted),
            // onWorkspaceUpdate fires before vm.editingTarget is updated — so getToolboxXML()
            // still returns Stage XML, the toolbox sees no change, and the flyout stays stale.
            // Detect the target switch here (after the target is fully set) and force a
            // toolbox regeneration so Motion blocks correctly appear for the new sprite.
            const newId = this.props.vm.editingTarget.id;
            if (newId !== this._lastEditingTargetId) {
                this._lastEditingTargetId = newId;
                const toolboxXML = this.getToolboxXML();
                if (toolboxXML) {
                    this.props.updateToolboxState(toolboxXML);
                }
            }
        }
    }
    onWorkspaceMetricsChange () {
        const target = this.props.vm.editingTarget;
        if (target && target.id) {
            // Dispatch updateMetrics later, since onWorkspaceMetricsChange may be (very indirectly)
            // called from a reducer, i.e. when you create a custom procedure.
            // TODO: Is this a vehement hack?
            setTimeout(() => {
                this.props.updateMetrics({
                    targetID: target.id,
                    scrollX: this.workspace.scrollX,
                    scrollY: this.workspace.scrollY,
                    scale: this.workspace.scale
                });
            }, 0);
        }
    }
    onScriptGlowOn (data) {
        this.workspace.glowStack(data.id, true);
    }
    onScriptGlowOff (data) {
        this.workspace.glowStack(data.id, false);
    }
    onBlockGlowOn (data) {
        this.workspace.glowBlock(data.id, true);
    }
    onBlockGlowOff (data) {
        this.workspace.glowBlock(data.id, false);
    }
    onVisualReport (data) {
        this.workspace.reportValue(data.id, data.value);
    }
    onActivateColorPicker (callback) {
        if (this.props.isRealtimeMode) {
            this.props.onActivateColorPicker(callback);
        }
    }
    /**
     * Why a block cannot run in live mode: 'upload' (it has no live version) or 'firmware' (the connected board's
     * firmware lacks the part it needs); null when it can.
     * @param {string} type - block type.
     * @return {?string} the reason.
     */
    liveUnsupported (type) {
        if (!this.props.isRealtimeMode) return null;
        const need = featureOfBlock(type);
        if (need === UPLOAD_ONLY) return 'upload';
        // A block extension's block with no live version (no live.js, as in the desktop app's own extension copy).
        const runtime = this.props.vm.runtime;
        if (runtime.isDeviceExtensionLoaded(type.split('_')[0]) && !runtime.getOpcodeFunction(type)) return 'upload';
        if (!need) return null;
        const info = this.props.vm.getPeripheralInfo(this.props.deviceId);
        const features = info && info.firmware ? info.firmware.features : null;
        return features !== null && !(features & need) ? 'firmware' : null;
    }
    // Blocks the live mode cannot run are shown disabled in the palette (they cannot be dragged out).
    markToolboxUnsupported (xml) {
        if (!xml || !this.props.isRealtimeMode) return xml;
        return xml.replace(/<block type="([^"]+)"/g, (match, type) => (
            this.liveUnsupported(type) ? `${match} disabled="true"` : match));
    }
    // Blocks already in the workspace that live mode cannot run are greyed out, with a tooltip that says why.
    markWorkspaceUnsupported () {
        if (!this.workspace) return;
        this.workspace.getAllBlocks().forEach(block => {
            const root = block.getSvgRoot && block.getSvgRoot();
            if (!root || !root.classList) return;
            const reason = this.liveUnsupported(block.type);
            const marked = root.classList.contains('liveUnsupported');
            if (reason && !marked) {
                root.classList.add('liveUnsupported');
                block.liveOriginalTooltip = block.tooltip;
                block.setTooltip(reason === 'upload' ? 'This block only works in Upload mode.' :
                    'This board\'s live firmware cannot run this block. Use Upload mode or update the firmware.');
            } else if (!reason && marked) {
                root.classList.remove('liveUnsupported');
                block.setTooltip(block.liveOriginalTooltip || '');
            }
        });
    }
    // Loading a project creates many blocks at once: one scan after they are all there.
    markWorkspaceUnsupportedSoon () {
        window.clearTimeout(this._markTimer);
        this._markTimer = window.setTimeout(() => this.markWorkspaceUnsupported(), 100);
    }
    handleLiveBoardChange () {
        const toolboxXML = this.getToolboxXML();
        if (toolboxXML) this.props.updateToolboxState(toolboxXML);
        this.markWorkspaceUnsupported();
    }
    getToolboxXML () {
        // Use try/catch because this requires digging pretty deep into the VM
        // Code inside intentionally ignores several error situations (no stage, etc.)
        // Because they would get caught by this try/catch
        try {
            let {editingTarget: target, runtime} = this.props.vm;
            const stage = runtime.getTargetForStage();
            if (!target) target = stage; // If no editingTarget, use the stage

            const stageCostumes = stage.getCostumes();
            const targetCostumes = target.getCostumes();
            const targetSounds = target.getSounds();
            const dynamicBlocksXML = this.props.vm.runtime.getBlocksXML(target);

            const device = this.props.deviceData.find(item => item.deviceId === this.props.deviceId);

            return this.markToolboxUnsupported(makeToolboxXML(false, device, target.isStage, target.id,
                dynamicBlocksXML,
                this.props.isRealtimeMode,
                targetCostumes[targetCostumes.length - 1].name,
                stageCostumes[stageCostumes.length - 1].name,
                targetSounds.length > 0 ? targetSounds[targetSounds.length - 1].name : ''
            ));
        } catch (error) {
            log.warn(error);
            return null;
        }
    }
    onWorkspaceUpdate (data) {
        // When we change sprites, update the toolbox to have the new sprite's blocks
        const toolboxXML = this.getToolboxXML();
        if (toolboxXML) {
            this.props.updateToolboxState(toolboxXML);
        }

        if (this.props.vm.editingTarget && !this.props.workspaceMetrics.targets[this.props.vm.editingTarget.id]) {
            this.onWorkspaceMetricsChange();
        }

        // Remove and reattach the workspace listener (but allow flyout events)
        this.workspace.removeChangeListener(this.props.vm.blockListener);
        const dom = this.ScratchBlocks.Xml.textToDom(data.xml);
        try {
            this.ScratchBlocks.Xml.clearWorkspaceAndLoadFromXml(dom, this.workspace);
        } catch (error) {
            // The workspace is likely incomplete. What did update should be
            // functional.
            //
            // Instead of throwing the error, by logging it and continuing as
            // normal lets the other workspace update processes complete in the
            // gui and vm, which lets the vm run even if the workspace is
            // incomplete. Throwing the error would keep things like setting the
            // correct editing target from happening which can interfere with
            // some blocks and processes in the vm.
            if (error.message) {
                error.message = `Workspace Update Error: ${error.message}`;
            }
            log.error(error);
        }
        this.workspace.addChangeListener(this.props.vm.blockListener);

        if (this.props.vm.editingTarget && this.props.workspaceMetrics.targets[this.props.vm.editingTarget.id]) {
            const {scrollX, scrollY, scale} = this.props.workspaceMetrics.targets[this.props.vm.editingTarget.id];
            this.workspace.scrollX = scrollX;
            this.workspace.scrollY = scrollY;
            this.workspace.scale = scale;
            this.workspace.resize();
        }

        // Clear the undo state of the workspace since this is a
        // fresh workspace and we don't want any changes made to another sprites
        // workspace to be 'undone' here.
        this.workspace.clearUndo();
    }
    handleScratchExtensionAdded (extensionInfo) {
        const {deviceId, categoryInfoArray} = extensionInfo;

        if (deviceId) {
            const dev = this.props.deviceData.find(ext => ext.deviceId === deviceId);
            this.props.onDeviceSelected(dev.deviceId, dev.name, dev.type);
            this.ScratchBlocks.Device.setDevice(dev.deviceId, dev.type);
            if (dev.defaultBaudRate) {
                this.props.onSetBaudrate(dev.defaultBaudRate);
            }

            const supportUploadMode = dev.programMode.includes('upload');
            const supportRealtimeMode = dev.programMode.includes('realtime');

            // eslint-disable-next-line no-negated-condition
            if (supportUploadMode && supportRealtimeMode) {
                this.props.onSetSupportSwitchMode(true);

                const defaultProgramMode = dev.defaultProgramMode;
                if (dev.programMode.includes(defaultProgramMode)) {
                    if (defaultProgramMode === 'upload') {
                        this.props.vm.runtime.setRealtimeMode(false);
                    } else {
                        this.props.vm.runtime.setRealtimeMode(true);
                    }
                }

            } else {
                if (supportUploadMode) {
                    this.props.vm.runtime.setRealtimeMode(false);
                } else {
                    this.props.vm.runtime.setRealtimeMode(true);
                }
                this.props.onSetSupportSwitchMode(false);
            }

            if (this.deviceFakeToolboxHead) {
                this.deviceFakeToolboxHead = '';
            } else {
                this.deviceFakeToolboxHead = ' ';
            }
        }

        categoryInfoArray.forEach(categoryInfo => {
            const defineBlocks = blockInfoArray => {
                if (blockInfoArray && blockInfoArray.length > 0) {
                    const staticBlocksJson = [];
                    const dynamicBlocksInfo = [];
                    blockInfoArray.forEach(blockInfo => {
                        if (blockInfo.info && blockInfo.info.isDynamic) {
                            dynamicBlocksInfo.push(blockInfo);
                        } else if (blockInfo.json) {
                            staticBlocksJson.push(blockInfo.json);
                        }
                        // otherwise it's a non-block entry such as '---'
                    });

                    // Only (re-)register a block if its JSON has changed since last time.
                    // This prevents "overwrites prior definition" warnings when BLOCKSINFO_UPDATE
                    // fires repeatedly with the same static block definitions.
                    const changedJson = staticBlocksJson.filter(json => {
                        const key = JSON.stringify(json);
                        if (this._blockJsonRegistry[json.type] === key) return false;
                        this._blockJsonRegistry[json.type] = key;
                        return true;
                    });
                    if (changedJson.length > 0) {
                        this.ScratchBlocks.defineBlocksWithJsonArray(changedJson);
                    }
                    dynamicBlocksInfo.forEach(blockInfo => {
                        // This is creating the block factory / constructor -- NOT a specific instance of the block.
                        // The factory should only know static info about the block: the category info and the opcode.
                        // Anything else will be picked up from the XML attached to the block instance.
                        const extendedOpcode = `${categoryInfo.id}_${blockInfo.info.opcode}`;
                        const blockDefinition =
                            defineDynamicBlock(this.ScratchBlocks, categoryInfo, blockInfo, extendedOpcode);
                        this.ScratchBlocks.Blocks[extendedOpcode] = blockDefinition;
                    });
                }
            };

            // openblock-blocks implements a menu or custom field as a special kind of block ("shadow" block)
            // these actually define blocks and MUST run regardless of the UI state
            defineBlocks(
                Object.getOwnPropertyNames(categoryInfo.customFieldTypes)
                    .map(fieldTypeName => categoryInfo.customFieldTypes[fieldTypeName].scratchBlocksDefinition));
            defineBlocks(categoryInfo.menus);
            defineBlocks(categoryInfo.blocks);
        });

        // Update the toolbox with new blocks if possible, use timeout to let props update first
        setTimeout(() => {
            const toolboxXML = this.getToolboxXML();
            if (toolboxXML) {
                this.props.updateToolboxState(this.deviceFakeToolboxHead + toolboxXML);
            }
        }, 0);
    }
    handleScratchExtensionRemoved (extensionInfo) {
        if (extensionInfo && extensionInfo.deviceId) {
            this.props.onDeviceSelected(null, null, null);
            this.props.vm.runtime.setRealtimeMode(true);
            this.props.onSetSupportSwitchMode(false);
        }
        const toolboxXML = this.getToolboxXML();
        if (toolboxXML) {
            this.props.updateToolboxState(this.deviceFakeToolboxHead + toolboxXML);
        }
    }
    handleExtensionNoLive () {
        this.props.onExtensionNeedsUpload();
    }

    handleFeatureMissing () {
        this.props.onBoardLacksFeature();
    }

    handleDeviceExtensionAdded (deviceExtensionsRegister) {
        if (deviceExtensionsRegister.defineMessages) {
            this.ScratchBlocks = deviceExtensionsRegister.defineMessages(this.ScratchBlocks);
        }
        if (deviceExtensionsRegister.defineGenerators) {
            this.ScratchBlocks = deviceExtensionsRegister.defineGenerators(this.ScratchBlocks);
        }
        if (deviceExtensionsRegister.defineBlocks) {
            this.ScratchBlocks = deviceExtensionsRegister.defineBlocks(this.ScratchBlocks);
        }

        this.setLocale(false);

        const toolboxXML = this.getToolboxXML();
        if (toolboxXML) {
            this.props.updateToolboxState(toolboxXML);
        }
    }
    handleDeviceExtensionRemoved () {
        const toolboxXML = this.getToolboxXML();
        if (toolboxXML) {
            this.props.updateToolboxState(toolboxXML);
        }
    }
    /* ── Rebuild & re-measure the flyout so freshly-registered blocks render at correct size ──
       IMPORTANT: setSelectedCategoryById() only SCROLLS the flyout — it does NOT rebuild it.
       The flyout is built once (via toolbox.showAll_ → flyout.show()) and, if that happens
       before the web font loads or before the ML blocks' data-URI SVG icons decode, the block
       text/widths are measured wrong and render compressed. The only way to fix it is to REBUILD
       the flyout: toolbox.refreshSelection() → showAll_() re-renders every block. We disable block
       recycling first so fresh instances are created (recycled blocks keep stale compressed widths),
       then restore the scroll to the previously-selected category.
       Triggered after fonts are ready (deterministic — resolves immediately if already loaded) plus
       a couple of delayed passes for async icon decode. */
    _remeasureFlyout () {
        // DEBOUNCED to a SINGLE rebuild. Rebuilding the flyout repeatedly (the watcher polls,
        // the export flow refreshes, and category clicks all call this) made dynamic-menu
        // fields (e.g. the class-label dropdown) duplicate their text. Collapse all triggers
        // into ONE rebuild that runs after fonts are ready + a short settle for icon decode.
        clearTimeout(this._remeasureTimer);
        const doRebuild = () => {
            const ws = this.workspace;
            if (!ws || !ws.toolbox_ || typeof ws.toolbox_.refreshSelection !== 'function') return;
            // Rebuild regardless of which category is selected: the flyout is one continuous list
            // built ONCE (often before the web font / layout settle), and clicking a category only
            // SCROLLS — so the ML blocks must be re-measured by a real rebuild. Safe as a single
            // debounced pass now that getClassLabels returns [label,label] pairs.
            const selId = (ws.toolbox_.selectedItem_ &&
                typeof ws.toolbox_.getSelectedCategoryId === 'function')
                ? ws.toolbox_.getSelectedCategoryId() : null;
            const flyout = ws.getFlyout && ws.getFlyout();
            if (flyout && flyout.setRecyclingEnabled) flyout.setRecyclingEnabled(false);
            // The ML extension load path leaves toolboxRefreshEnabled_ false (see _regenerateToolbox);
            // re-enable it so neither this rebuild nor Blockly's own refresh is a silent no-op.
            ws.toolboxRefreshEnabled_ = true;
            ws.toolbox_.refreshSelection();             // rebuild + re-measure ALL flyout blocks
            if (selId) ws.toolbox_.setSelectedCategoryById(selId);  // restore scroll position
            if (flyout && flyout.setRecyclingEnabled) {
                setTimeout(() => { try { flyout.setRecyclingEnabled(true); } catch (_) { /* noop */ } }, 80);
            }
        };
        const rebuild = (attempt = 0) => {
            this._remeasureTimer = null;
            try {
                // PRODUCTION FIX: the flyout is frequently built before the blocks panel has real
                // dimensions (0×0) — e.g. opening a .rc with an ML model, or "Use in Blocks". Then
                // getComputedTextLength returns 0, the ML blocks render compressed, and nothing
                // re-measures them. WAIT (via rAF) until the container is actually laid out, THEN
                // rebuild so measurements are correct.
                const rect = this.blocks && this.blocks.getBoundingClientRect();
                if (rect && (rect.width === 0 || rect.height === 0) && attempt < 120) {
                    this._remeasureRaf = requestAnimationFrame(() => rebuild(attempt + 1));
                    return;
                }
                doRebuild();
                // One more pass after the data-URI SVG icons have had time to decode — their async
                // decode can leave the first measurement slightly off.
                clearTimeout(this._remeasureSecondTimer);
                this._remeasureSecondTimer = setTimeout(doRebuild, 350);
            } catch (_) { /* non-fatal */ }
        };
        const schedule = () => {
            clearTimeout(this._remeasureTimer);
            this._remeasureTimer = setTimeout(() => rebuild(0), 250);
        };
        // Wait for web fonts (deterministic), then a layout-aware rebuild.
        if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
            document.fonts.ready.then(schedule).catch(schedule);
        } else {
            schedule();
        }
    }
    handleBlocksInfoUpdate (extensionInfo) {
        this.handleScratchExtensionAdded(extensionInfo);
        // Rebuild the flyout on ANY extension-blocks update. Two distinct payload shapes reach
        // here: a fresh registration (`{id, ...}`) AND a re-registration fired by
        // extensionManager.refreshBlocks() → BLOCKSINFO_UPDATE, whose payload is
        // `{categoryInfoArray}` with NO top-level `id`. The old `extensionInfo.id`-only gate
        // skipped the refreshBlocks case — so when ML class labels change, the regenerated
        // per-class reporter blocks (returnLabel_x) never reached the on-screen flyout (which is
        // built once; category clicks only SCROLL it), leaving STALE names even though the
        // dynamic dropdown updated. Rebuild for both shapes so the static blocks follow renames.
        if (extensionInfo && (extensionInfo.id || extensionInfo.categoryInfoArray)) {
            this._remeasureFlyout();
        }
    }
    handleCategorySelected (categoryId) {
        const extension = extensionData.find(ext => ext.extensionId === categoryId);
        if (extension && extension.launchPeripheralConnectionFlow) {
            this.handleConnectionModalStart();
        }

        this.withToolboxUpdates(() => {
            this.workspace.toolbox_.setSelectedCategoryById(categoryId);
        });

        // The Machine Learning category's blocks carry data-URI SVG icons that decode
        // asynchronously, so the flyout (built on first show) often renders them compressed.
        // setSelectedCategoryById only SCROLLS — it can't fix this — so REBUILD the flyout
        // (see _remeasureFlyout) once fonts/icons are ready.
        if (categoryId === 'teachableMachine') {
            this._remeasureFlyout();
        }
    }
    handleDeviceSelected (categoryId) {
        const device = this.props.deviceData.find(ext => ext.deviceId === categoryId);

        if (device && device.launchPeripheralConnectionFlow) {
            this.handleConnectionModalStart();
        }

        this.withToolboxUpdates(() => {
            this.workspace.toolbox_.setSelectedCategoryById(categoryId);
        });
    }
    setBlocks (blocks) {
        this.blocks = blocks;
    }
    handlePromptStart (message, defaultValue, callback, optTitle, optVarType) {
        const p = {prompt: {callback, message, defaultValue}};
        p.prompt.title = optTitle ? optTitle :
            this.ScratchBlocks.Msg.VARIABLE_MODAL_TITLE;
        p.prompt.varType = typeof optVarType === 'string' ?
            optVarType : this.ScratchBlocks.SCALAR_VARIABLE_TYPE;
        p.prompt.showVariableOptions = // This flag means that we should show variable/list options about scope
            optVarType !== this.ScratchBlocks.BROADCAST_MESSAGE_VARIABLE_TYPE &&
            p.prompt.title !== this.ScratchBlocks.Msg.RENAME_VARIABLE_MODAL_TITLE &&
            p.prompt.title !== this.ScratchBlocks.Msg.RENAME_LIST_MODAL_TITLE;
        p.prompt.showCloudOption = (optVarType === this.ScratchBlocks.SCALAR_VARIABLE_TYPE) && this.props.canUseCloud;
        this.setState(p);
    }
    handleConnectionModalStart () {
        this.props.onOpenConnectionModal();
    }
    handleStatusButtonUpdate () {
        this.ScratchBlocks.refreshStatusButtons(this.workspace);
    }
    workspaceToCode () {
        let code;
        try {
            const generatorName = getGeneratorNameFromDeviceType(this.props.deviceType);
            code = this.ScratchBlocks[generatorName].workspaceToCode(this.workspace);
        } catch (e) {
            code = e.message;
        }
        return code;
    }
    handleToolboxUploadFinish () {
        this.props.onToolboxDidUpdate();
    }
    onCodeNeedUpdate () {
        if (this.props.isCodeEditorLocked) {
            if (this.props.isRealtimeMode === false || this.props.deviceId) {
                this.props.onSetCodeEditorValue(this.workspaceToCode());
            }
        } else {
            this.props.onCodeEditorIsUnlocked();
        }
    }
    handleOpenSoundRecorder () {
        this.props.onOpenSoundRecorder();
    }

    /*
     * Pass along information about proposed name and variable options (scope and isCloud)
     * and additional potentially conflicting variable names from the VM
     * to the variable validation prompt callback used in openblock-blocks.
     */
    handlePromptCallback (input, variableOptions) {
        this.state.prompt.callback(
            input,
            this.props.vm.runtime.getAllVarNamesOfType(this.state.prompt.varType),
            variableOptions);
        this.handlePromptClose();
        // Creating a variable or list via "Make a Variable"/"Make a List" adds a block to the
        // flyout, but — like custom blocks — it relies on the reactive
        // workspaceUpdate→Redux→updateToolbox cycle, which can lag so the new block doesn't show
        // until a refresh (switching tabs and back). Force a fresh toolbox now so it appears
        // immediately. Re-render whatever category is open (Variables/Lists), don't jump.
        this._regenerateToolbox();
    }
    handlePromptClose () {
        this.setState({prompt: null});
    }
    /* Make a newly-created variable / list / custom block show in the flyout IMMEDIATELY instead of
       only after a manual refresh (switching to Costumes and back).
       Variables, Lists and My Blocks are DYNAMIC toolbox categories (custom="VARIABLE" /
       custom="PROCEDURE"): their blocks are produced by a callback that reads the workspace's
       variables/procedures every time the flyout is (re)built — they are NOT in the static toolbox
       XML. So the fix is to REBUILD the flyout via refreshToolboxSelection_() (→ showAll_), which
       re-runs those callbacks and picks up the new item. The old code already called it, but
       SYNCHRONOUSLY — before the new variable/procedure was committed to the workspace — so it
       refreshed too early and the item only appeared after a Costumes round-trip (which rebuilds
       everything on the visibility change). Deferring one tick fixes the timing. Recycling is
       disabled around the rebuild so fresh block instances are created (recycled ones can be stale).
       Pass a categoryId to also open that category (e.g. myBlocks). */
    _regenerateToolbox (selectCategoryId) {
        setTimeout(() => {
            const ws = this.workspace;
            if (!ws || !ws.toolbox_) return;
            try {
                const flyout = ws.getFlyout && ws.getFlyout();
                if (flyout && flyout.setRecyclingEnabled) flyout.setRecyclingEnabled(false);
                // Call the toolbox's refreshSelection() DIRECTLY rather than the workspace's
                // refreshToolboxSelection_(), which is gated by `toolboxRefreshEnabled_`. When the
                // ML (teachableMachine) extension is loaded its toolbox churn leaves that flag
                // false, so Blockly's built-in createVariable()→refreshToolboxSelection_() (and a
                // gated call here) silently no-op — THAT is why Make a Variable/List/Block stopped
                // working ONLY after an ML model was used. Re-enable the flag (so Blockly's own
                // refreshes work again afterwards too) AND rebuild directly to bypass it now.
                ws.toolboxRefreshEnabled_ = true;
                if (typeof ws.toolbox_.refreshSelection === 'function') {
                    ws.toolbox_.refreshSelection();
                }
                if (selectCategoryId) ws.toolbox_.setSelectedCategoryById(selectCategoryId);
                if (flyout && flyout.setRecyclingEnabled) {
                    setTimeout(() => { try { flyout.setRecyclingEnabled(true); } catch (_) { /* noop */ } }, 80);
                }
            } catch (_) { /* non-fatal */ }
        }, 0);
    }
    handleCustomProceduresClose (data) {
        this.props.onRequestCloseCustomProcedures(data);
        // New custom block — refresh the toolbox and open My Blocks so the "define"/call blocks
        // appear immediately (previously only after switching to Costumes and back).
        this._regenerateToolbox('myBlocks');
    }
    handleDrop (dragInfo) {
        fetch(dragInfo.payload.bodyUrl)
            .then(response => response.json())
            .then(blocks => this.props.vm.shareBlocksToTarget(blocks, this.props.vm.editingTarget.id))
            .then(() => {
                this.props.vm.refreshWorkspace();
                this.updateToolbox(); // To show new variables/custom blocks
            });
    }
    render () {
        /* eslint-disable no-unused-vars */
        const {
            anyModalVisible,
            canUseCloud,
            customProceduresVisible,
            deviceData,
            deviceId,
            deviceLibraryVisible,
            deviceType,
            peripheralName,
            extensionLibraryVisible,
            options,
            stageSize,
            vm,
            isCodeEditorLocked,
            isRealtimeMode,
            isRtl,
            isVisible,
            onActivateColorPicker,
            onDeviceSelected,
            onOpenConnectionModal,
            onOpenSoundRecorder,
            onToolboxWillUpdate,
            onToolboxDidUpdate,
            updateToolboxState,
            onActivateCustomProcedures,
            onCodeEditorIsUnlocked,
            onExtensionNeedsUpload, // eslint-disable-line no-unused-vars
            onBoardLacksFeature, // eslint-disable-line no-unused-vars
            onRequestCloseExtensionLibrary,
            onRequestCloseDeviceLibrary,
            onRequestCloseCustomProcedures,
            onSetCodeEditorValue,
            onSetSupportSwitchMode,
            onSetBaudrate,
            toolboxXML,
            updateMetrics: updateMetricsProp,
            workspaceMetrics,
            ...props
        } = this.props;
        /* eslint-enable no-unused-vars */
        return (
            <React.Fragment>
                <DroppableBlocks
                    componentRef={this.setBlocks}
                    onDrop={this.handleDrop}
                    {...props}
                />
                {this.state.prompt ? (
                    <Prompt
                        defaultValue={this.state.prompt.defaultValue}
                        isStage={vm.runtime.getEditingTarget().isStage}
                        showListMessage={this.state.prompt.varType === this.ScratchBlocks.LIST_VARIABLE_TYPE}
                        label={this.state.prompt.message}
                        showCloudOption={this.state.prompt.showCloudOption}
                        showVariableOptions={this.state.prompt.showVariableOptions}
                        title={this.state.prompt.title}
                        vm={vm}
                        onCancel={this.handlePromptClose}
                        onOk={this.handlePromptCallback}
                    />
                ) : null}
                {deviceLibraryVisible ? (
                    <DeviceLibrary
                        vm={vm}
                        onDeviceSelected={this.handleDeviceSelected}
                        onRequestClose={onRequestCloseDeviceLibrary}
                    />
                ) : null}
                {extensionLibraryVisible ? (
                    <ExtensionLibrary
                        vm={vm}
                        onCategorySelected={this.handleCategorySelected}
                        onRequestClose={onRequestCloseExtensionLibrary}
                    />
                ) : null}
                {customProceduresVisible ? (
                    <CustomProcedures
                        options={{
                            media: options.media
                        }}
                        onRequestClose={this.handleCustomProceduresClose}
                    />
                ) : null}
            </React.Fragment>
        );
    }
}

Blocks.propTypes = {
    anyModalVisible: PropTypes.bool,
    canUseCloud: PropTypes.bool,
    customProceduresVisible: PropTypes.bool,
    deviceData: PropTypes.instanceOf(Array).isRequired,
    deviceId: PropTypes.string,
    deviceType: PropTypes.string,
    peripheralName: PropTypes.string,
    deviceLibraryVisible: PropTypes.bool,
    extensionLibraryVisible: PropTypes.bool,
    isCodeEditorLocked: PropTypes.bool.isRequired,
    isRealtimeMode: PropTypes.bool,
    isRtl: PropTypes.bool,
    isVisible: PropTypes.bool,
    locale: PropTypes.string.isRequired,
    messages: PropTypes.oneOfType([
        PropTypes.objectOf(PropTypes.string),
        PropTypes.shape({
            format: PropTypes.func,
            message: PropTypes.string
        })
    ]),
    onActivateColorPicker: PropTypes.func,
    onActivateCustomProcedures: PropTypes.func,
    onCodeEditorIsUnlocked: PropTypes.func,
    onExtensionNeedsUpload: PropTypes.func,
    onBoardLacksFeature: PropTypes.func,
    onDeviceSelected: PropTypes.func,
    onOpenConnectionModal: PropTypes.func,
    onOpenSoundRecorder: PropTypes.func,
    onToolboxWillUpdate: PropTypes.func,
    onToolboxDidUpdate: PropTypes.func,
    onRequestCloseCustomProcedures: PropTypes.func,
    onRequestCloseExtensionLibrary: PropTypes.func,
    onRequestCloseDeviceLibrary: PropTypes.func,
    options: PropTypes.shape({
        media: PropTypes.string,
        zoom: PropTypes.shape({
            controls: PropTypes.bool,
            wheel: PropTypes.bool,
            startScale: PropTypes.number
        }),
        colours: PropTypes.shape({
            workspace: PropTypes.string,
            flyout: PropTypes.string,
            toolbox: PropTypes.string,
            toolboxSelected: PropTypes.string,
            scrollbar: PropTypes.string,
            scrollbarHover: PropTypes.string,
            insertionMarker: PropTypes.string,
            insertionMarkerOpacity: PropTypes.number,
            fieldShadow: PropTypes.string,
            dragShadowOpacity: PropTypes.number
        }),
        comments: PropTypes.bool,
        collapse: PropTypes.bool
    }),
    onSetBaudrate: PropTypes.func.isRequired,
    onSetCodeEditorValue: PropTypes.func,
    onSetSupportSwitchMode: PropTypes.func,
    onShowMessageBox: PropTypes.func.isRequired,
    stageSize: PropTypes.oneOf(Object.keys(STAGE_DISPLAY_SIZES)).isRequired,
    toolboxXML: PropTypes.string,
    updateMetrics: PropTypes.func,
    updateToolboxState: PropTypes.func,
    vm: PropTypes.instanceOf(VM).isRequired,
    workspaceMetrics: PropTypes.shape({
        targets: PropTypes.objectOf(PropTypes.object)
    })
};

Blocks.defaultOptions = {
    zoom: {
        controls: true,
        wheel: true,
        startScale: BLOCKS_DEFAULT_SCALE
    },
    grid: {
        spacing: 40,
        length: 2,
        colour: '#ddd'
    },
    colours: {
        workspace: '#F9F9F9',
        flyout: '#F9F9F9',
        toolbox: '#FFFFFF',
        toolboxSelected: '#E9EEF2',
        scrollbar: '#CECDCE',
        scrollbarHover: '#CECDCE',
        insertionMarker: '#000000',
        insertionMarkerOpacity: 0.2,
        fieldShadow: 'rgba(255, 255, 255, 0.3)',
        dragShadowOpacity: 0.6
    },
    comments: true,
    collapse: false,
    // Enable Blockly UI audio so blocks play the "click" sound when they connect
    // (and "delete" when removed). The wav files are served from static/blocks-media/
    // (copied from openblock-blocks/media by webpack).
    sounds: true
};

Blocks.defaultProps = {
    isVisible: true,
    options: Blocks.defaultOptions
};

const mapStateToProps = state => ({
    anyModalVisible: (
        Object.keys(state.scratchGui.modals).some(key => state.scratchGui.modals[key]) ||
        state.scratchGui.mode.isFullScreen
    ),
    deviceData: state.scratchGui.deviceData.deviceData,
    deviceId: state.scratchGui.device.deviceId,
    deviceType: state.scratchGui.device.deviceType,
    peripheralName: state.scratchGui.connectionModal.peripheralName,
    deviceLibraryVisible: state.scratchGui.modals.deviceLibrary,
    extensionLibraryVisible: state.scratchGui.modals.extensionLibrary,
    isCodeEditorLocked: state.scratchGui.code.isCodeEditorLocked,
    isRealtimeMode: state.scratchGui.programMode.isRealtimeMode,
    isRtl: state.locales.isRtl,
    locale: state.locales.locale,
    messages: state.locales.messages,
    toolboxXML: state.scratchGui.toolbox.toolboxXML,
    customProceduresVisible: state.scratchGui.customProcedures.active,
    workspaceMetrics: state.scratchGui.workspaceMetrics
});

const mapDispatchToProps = dispatch => ({
    onActivateColorPicker: callback => dispatch(activateColorPicker(callback)),
    onActivateCustomProcedures: (data, callback) => dispatch(activateCustomProcedures(data, callback)),
    onDeviceSelected: (id, name, type) => {
        dispatch(setDeviceId(id));
        dispatch(setDeviceName(name));
        dispatch(setDeviceType(type));
    },
    onOpenConnectionModal: () => {
        dispatch(openConnectionModal());
    },
    onOpenSoundRecorder: () => {
        dispatch(activateTab(SOUNDS_TAB_INDEX));
        dispatch(openSoundRecorder());
    },
    onRequestCloseExtensionLibrary: () => {
        dispatch(closeExtensionLibrary());
    },
    onRequestCloseDeviceLibrary: () => {
        dispatch(closeDeviceLibrary());
    },
    onRequestCloseCustomProcedures: data => {
        dispatch(deactivateCustomProcedures(data));
    },
    onSetBaudrate: baudrate => dispatch(setBaudrate(baudrate)),
    onToolboxWillUpdate: () => {
        dispatch(setIsUpdating(true));
    },
    onToolboxDidUpdate: () => {
        dispatch(setIsUpdating(false));
    },
    updateToolboxState: toolboxXML => {
        dispatch(updateToolbox(toolboxXML));
    },
    updateMetrics: metrics => {
        dispatch(updateMetrics(metrics));
    },
    onSetCodeEditorValue: value => {
        dispatch(setCodeEditorValue(value));
    },
    onSetSupportSwitchMode: state => dispatch(setSupportSwitchMode(state)),
    onCodeEditorIsUnlocked: () => showAlertWithTimeout(dispatch, 'codeEditorIsUnlocked'),
    onExtensionNeedsUpload: () => showAlertWithTimeout(dispatch, 'extensionNeedsUpload'),
    onBoardLacksFeature: () => showAlertWithTimeout(dispatch, 'boardLacksFeature')
});

export default errorBoundaryHOC('Blocks')(
    connect(
        mapStateToProps,
        mapDispatchToProps
    )(Blocks)
);
