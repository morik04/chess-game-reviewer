import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import type { PieceColor, PieceType } from '../../types/chess';
import type { ArrowSpec, MoveClassification } from '../../types/review';
import type { BoardTheme } from '../../store/useReviewStore';
import { getPiecesFromFen } from '../../chess/material';
import { BOARD_THEMES, FILES, RANKS, squareToGrid } from './boardGeometry';
import { PieceSvg } from './PieceSvg';
import { ArrowOverlay } from './ArrowOverlay';
import { ClassificationBadge } from './ClassificationBadge';

interface ChessBoardProps {
  fen: string;
  flipped: boolean;
  theme: BoardTheme;
  lastMove?: { from: string; to: string } | null;
  classification?: MoveClassification | null;
  engineArrows: ArrowSpec[];
  onUserMove?: (from: string, to: string, promotion?: PieceType) => boolean;
  onIllegalMove?: () => void;
}

interface DragState {
  from: string;
  color: PieceColor;
  type: PieceType;
  x: number;
  y: number;
  startX: number;
  startY: number;
  moved: boolean;
  hoverSquare: string | null;
  wasSelectedBefore: boolean;
}

interface PendingPromotion {
  from: string;
  to: string;
  color: PieceColor;
}

interface LegalTargetInfo {
  isCapture: boolean;
  isPromotion: boolean;
}

const PROMOTION_PIECES: PieceType[] = ['q', 'n', 'r', 'b'];

export const ChessBoard: React.FC<ChessBoardProps> = ({
  fen,
  flipped,
  theme,
  lastMove,
  classification,
  engineArrows,
  onUserMove,
  onIllegalMove,
}) => {
  const palette = BOARD_THEMES[theme];
  const boardRef = useRef<HTMLDivElement>(null);
  const [userArrows, setUserArrows] = useState<ArrowSpec[]>([]);
  const [rightDragOrigin, setRightDragOrigin] = useState<string | null>(null);
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<PendingPromotion | null>(null);

  // Clear transient selection/drag/promotion whenever the board FEN updates
  useEffect(() => {
    setSelectedSquare(null);
    setDragState(null);
    setPendingPromotion(null);
  }, [fen]);

  const { pieces, pieceBySquare, checkedKingSquare, sideToMove, inCheck, chessInstance } = useMemo(() => {
    const chess = new Chess(fen);
    const allPieces = getPiecesFromFen(fen);
    const map = new Map<string, { color: PieceColor; type: PieceType }>();
    for (const p of allPieces) {
      map.set(p.square, { color: p.color, type: p.type });
    }
    const turn = chess.turn();
    const check = chess.inCheck();
    let kingSq: string | null = null;
    if (check) {
      const king = allPieces.find((p) => p.type === 'k' && p.color === turn);
      kingSq = king?.square ?? null;
    }
    return {
      pieces: allPieces,
      pieceBySquare: map,
      checkedKingSquare: kingSq,
      sideToMove: turn,
      inCheck: check,
      chessInstance: chess,
    };
  }, [fen]);

  const legalTargets = useMemo(() => {
    const targets = new Map<string, LegalTargetInfo>();
    if (!selectedSquare) return targets;
    try {
      const verboseMoves = chessInstance.moves({
        square: selectedSquare as Square,
        verbose: true,
      });
      for (const m of verboseMoves) {
        const existing = targets.get(m.to);
        const isCapture = Boolean(m.captured) || m.flags.includes('e');
        const isPromotion = Boolean(m.promotion);
        targets.set(m.to, {
          isCapture: existing ? existing.isCapture || isCapture : isCapture,
          isPromotion: existing ? existing.isPromotion || isPromotion : isPromotion,
        });
      }
    } catch {
      // Invalid square
    }
    return targets;
  }, [chessInstance, selectedSquare]);

  const squareFromClientPoint = useCallback(
    (clientX: number, clientY: number): string | null => {
      const rect = boardRef.current?.getBoundingClientRect();
      if (!rect) return null;
      const relX = clientX - rect.left;
      const relY = clientY - rect.top;
      if (relX < 0 || relY < 0 || relX > rect.width || relY > rect.height) return null;

      const col = Math.min(7, Math.max(0, Math.floor((relX / rect.width) * 8)));
      const row = Math.min(7, Math.max(0, Math.floor((relY / rect.height) * 8)));
      const fileIdx = flipped ? 7 - col : col;
      const rankIdx = flipped ? row : 7 - row;
      return `${FILES[fileIdx]}${rankIdx + 1}`;
    },
    [flipped]
  );

  const attemptMove = useCallback(
    (from: string, to: string, info: LegalTargetInfo) => {
      if (!onUserMove) return;
      if (info.isPromotion) {
        setPendingPromotion({ from, to, color: sideToMove });
        setSelectedSquare(null);
        return;
      }
      onUserMove(from, to);
      setSelectedSquare(null);
    },
    [onUserMove, sideToMove]
  );

  // Track active pointer drag globally so fast cursor moves never stall
  const dragRef = useRef<DragState | null>(null);
  dragRef.current = dragState;
  const legalTargetsRef = useRef(legalTargets);
  legalTargetsRef.current = legalTargets;

  useEffect(() => {
    if (!dragState) return;

    const handlePointerMove = (e: PointerEvent) => {
      const rect = boardRef.current?.getBoundingClientRect();
      if (!rect) return;
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const hoverSquare = squareFromClientPoint(e.clientX, e.clientY);

      setDragState((prev) => {
        if (!prev) return null;
        const moved = prev.moved || Math.hypot(e.clientX - prev.startX, e.clientY - prev.startY) > 4;
        return { ...prev, x, y, moved, hoverSquare };
      });
    };

    const handlePointerUp = (e: PointerEvent) => {
      const current = dragRef.current;
      setDragState(null);
      if (!current) return;

      const targetSq = squareFromClientPoint(e.clientX, e.clientY);
      const targets = legalTargetsRef.current;

      if (current.moved) {
        if (targetSq && targetSq !== current.from) {
          const info = targets.get(targetSq);
          if (info) {
            attemptMove(current.from, targetSq, info);
          } else {
            setSelectedSquare(null);
            if (inCheck) {
              onIllegalMove?.();
            }
          }
        } else if (!targetSq) {
          setSelectedSquare(null);
        }
      } else {
        // Click without drag: toggle selection if already selected, otherwise keep selected for click-to-move
        if (current.wasSelectedBefore) {
          setSelectedSquare(null);
        }
      }
    };

    const handlePointerCancel = () => {
      setDragState(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
    };
  }, [Boolean(dragState), squareFromClientPoint, attemptMove, inCheck, onIllegalMove]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (pendingPromotion) return;

    // Right-click arrow drawing
    if (e.button === 2) {
      const sq = squareFromClientPoint(e.clientX, e.clientY);
      setRightDragOrigin(sq);
      return;
    }

    if (e.button !== 0) return;

    if (userArrows.length > 0) {
      setUserArrows([]);
    }

    if (!onUserMove) return;

    const sq = squareFromClientPoint(e.clientX, e.clientY);
    if (!sq) {
      setSelectedSquare(null);
      return;
    }

    // If a piece is already selected and user clicks a highlighted legal target, execute move
    if (selectedSquare && legalTargets.has(sq)) {
      const info = legalTargets.get(sq)!;
      attemptMove(selectedSquare, sq, info);
      return;
    }

    // Otherwise check if user pressed on one of the side-to-move's pieces
    const piece = pieceBySquare.get(sq);
    if (piece && piece.color === sideToMove) {
      e.preventDefault();
      const rect = boardRef.current?.getBoundingClientRect();
      const x = rect ? e.clientX - rect.left : 0;
      const y = rect ? e.clientY - rect.top : 0;
      const wasSelectedBefore = selectedSquare === sq;
      setSelectedSquare(sq);
      setDragState({
        from: sq,
        color: piece.color,
        type: piece.type,
        x,
        y,
        startX: e.clientX,
        startY: e.clientY,
        moved: false,
        hoverSquare: sq,
        wasSelectedBefore,
      });
    } else {
      setSelectedSquare(null);
    }
  };

  const handleMouseUp = (e: React.MouseEvent) => {
    if (e.button === 2 && rightDragOrigin) {
      const target = squareFromClientPoint(e.clientX, e.clientY);
      if (target && target !== rightDragOrigin) {
        setUserArrows((prev) => {
          const exists = prev.some((a) => a.from === rightDragOrigin && a.to === target);
          if (exists) {
            return prev.filter((a) => !(a.from === rightDragOrigin && a.to === target));
          }
          return [
            ...prev,
            { from: rightDragOrigin, to: target, color: '#f59e0b', opacity: 0.85, kind: 'user' },
          ];
        });
      }
      setRightDragOrigin(null);
    }
  };

  const combinedArrows = useMemo(
    () => [...engineArrows, ...userArrows],
    [engineArrows, userArrows]
  );

  // Ordered display ranks/files based on board orientation
  const displayRanks = flipped ? [...RANKS].reverse() : RANKS;
  const displayFiles = flipped ? [...FILES].reverse() : FILES;

  const isDraggingPiece = Boolean(dragState?.moved);

  return (
    <div
      ref={boardRef}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={handlePointerDown}
      onMouseUp={handleMouseUp}
      className={`relative aspect-square w-full select-none overflow-hidden rounded-[4px] shadow-[0_6px_24px_rgba(0,0,0,0.45)] touch-none ${
        isDraggingPiece ? 'cursor-grabbing' : ''
      }`}
      role="region"
      aria-label="Chessboard"
    >
      {/* Layer 1: 8x8 Square Grid */}
      <div className="grid h-full w-full grid-cols-8 grid-rows-8">
        {displayRanks.map((rank, rowIdx) =>
          displayFiles.map((file, colIdx) => {
            const square = `${file}${rank}`;
            const fileNum = file.charCodeAt(0) - 97;
            const rankNum = parseInt(rank, 10) - 1;
            const light = (fileNum + rankNum) % 2 === 1;
            const isLast = lastMove && (lastMove.from === square || lastMove.to === square);
            const isSelected = selectedSquare === square;
            const isCheck = checkedKingSquare === square;
            const legalInfo = legalTargets.get(square);
            const isHoverTarget = isDraggingPiece && dragState?.hoverSquare === square;
            const pieceOnSq = pieceBySquare.get(square);
            const isDraggablePiece = Boolean(onUserMove && pieceOnSq && pieceOnSq.color === sideToMove);

            let bg = light ? palette.light : palette.dark;
            if (isLast || isSelected) {
              bg = light ? palette.lastMoveLight : palette.lastMoveDark;
            }

            const coordColor = light ? palette.coordLight : palette.coordDark;

            return (
              <div
                key={square}
                className={`relative h-full w-full ${
                  isDraggingPiece
                    ? 'cursor-grabbing'
                    : legalInfo
                      ? 'cursor-pointer'
                      : isDraggablePiece
                        ? 'cursor-grab'
                        : ''
                }`}
                style={{
                  backgroundColor: bg,
                  boxShadow: isHoverTarget
                    ? legalInfo
                      ? 'inset 0 0 0 3px rgba(255, 255, 255, 0.8)'
                      : 'inset 0 0 0 3px rgba(255, 255, 255, 0.42)'
                    : undefined,
                }}
                data-square={square}
              >
                {isCheck && (
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(239,68,68,0.85) 0%, rgba(220,38,38,0.45) 55%, rgba(220,38,38,0) 80%)',
                    }}
                  />
                )}

                {/* Legal move indicator (Chess.com dot for quiet moves, ring for captures) */}
                {legalInfo && !legalInfo.isCapture && (
                  <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
                    <span
                      className="h-[32%] w-[32%] rounded-full"
                      style={{ backgroundColor: 'rgba(0, 0, 0, 0.22)' }}
                    />
                  </div>
                )}
                {legalInfo && legalInfo.isCapture && (
                  <svg
                    viewBox="0 0 100 100"
                    className="pointer-events-none absolute inset-0 z-30 h-full w-full"
                    aria-hidden="true"
                  >
                    <circle
                      cx="50"
                      cy="50"
                      r="43"
                      fill="none"
                      stroke="rgba(0, 0, 0, 0.22)"
                      strokeWidth="9"
                    />
                  </svg>
                )}

                {/* Rank label on left edge */}
                {colIdx === 0 && (
                  <span
                    className="pointer-events-none absolute top-0.5 left-1 text-[10px] font-bold leading-none sm:text-xs"
                    style={{ color: coordColor }}
                  >
                    {rank}
                  </span>
                )}

                {/* File label on bottom edge */}
                {rowIdx === 7 && (
                  <span
                    className="pointer-events-none absolute right-1 bottom-0.5 text-[10px] font-bold leading-none sm:text-xs"
                    style={{ color: coordColor }}
                  >
                    {file}
                  </span>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Layer 2: Chess Pieces */}
      <div className="pointer-events-none absolute inset-0 z-20">
        {pieces.map((p) => {
          const { col, row } = squareToGrid(p.square, flipped);
          const isBeingDragged = isDraggingPiece && dragState?.from === p.square;
          return (
            <div
              key={`${p.square}-${p.color}${p.type}`}
              className="absolute flex items-center justify-center transition-transform duration-150 ease-out"
              style={{
                width: '12.5%',
                height: '12.5%',
                transform: `translate3d(${col * 100}%, ${row * 100}%, 0)`,
                opacity: isBeingDragged ? 0 : 1,
                filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.28))',
              }}
            >
              <PieceSvg color={p.color} type={p.type} className="h-[96%] w-[96%]" />
            </div>
          );
        })}
      </div>

      {/* Layer 3: SVG Move Arrows */}
      <ArrowOverlay arrows={combinedArrows} flipped={flipped} />

      {/* Layer 4: Classification Badge on destination square */}
      {lastMove && classification && (
        <ClassificationBadge
          key={`${lastMove.to}-${classification}`}
          square={lastMove.to}
          classification={classification}
          flipped={flipped}
        />
      )}

      {/* Layer 5: Floating Dragged Piece */}
      {isDraggingPiece && dragState && (
        <div
          className="pointer-events-none absolute z-50 flex items-center justify-center"
          style={{
            left: `${dragState.x}px`,
            top: `${dragState.y}px`,
            width: '12.5%',
            height: '12.5%',
            transform: 'translate(-50%, -50%) scale(1.12)',
            filter: 'drop-shadow(0 10px 14px rgba(0,0,0,0.45))',
          }}
        >
          <PieceSvg color={dragState.color} type={dragState.type} className="h-[96%] w-[96%]" />
        </div>
      )}

      {/* Layer 6: Inline Chess.com-style Pawn Promotion Picker */}
      {pendingPromotion && (() => {
        const { col, row } = squareToGrid(pendingPromotion.to, flipped);
        const alignTop = row === 0;
        return (
          <div
            className="absolute inset-0 z-50 bg-black/35"
            onPointerDown={(e) => {
              e.stopPropagation();
              setPendingPromotion(null);
            }}
          >
            <div
              className={`absolute flex w-[12.5%] overflow-hidden rounded-[4px] bg-[#f4f3ef] shadow-[0_10px_28px_rgba(0,0,0,0.65)] ring-1 ring-black/20 ${
                alignTop ? 'top-0 flex-col' : 'bottom-0 flex-col-reverse'
              }`}
              style={{ left: `${col * 12.5}%` }}
              onPointerDown={(e) => e.stopPropagation()}
            >
              {PROMOTION_PIECES.map((pieceType) => (
                <button
                  key={pieceType}
                  type="button"
                  onClick={() => {
                    onUserMove?.(pendingPromotion.from, pendingPromotion.to, pieceType);
                    setPendingPromotion(null);
                  }}
                  className="flex aspect-square w-full items-center justify-center transition hover:bg-[#d8e7c5]"
                  aria-label={`Promote to ${pieceType}`}
                >
                  <PieceSvg
                    color={pendingPromotion.color}
                    type={pieceType}
                    className="h-[90%] w-[90%]"
                  />
                </button>
              ))}
            </div>
          </div>
        );
      })()}
    </div>
  );
};
