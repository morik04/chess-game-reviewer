import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Pause,
  Play,
  RefreshCw,
} from 'lucide-react';

interface PlaybackControlsProps {
  activePly: number;
  totalPlies: number;
  onSelectPly: (ply: number) => void;
  onStep: (delta: number) => void;
  onFlip: () => void;
  isPreviewActive: boolean;
}

export const PlaybackControls: React.FC<PlaybackControlsProps> = ({
  activePly,
  totalPlies,
  onSelectPly,
  onStep,
  onFlip,
  isPreviewActive,
}) => {
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);

  // Auto-play timer
  useEffect(() => {
    if (!isAutoPlaying) return;
    if (activePly >= totalPlies) {
      setIsAutoPlaying(false);
      return;
    }
    const id = window.setInterval(() => {
      onStep(1);
    }, 850);
    return () => window.clearInterval(id);
  }, [isAutoPlaying, activePly, totalPlies, onStep]);

  // Global keyboard shortcuts (disabled when typing inside textarea/input)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'TEXTAREA' ||
          target.tagName === 'INPUT' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setIsAutoPlaying(false);
        onStep(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setIsAutoPlaying(false);
        onStep(1);
      } else if (e.key === 'Home' || e.key === 'ArrowUp') {
        e.preventDefault();
        setIsAutoPlaying(false);
        onSelectPly(0);
      } else if (e.key === 'End' || e.key === 'ArrowDown') {
        e.preventDefault();
        setIsAutoPlaying(false);
        onSelectPly(totalPlies);
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        onFlip();
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsAutoPlaying((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onStep, onSelectPly, onFlip, totalPlies]);

  const btnClass =
    'flex flex-1 items-center justify-center rounded-md bg-neutral-800/90 py-2 text-neutral-200 transition hover:bg-neutral-700 disabled:cursor-not-allowed disabled:opacity-40';

  return (
    <div className="flex items-center gap-1.5 rounded-lg border border-neutral-800 bg-neutral-900/90 p-2">
      <button
        type="button"
        onClick={() => {
          setIsAutoPlaying(false);
          onSelectPly(0);
        }}
        disabled={!isPreviewActive && activePly === 0}
        className={btnClass}
        title="Start (Home)"
        aria-label="Go to start"
      >
        <ChevronsLeft className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={() => {
          setIsAutoPlaying(false);
          onStep(-1);
        }}
        disabled={!isPreviewActive && activePly === 0}
        className={btnClass}
        title="Previous move (Left Arrow)"
        aria-label="Previous move"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={() => setIsAutoPlaying((p) => !p)}
        disabled={isPreviewActive || totalPlies === 0}
        className={`${btnClass} ${isAutoPlaying ? 'bg-emerald-600 text-white hover:bg-emerald-500' : ''}`}
        title="Auto-play (Space)"
        aria-label={isAutoPlaying ? 'Pause auto-play' : 'Start auto-play'}
      >
        {isAutoPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
      </button>

      <button
        type="button"
        onClick={() => {
          setIsAutoPlaying(false);
          onStep(1);
        }}
        disabled={!isPreviewActive && activePly >= totalPlies}
        className={btnClass}
        title="Next move (Right Arrow)"
        aria-label="Next move"
      >
        <ChevronRight className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={() => {
          setIsAutoPlaying(false);
          onSelectPly(totalPlies);
        }}
        disabled={!isPreviewActive && activePly >= totalPlies}
        className={btnClass}
        title="End (End)"
        aria-label="Go to end"
      >
        <ChevronsRight className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={onFlip}
        className="flex items-center justify-center rounded-md bg-neutral-800/90 px-3 py-2 text-neutral-200 transition hover:bg-neutral-700"
        title="Flip board (F)"
        aria-label="Flip board"
      >
        <RefreshCw className="h-4 w-4" />
      </button>
    </div>
  );
};
