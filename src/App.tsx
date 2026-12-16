import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  ArrowUpDown,
  BarChart3,
  FileText,
  List,
  Settings,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useReviewStore, type BoardTheme } from './store/useReviewStore';
import {
  DEPTH_PRESETS,
  type AnalysisDepthPreset,
  type AnalyzedMove,
  type ArrowSpec,
} from './types/review';
import type { NormalizedScore } from './types/engine';
import { CLASSIFICATION_META } from './analysis/moveClassifier';
import { getMaterialSummary } from './chess/material';
import {
  getMoveSoundType,
  playChessSound,
  preloadChessSounds,
  type ChessSoundType,
} from './audio/chessSounds';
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

function formatStockfishModel(engineName?: string): string {
  if (!engineName) return 'Stockfish 17.1 Lite';
  const cleaned = engineName
    .replace(/\s*\(.*?\)\s*/g, '')
    .replace(/\bWASM\b/gi, '')
    .trim();
  if (!cleaned) return 'Stockfish 17.1 Lite';
  return /lite/i.test(cleaned) ? cleaned : `${cleaned} Lite`;
}

function buildArrowsForAnalyzedMove(
  move: AnalyzedMove,
  opts: { showBestArrow: boolean; showPlayedArrow: boolean; showRefutationArrow: boolean }
): ArrowSpec[] {
  const arrows: ArrowSpec[] = [];
  const cls = move.classification;
  const isSuboptimal = cls === 'inaccuracy' || cls === 'mistake' || cls === 'blunder';

  if (opts.showPlayedArrow && isSuboptimal) {
    arrows.push({
      from: move.from,
      to: move.to,
      color: CLASSIFICATION_META[cls].color,
      opacity: 0.72,
      kind: 'played',
    });
  }

  if (opts.showBestArrow && move.bestMoveUci) {
    const bestPts = parseUciEndpoints(move.bestMoveUci);
    const sameAsPlayed = bestPts && bestPts.from === move.from && bestPts.to === move.to;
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

  if (opts.showRefutationArrow && isSuboptimal) {
    const threatPts = parseUciEndpoints(move.linesAfter[0]?.pv[0]);
    if (threatPts) {
      arrows.push({
        from: threatPts.from,
        to: threatPts.to,
        color: '#ca3431',
        opacity: 0.8,
        kind: 'refutation',
      });
    }
  }

  return arrows;
}

export function App() {
  const {
    game,
    analyzedMoves,
    initialEval,
    summary,
    activePly,
    previewLine,
    exploration,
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
    setActivePly,
    stepMove,
    playUserMove,
    setExplorationStep,
    undoExplorationMove,
    exitExploration,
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
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Preload Chess.com audio buffers on first interaction for zero-latency playback
  useEffect(() => {
    if (!soundEnabled || typeof window === 'undefined') return;
    const warm = () => {
      preloadChessSounds();
    };
    window.addEventListener('pointerdown', warm, { once: true });
    window.addEventListener('keydown', warm, { once: true });
    return () => {
      window.removeEventListener('pointerdown', warm);
      window.removeEventListener('keydown', warm);
    };
  }, [soundEnabled]);

  // Automatically start Stockfish review on initial load (including the default sample game)
  const hasAutoAnalyzedRef = useRef(false);
  useEffect(() => {
    if (hasAutoAnalyzedRef.current) return;
    hasAutoAnalyzedRef.current = true;
    const state = useReviewStore.getState();
    if (state.game && !state.isAnalyzing && state.analyzedMoves.length === 0) {
      void state.startAnalysis();
    }
  }, []);

  const topColor = flipped ? 'w' : 'b';
  const bottomColor = flipped ? 'b' : 'w';

  const activeParsedMove = useMemo(() => {
    if (!game || activePly <= 0) return null;
    return game.moves[activePly - 1] ?? null;
  }, [game, activePly]);

  const activeAnalyzedMove = useMemo(() => {
    if (activePly <= 0) return null;
    return analyzedMoves.find((m) => m.ply === activePly) ?? null;
  }, [analyzedMoves, activePly]);

  const activeExplorationNode = useMemo(() => {
    if (!exploration || exploration.step <= 0) return null;
    return exploration.moves[exploration.step - 1] ?? null;
  }, [exploration]);

  // Compute displayed board FEN, lastMove highlight, classification, and arrows
  const boardView = useMemo(() => {
    const defaultFen = game?.initialFen ?? new Chess().fen();
    const arrowOpts = { showBestArrow, showPlayedArrow, showRefutationArrow };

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
            isOpponent: moved.color === topColor,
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
          color: '#81b64c',
          opacity: 0.86,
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

    if (exploration) {
      if (activeExplorationNode) {
        const parsed = activeExplorationNode.parsed;
        const analyzed = activeExplorationNode.analyzed;
        const arrows = analyzed ? buildArrowsForAnalyzedMove(analyzed, arrowOpts) : [];
        return {
          fen: parsed.fenAfter,
          lastMove: { from: parsed.from, to: parsed.to },
          classification: analyzed?.classification ?? null,
          arrows,
          moveSound: getMoveSoundType({
            ...parsed,
            isOpponent: parsed.color === topColor,
          }),
        };
      }

      // exploration.step === 0: sitting on the anchor position
      const mainFen = activeParsedMove ? activeParsedMove.fenAfter : defaultFen;
      if (exploration.anchorFen !== mainFen) {
        const arrows: ArrowSpec[] = [];
        if (showBestArrow && exploration.anchorEval?.bestMove) {
          const pts = parseUciEndpoints(exploration.anchorEval.bestMove);
          if (pts) {
            arrows.push({
              from: pts.from,
              to: pts.to,
              color: '#81b64c',
              opacity: 0.82,
              kind: 'best',
            });
          }
        }
        return {
          fen: exploration.anchorFen,
          lastMove: null,
          classification: null,
          arrows,
          moveSound: 'move' as ChessSoundType,
        };
      }
    }

    const fen = activeParsedMove ? activeParsedMove.fenAfter : defaultFen;
    const lastMove = activeParsedMove
      ? { from: activeParsedMove.from, to: activeParsedMove.to }
      : null;

    let arrows: ArrowSpec[] = [];
    if (activePly === 0 && initialEval && showBestArrow) {
      const pts = parseUciEndpoints(initialEval.bestMove);
      if (pts) {
        arrows = [
          {
            from: pts.from,
            to: pts.to,
            color: '#81b64c',
            opacity: 0.82,
            kind: 'best',
          },
        ];
      }
    } else if (activeAnalyzedMove) {
      arrows = buildArrowsForAnalyzedMove(activeAnalyzedMove, arrowOpts);
    }

    return {
      fen,
      lastMove,
      classification: activeAnalyzedMove?.classification ?? null,
      arrows,
      moveSound: activeParsedMove
        ? getMoveSoundType({
            ...activeParsedMove,
            isOpponent: activeParsedMove.color === topColor,
          })
        : null,
    };
  }, [
    game,
    previewLine,
    exploration,
    activeExplorationNode,
    activeParsedMove,
    activeAnalyzedMove,
    activePly,
    initialEval,
    showBestArrow,
    showPlayedArrow,
    showRefutationArrow,
    topColor,
  ]);

  // Play Chess.com sound effect whenever the user steps moves, previews lines, or tests custom moves
  const prevNavRef = useRef({
    game,
    ply: activePly,
    previewStep: previewLine?.step ?? null,
    previewLabel: previewLine?.label ?? null,
    explorationStep: exploration?.step ?? null,
    explorationNodeId: activeExplorationNode?.id ?? null,
  });

  useEffect(() => {
    const prev = prevNavRef.current;
    const currentPreviewStep = previewLine?.step ?? null;
    const currentPreviewLabel = previewLine?.label ?? null;
    const currentExplorationStep = exploration?.step ?? null;
    const currentExplorationNodeId = activeExplorationNode?.id ?? null;

    const isSameGame = prev.game === game;
    const previewChanged =
      currentPreviewStep !== null &&
      (prev.previewStep !== currentPreviewStep || prev.previewLabel !== currentPreviewLabel);
    const explorationChanged =
      prev.explorationStep !== currentExplorationStep ||
      prev.explorationNodeId !== currentExplorationNodeId;
    const plyChanged = prev.ply !== activePly;

    prevNavRef.current = {
      game,
      ply: activePly,
      previewStep: currentPreviewStep,
      previewLabel: currentPreviewLabel,
      explorationStep: currentExplorationStep,
      explorationNodeId: currentExplorationNodeId,
    };

    if (!isSameGame || !soundEnabled) return;

    if (previewChanged) {
      playChessSound(boardView.moveSound ?? 'move');
    } else if (explorationChanged && currentPreviewStep === null) {
      if (currentExplorationNodeId !== null && boardView.moveSound) {
        playChessSound(boardView.moveSound);
      } else {
        playChessSound('move');
      }
    } else if (plyChanged && currentPreviewStep === null && currentExplorationStep === null) {
      if (activePly > 0 && boardView.moveSound) {
        playChessSound(boardView.moveSound);
      } else if (activePly === 0 && prev.ply > 0) {
        playChessSound('move');
      }
    }
  }, [
    game,
    activePly,
    previewLine?.step,
    previewLine?.label,
    exploration?.step,
    activeExplorationNode?.id,
    boardView.moveSound,
    soundEnabled,
  ]);

  const currentScore: NormalizedScore | null = useMemo(() => {
    if (exploration) {
      if (activeExplorationNode) {
        return activeExplorationNode.analyzed?.evalAfter ?? activeExplorationNode.liveScore ?? null;
      }
      if (exploration.anchorEval) {
        return exploration.anchorEval.score;
      }
    }
    if (activeAnalyzedMove) return activeAnalyzedMove.evalAfter;
    if (activePly === 0 && initialEval) return initialEval.score;
    return null;
  }, [exploration, activeExplorationNode, activeAnalyzedMove, activePly, initialEval]);

  const coachMove = activeExplorationNode ? activeExplorationNode.analyzed : activeAnalyzedMove;
  const coachParsedMove = activeExplorationNode ? activeExplorationNode.parsed : activeParsedMove;
  const coachIsAnalyzing = activeExplorationNode ? activeExplorationNode.isEvaluating : isAnalyzing;
  const coachLiveEval = activeExplorationNode ? activeExplorationNode.liveScore ?? null : null;
  const coachLiveDepth = activeExplorationNode ? activeExplorationNode.liveDepth : undefined;

  const material = useMemo(() => getMaterialSummary(boardView.fen), [boardView.fen]);
  const sideToMove = boardView.fen.split(' ')[1] === 'b' ? 'b' : 'w';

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

  const stockfishModel = formatStockfishModel(engineStatus.engineName);
  const openingLabel = summary?.openingName ?? game?.metadata.opening;

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#302e2b] text-[#e8e6e3]">
      <main className="mx-auto grid w-full max-w-[1220px] grid-cols-1 items-center gap-4 px-3 py-3 lg:grid-cols-[minmax(0,1fr)_400px] xl:grid-cols-[minmax(0,1fr)_430px] lg:px-6 lg:py-4">
        {/* Left Column: Eval Bar + Board + Flush Player Bars */}
        <section className="flex flex-col items-center justify-center">
          <div className="flex w-full max-w-[min(calc(100vh-116px),700px)] flex-col gap-1.5">
            {/* Top Player */}
            <div className="pl-8 sm:pl-9">{renderPlayerBar(topColor)}</div>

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
                  onUserMove={playUserMove}
                  onIllegalMove={() => {
                    if (soundEnabled) {
                      playChessSound('illegal');
                    }
                  }}
                />
              </div>
            </div>

            {/* Bottom Player */}
            <div className="pl-8 sm:pl-9">{renderPlayerBar(bottomColor)}</div>

            {/* Mobile Playback Controls directly under the board */}
            {!isDesktop && (
              <PlaybackControls
                activePly={activePly}
                totalPlies={game?.moves.length ?? 0}
                onSelectPly={setActivePly}
                onStep={stepMove}
                onFlip={toggleFlip}
                isPreviewActive={Boolean(previewLine || exploration)}
                variant="standalone"
              />
            )}
          </div>
        </section>

        {/* Right Column: Unified Chess.com Game Review Panel */}
        <aside className="flex flex-col overflow-hidden rounded-[6px] bg-[#262421] shadow-[0_8px_28px_rgba(0,0,0,0.42)] lg:h-[calc(100vh-32px)] lg:max-h-[820px]">
          {/* Panel Header */}
          <header className="flex items-center justify-between gap-2 border-b border-white/[0.07] bg-[#211f1c] px-4 py-3">
            <div className="min-w-0">
              <h1 className="text-[16px] font-extrabold leading-tight tracking-tight text-white">
                Game Review
              </h1>
              <div className="mt-0.5 truncate text-[11px] font-medium text-[#9e9b97]">
                {stockfishModel}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {/* Depth selector */}
              <select
                value={depthPreset}
                onChange={(e) => setDepthPreset(e.target.value as AnalysisDepthPreset, true)}
                aria-label="Analysis depth preset"
                className="rounded-[4px] bg-[#312e2b] px-2 py-1.5 text-[11px] font-semibold text-[#e8e6e3] transition hover:bg-[#3f3c38] focus:ring-1 focus:ring-[#81b64c] focus:outline-none"
              >
                {(Object.keys(DEPTH_PRESETS) as AnalysisDepthPreset[]).map((key) => (
                  <option key={key} value={key}>
                    {DEPTH_PRESETS[key].label} (d{DEPTH_PRESETS[key].depth})
                  </option>
                ))}
              </select>

              {/* Load / Paste PGN */}
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="inline-flex items-center gap-1 rounded-[4px] bg-[#312e2b] px-2.5 py-1.5 text-[11px] font-bold text-[#e8e6e3] transition hover:bg-[#3f3c38] hover:text-white"
                title="Load PGN or sample game"
              >
                <FileText className="h-3.5 w-3.5 text-[#81b64c]" />
                <span>PGN</span>
              </button>

              {/* Flip Board */}
              <button
                type="button"
                onClick={toggleFlip}
                className={`rounded-[4px] p-1.5 transition ${
                  flipped
                    ? 'bg-[#81b64c] text-white hover:bg-[#91c45c]'
                    : 'bg-[#312e2b] text-[#cfccc7] hover:bg-[#3f3c38] hover:text-white'
                }`}
                title="Flip board"
                aria-label="Flip board"
              >
                <ArrowUpDown className="h-3.5 w-3.5" />
              </button>

              {/* Sound Toggle */}
              <button
                type="button"
                onClick={() => setSoundEnabled(!soundEnabled)}
                className={`rounded-[4px] p-1.5 transition ${
                  soundEnabled
                    ? 'bg-[#312e2b] text-[#cfccc7] hover:bg-[#3f3c38] hover:text-white'
                    : 'bg-[#312e2b] text-[#75726d] hover:bg-[#3f3c38] hover:text-[#cfccc7]'
                }`}
                aria-label={soundEnabled ? 'Mute move sound effects' : 'Enable move sound effects'}
                title={soundEnabled ? 'Sound: On' : 'Sound: Off'}
              >
                {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              </button>

              {/* Settings Popover */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setSettingsOpen((o) => !o)}
                  className={`rounded-[4px] p-1.5 transition ${
                    settingsOpen
                      ? 'bg-[#48443e] text-white'
                      : 'bg-[#312e2b] text-[#cfccc7] hover:bg-[#3f3c38] hover:text-white'
                  }`}
                  aria-label="Board & display settings"
                  title="Settings"
                >
                  <Settings className="h-3.5 w-3.5" />
                </button>

                {settingsOpen && (
                  <div className="absolute right-0 z-40 mt-2 w-60 rounded-[6px] border border-white/10 bg-[#211f1c] p-3.5 shadow-2xl">
                    <div className="mb-2.5 flex items-center justify-between">
                      <span className="text-xs font-bold text-white">Display Settings</span>
                      <button
                        type="button"
                        onClick={() => setSettingsOpen(false)}
                        className="text-[#9e9b97] hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="space-y-2 border-b border-white/[0.08] pb-3 text-xs">
                      <label className="flex cursor-pointer items-center justify-between">
                        <span className="text-[#d5d3ce]">Best Move Arrow</span>
                        <input
                          type="checkbox"
                          checked={showBestArrow}
                          onChange={(e) => setShowBestArrow(e.target.checked)}
                          className="accent-[#81b64c]"
                        />
                      </label>
                      <label className="flex cursor-pointer items-center justify-between">
                        <span className="text-[#d5d3ce]">Error Move Arrow</span>
                        <input
                          type="checkbox"
                          checked={showPlayedArrow}
                          onChange={(e) => setShowPlayedArrow(e.target.checked)}
                          className="accent-[#81b64c]"
                        />
                      </label>
                      <label className="flex cursor-pointer items-center justify-between">
                        <span className="text-[#d5d3ce]">Threat / Refutation Arrow</span>
                        <input
                          type="checkbox"
                          checked={showRefutationArrow}
                          onChange={(e) => setShowRefutationArrow(e.target.checked)}
                          className="accent-[#81b64c]"
                        />
                      </label>
                      <label className="flex cursor-pointer items-center justify-between">
                        <span className="text-[#d5d3ce]">Move Sound Effects</span>
                        <input
                          type="checkbox"
                          checked={soundEnabled}
                          onChange={(e) => setSoundEnabled(e.target.checked)}
                          className="accent-[#81b64c]"
                        />
                      </label>
                    </div>

                    <div className="pt-3">
                      <div className="mb-1.5 text-[11px] font-semibold text-[#9e9b97]">
                        Board Theme
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(['classic', 'slate', 'wood'] as BoardTheme[]).map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setBoardTheme(t)}
                            className={`rounded-[4px] py-1.5 text-xs font-semibold capitalize transition ${
                              boardTheme === t
                                ? 'bg-[#81b64c] text-white'
                                : 'bg-[#312e2b] text-[#cfccc7] hover:bg-[#3f3c38]'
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
          </header>

          {/* Error alert */}
          {error && (
            <div className="flex items-start justify-between gap-2 border-b border-red-500/30 bg-[#3a1f1f] px-4 py-2 text-xs text-red-200">
              <span>{error}</span>
              <button type="button" onClick={clearError} className="shrink-0 text-red-300 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Sleek Analysis Progress Strip */}
          {isAnalyzing && progress && (
            <div className="border-b border-white/[0.07] bg-[#1d1b19] px-4 py-2">
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#d5d3ce]">
                  Reviewing game ({progress.completed}/{progress.total})
                </span>
                <span className="font-mono text-[#9e9b97]">
                  {progressPct}%
                  {progress.depth ? ` · d${progress.depth}` : ''}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#312e2b]">
                <div
                  className="h-full rounded-full bg-[#81b64c] transition-all duration-200"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}

          {/* L Coach Card with Chess.com White Speech Bubble */}
          <MoveCoachCard
            move={coachMove}
            parsedMove={coachParsedMove}
            isAnalyzing={coachIsAnalyzing}
            liveEval={coachLiveEval}
            liveDepth={coachLiveDepth}
            previewLine={previewLine}
            exploration={exploration}
            onStartPreview={startPreviewLine}
            onStopPreview={stopPreviewLine}
            onStepPreview={stepPreviewLine}
            onSelectExplorationStep={setExplorationStep}
            onUndoExploration={undoExplorationMove}
            onExitExploration={exitExploration}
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

          {/* Chess.com Underline Tabs */}
          <div className="flex border-b border-white/[0.07] bg-[#211f1c] text-xs font-bold">
            <button
              type="button"
              onClick={() => setRightTab('moves')}
              className={`flex flex-1 items-center justify-center gap-1.5 border-b-2 py-2.5 transition ${
                rightTab === 'moves'
                  ? 'border-[#81b64c] text-white'
                  : 'border-transparent text-[#9e9b97] hover:text-[#e8e6e3]'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Moves
            </button>
            <button
              type="button"
              onClick={() => setRightTab('summary')}
              className={`flex flex-1 items-center justify-center gap-1.5 border-b-2 py-2.5 transition ${
                rightTab === 'summary'
                  ? 'border-[#81b64c] text-white'
                  : 'border-transparent text-[#9e9b97] hover:text-[#e8e6e3]'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Summary
              {summary && (
                <span className="rounded-[3px] bg-[#312e2b] px-1.5 py-0.5 text-[10px] font-bold text-[#d5d3ce]">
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
              openingName={openingLabel}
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
            <div className="flex flex-1 flex-col items-center justify-center bg-[#262421] p-6 text-center text-xs text-[#9e9b97]">
              <BarChart3 className="mb-2 h-8 w-8 text-[#5d5a56]" />
              <p className="font-semibold text-[#d5d3ce]">
                {isAnalyzing ? 'Reviewing game…' : 'No review summary yet'}
              </p>
              <p className="mt-1">
                {isAnalyzing
                  ? 'Accuracy and move counts will appear as analysis finishes.'
                  : 'Select a depth or load a PGN to run Game Review.'}
              </p>
            </div>
          )}

          {/* Desktop Docked Playback Controls */}
          {isDesktop && (
            <PlaybackControls
              activePly={activePly}
              totalPlies={game?.moves.length ?? 0}
              onSelectPly={setActivePly}
              onStep={stepMove}
              onFlip={toggleFlip}
              isPreviewActive={Boolean(previewLine || exploration)}
            />
          )}
        </aside>
      </main>

      {/* PGN Import Modal */}
      <PgnImportModal
        isOpen={isImportOpen}
        initialPgn={game?.rawPgn ?? ''}
        depthPreset={depthPreset}
        error={error}
        onChangeDepth={(preset) => setDepthPreset(preset, false)}
        onClose={() => setImportOpen(false)}
        onSubmitPgn={loadPgn}
      />
    </div>
  );
}

export default App;
