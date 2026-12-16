import React from 'react';
import type { PieceColor, PieceType } from '../../types/chess';

interface PieceSvgProps {
  color: PieceColor;
  type: PieceType;
  className?: string;
}

/**
 * Custom bold Staunton chess piece set (pre-rendered crisp 256x256 transparent PNGs in /pieces/).
 */
export const PieceSvg: React.FC<PieceSvgProps> = React.memo(
  ({ color, type, className = 'w-full h-full' }) => (
    <img
      src={`${import.meta.env.BASE_URL}pieces/${color}${type}.png`}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={`${className} select-none object-contain`}
    />
  )
);

PieceSvg.displayName = 'PieceSvg';
