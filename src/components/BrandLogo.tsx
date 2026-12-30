import React from 'react';
import wbLogo from '../assets/wb-logo.png';

interface BrandLogoProps {
  variant?: 'light' | 'dark';
  compact?: boolean;
  showSubtitle?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'light',
  compact = false,
  showSubtitle = true,
}) => {
  const titleColor = variant === 'light' ? 'text-white' : 'text-[#111114]';
  const subColor = variant === 'light' ? 'text-[#f0c040]' : 'text-[#b8860b]';

  return (
    <div className="flex items-center gap-3 select-none">
      <div
        className={`relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white ${
          variant === 'light'
            ? 'shadow-lg shadow-black/50 ring-2 ring-[#d4a017]/60'
            : 'shadow-sm ring-1 ring-[#d4a017]/40'
        }`}
      >
        <img
          src={wbLogo}
          alt="World Building Logo"
          className="h-full w-full object-contain"
        />
      </div>
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className={`truncate text-[15px] font-extrabold tracking-tight ${titleColor}`}>
            World Building
          </div>
          {showSubtitle && (
            <div className={`truncate text-[11px] font-medium ${subColor}`}>
              Software &amp; IT • HRM
            </div>
          )}
        </div>
      )}
    </div>
  );
};
