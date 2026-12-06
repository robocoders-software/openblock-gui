import PropTypes from 'prop-types';
import React from 'react';

// The computer end of the laptop-to-board line (Connected window, upload window).
const LaptopIcon = ({className}) => (
    <svg
        aria-hidden="true"
        className={className}
        viewBox="0 0 64 48"
    >
        <rect
            height="30"
            rx="3"
            width="44"
            x="10"
            y="4"
        />
        <path d="M4 38h56l-4 6H8z" />
    </svg>
);

LaptopIcon.propTypes = {
    className: PropTypes.string
};

export default LaptopIcon;
