import React from 'react';
import type { MoveClassification } from '../../types/review';
import { CLASSIFICATION_META } from '../../analysis/moveClassifier';
import { squareToGrid } from './boardGeometry';

interface ClassificationBadgeProps {
  square: string;
  classification: MoveClassification;
  flipped: boolean;
}

export const ClassificationBadge: React.FC<ClassificationBadgeProps> = ({
  square,
  classification,
  flipped,
}) => {
  const meta = CLASSIFICATION_META[classification];
  const { col, row } = squareToGrid(square, flipped);

  // Position near the top-right corner of the destination square
  const leftPct = (col + 1) * 12.5;
  const topPct = row * 12.5;

  return (
    <div
      className="pointer-events-none absolute z-40 flex items-center justify-center rounded-full border-2 border-neutral-950 font-extrabold text-white shadow-lg"
      style={{
        left: `${leftPct}%`,
        top: `${topPct}%`,
        width: '4.6%',
        height: '4.6%',
        minWidth: '22px',
        minHeight: '22px',
        transform: 'translate(-68%, -18%)',
        backgroundColor: meta.color,
        fontSize: meta.symbol.length > 1 ? '10px' : '12px',
        lineHeight: 1,
      }}
      title={`${meta.label}: ${meta.description}`}
    >
      {meta.symbol}
    </div>
  );
};
