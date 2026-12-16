import React from 'react';
import type { PieceColor, PieceType } from '../../types/chess';
import { PieceSvg } from '../Board/PieceSvg';

interface PlayerBarProps {
  name: string;
  elo?: string;
  color: PieceColor;
  capturedPieces: PieceType[];
  materialAdvantage: number;
  accuracy?: number;
  isTurn: boolean;
}

export const PlayerBar: React.FC<PlayerBarProps> = ({
  name,
  elo,
  color,
  capturedPieces,
  materialAdvantage,
  accuracy,
  isTurn,
}) => {
  const capturedColor: PieceColor = color === 'w' ? 'b' : 'w';

  return (
    <div className="flex items-center justify-between gap-2 rounded-lg border border-neutral-800/80 bg-neutral-900/70 px-3 py-1.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          className={`h-3 w-3 shrink-0 rounded-sm border ${
            color === 'w'
              ? 'border-neutral-400 bg-neutral-100'
              : 'border-neutral-600 bg-neutral-900'
          } ${isTurn ? 'ring-2 ring-emerald-400/70' : ''}`}
        />
        <span className="truncate text-sm font-semibold text-neutral-100">{name}</span>
        {elo && <span className="text-xs text-neutral-400">({elo})</span>}

        {/* Captured pieces */}
        {capturedPieces.length > 0 && (
          <div className="ml-1 hidden items-center -space-x-1.5 sm:flex">
            {capturedPieces.map((p, idx) => (
              <div key={`${p}-${idx}`} className="h-4 w-4">
                <PieceSvg color={capturedColor} type={p} />
              </div>
            ))}
          </div>
        )}
        {materialAdvantage > 0 && (
          <span className="text-xs font-semibold text-neutral-400">+{materialAdvantage}</span>
        )}
      </div>

      {accuracy !== undefined && (
        <div
          className={`shrink-0 rounded px-2 py-0.5 text-xs font-bold ${
            color === 'w'
              ? 'bg-neutral-100 text-neutral-900'
              : 'bg-neutral-800 text-neutral-100 ring-1 ring-neutral-700'
          }`}
          title={`${color === 'w' ? 'White' : 'Black'} Accuracy`}
        >
          {accuracy.toFixed(1)}%
        </div>
      )}
    </div>
  );
};
