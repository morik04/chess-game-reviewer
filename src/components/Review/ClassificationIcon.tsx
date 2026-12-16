import React from 'react';
import type { MoveClassification } from '../../types/review';
import { CLASSIFICATION_META } from '../../analysis/moveClassifier';

interface ClassificationIconProps {
  classification: MoveClassification;
  className?: string;
  title?: string;
}

/**
 * Crisp HD vector classification badges (24x24 viewBox) with optically centered geometry.
 */
export const ClassificationIcon: React.FC<ClassificationIconProps> = React.memo(
  ({ classification, className = 'h-5 w-5', title }) => {
    const meta = CLASSIFICATION_META[classification];
    const gradId = React.useId();

    const renderGlyph = () => {
      switch (classification) {
        case 'best':
          // Optically centered 5-pointed star: bounding box [5.53..18.47] x [5.85..18.15], exact midpoint (12.00, 12.00)
          return (
            <polygon
              points="12,5.85 13.73,10.26 18.47,10.55 14.81,13.56 16,18.15 12,15.6 8,18.15 9.19,13.56 5.53,10.55 10.27,10.26"
              fill="#ffffff"
              stroke="#ffffff"
              strokeWidth="0.6"
              strokeLinejoin="round"
            />
          );

        case 'brilliant':
          // Crisp bold "!!" centered at (12, 12)
          return (
            <g fill="#ffffff">
              <path d="M7.65 6.4c0-.66.54-1.2 1.2-1.2h.5c.66 0 1.2.54 1.2 1.2l-.38 6.95a1.07 1.07 0 0 1-2.14 0L7.65 6.4z" />
              <circle cx="9.1" cy="17.15" r="1.45" />
              <path d="M13.45 6.4c0-.66.54-1.2 1.2-1.2h.5c.66 0 1.2.54 1.2 1.2l-.38 6.95a1.07 1.07 0 0 1-2.14 0l-.38-6.95z" />
              <circle cx="14.9" cy="17.15" r="1.45" />
            </g>
          );

        case 'great':
          // Crisp bold "!" centered at (12, 12)
          return (
            <g fill="#ffffff">
              <path d="M10.35 6.25c0-.72.58-1.3 1.3-1.3h.7c.72 0 1.3.58 1.3 1.3l-.45 7.2a1.2 1.2 0 0 1-2.4 0l-.45-7.2z" />
              <circle cx="12" cy="17.3" r="1.65" />
            </g>
          );

        case 'excellent':
          // Crisp bold checkmark centered at (12, 12)
          return (
            <path
              d="M6.8 12.45l3.35 3.4 7.05-7.4"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          );

        case 'good':
          // Clean rounded checkmark centered at (12, 12)
          return (
            <path
              d="M7.2 12.45l3.15 3.15 6.45-6.8"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          );

        case 'book':
          // Crisp open book vector icon centered at (12, 12)
          return (
            <g fill="#ffffff">
              <path d="M11.35 8.15c-1.3-.95-3.15-1.25-4.9-.9a.85.85 0 0 0-.68.83v7.55c0 .54.5.94 1.03.82 1.6-.35 3.25-.05 4.55.82V8.15z" />
              <path d="M12.65 8.15c1.3-.95 3.15-1.25 4.9-.9.4.08.68.43.68.83v7.55c0 .54-.5.94-1.03.82-1.6-.35-3.25-.05-4.55.82V8.15z" />
            </g>
          );

        case 'forced':
          // Crisp right arrow centered at (12, 12)
          return (
            <path
              d="M6.5 12h10.2m-4.1-4.3L17 12l-4.4 4.3"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          );

        case 'inaccuracy':
          // Crisp bold "?!" optically balanced around (12, 12)
          return (
            <g>
              <path
                d="M6.35 8.65c0-1.6 1.25-2.7 2.95-2.7 1.65 0 2.85 1 2.85 2.45 0 1.08-.58 1.72-1.58 2.34-.72.45-1.07.88-1.07 1.66v.45"
                fill="none"
                stroke="#ffffff"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <circle cx="9.5" cy="16.95" r="1.35" fill="#ffffff" />
              <path
                d="M14.55 6.45c0-.6.48-1.1 1.1-1.1h.3c.62 0 1.1.5 1.1 1.1l-.32 6.75a.93.93 0 0 1-1.86 0l-.32-6.75z"
                fill="#ffffff"
              />
              <circle cx="15.8" cy="16.95" r="1.35" fill="#ffffff" />
            </g>
          );

        case 'mistake':
          // Crisp bold "?" centered at (12, 12)
          return (
            <g>
              <path
                d="M8.65 8.85c0-1.95 1.5-3.3 3.45-3.3 1.95 0 3.35 1.25 3.35 2.95 0 1.3-.7 2.08-1.85 2.8-.85.52-1.35 1.05-1.35 2.05v.3"
                fill="none"
                stroke="#ffffff"
                strokeWidth="2.65"
                strokeLinecap="round"
              />
              <circle cx="12.2" cy="17.35" r="1.55" fill="#ffffff" />
            </g>
          );

        case 'blunder':
          // Crisp bold "??" optically balanced around (12, 12)
          return (
            <g>
              <path
                d="M5.65 8.85c0-1.48 1.15-2.55 2.75-2.55 1.5 0 2.6.95 2.6 2.3 0 1-.52 1.6-1.42 2.18-.65.4-1 .82-1 1.57v.35"
                fill="none"
                stroke="#ffffff"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <circle cx="8.58" cy="16.95" r="1.3" fill="#ffffff" />
              <path
                d="M12.95 8.85c0-1.48 1.15-2.55 2.75-2.55 1.5 0 2.6.95 2.6 2.3 0 1-.52 1.6-1.42 2.18-.65.4-1 .82-1 1.57v.35"
                fill="none"
                stroke="#ffffff"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <circle cx="15.88" cy="16.95" r="1.3" fill="#ffffff" />
            </g>
          );
      }
    };

    return (
      <svg
        viewBox="0 0 24 24"
        className={`shrink-0 ${className}`}
        role="img"
        aria-label={title ?? meta.label}
        shapeRendering="geometricPrecision"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.18" />
            <stop offset="55%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.18" />
          </linearGradient>
        </defs>
        {title && <title>{title}</title>}
        {/* Base vibrant circle */}
        <circle cx="12" cy="12" r="11.4" fill={meta.color} />
        {/* Subtle depth sheen */}
        <circle cx="12" cy="12" r="11.4" fill={`url(#${gradId})`} />
        {/* Subtle crisp inner edge */}
        <circle cx="12" cy="12" r="11.0" fill="none" stroke="rgba(0,0,0,0.16)" strokeWidth="0.75" />
        {/* Crisp vector glyph */}
        {renderGlyph()}
      </svg>
    );
  }
);

ClassificationIcon.displayName = 'ClassificationIcon';
