import React, { useEffect, useState } from 'react';
import { FileText, X } from 'lucide-react';
import { DEPTH_PRESETS, type AnalysisDepthPreset } from '../../types/review';
import { SAMPLE_GAMES } from '../../chess/sampleGames';

interface PgnImportModalProps {
  isOpen: boolean;
  initialPgn: string;
  depthPreset: AnalysisDepthPreset;
  error: string | null;
  onChangeDepth: (preset: AnalysisDepthPreset) => void;
  onClose: () => void;
  onSubmitPgn: (pgn: string) => void;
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Import Game PGN"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-[6px] bg-[#262421] shadow-2xl ring-1 ring-white/10">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#211f1c] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#81b64c]" />
            <h2 className="text-[15px] font-extrabold text-white">Load Game (PGN)</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[4px] p-1 text-[#9e9b97] transition hover:bg-[#312e2b] hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {error && (
            <div className="rounded-[4px] border border-red-500/40 bg-[#3a1f1f] px-3 py-2 text-xs text-red-200">
              {error}
            </div>
          )}

          {/* Sample Games */}
          <div>
            <div className="mb-2 text-[11px] font-bold tracking-wider text-[#9e9b97] uppercase">
              Sample Games
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              {SAMPLE_GAMES.map((sample) => {
                const isSelected = pgnText.trim() === sample.pgn.trim();
                return (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => setPgnText(sample.pgn)}
                    className={`rounded-[4px] border p-2.5 text-left transition ${
                      isSelected
                        ? 'border-[#81b64c] bg-[#81b64c]/15'
                        : 'border-white/[0.08] bg-[#1e1c1a] hover:border-white/20 hover:bg-[#312e2b]'
                    }`}
                  >
                    <div className="text-xs font-bold text-white">{sample.title}</div>
                    <div className="mt-0.5 text-[11px] text-[#9e9b97]">{sample.subtitle}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* PGN Textarea */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="pgn-input" className="text-xs font-semibold text-[#d5d3ce]">
                Paste PGN
              </label>
              <button
                type="button"
                onClick={() => setPgnText('')}
                className="text-[11px] font-semibold text-[#9e9b97] hover:text-white"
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
              className="w-full rounded-[4px] border border-white/10 bg-[#1b1a18] p-3 font-mono text-xs text-[#e8e6e3] placeholder:text-[#66625c] focus:border-[#81b64c] focus:outline-none"
            />
          </div>

          {/* Analysis Depth Selector */}
          <div>
            <div className="mb-2 text-xs font-semibold text-[#d5d3ce]">Analysis Depth</div>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(DEPTH_PRESETS) as AnalysisDepthPreset[]).map((presetKey) => {
                const preset = DEPTH_PRESETS[presetKey];
                const active = depthPreset === presetKey;
                return (
                  <button
                    key={presetKey}
                    type="button"
                    onClick={() => onChangeDepth(presetKey)}
                    className={`rounded-[4px] border px-3 py-2 text-left transition ${
                      active
                        ? 'border-[#81b64c] bg-[#81b64c]/15 text-white'
                        : 'border-white/[0.08] bg-[#1e1c1a] text-[#d5d3ce] hover:border-white/20'
                    }`}
                  >
                    <div className="text-xs font-bold">{preset.label}</div>
                    <div className="text-[11px] text-[#9e9b97]">{preset.description}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-white/[0.08] bg-[#211f1c] px-5 py-3.5">
          <button
            type="button"
            onClick={() => onSubmitPgn(pgnText)}
            className="rounded-[5px] border-b-[3px] border-[#537b2c] bg-[#81b64c] px-5 py-2 text-xs font-extrabold text-white transition hover:bg-[#91c45c] active:translate-y-[1px] active:border-b-[2px]"
          >
            Load & Review Game
          </button>
        </div>
      </div>
    </div>
  );
};
