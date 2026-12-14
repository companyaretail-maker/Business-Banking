import React from 'react';

interface A1BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  inverted?: boolean;
  showSubtitle?: boolean;
  className?: string;
}

/**
 * Official brand mark for A1 Retail Sneaker Company:
 * Geometric architectural badge combining a dynamic sneaker-sole wing line with bold "A1" monogram.
 */
export const A1BrandLogo: React.FC<A1BrandLogoProps> = ({
  size = 'md',
  inverted = false,
  showSubtitle = true,
  className = '',
}) => {
  const boxDims =
    size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-12 h-12' : 'w-10 h-10';
  const titleSize =
    size === 'sm'
      ? 'text-sm'
      : size === 'lg'
      ? 'text-xl sm:text-2xl'
      : 'text-base sm:text-lg';
  const subSize =
    size === 'sm'
      ? 'text-[9px]'
      : size === 'lg'
      ? 'text-[11px]'
      : 'text-[10px]';

  return (
    <span className={`inline-flex items-center gap-3 select-none shrink-0 ${className}`}>
      {/* Custom Geometric A1 Sneaker Emblem */}
      <svg
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${boxDims} shrink-0`}
        aria-hidden="true"
      >
        <rect
          x="1"
          y="1"
          width="46"
          height="46"
          rx="10"
          fill={inverted ? '#FFFFFF' : '#0E0E10'}
          stroke={inverted ? '#FFFFFF' : '#26262B'}
          strokeWidth="1.5"
        />
        {/* Crisp "A" + "1" Geometric Monogram */}
        <path
          d="M11 30L17.4 12.5H21.2L27.5 30H23.6L22.2 25.8H16.2L14.8 30H11ZM17.2 22.6H21.2L19.2 16.4L17.2 22.6Z"
          fill={inverted ? '#0E0E10' : '#FFFFFF'}
        />
        <path
          d="M31.4 30V16.6L28.4 18.2V14.8L32.1 12.5H35.2V30H31.4Z"
          fill={inverted ? '#0E0E10' : '#FFFFFF'}
        />
        {/* Sleek Sneaker Sole / Speed Motion Underline */}
        <path
          d="M10 35.5C15.5 34.4 24.5 33.8 37.8 33.8C38.6 33.8 39 34.6 38.4 35.2L36.2 37.2C35.8 37.6 35.2 37.8 34.6 37.8H11.5C10.3 37.8 9.6 36.8 10 35.5Z"
          fill="#E11D2E"
        />
      </svg>

      <span className="flex flex-col leading-none">
        <span
          className={`font-extrabold uppercase tracking-[-0.03em] whitespace-nowrap ${titleSize} ${
            inverted ? 'text-white' : 'text-[#0E0E10]'
          }`}
        >
          A1 Retail
        </span>
        {showSubtitle && (
          <span
            className={`font-semibold uppercase tracking-[0.22em] mt-1 whitespace-nowrap ${subSize} ${
              inverted ? 'text-white/75' : 'text-[#52525B]'
            }`}
          >
            Sneaker Company
          </span>
        )}
      </span>
    </span>
  );
};
