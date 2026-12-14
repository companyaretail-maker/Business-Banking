import React, { useState } from 'react';
import { BankPortalId } from '../data/bankPortals';
import { NovoLogo } from './novo/NovoLogo';

interface BankBrandLogoProps {
  bankId: BankPortalId;
  size?: 'sm' | 'md' | 'lg';
  inverted?: boolean;
}

/**
 * Renders the authentic brand logo / wordmark for each A1 Retail banking partner.
 */
export const BankBrandLogo: React.FC<BankBrandLogoProps> = ({
  bankId,
  size = 'md',
  inverted = false,
}) => {
  const [keyLogoFailed, setKeyLogoFailed] = useState(false);

  if (bankId === 'keybank') {
    if (!keyLogoFailed && !inverted) {
      const box =
        size === 'lg' ? 'h-9 w-32' : size === 'sm' ? 'h-7 w-24' : 'h-8 w-28';
      const img =
        size === 'lg' ? 'w-32 h-32' : size === 'sm' ? 'w-24 h-24' : 'w-28 h-28';
      return (
        <span className={`${box} overflow-hidden flex items-center justify-start shrink-0`}>
          <img
            src="/assets/aistudio/keybank_logo_d845ca4a.png"
            alt="KeyBank"
            referrerPolicy="no-referrer"
            onError={() => setKeyLogoFailed(true)}
            className={`${img} object-contain shrink-0`}
          />
        </span>
      );
    }

    return (
      <span className="inline-flex items-center gap-1.5 shrink-0">
        <span
          className={`font-serif font-bold tracking-tight whitespace-nowrap ${
            inverted ? 'text-white' : 'text-[#CC0000]'
          } ${size === 'lg' ? 'text-xl' : size === 'sm' ? 'text-sm' : 'text-base'}`}
        >
          KeyBank
        </span>
        <span className="w-2 h-2 rounded-full bg-[#CC0000]" aria-hidden="true" />
      </span>
    );
  }

  if (bankId === 'wells-fargo') {
    return (
      <span className="inline-flex flex-col items-start justify-center shrink-0">
        <span
          className={`font-serif font-bold tracking-[0.06em] leading-none whitespace-nowrap ${
            inverted ? 'text-white' : 'text-[#D71E28]'
          } ${size === 'lg' ? 'text-lg' : size === 'sm' ? 'text-[13px]' : 'text-[15px]'}`}
        >
          WELLS FARGO
        </span>
        <span
          className={`${
            size === 'lg' ? 'w-28 mt-1.5' : size === 'sm' ? 'w-20 mt-1' : 'w-24 mt-1'
          } h-[2px] bg-[#FFCD41] block`}
          aria-hidden="true"
        />
      </span>
    );
  }

  return <NovoLogo size={size === 'lg' ? 'md' : 'sm'} inverted={inverted} />;
};
