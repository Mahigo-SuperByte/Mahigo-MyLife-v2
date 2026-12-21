import React from 'react';

interface AzureCoinIconProps {
  className?: string;
}

/**
 * Mahigo Azure Coin (MhAC) emblem:
 * Rich azure-blue coin with a crisp light-blue rim and bold white "M" outlined in light blue.
 */
export const AzureCoinIcon: React.FC<AzureCoinIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={className}
  >
    <defs>
      <radialGradient id="mhac-azure-bg" cx="35%" cy="30%" r="72%">
        <stop offset="0%" stopColor="#38bdf8" />
        <stop offset="58%" stopColor="#0284c7" />
        <stop offset="100%" stopColor="#0369a1" />
      </radialGradient>
    </defs>
    {/* Outer bevel rim */}
    <circle cx="16" cy="16" r="14.5" fill="url(#mhac-azure-bg)" stroke="#7dd3fc" strokeWidth="2.4" />
    {/* Subtle inner groove ring */}
    <circle
      cx="16"
      cy="16"
      r="11.4"
      fill="none"
      stroke="#bae6fd"
      strokeWidth="1"
      strokeOpacity="0.65"
    />
    {/* Crisp White M letter with Light Blue outline */}
    <text
      x="16"
      y="21.2"
      textAnchor="middle"
      fontFamily="Outfit, ui-sans-serif, system-ui, sans-serif"
      fontWeight="900"
      fontSize="15.5"
      fill="#ffffff"
      stroke="#7dd3fc"
      strokeWidth="2.4"
      strokeLinejoin="round"
      paintOrder="stroke fill"
    >
      M
    </text>
  </svg>
);
