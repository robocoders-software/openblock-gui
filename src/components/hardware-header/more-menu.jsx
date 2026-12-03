import React from 'react';
import PropTypes from 'prop-types';
import bindAll from 'lodash.bindall';
import classNames from 'classnames';

import styles from './hardware-header.css';

// "More" button with a small menu for the settings that are rarely needed during a lesson.
class MoreMenu extends React.Component {
    constructor (props) {
        super(props);
        bindAll(this, ['handleToggle', 'handleBlur', 'handlePick', 'handleKey']);
        this.state = {open: false};
    }
    handleToggle () {
        this.setState(s => ({open: !s.open}));
    }
    handleBlur (e) {
        // Keep the menu open while focus moves inside it.
        if (!e.currentTarget.contains(e.relatedTarget)) this.setState({open: false});
    }
    handlePick (e) {
        this.setState({open: false});
        this.props.items[Number(e.currentTarget.dataset.index)].onClick();
    }
    handleKey (e) {
        if (e.key === 'Escape') this.setState({open: false});
    }
    render () {
        return (
            <div
                className={styles.moreWrapper}
                onBlur={this.handleBlur}
                onKeyDown={this.handleKey}
            >
                <button
                    aria-expanded={this.state.open}
                    aria-haspopup="menu"
                    className={classNames(styles.quietButton, this.state.open && styles.quietButtonOn)}
                    onClick={this.handleToggle}
                    type="button"
                >
                    {this.props.label}
                    <span
                        aria-hidden="true"
                        className={styles.caret}
                    />
                </button>
                {this.state.open ? (
                    <div
                        className={styles.menu}
                        role="menu"
                    >
                        {this.props.items.map((item, i) => (
                            <button
                                className={styles.menuItem}
                                data-index={i}
                                key={item.label}
                                onClick={this.handlePick}
                                role="menuitem"
                                type="button"
                            >
                                <span className={styles.menuItemLabel}>{item.label}</span>
                                <span className={styles.menuItemHint}>{item.hint}</span>
                            </button>
                        ))}
                    </div>
                ) : null}
            </div>
        );
    }
}

MoreMenu.propTypes = {
    label: PropTypes.string,
    items: PropTypes.arrayOf(PropTypes.shape({
        hint: PropTypes.string,
        label: PropTypes.string.isRequired,
        onClick: PropTypes.func.isRequired
    })).isRequired
};

MoreMenu.defaultProps = {label: 'Settings'};

export default MoreMenu;
