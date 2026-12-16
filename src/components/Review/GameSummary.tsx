import React from 'react';
import type { GameReviewSummary, MoveClassification } from '../../types/review';
import { CLASSIFICATION_META } from '../../analysis/moveClassifier';
import { ClassificationIcon } from './ClassificationIcon';

interface GameSummaryProps {
  summary: GameReviewSummary;
  whiteName: string;
  blackName: string;
}

const SUMMARY_ROWS: MoveClassification[] = [
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
  'book',
  'inaccuracy',
  'mistake',
  'blunder',
];

export const GameSummary: React.FC<GameSummaryProps> = ({ summary, whiteName, blackName }) => {
  return (
    <div className="bg-[#262421] px-4 py-3">
      {/* Accuracy Header */}
      <div className="mb-3 grid grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-white/[0.07] pb-3.5 text-center">
        <div className="min-w-0">
          <div className="truncate text-xs font-semibold text-[#bab7b2]">{whiteName}</div>
          <div className="mt-1.5 inline-block min-w-[68px] rounded-[4px] bg-white px-3 py-1 text-base font-extrabold text-[#262421]">
            {summary.white.accuracy.toFixed(1)}
          </div>
        </div>
        <div className="text-[11px] font-bold tracking-wide text-[#8b8883] uppercase">
          Accuracy
        </div>
        <div className="min-w-0">
          <div className="truncate text-xs font-semibold text-[#bab7b2]">{blackName}</div>
          <div className="mt-1.5 inline-block min-w-[68px] rounded-[4px] bg-[#1b1a18] px-3 py-1 text-base font-extrabold text-white ring-1 ring-white/15">
            {summary.black.accuracy.toFixed(1)}
          </div>
        </div>
      </div>

      {/* Opening name */}
      {summary.openingName && (
        <div className="mb-3 flex items-center justify-center gap-1.5 text-xs text-[#bab7b2]">
          {summary.openingEco && (
            <span className="rounded-[3px] bg-[#312e2b] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#d5d3ce]">
              {summary.openingEco}
            </span>
          )}
          <span className="truncate font-medium">{summary.openingName}</span>
        </div>
      )}

      {/* Classification counts */}
      <div className="space-y-1 text-xs">
        {SUMMARY_ROWS.map((cls) => {
          const meta = CLASSIFICATION_META[cls];
          const wCount = summary.white.counts[cls];
          const bCount = summary.black.counts[cls];
          if (
            wCount === 0 &&
            bCount === 0 &&
            (cls === 'brilliant' || cls === 'great' || cls === 'book')
          ) {
            return null;
          }

          return (
            <div
              key={cls}
              className="grid grid-cols-3 items-center rounded-[3px] py-1 odd:bg-white/[0.02]"
            >
              <div
                className="text-center text-[13px] font-extrabold"
                style={{ color: wCount > 0 ? meta.color : '#5d5a56' }}
              >
                {wCount}
              </div>
              <div className="flex items-center justify-center gap-1.5 font-semibold text-[#d5d3ce]">
                <ClassificationIcon
                  classification={cls}
                  className="h-[18px] w-[18px]"
                  title={meta.label}
                />
                <span>{meta.label}</span>
              </div>
              <div
                className="text-center text-[13px] font-extrabold"
                style={{ color: bCount > 0 ? meta.color : '#5d5a56' }}
              >
                {bCount}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
