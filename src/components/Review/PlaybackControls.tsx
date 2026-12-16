import React, { useEffect, useState } from 'react';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Pause,
  Play,
} from 'lucide-react';

interface PlaybackControlsProps {
  activePly: number;
  totalPlies: number;
  onSelectPly: (ply: number) => void;
  onStep: (delta: number) => void;
  onFlip: () => void;
  isPreviewActive: boolean;
  variant?: 'docked' | 'standalone';
}

export const PlaybackControls: React.FC<PlaybackControlsProps> = ({
  activePly,
  totalPlies,
  onSelectPly,
  onStep,
  onFlip,
  isPreviewActive,
  variant = 'docked',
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
    'flex flex-1 items-center justify-center rounded-[4px] bg-[#312e2b] py-2.5 text-[#cfccc7] transition hover:bg-[#3f3c38] hover:text-white disabled:cursor-not-allowed disabled:opacity-35';

  return (
    <div
      className={`flex items-center gap-1.5 bg-[#211f1c] ${
        variant === 'standalone'
          ? 'mt-1 rounded-[6px] border border-white/[0.07] p-2 shadow-[0_4px_14px_rgba(0,0,0,0.35)]'
          : 'border-t border-white/[0.07] px-3 py-2.5'
      }`}
    >
      <button
        type="button"
        onClick={() => {
          setIsAutoPlaying(false);
          onSelectPly(0);
        }}
        disabled={!isPreviewActive && activePly === 0}
        className={btnClass}
        title="Start"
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
        title="Previous move"
        aria-label="Previous move"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>

      <button
        type="button"
        onClick={() => setIsAutoPlaying((p) => !p)}
        disabled={isPreviewActive || totalPlies === 0}
        className={`${btnClass} ${
          isAutoPlaying ? '!bg-[#81b64c] !text-white hover:!bg-[#91c45c]' : ''
        }`}
        title={isAutoPlaying ? 'Pause' : 'Play'}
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
        title="Next move"
        aria-label="Next move"
      >
        <ChevronRight className="h-5 w-5" />
      </button>

      <button
        type="button"
        onClick={() => {
          setIsAutoPlaying(false);
          onSelectPly(totalPlies);
        }}
        disabled={!isPreviewActive && activePly >= totalPlies}
        className={btnClass}
        title="End"
        aria-label="Go to end"
      >
        <ChevronsRight className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={onFlip}
        className="flex items-center justify-center rounded-[4px] bg-[#312e2b] px-3 py-2.5 text-[#cfccc7] transition hover:bg-[#3f3c38] hover:text-white"
        title="Flip board"
        aria-label="Flip board"
      >
        <ArrowUpDown className="h-4 w-4" />
      </button>
    </div>
  );
};
