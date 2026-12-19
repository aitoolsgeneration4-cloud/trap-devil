import { RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { useState } from 'react';
import { GameSettings, TouchMode } from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsModalProps {
  settings: GameSettings;
  totalDeaths: number;
  completedCount: number;
  totalLevels: number;
  onChange: (next: GameSettings) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

export function SettingsModal({
  settings,
  totalDeaths,
  completedCount,
  totalLevels,
  onChange,
  onResetProgress,
  onClose,
}: SettingsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  const toggle = (key: keyof GameSettings) => {
    const val = settings[key];
    if (typeof val === 'boolean') {
      onChange({ ...settings, [key]: !val });
    }
  };

  const setTouchMode = (touchMode: TouchMode) => {
    onChange({ ...settings, touchMode });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="animate-modal-pop pixel-panel flex max-h-[88vh] w-full max-w-md flex-col border-2 border-[#05191b] bg-[#0d3b3e] text-[#eaf7f0]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b-2 border-[#072224] px-5 py-3.5">
          <h2 className="font-[family-name:var(--font-pixel)] text-lg text-[#c9ebd8]">
            SETTINGS
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="pixel-btn inline-flex h-10 w-10 items-center justify-center border-2 border-[#072224] bg-[#16565a] text-[#eaf7f0] hover:bg-[#1e6f74] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="retro-scroll flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {/* Audio */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {settings.soundEnabled ? (
                  <Volume2 className="h-5 w-5 text-[#c9ebd8]" />
                ) : (
                  <VolumeX className="h-5 w-5 text-[#91b6a5]" />
                )}
                <span className="text-sm font-semibold">Sound Effects</span>
              </div>
              <button
                type="button"
                onClick={() => toggle('soundEnabled')}
                className={`pixel-btn px-3.5 py-1.5 text-xs font-bold border-2 border-[#05191b] cursor-pointer min-w-[72px] ${
                  settings.soundEnabled
                    ? 'bg-[#c9ebd8] text-[#082729]'
                    : 'bg-[#09292b] text-[#9fd4b9]'
                }`}
              >
                {settings.soundEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs text-[#a9d5be] w-14">Volume</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(settings.volume * 100)}
                disabled={!settings.soundEnabled}
                onChange={(e) =>
                  onChange({ ...settings, volume: Number(e.target.value) / 100 })
                }
                className="flex-1 accent-[#c9ebd8] cursor-pointer disabled:opacity-40"
              />
              <span className="w-10 text-right font-mono text-xs tabular-nums text-[#c9ebd8]">
                {Math.round(settings.volume * 100)}%
              </span>
            </div>
          </div>

          <hr className="border-[#16565a]" />

          {/* Touch Controls */}
          <div className="space-y-2.5">
            <div className="text-sm font-semibold">Mobile Touch Controls</div>
            <div className="grid grid-cols-3 gap-2">
              {([
                { id: 'auto', label: 'Auto' },
                { id: 'on', label: 'Always' },
                { id: 'off', label: 'Hidden' },
              ] as const).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTouchMode(opt.id)}
                  className={`py-2 text-xs font-bold border-2 cursor-pointer transition-colors ${
                    settings.touchMode === opt.id
                      ? 'border-[#05191b] bg-[#c9ebd8] text-[#082729]'
                      : 'border-[#072224] bg-[#0a2f32] text-[#bfe3d0] hover:bg-[#16565a]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <hr className="border-[#16565a]" />

          {/* Gameplay Options */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold">Death Markers</div>
                <div className="text-xs text-[#9fd4b9]">Show faint X where you fell</div>
              </div>
              <button
                type="button"
                onClick={() => toggle('ghostMarkers')}
                className={`pixel-btn px-3.5 py-1.5 text-xs font-bold border-2 border-[#05191b] cursor-pointer min-w-[72px] ${
                  settings.ghostMarkers
                    ? 'bg-[#c9ebd8] text-[#082729]'
                    : 'bg-[#09292b] text-[#9fd4b9]'
                }`}
              >
                {settings.ghostMarkers ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold">Screen Shake</div>
                <div className="text-xs text-[#9fd4b9]">Impact rumble on traps & deaths</div>
              </div>
              <button
                type="button"
                onClick={() => toggle('screenShake')}
                className={`pixel-btn px-3.5 py-1.5 text-xs font-bold border-2 border-[#05191b] cursor-pointer min-w-[72px] ${
                  settings.screenShake
                    ? 'bg-[#c9ebd8] text-[#082729]'
                    : 'bg-[#09292b] text-[#9fd4b9]'
                }`}
              >
                {settings.screenShake ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold">Unlock All Levels</div>
                <div className="text-xs text-[#9fd4b9]">Jump straight to any of the 105 levels</div>
              </div>
              <button
                type="button"
                onClick={() => toggle('unlockAll')}
                className={`pixel-btn px-3.5 py-1.5 text-xs font-bold border-2 border-[#05191b] cursor-pointer min-w-[72px] ${
                  settings.unlockAll
                    ? 'bg-[#e5a02c] text-[#082729]'
                    : 'bg-[#09292b] text-[#9fd4b9]'
                }`}
              >
                {settings.unlockAll ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          <hr className="border-[#16565a]" />

          {/* Stats & Offline */}
          <div className="flex items-center justify-between gap-3 text-xs text-[#b8e2cc] tabular-nums">
            <span>Cleared: {completedCount}/{totalLevels}</span>
            <span>Total Deaths: {totalDeaths}</span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <PWAInstallButton compact />

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 border border-[#7d2e2e] bg-[#3b1515] px-3 py-2 text-xs font-semibold text-[#f8c4c4] hover:bg-[#521e1e] cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Progress</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                  }}
                  className="bg-[#d93838] px-3 py-2 text-xs font-bold text-white hover:bg-[#c02d2d] cursor-pointer whitespace-nowrap"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="bg-[#16565a] px-2.5 py-2 text-xs font-semibold text-[#eaf7f0] cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
