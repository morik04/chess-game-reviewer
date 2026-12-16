import React from 'react';
import type { ArrowSpec } from '../../types/review';
import { squareToSvgCenter } from './boardGeometry';

interface ArrowOverlayProps {
  arrows: ArrowSpec[];
  flipped: boolean;
}

function buildArrowGeometry(from: string, to: string, flipped: boolean) {
  const start = squareToSvgCenter(from, flipped);
  const end = squareToSvgCenter(to, flipped);

  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  if (length < 1) return null;

  const isKnight =
    (Math.abs(Math.round(dx / 100)) === 1 && Math.abs(Math.round(dy / 100)) === 2) ||
    (Math.abs(Math.round(dx / 100)) === 2 && Math.abs(Math.round(dy / 100)) === 1);

  const headLength = 28;
  const headWidth = 36;
  const shaftWidth = 15;

  if (isKnight) {
    // Draw a crisp L-shaped knight arrow: long leg first, then short leg into destination
    const corner =
      Math.abs(dx) > Math.abs(dy)
        ? { x: end.x, y: start.y }
        : { x: start.x, y: end.y };

    const leg1Dx = corner.x - start.x;
    const leg1Dy = corner.y - start.y;
    const leg1Len = Math.hypot(leg1Dx, leg1Dy);
    const startTrim = 20;
    const p0x = start.x + (leg1Dx / leg1Len) * startTrim;
    const p0y = start.y + (leg1Dy / leg1Len) * startTrim;

    const leg2Dx = end.x - corner.x;
    const leg2Dy = end.y - corner.y;
    const leg2Len = Math.hypot(leg2Dx, leg2Dy);
    const ux = leg2Dx / leg2Len;
    const uy = leg2Dy / leg2Len;

    const tipX = end.x - ux * 10;
    const tipY = end.y - uy * 10;
    const baseX = tipX - ux * headLength;
    const baseY = tipY - uy * headLength;

    const perpX = -uy * (headWidth / 2);
    const perpY = ux * (headWidth / 2);

    const headPoints = `${tipX},${tipY} ${baseX + perpX},${baseY + perpY} ${baseX - perpX},${baseY - perpY}`;
    const pathD = `M ${p0x} ${p0y} L ${corner.x} ${corner.y} L ${baseX} ${baseY}`;

    return { pathD, headPoints, shaftWidth };
  }

  const ux = dx / length;
  const uy = dy / length;
  const startTrim = 20;
  const endTrim = 10;

  const sx = start.x + ux * startTrim;
  const sy = start.y + uy * startTrim;
  const tipX = end.x - ux * endTrim;
  const tipY = end.y - uy * endTrim;
  const baseX = tipX - ux * headLength;
  const baseY = tipY - uy * headLength;

  const perpX = -uy * (headWidth / 2);
  const perpY = ux * (headWidth / 2);

  const headPoints = `${tipX},${tipY} ${baseX + perpX},${baseY + perpY} ${baseX - perpX},${baseY - perpY}`;
  const pathD = `M ${sx} ${sy} L ${baseX} ${baseY}`;

  return { pathD, headPoints, shaftWidth };
}

export const ArrowOverlay: React.FC<ArrowOverlayProps> = ({ arrows, flipped }) => {
  if (arrows.length === 0) return null;

  return (
    <svg
      viewBox="0 0 800 800"
      className="pointer-events-none absolute inset-0 z-30 h-full w-full"
      aria-hidden="true"
    >
      {arrows.map((arrow, idx) => {
        const geom = buildArrowGeometry(arrow.from, arrow.to, flipped);
        if (!geom) return null;
        const opacity = arrow.opacity ?? 0.82;
        const isDashed = arrow.kind === 'refutation';

        return (
          <g key={`${arrow.from}-${arrow.to}-${arrow.kind ?? idx}`} opacity={opacity}>
            <path
              d={geom.pathD}
              fill="none"
              stroke={arrow.color}
              strokeWidth={geom.shaftWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={isDashed ? '18 14' : undefined}
            />
            <polygon points={geom.headPoints} fill={arrow.color} />
          </g>
        );
      })}
    </svg>
  );
};
