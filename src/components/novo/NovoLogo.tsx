import React from 'react';

interface NovoLogoProps {
  size?: 'sm' | 'md' | 'lg';
  inverted?: boolean;
  className?: string;
}

/**
 * Authentic Novo arched-n brand mark + lowercase geometric wordmark.
 */
export const NovoLogo: React.FC<NovoLogoProps> = ({
  size = 'md',
  inverted = false,
  className = '',
}) => {
  const iconDims =
    size === 'sm' ? 'w-5 h-5' : size === 'lg' ? 'w-7 h-7' : 'w-6 h-6';
  const textSize =
    size === 'sm'
      ? 'text-[18px]'
      : size === 'lg'
      ? 'text-[26px]'
      : 'text-[22px]';

  return (
    <span
      className={`inline-flex items-center gap-1.5 select-none shrink-0 ${className}`}
    >
      <svg
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconDims} shrink-0`}
        aria-hidden="true"
      >
        <path
          d="M5 23V12.5C5 7.253 9.029 3 14 3C18.971 3 23 7.253 23 12.5V23H17.6V13.2C17.6 10.65 15.988 8.7 14 8.7C12.012 8.7 10.4 10.65 10.4 13.2V23H5Z"
          fill={inverted ? '#8B95FF' : '#4F5BFF'}
        />
        <path
          d="M5 23V14.5C5 11.462 7.239 9 10 9H10.4V23H5Z"
          fill={inverted ? '#6470FF' : '#3341EB'}
          fillOpacity="0.45"
        />
      </svg>
      <span
        className={`font-extrabold lowercase leading-none tracking-[-0.045em] ${textSize} ${
          inverted ? 'text-white' : 'text-[#0A0A0A]'
        }`}
      >
        novo
      </span>
    </span>
  );
};
