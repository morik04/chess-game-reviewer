import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  BarChart3,
  Cpu,
  FileText,
  List,
  Play,
  Settings,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useReviewStore, type BoardTheme } from './store/useReviewStore';
import { DEPTH_PRESETS, type AnalysisDepthPreset, type ArrowSpec } from './types/review';
import type { NormalizedScore } from './types/engine';
import { CLASSIFICATION_META } from './analysis/moveClassifier';
import { getMaterialSummary } from './chess/material';
import { getMoveSoundType, playChessSound, type ChessSoundType } from './audio/chessSounds';
import { ChessBoard } from './components/Board/ChessBoard';
import { EvalBar } from './components/Review/EvalBar';
import { EvalGraph } from './components/Review/EvalGraph';
import { PlayerBar } from './components/Review/PlayerBar';
import { MoveCoachCard } from './components/Review/MoveCoachCard';
import { MoveList } from './components/Review/MoveList';
import { GameSummary } from './components/Review/GameSummary';
import { PlaybackControls } from './components/Review/PlaybackControls';
import { PgnImportModal } from './components/Import/PgnImportModal';

function parseUciEndpoints(uci?: string): { from: string; to: string } | null {
  if (!uci || uci.length < 4) return null;
  return { from: uci.slice(0, 2), to: uci.slice(2, 4) };
}

export function App() {
  const {
    game,
    analyzedMoves,
    initialEval,
    summary,
    activePly,
    previewLine,
    flipped,
    depthPreset,
    isAnalyzing,
    progress,
    engineStatus,
    error,
    showBestArrow,
    showPlayedArrow,
    showRefutationArrow,
    soundEnabled,
    boardTheme,
    isImportOpen,
    loadPgn,
    startAnalysis,
    cancelAnalysis,
    setActivePly,
    stepMove,
    toggleFlip,
    setDepthPreset,
    setShowBestArrow,
    setShowPlayedArrow,
    setShowRefutationArrow,
    setSoundEnabled,
    setBoardTheme,
    setImportOpen,
    startPreviewLine,
    stepPreviewLine,
    stopPreviewLine,
    clearError,
  } = useReviewStore();

  const [rightTab, setRightTab] = useState<'moves' | 'summary'>('moves');
  const [settingsOpen, setSettingsOpen] = useState(false);

  const activeParsedMove = useMemo(() => {
    if (!game || activePly <= 0) return null;
    return game.moves[activePly - 1] ?? null;
  }, [game, activePly]);

  const activeAnalyzedMove = useMemo(() => {
    if (activePly <= 0) return null;
    return analyzedMoves.find((m) => m.ply === activePly) ?? null;
  }, [analyzedMoves, activePly]);

  // Compute displayed board FEN, lastMove highlight, and arrows (handling previewLine overrides)
  const boardView = useMemo(() => {
    const defaultFen = game?.initialFen ?? new Chess().fen();

    if (previewLine) {
      const chess = new Chess(previewLine.baseFen);
      let last: { from: string; to: string } | null = null;
      let moveSound: ChessSoundType | null = null;
      for (let i = 0; i < previewLine.step; i++) {
        const uci = previewLine.uciMoves[i];
        if (!uci || uci.length < 4) break;
        const from = uci.slice(0, 2);
        const to = uci.slice(2, 4);
        const promotion = uci.length > 4 ? uci[4] : undefined;
        const moved = chess.move({ from, to, promotion });
        if (!moved) break;
        last = { from, to };
        if (i === previewLine.step - 1) {
          moveSound = getMoveSoundType({
            isCheckmate: chess.isCheckmate(),
            isCheck: chess.inCheck(),
            promotion: moved.promotion,
            isCastle: moved.flags.includes('k') || moved.flags.includes('q'),
            isCapture: moved.flags.includes('c') || moved.flags.includes('e'),
          });
        }
      }

      const arrows: ArrowSpec[] = [];
      const nextUci = previewLine.uciMoves[previewLine.step];
      const nextPts = parseUciEndpoints(nextUci);
      if (nextPts) {
        arrows.push({
          from: nextPts.from,
          to: nextPts.to,
          color: '#34d399',
          opacity: 0.85,
          kind: 'best',
        });
      }

      return {
        fen: chess.fen(),
        lastMove: last,
        classification: null,
        arrows,
        moveSound,
      };
    }

    const fen = activeParsedMove ? activeParsedMove.fenAfter : defaultFen;
    const lastMove = activeParsedMove
      ? { from: activeParsedMove.from, to: activeParsedMove.to }
      : null;

    const arrows: ArrowSpec[] = [];

    if (activePly === 0 && initialEval && showBestArrow) {
      const pts = parseUciEndpoints(initialEval.bestMove);
      if (pts) {
        arrows.push({
          from: pts.from,
          to: pts.to,
          color: '#81b64c',
          opacity: 0.82,
          kind: 'best',
        });
      }
    } else if (activeAnalyzedMove) {
      const cls = activeAnalyzedMove.classification;
      const isSuboptimal = cls === 'inaccuracy' || cls === 'mistake' || cls === 'blunder';

      if (showPlayedArrow && isSuboptimal) {
        arrows.push({
          from: activeAnalyzedMove.from,
          to: activeAnalyzedMove.to,
          color: CLASSIFICATION_META[cls].color,
          opacity: 0.72,
          kind: 'played',
        });
      }

      if (showBestArrow && activeAnalyzedMove.bestMoveUci) {
        const bestPts = parseUciEndpoints(activeAnalyzedMove.bestMoveUci);
        const sameAsPlayed =
          bestPts &&
          bestPts.from === activeAnalyzedMove.from &&
          bestPts.to === activeAnalyzedMove.to;
        if (bestPts && (isSuboptimal || !sameAsPlayed)) {
          arrows.push({
            from: bestPts.from,
            to: bestPts.to,
            color: '#81b64c',
            opacity: 0.86,
            kind: 'best',
          });
        } else if (bestPts && sameAsPlayed && (cls === 'best' || cls === 'great' || cls === 'brilliant')) {
          arrows.push({
            from: bestPts.from,
            to: bestPts.to,
            color: CLASSIFICATION_META[cls].color,
            opacity: 0.75,
            kind: 'best',
          });
        }
      }

      if (showRefutationArrow && isSuboptimal) {
        const threatPts = parseUciEndpoints(activeAnalyzedMove.linesAfter[0]?.pv[0]);
        if (threatPts) {
          arrows.push({
            from: threatPts.from,
            to: threatPts.to,
            color: '#ef4444',
            opacity: 0.8,
            kind: 'refutation',
          });
        }
      }
    }

    return {
      fen,
      lastMove,
      classification: activeAnalyzedMove?.classification ?? null,
      arrows,
      moveSound: activeParsedMove ? getMoveSoundType(activeParsedMove) : null,
    };
  }, [
    game,
    previewLine,
    activeParsedMove,
    activeAnalyzedMove,
    activePly,
    initialEval,
    showBestArrow,
    showPlayedArrow,
    showRefutationArrow,
  ]);

  // Play move sound effect whenever the user steps through moves or preview lines
  const prevNavRef = useRef({
    game,
    ply: activePly,
    previewStep: previewLine?.step ?? null,
    previewLabel: previewLine?.label ?? null,
  });

  useEffect(() => {
    const prev = prevNavRef.current;
    const currentPreviewStep = previewLine?.step ?? null;
    const currentPreviewLabel = previewLine?.label ?? null;

    const isSameGame = prev.game === game;
    const previewChanged =
      currentPreviewStep !== null &&
      (prev.previewStep !== currentPreviewStep || prev.previewLabel !== currentPreviewLabel);
    const plyChanged = prev.ply !== activePly;

    prevNavRef.current = {
      game,
      ply: activePly,
      previewStep: currentPreviewStep,
      previewLabel: currentPreviewLabel,
    };

    if (!isSameGame || !soundEnabled) return;

    if (previewChanged) {
      playChessSound(boardView.moveSound ?? 'move');
    } else if (plyChanged && currentPreviewStep === null) {
      if (activePly > 0 && boardView.moveSound) {
        playChessSound(boardView.moveSound);
      } else if (activePly === 0 && prev.ply > 0) {
        playChessSound('move');
      }
    }
  }, [game, activePly, previewLine?.step, previewLine?.label, boardView.moveSound, soundEnabled]);

  const currentScore: NormalizedScore | null = useMemo(() => {
    if (activeAnalyzedMove) return activeAnalyzedMove.evalAfter;
    if (activePly === 0 && initialEval) return initialEval.score;
    return null;
  }, [activeAnalyzedMove, activePly, initialEval]);

  const material = useMemo(() => getMaterialSummary(boardView.fen), [boardView.fen]);
  const sideToMove = boardView.fen.split(' ')[1] === 'b' ? 'b' : 'w';

  const topColor = flipped ? 'w' : 'b';
  const bottomColor = flipped ? 'b' : 'w';

  const renderPlayerBar = (color: 'w' | 'b') => {
    const isWhite = color === 'w';
    const name = isWhite ? game?.metadata.white ?? 'White' : game?.metadata.black ?? 'Black';
    const elo = isWhite ? game?.metadata.whiteElo : game?.metadata.blackElo;
    const captured = isWhite ? material.capturedByWhite : material.capturedByBlack;
    const adv = isWhite ? Math.max(0, material.advantage) : Math.max(0, -material.advantage);
    const acc = summary ? (isWhite ? summary.white.accuracy : summary.black.accuracy) : undefined;

    return (
      <PlayerBar
        name={name}
        elo={elo}
        color={color}
        capturedPieces={captured}
        materialAdvantage={adv}
        accuracy={acc}
        isTurn={sideToMove === color}
      />
    );
  };

  const progressPct =
    progress && progress.total > 0
      ? Math.round((progress.completed / progress.total) * 100)
      : 0;

  return (
    <div className="flex min-h-screen flex-col bg-neutral-950 text-neutral-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-neutral-800/90 bg-neutral-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
              <Cpu className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-neutral-100 sm:text-base">
                Stockfish Chess Reviewer
              </h1>
              <div className="flex items-center gap-2 text-[11px] text-neutral-400">
                <span>
                  {engineStatus.ready
                    ? `${engineStatus.engineName ?? 'Stockfish WASM'} (${engineStatus.variant})`
                    : 'Client-side Stockfish 17.1 WASM'}
                </span>
                {game?.metadata.opening && (
                  <>
                    <span>•</span>
                    <span className="hidden truncate text-amber-400/90 sm:inline">
                      {game.metadata.opening}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Depth selector */}
            <select
              value={depthPreset}
              onChange={(e) => setDepthPreset(e.target.value as AnalysisDepthPreset)}
              disabled={isAnalyzing}
              aria-label="Analysis depth preset"
              className="rounded-lg border border-neutral-800 bg-neutral-900 px-2.5 py-1.5 text-xs font-medium text-neutral-200 focus:border-emerald-500 focus:outline-none disabled:opacity-50"
            >
              {(Object.keys(DEPTH_PRESETS) as AnalysisDepthPreset[]).map((key) => (
                <option key={key} value={key}>
                  {DEPTH_PRESETS[key].label} (d{DEPTH_PRESETS[key].depth})
                </option>
              ))}
            </select>

            {/* Paste PGN button */}
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-1.5 text-xs font-semibold text-neutral-100 transition hover:bg-neutral-800"
            >
              <FileText className="h-3.5 w-3.5 text-emerald-400" />
              Paste PGN
            </button>

            {/* Analyze / Stop CTA */}
            {isAnalyzing ? (
              <button
                type="button"
                onClick={cancelAnalysis}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-red-500"
              >
                <Square className="h-3 w-3 fill-current" />
                Stop
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void startAnalysis()}
                disabled={!game}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-neutral-950 shadow-md shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                {analyzedMoves.length > 0 ? 'Re-Analyze' : 'Run Review'}
              </button>
            )}

            {/* Sound Toggle */}
            <button
              type="button"
              onClick={() => setSoundEnabled(!soundEnabled)}
              className={`rounded-lg border p-1.5 transition ${
                soundEnabled
                  ? 'border-neutral-800 bg-neutral-900 text-emerald-400 hover:bg-neutral-800'
                  : 'border-neutral-800 bg-neutral-900 text-neutral-500 hover:bg-neutral-800 hover:text-neutral-300'
              }`}
              aria-label={soundEnabled ? 'Mute move sound effects' : 'Enable move sound effects'}
              title={soundEnabled ? 'Sound effects: On' : 'Sound effects: Off'}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>

            {/* Settings Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setSettingsOpen((o) => !o)}
                className="rounded-lg border border-neutral-800 bg-neutral-900 p-1.5 text-neutral-300 transition hover:bg-neutral-800 hover:text-white"
                aria-label="Board & arrow settings"
                title="Board & arrow settings"
              >
                <Settings className="h-4 w-4" />
              </button>

              {settingsOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-xl border border-neutral-800 bg-neutral-900 p-3.5 shadow-2xl">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-bold text-neutral-200">Display Settings</span>
                    <button
                      type="button"
                      onClick={() => setSettingsOpen(false)}
                      className="text-neutral-400 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="space-y-2 border-b border-neutral-800 pb-3 text-xs">
                    <label className="flex cursor-pointer items-center justify-between">
                      <span className="text-neutral-300">Best Move Arrow</span>
                      <input
                        type="checkbox"
                        checked={showBestArrow}
                        onChange={(e) => setShowBestArrow(e.target.checked)}
                        className="accent-emerald-500"
                      />
                    </label>
                    <label className="flex cursor-pointer items-center justify-between">
                      <span className="text-neutral-300">Error Move Arrow</span>
                      <input
                        type="checkbox"
                        checked={showPlayedArrow}
                        onChange={(e) => setShowPlayedArrow(e.target.checked)}
                        className="accent-emerald-500"
                      />
                    </label>
                    <label className="flex cursor-pointer items-center justify-between">
                      <span className="text-neutral-300">Threat / Refutation Arrow</span>
                      <input
                        type="checkbox"
                        checked={showRefutationArrow}
                        onChange={(e) => setShowRefutationArrow(e.target.checked)}
                        className="accent-emerald-500"
                      />
                    </label>
                    <label className="flex cursor-pointer items-center justify-between">
                      <span className="text-neutral-300">Move Sound Effects</span>
                      <input
                        type="checkbox"
                        checked={soundEnabled}
                        onChange={(e) => setSoundEnabled(e.target.checked)}
                        className="accent-emerald-500"
                      />
                    </label>
                  </div>

                  <div className="pt-3">
                    <div className="mb-1.5 text-[11px] font-semibold text-neutral-400">
                      Board Theme
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['classic', 'slate', 'wood'] as BoardTheme[]).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setBoardTheme(t)}
                          className={`rounded-md py-1 text-xs font-medium capitalize transition ${
                            boardTheme === t
                              ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/60'
                              : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_390px] xl:grid-cols-[minmax(0,1fr)_420px]">
        {/* Left Column: Eval Bar + Board + Player Bars */}
        <section className="flex flex-col items-center justify-center">
          <div className="flex w-full max-w-[660px] flex-col gap-2">
            {/* Top Player */}
            <div className="pl-9 sm:pl-10">{renderPlayerBar(topColor)}</div>

            {/* Eval Bar + Chessboard */}
            <div className="flex items-stretch gap-2">
              <EvalBar score={currentScore} flipped={flipped} />
              <div className="flex-1">
                <ChessBoard
                  fen={boardView.fen}
                  flipped={flipped}
                  theme={boardTheme}
                  lastMove={boardView.lastMove}
                  classification={boardView.classification}
                  engineArrows={boardView.arrows}
                />
              </div>
            </div>

            {/* Bottom Player */}
            <div className="pl-9 sm:pl-10">{renderPlayerBar(bottomColor)}</div>
          </div>

          <p className="mt-3 text-center text-[11px] text-neutral-500">
            Tip: Use <kbd className="rounded bg-neutral-800 px-1 py-0.5 text-neutral-300">←</kbd>{' '}
            <kbd className="rounded bg-neutral-800 px-1 py-0.5 text-neutral-300">→</kbd> to step moves,{' '}
            <kbd className="rounded bg-neutral-800 px-1 py-0.5 text-neutral-300">F</kbd> to flip, or
            right-click &amp; drag on the board to draw custom arrows.
          </p>
        </section>

        {/* Right Column: Progress, Coach, Graph, Moves/Summary, Controls */}
        <aside className="flex flex-col gap-3 lg:h-[calc(100vh-88px)] lg:max-h-[760px]">
          {/* Error alert */}
          {error && (
            <div className="flex items-start justify-between gap-2 rounded-lg border border-red-500/40 bg-red-950/50 px-3 py-2 text-xs text-red-200">
              <span>{error}</span>
              <button type="button" onClick={clearError} className="shrink-0 text-red-300 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Analysis Progress Bar */}
          {isAnalyzing && progress && (
            <div className="rounded-lg border border-emerald-500/30 bg-neutral-900 p-3">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-semibold text-emerald-300">
                  Analyzing with Stockfish… ({progress.completed}/{progress.total})
                </span>
                <span className="font-mono text-[11px] text-neutral-400">
                  {progressPct}%
                  {progress.depth ? ` • d${progress.depth}` : ''}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-800">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-200"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}

          {/* Move Coach Card */}
          <MoveCoachCard
            move={activeAnalyzedMove}
            parsedMove={activeParsedMove}
            previewLine={previewLine}
            onStartPreview={startPreviewLine}
            onStopPreview={stopPreviewLine}
            onStepPreview={stepPreviewLine}
          />

          {/* Evaluation Graph */}
          {game && analyzedMoves.length > 0 && (
            <EvalGraph
              analyzedMoves={analyzedMoves}
              initialScore={initialEval?.score}
              totalPlies={game.moves.length}
              activePly={activePly}
              onSelectPly={setActivePly}
            />
          )}

          {/* Moves / Summary Tabs */}
          <div className="flex rounded-lg border border-neutral-800 bg-neutral-900 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setRightTab('moves')}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 transition ${
                rightTab === 'moves'
                  ? 'bg-neutral-800 text-white'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Moves
            </button>
            <button
              type="button"
              onClick={() => setRightTab('summary')}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 transition ${
                rightTab === 'summary'
                  ? 'bg-neutral-800 text-white'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Summary
              {summary && (
                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-300">
                  {summary.white.accuracy.toFixed(0)} / {summary.black.accuracy.toFixed(0)}
                </span>
              )}
            </button>
          </div>

          {/* Active Tab Content */}
          {rightTab === 'moves' ? (
            <MoveList
              moves={game?.moves ?? []}
              analyzedMoves={analyzedMoves}
              activePly={activePly}
              onSelectPly={setActivePly}
            />
          ) : summary ? (
            <div className="flex-1 overflow-y-auto">
              <GameSummary
                summary={summary}
                whiteName={game?.metadata.white ?? 'White'}
                blackName={game?.metadata.black ?? 'Black'}
              />
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-neutral-800 bg-neutral-900/70 p-6 text-center text-xs text-neutral-400">
              <BarChart3 className="mb-2 h-8 w-8 text-neutral-600" />
              <p className="font-medium text-neutral-300">No review summary yet</p>
              <p className="mt-1">Click &ldquo;Run Review&rdquo; to analyze this game with Stockfish.</p>
            </div>
          )}

          {/* Playback Controls */}
          <PlaybackControls
            activePly={activePly}
            totalPlies={game?.moves.length ?? 0}
            onSelectPly={setActivePly}
            onStep={stepMove}
            onFlip={toggleFlip}
            isPreviewActive={Boolean(previewLine)}
          />
        </aside>
      </main>

      {/* PGN Import Modal */}
      <PgnImportModal
        isOpen={isImportOpen}
        initialPgn={game?.rawPgn ?? ''}
        depthPreset={depthPreset}
        error={error}
        onChangeDepth={setDepthPreset}
        onClose={() => setImportOpen(false)}
        onSubmitPgn={loadPgn}
      />
    </div>
  );
}

export default App;
