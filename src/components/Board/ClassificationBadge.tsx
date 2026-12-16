import React from 'react';
import type { MoveClassification } from '../../types/review';
import { CLASSIFICATION_META } from '../../analysis/moveClassifier';
import { ClassificationIcon } from '../Review/ClassificationIcon';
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

  // Position cleanly at the top-right corner of the destination square
  const leftPct = (col + 1) * 12.5;
  const topPct = row * 12.5;

  return (
    <div
      className="pointer-events-none absolute z-40 rounded-full shadow-[0_2px_4px_rgba(0,0,0,0.5)]"
      style={{
        left: `${leftPct}%`,
        top: `${topPct}%`,
        width: '4.8%',
        height: '4.8%',
        minWidth: '24px',
        minHeight: '24px',
        transform: 'translate(-66%, -20%)',
      }}
      title={`${meta.label}: ${meta.description}`}
    >
      <ClassificationIcon classification={classification} className="h-full w-full" />
    </div>
  );
};
