import { Check, Lock, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatTime } from '../game/storage';
import { LevelDef, LevelProgress } from '../game/types';

interface LevelSelectModalProps {
  levels: LevelDef[];
  unlockedLevel: number;
  unlockAll: boolean;
  currentLevelId: number;
  completedLevels: Record<number, LevelProgress>;
  onSelect: (levelId: number) => void;
  onClose: () => void;
}

const CHAPTERS = [
  { id: 'all', label: 'All (105)', min: 1, max: 105 },
  { id: 'c1', label: '1–20', min: 1, max: 20 },
  { id: 'c2', label: '21–40', min: 21, max: 40 },
  { id: 'c3', label: '41–60', min: 41, max: 60 },
  { id: 'c4', label: '61–80', min: 61, max: 80 },
  { id: 'c5', label: '81–105', min: 81, max: 105 },
] as const;

export function LevelSelectModal({
  levels,
  unlockedLevel,
  unlockAll,
  currentLevelId,
  completedLevels,
  onSelect,
  onClose,
}: LevelSelectModalProps) {
  const [chapter, setChapter] = useState<string>('all');

  const filtered = useMemo(() => {
    const ch = CHAPTERS.find((c) => c.id === chapter) ?? CHAPTERS[0];
    return levels.filter((l) => l.id >= ch.min && l.id <= ch.max);
  }, [levels, chapter]);

  const completedCount = Object.keys(completedLevels).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-6">
      <div className="animate-modal-pop pixel-panel flex max-h-[88vh] w-full max-w-4xl flex-col border-2 border-[#05191b] bg-[#0d3b3e] text-[#eaf7f0]">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b-2 border-[#072224] px-4 py-3.5 sm:px-6">
          <div className="min-w-0">
            <h2 className="font-[family-name:var(--font-pixel)] text-base sm:text-xl text-[#c9ebd8] truncate">
              SELECT LEVEL
            </h2>
            <p className="mt-0.5 text-xs text-[#9fd4b9] tabular-nums">
              {completedCount} / {levels.length} cleared · {unlockAll ? 'All unlocked' : `Unlocked up to ${unlockedLevel}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close level selection"
            className="pixel-btn inline-flex h-10 w-10 items-center justify-center border-2 border-[#072224] bg-[#16565a] text-[#eaf7f0] hover:bg-[#1e6f74] cursor-pointer shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Chapter Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b-2 border-[#072224] bg-[#0a2f32] px-4 py-2.5 sm:px-6">
          {CHAPTERS.map((ch) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => setChapter(ch.id)}
              className={`px-3 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                chapter === ch.id
                  ? 'border-[#05191b] bg-[#c9ebd8] text-[#082729]'
                  : 'border-transparent bg-[#124a4e] text-[#bfe3d0] hover:bg-[#1a6065]'
              }`}
            >
              {ch.label}
            </button>
          ))}
        </div>

        {/* Grid */}
        <div className="retro-scroll grid flex-1 grid-cols-4 gap-2 overflow-y-auto p-4 sm:grid-cols-5 sm:gap-2.5 sm:p-6 md:grid-cols-7">
          {filtered.map((lvl) => {
            const isUnlocked = unlockAll || lvl.id <= unlockedLevel;
            const prog = completedLevels[lvl.id];
            const isCurrent = lvl.id === currentLevelId;

            return (
              <button
                key={lvl.id}
                type="button"
                disabled={!isUnlocked}
                onClick={() => onSelect(lvl.id)}
                title={`${lvl.id}. ${lvl.name}`}
                className={`group relative flex min-h-[68px] flex-col items-center justify-center border-2 px-1.5 py-2 text-center transition-transform ${
                  !isUnlocked
                    ? 'border-[#072224] bg-[#09292b] text-[#4f7c7e] cursor-not-allowed'
                    : isCurrent
                    ? 'pixel-btn-mint border-[#05191b] bg-[#e5a02c] text-[#082729] cursor-pointer hover:bg-[#f0b144]'
                    : prog
                    ? 'pixel-btn border-[#05191b] bg-[#c9ebd8] text-[#082729] cursor-pointer hover:bg-[#dbf5e6]'
                    : 'pixel-btn border-[#05191b] bg-[#16565a] text-[#eaf7f0] cursor-pointer hover:bg-[#1e6f74]'
                }`}
              >
                {!isUnlocked ? (
                  <Lock className="h-4 w-4 opacity-70" />
                ) : (
                  <>
                    <div className="flex items-center gap-1">
                      <span className="font-[family-name:var(--font-pixel)] text-sm tabular-nums leading-none">
                        {lvl.id}
                      </span>
                      {prog && <Check className="h-3.5 w-3.5 stroke-[3] text-[#0d5738]" />}
                    </div>
                    <span className="mt-1 max-w-full truncate text-[10px] font-medium leading-tight opacity-85">
                      {prog ? formatTime(prog.bestTime) : lvl.tier}
                    </span>
                  </>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
