import React, { useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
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
}

export const ChessBoard: React.FC<ChessBoardProps> = ({
  fen,
  flipped,
  theme,
  lastMove,
  classification,
  engineArrows,
}) => {
  const palette = BOARD_THEMES[theme];
  const boardRef = useRef<HTMLDivElement>(null);
  const [userArrows, setUserArrows] = useState<ArrowSpec[]>([]);
  const [dragOrigin, setDragOrigin] = useState<string | null>(null);

  const { pieces, checkedKingSquare } = useMemo(() => {
    const chess = new Chess(fen);
    const allPieces = getPiecesFromFen(fen);
    let kingSq: string | null = null;
    if (chess.inCheck()) {
      const turn = chess.turn();
      const king = allPieces.find((p) => p.type === 'k' && p.color === turn);
      kingSq = king?.square ?? null;
    }
    return { pieces: allPieces, checkedKingSquare: kingSq };
  }, [fen]);

  const squareFromClientPoint = (clientX: number, clientY: number): string | null => {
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
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button === 2) {
      const sq = squareFromClientPoint(e.clientX, e.clientY);
      setDragOrigin(sq);
    } else if (e.button === 0 && userArrows.length > 0) {
      setUserArrows([]);
    }
  };

  const handleMouseUp = (e: React.MouseEvent) => {
    if (e.button === 2 && dragOrigin) {
      const target = squareFromClientPoint(e.clientX, e.clientY);
      if (target && target !== dragOrigin) {
        setUserArrows((prev) => {
          const exists = prev.some((a) => a.from === dragOrigin && a.to === target);
          if (exists) {
            return prev.filter((a) => !(a.from === dragOrigin && a.to === target));
          }
          return [
            ...prev,
            { from: dragOrigin, to: target, color: '#f59e0b', opacity: 0.85, kind: 'user' },
          ];
        });
      }
      setDragOrigin(null);
    }
  };

  const combinedArrows = useMemo(
    () => [...engineArrows, ...userArrows],
    [engineArrows, userArrows]
  );

  // Ordered display ranks/files based on board orientation
  const displayRanks = flipped ? [...RANKS].reverse() : RANKS;
  const displayFiles = flipped ? [...FILES].reverse() : FILES;

  return (
    <div
      ref={boardRef}
      onContextMenu={(e) => e.preventDefault()}
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
      className="relative aspect-square w-full select-none overflow-hidden rounded-[4px] shadow-[0_6px_24px_rgba(0,0,0,0.45)]"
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
            const isCheck = checkedKingSquare === square;

            let bg = light ? palette.light : palette.dark;
            if (isLast) {
              bg = light ? palette.lastMoveLight : palette.lastMoveDark;
            }

            const coordColor = light ? palette.coordLight : palette.coordDark;

            return (
              <div
                key={square}
                className="relative h-full w-full"
                style={{ backgroundColor: bg }}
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
          return (
            <div
              key={`${p.square}-${p.color}${p.type}`}
              className="absolute flex items-center justify-center transition-transform duration-150 ease-out"
              style={{
                width: '12.5%',
                height: '12.5%',
                transform: `translate3d(${col * 100}%, ${row * 100}%, 0)`,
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
    </div>
  );
};
