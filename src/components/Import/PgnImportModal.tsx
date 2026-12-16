import React, { useEffect, useState } from 'react';
import { FileText, Play, Sparkles, X } from 'lucide-react';
import { DEPTH_PRESETS, type AnalysisDepthPreset } from '../../types/review';
import { SAMPLE_GAMES } from '../../chess/sampleGames';

interface PgnImportModalProps {
  isOpen: boolean;
  initialPgn: string;
  depthPreset: AnalysisDepthPreset;
  error: string | null;
  onChangeDepth: (preset: AnalysisDepthPreset) => void;
  onClose: () => void;
  onSubmitPgn: (pgn: string, autoAnalyze: boolean) => void;
}

export const PgnImportModal: React.FC<PgnImportModalProps> = ({
  isOpen,
  initialPgn,
  depthPreset,
  error,
  onChangeDepth,
  onClose,
  onSubmitPgn,
}) => {
  const [pgnText, setPgnText] = useState(initialPgn);

  useEffect(() => {
    if (isOpen) {
      setPgnText(initialPgn);
    }
  }, [isOpen, initialPgn]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Import Game PGN"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-neutral-800 bg-neutral-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-neutral-800 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-emerald-400" />
            <h2 className="text-base font-bold text-neutral-100">Load & Review Game (PGN)</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-neutral-400 transition hover:bg-neutral-800 hover:text-neutral-100"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {error && (
            <div className="rounded-lg border border-red-500/40 bg-red-950/50 px-3 py-2 text-xs text-red-200">
              {error}
            </div>
          )}

          {/* Sample Games */}
          <div>
            <div className="mb-2 text-xs font-semibold tracking-wider text-neutral-400 uppercase">
              Quick Sample Games
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              {SAMPLE_GAMES.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => setPgnText(sample.pgn)}
                  className="rounded-lg border border-neutral-800 bg-neutral-950/70 p-2.5 text-left transition hover:border-emerald-500/50 hover:bg-neutral-800/60"
                >
                  <div className="text-xs font-semibold text-neutral-100">{sample.title}</div>
                  <div className="mt-0.5 text-[11px] text-neutral-400">{sample.subtitle}</div>
                </button>
              ))}
            </div>
          </div>

          {/* PGN Textarea */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="pgn-input" className="text-xs font-semibold text-neutral-300">
                Paste PGN (supports Chess.com, Lichess, or standard PGN)
              </label>
              <button
                type="button"
                onClick={() => setPgnText('')}
                className="text-[11px] text-neutral-400 hover:text-neutral-200"
              >
                Clear
              </button>
            </div>
            <textarea
              id="pgn-input"
              value={pgnText}
              onChange={(e) => setPgnText(e.target.value)}
              rows={9}
              placeholder={`[White "Player 1"]\n[Black "Player 2"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 ...`}
              className="w-full rounded-lg border border-neutral-700 bg-neutral-950 p-3 font-mono text-xs text-neutral-100 placeholder:text-neutral-600 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {/* Analysis Depth Selector */}
          <div>
            <div className="mb-2 text-xs font-semibold text-neutral-300">Stockfish Analysis Depth</div>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(DEPTH_PRESETS) as AnalysisDepthPreset[]).map((presetKey) => {
                const preset = DEPTH_PRESETS[presetKey];
                const active = depthPreset === presetKey;
                return (
                  <button
                    key={presetKey}
                    type="button"
                    onClick={() => onChangeDepth(presetKey)}
                    className={`rounded-lg border px-3 py-2 text-left transition ${
                      active
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-200'
                        : 'border-neutral-800 bg-neutral-950/60 text-neutral-300 hover:border-neutral-700'
                    }`}
                  >
                    <div className="text-xs font-bold">{preset.label}</div>
                    <div className="text-[11px] text-neutral-400">{preset.description}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-neutral-800 bg-neutral-950/50 px-5 py-3.5">
          <button
            type="button"
            onClick={() => onSubmitPgn(pgnText, false)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-700 bg-neutral-800 px-3.5 py-2 text-xs font-semibold text-neutral-200 transition hover:bg-neutral-700"
          >
            <Play className="h-3.5 w-3.5" />
            Load Board Only
          </button>
          <button
            type="button"
            onClick={() => onSubmitPgn(pgnText, true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-neutral-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Load & Run Stockfish Review
          </button>
        </div>
      </div>
    </div>
  );
};
