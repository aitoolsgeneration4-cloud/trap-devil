import { ChevronLeft, ChevronRight, ArrowUp } from 'lucide-react';
import { useRef, useState } from 'react';
import { InputState } from '../game/types';

interface TouchControlsProps {
  onInput: (partial: Partial<InputState>) => void;
  doubleJump?: boolean;
  canDoubleJump?: boolean;
  overlayMode?: boolean; // translucent over bottom corners in landscape
}

export function TouchControls({
  onInput,
  doubleJump = false,
  canDoubleJump = false,
  overlayMode = false,
}: TouchControlsProps) {
  const [activeDir, setActiveDir] = useState<'left' | 'right' | null>(null);
  const [jumpActive, setJumpActive] = useState(false);
  const dirPadRef = useRef<HTMLDivElement | null>(null);
  const dirPointerId = useRef<number | null>(null);
  const jumpPointerId = useRef<number | null>(null);

  const updateDirFromClientX = (clientX: number) => {
    const el = dirPadRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const mid = rect.left + rect.width / 2;
    if (clientX < mid) {
      setActiveDir('left');
      onInput({ left: true, right: false });
    } else {
      setActiveDir('right');
      onInput({ left: false, right: true });
    }
  };

  const handleDirDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (dirPointerId.current !== null) return;
    dirPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateDirFromClientX(e.clientX);
  };

  const handleDirMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dirPointerId.current !== e.pointerId) return;
    e.preventDefault();
    updateDirFromClientX(e.clientX);
  };

  const handleDirUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dirPointerId.current !== e.pointerId) return;
    dirPointerId.current = null;
    setActiveDir(null);
    onInput({ left: false, right: false });
  };

  const handleJumpDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (jumpPointerId.current !== null) return;
    jumpPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setJumpActive(true);
    onInput({ jumpHeld: true, jumpPressed: true });
  };

  const handleJumpUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (jumpPointerId.current !== e.pointerId) return;
    jumpPointerId.current = null;
    setJumpActive(false);
    onInput({ jumpHeld: false });
  };

  return (
    <div
      className={
        overlayMode
          ? 'pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2'
          : 'flex w-full items-center justify-between gap-4 px-4 pb-[max(0.85rem,env(safe-area-inset-bottom))] pt-3'
      }
    >
      {/* Unified Left / Right pad so thumb can slide cleanly between directions */}
      <div
        ref={dirPadRef}
        onPointerDown={handleDirDown}
        onPointerMove={handleDirMove}
        onPointerUp={handleDirUp}
        onPointerCancel={handleDirUp}
        className={`pointer-events-auto flex items-center gap-3 touch-none select-none ${
          overlayMode ? 'opacity-80' : ''
        }`}
      >
        <div
          aria-label="Move Left"
          className={`flex h-16 w-20 sm:h-20 sm:w-24 items-center justify-center border-2 border-[#05191b] transition-transform ${
            activeDir === 'left'
              ? 'bg-[#c9ebd8] text-[#082729] translate-y-1 shadow-none'
              : 'bg-[#0d3b3e] text-[#c9ebd8] shadow-[0_4px_0_0_#05191b]'
          }`}
        >
          <ChevronLeft className="h-9 w-9 sm:h-11 sm:w-11 stroke-[2.75]" />
        </div>
        <div
          aria-label="Move Right"
          className={`flex h-16 w-20 sm:h-20 sm:w-24 items-center justify-center border-2 border-[#05191b] transition-transform ${
            activeDir === 'right'
              ? 'bg-[#c9ebd8] text-[#082729] translate-y-1 shadow-none'
              : 'bg-[#0d3b3e] text-[#c9ebd8] shadow-[0_4px_0_0_#05191b]'
          }`}
        >
          <ChevronRight className="h-9 w-9 sm:h-11 sm:w-11 stroke-[2.75]" />
        </div>
      </div>

      {/* Extra-large Jump button */}
      <button
        type="button"
        aria-label="Jump"
        onPointerDown={handleJumpDown}
        onPointerUp={handleJumpUp}
        onPointerCancel={handleJumpUp}
        className={`pointer-events-auto flex h-18 w-24 sm:h-20 sm:w-28 flex-col items-center justify-center border-2 border-[#05191b] touch-none select-none transition-transform ${
          overlayMode ? 'opacity-85' : ''
        } ${
          jumpActive
            ? 'bg-[#f3fbf6] text-[#082729] translate-y-1 shadow-none'
            : doubleJump && canDoubleJump
            ? 'bg-[#e5a02c] text-[#082729] shadow-[0_4px_0_0_#05191b]'
            : 'bg-[#c9ebd8] text-[#082729] shadow-[0_4px_0_0_#05191b]'
        }`}
      >
        <ArrowUp className="h-7 w-7 sm:h-8 sm:w-8 stroke-[3]" />
        <span className="font-[family-name:var(--font-pixel)] text-[10px] leading-none mt-0.5">
          {doubleJump && canDoubleJump ? '2× JUMP' : 'JUMP'}
        </span>
      </button>
    </div>
  );
}
