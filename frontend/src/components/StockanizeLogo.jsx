import React from 'react';

export function StockanizeLogoIcon({ className = 'w-9 h-9' }) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="100" height="100" rx="20" fill="#ffffff" />
      {/* Top-left royal blue flap */}
      <path
        d="M47 17.5L22.5 31C20.8 31.9 20.8 34.4 22.5 35.3L31.8 40.4C33 41.1 34.4 41.1 35.6 40.4L61.2 26.2C62.8 25.3 62.8 22.9 61.2 22L50.8 17.5C49.6 16.9 48.2 16.9 47 17.5Z"
        fill="#2563EB"
      />
      {/* Top-right royal blue flap */}
      <path
        d="M67.2 27.6L41.6 41.8C40 42.7 40 45.1 41.6 46L50.2 50.7C51.4 51.4 52.8 51.4 54 50.7L77.5 37.6C79.2 36.7 79.2 34.2 77.5 33.3L70.8 27.6C69.7 26.9 68.3 26.9 67.2 27.6Z"
        fill="#2563EB"
      />
      {/* Left face with vertical white tape notch */}
      <path
        d="M21 39.2C21 37.5 22.8 36.4 24.3 37.2L31.5 41.2V49.2C31.5 50.3 32.4 51.2 33.5 51.2H35.5C36.6 51.2 37.5 50.3 37.5 49.2V44.5L46.7 49.6C47.8 50.2 48.5 51.4 48.5 52.6V80.2C48.5 81.9 46.7 83 45.2 82.2L23.3 70.1C21.9 69.3 21 67.8 21 66.2V39.2Z"
        fill="#143BA3"
      />
      {/* Right face in deep navy */}
      <path
        d="M51.5 52.6C51.5 51.4 52.2 50.2 53.3 49.6L75.7 37.2C77.2 36.4 79 37.5 79 39.2V66.2C79 67.8 78.1 69.3 76.7 70.1L54.8 82.2C53.3 83 51.5 81.9 51.5 80.2V52.6Z"
        fill="#08205C"
      />
      {/* Isometric S on right face */}
      <g transform="translate(65 60) skewY(-28) skewX(-6)">
        <text
          x="0"
          y="7"
          textAnchor="middle"
          fill="#FFFFFF"
          fontFamily="Arial, sans-serif"
          fontWeight="800"
          fontSize="24"
        >
          S
        </text>
      </g>
    </svg>
  );
}

export function StockanizeBrand({ subtitle = 'Warehouse OS', size = 'md' }) {
  const iconCls = size === 'lg' ? 'w-10 h-10 shadow-sm border border-blue-100' : 'w-9 h-9 shadow-sm border border-blue-100';
  const titleCls = size === 'lg' ? 'text-xl' : 'text-base';
  return (
    <div className="flex items-center gap-2.5">
      <StockanizeLogoIcon className={`${iconCls} rounded-lg shrink-0`} />
      <div>
        <div className={`font-display ${titleCls} font-extrabold leading-none tracking-tight`}>
          <span className="text-[#08205c]">Stock</span>
          <span className="text-[#2563eb]">anize</span>
        </div>
        <div className="text-[10px] uppercase tracking-widest text-blue-600/80 font-semibold mt-0.5 font-mono">
          {subtitle}
        </div>
      </div>
    </div>
  );
}
