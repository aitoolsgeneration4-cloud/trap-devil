import {
  Grid3X3,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Skull,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  ArrowRight,
  Home,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { LevelSelectModal } from './components/LevelSelectModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SettingsModal } from './components/SettingsModal';
import { TouchControls } from './components/TouchControls';
import { sound } from './game/audio';
import { TrapDevilEngine } from './game/engine';
import { LEVELS, TOTAL_LEVELS } from './game/levels';
import { clearSave, formatTime, loadSave, writeSave } from './game/storage';
import { GameSettings, HudSnapshot, InputState, SaveData, ScreenMode } from './game/types';

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia('(pointer: coarse)').matches
  );
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<TrapDevilEngine | null>(null);
  const saveRef = useRef<SaveData>(loadSave());

  const [save, setSave] = useState<SaveData>(saveRef.current);
  const [screen, setScreen] = useState<ScreenMode>('TITLE');
  const [showLevels, setShowLevels] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(detectTouchDevice);
  const [isLandscape, setIsLandscape] = useState<boolean>(
    typeof window !== 'undefined' ? window.innerWidth > window.innerHeight : true
  );

  const [hud, setHud] = useState<HudSnapshot>({
    levelId: Math.min(saveRef.current.currentLevel, TOTAL_LEVELS),
    levelName: LEVELS[Math.min(saveRef.current.currentLevel, TOTAL_LEVELS) - 1]?.name ?? 'First Steps',
    tier: LEVELS[Math.min(saveRef.current.currentLevel, TOTAL_LEVELS) - 1]?.tier ?? 'Tutorial',
    totalLevels: TOTAL_LEVELS,
    deaths: 0,
    totalDeaths: saveRef.current.totalDeaths,
    time: 0,
    doubleJump: false,
    gravityDir: 1,
    reversedControls: false,
    canDoubleJump: false,
  });

  const [completionStats, setCompletionStats] = useState<{
    levelId: number;
    time: number;
    deaths: number;
    isNewBestTime: boolean;
    isNewBestDeaths: boolean;
  } | null>(null);

  // Sync audio & save helper
  const commitSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      saveRef.current = next;
      writeSave(next);
      return next;
    });
  }, []);

  // Configure audio whenever settings change
  useEffect(() => {
    sound.configure(save.settings.soundEnabled, save.settings.volume);
    if (engineRef.current) {
      engineRef.current.setOptions({
        screenShake: save.settings.screenShake,
        ghostMarkers: save.settings.ghostMarkers,
        totalDeaths: save.totalDeaths,
      });
    }
  }, [save.settings, save.totalDeaths]);

  // Track viewport orientation & touch detection
  useEffect(() => {
    const onResize = () => {
      setIsLandscape(window.innerWidth > window.innerHeight);
      setIsTouchDevice(detectTouchDevice());
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Initialize game engine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new TrapDevilEngine(
      canvas,
      {
        onHudUpdate: (snap) => setHud(snap),
        onDeath: (_levelId, _levelDeaths) => {
          commitSave((prev) => ({
            ...prev,
            totalDeaths: prev.totalDeaths + 1,
          }));
        },
        onComplete: (levelId, time, deaths) => {
          let isNewBestTime = false;
          let isNewBestDeaths = false;
          commitSave((prev) => {
            const existing = prev.completedLevels[levelId];
            isNewBestTime = !existing || time < existing.bestTime;
            isNewBestDeaths = !existing || deaths < existing.minDeaths;
            const nextBestTime = existing ? Math.min(existing.bestTime, time) : time;
            const nextMinDeaths = existing ? Math.min(existing.minDeaths, deaths) : deaths;
            return {
              ...prev,
              unlockedLevel: Math.max(prev.unlockedLevel, Math.min(TOTAL_LEVELS, levelId + 1)),
              currentLevel: Math.min(TOTAL_LEVELS, levelId + 1),
              completedLevels: {
                ...prev.completedLevels,
                [levelId]: { bestTime: nextBestTime, minDeaths: nextMinDeaths },
              },
            };
          });
          setCompletionStats({ levelId, time, deaths, isNewBestTime, isNewBestDeaths });
          setScreen('COMPLETED');
        },
      },
      TOTAL_LEVELS
    );

    const initialLevelId = Math.max(1, Math.min(TOTAL_LEVELS, saveRef.current.currentLevel));
    const initialLevel = LEVELS[initialLevelId - 1] ?? LEVELS[0];
    engine.setOptions({
      screenShake: saveRef.current.settings.screenShake,
      ghostMarkers: saveRef.current.settings.ghostMarkers,
      totalDeaths: saveRef.current.totalDeaths,
    });
    engine.loadLevel(initialLevel, true);
    engine.setMode('TITLE');
    engine.start();
    engineRef.current = engine;

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [commitSave]);

  const startLevel = useCallback(
    (levelId: number) => {
      const idx = Math.max(0, Math.min(TOTAL_LEVELS - 1, levelId - 1));
      const lvl = LEVELS[idx];
      sound.unlock();
      sound.playClick();
      commitSave((prev) => ({ ...prev, currentLevel: lvl.id }));
      engineRef.current?.clearInputs();
      engineRef.current?.loadLevel(lvl, true);
      engineRef.current?.setMode('PLAYING');
      setCompletionStats(null);
      setShowLevels(false);
      setShowSettings(false);
      setScreen('PLAYING');
    },
    [commitSave]
  );

  const handleRestart = useCallback(() => {
    sound.unlock();
    sound.playClick();
    engineRef.current?.restartLevel(false);
    engineRef.current?.setMode('PLAYING');
    setCompletionStats(null);
    setScreen('PLAYING');
  }, []);

  const handleTogglePause = useCallback(() => {
    sound.unlock();
    sound.playClick();
    setScreen((prev) => {
      if (prev === 'PLAYING') {
        engineRef.current?.clearInputs();
        engineRef.current?.setMode('PAUSED');
        return 'PAUSED';
      }
      if (prev === 'PAUSED') {
        engineRef.current?.setMode('PLAYING');
        return 'PLAYING';
      }
      return prev;
    });
  }, []);

  const handleGoTitle = useCallback(() => {
    sound.unlock();
    sound.playClick();
    engineRef.current?.clearInputs();
    engineRef.current?.setMode('TITLE');
    setShowLevels(false);
    setShowSettings(false);
    setCompletionStats(null);
    setScreen('TITLE');
  }, []);

  const handleToggleSound = useCallback(() => {
    sound.unlock();
    commitSave((prev) => {
      const nextEnabled = !prev.settings.soundEnabled;
      sound.configure(nextEnabled, prev.settings.volume);
      if (nextEnabled) sound.playClick();
      return {
        ...prev,
        settings: { ...prev.settings, soundEnabled: nextEnabled },
      };
    });
  }, [commitSave]);

  const handleSettingsChange = useCallback(
    (next: GameSettings) => {
      sound.unlock();
      commitSave((prev) => ({ ...prev, settings: next }));
    },
    [commitSave]
  );

  const handleResetProgress = useCallback(() => {
    const fresh = clearSave();
    saveRef.current = fresh;
    setSave(fresh);
    sound.playClick();
    engineRef.current?.loadLevel(LEVELS[0], true);
    setScreen('TITLE');
    setShowSettings(false);
  }, []);

  const handleTouchInput = useCallback((partial: Partial<InputState>) => {
    sound.unlock();
    engineRef.current?.setInput(partial);
  }, []);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', ' '].includes(e.key) || e.code === 'Space') {
        e.preventDefault();
      }
      sound.unlock();

      if (showLevels || showSettings) {
        if (e.key === 'Escape') {
          setShowLevels(false);
          setShowSettings(false);
        }
        return;
      }

      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        if (screen === 'PLAYING' || screen === 'PAUSED') {
          handleTogglePause();
        }
        return;
      }

      if (screen === 'COMPLETED' && (e.code === 'Space' || e.key === 'Enter')) {
        if (hud.levelId < TOTAL_LEVELS) {
          startLevel(hud.levelId + 1);
        } else {
          handleGoTitle();
        }
        return;
      }

      if (screen === 'TITLE' && (e.key === 'Enter' || e.code === 'Space')) {
        startLevel(saveRef.current.currentLevel);
        return;
      }

      if (screen !== 'PLAYING') return;

      if (e.key === 'r' || e.key === 'R') {
        handleRestart();
        return;
      }

      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        engineRef.current?.setInput({ left: true });
      }
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        engineRef.current?.setInput({ right: true });
      }
      if (e.code === 'Space' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        engineRef.current?.setInput({ jumpHeld: true, jumpPressed: !e.repeat });
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        engineRef.current?.setInput({ left: false });
      }
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        engineRef.current?.setInput({ right: false });
      }
      if (e.code === 'Space' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        engineRef.current?.setInput({ jumpHeld: false });
      }
    };

    const onBlur = () => engineRef.current?.clearInputs();

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [screen, showLevels, showSettings, hud.levelId, handleTogglePause, handleRestart, startLevel, handleGoTitle]);

  const showTouchControls =
    screen === 'PLAYING' &&
    !showLevels &&
    !showSettings &&
    (save.settings.touchMode === 'on' || (save.settings.touchMode === 'auto' && isTouchDevice));

  const usePortraitControlsBelow = showTouchControls && !isLandscape;

  return (
    <div
      onPointerDown={() => sound.unlock()}
      className="relative flex h-dvh w-full flex-col bg-[#082729] text-[#eaf7f0] overflow-hidden"
    >
      {/* Slim Top Arcade HUD (visible when actively playing, paused, or completed) */}
      {screen !== 'TITLE' && (
        <header className="z-20 flex h-12 sm:h-14 w-full shrink-0 items-center justify-between gap-2 border-b-2 border-[#05191b] bg-[#0d3b3e] px-2.5 sm:px-4">
          {/* Zone 1: Level Number + Name */}
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                if (screen === 'PLAYING') handleTogglePause();
                setShowLevels(true);
              }}
              className="inline-flex items-center gap-1.5 font-[family-name:var(--font-pixel)] text-xs sm:text-sm text-[#c9ebd8] hover:text-white cursor-pointer whitespace-nowrap shrink-0"
              title="Open level selector"
            >
              <span className="tabular-nums">
                LVL {String(hud.levelId).padStart(2, '0')}
              </span>
              <span className="text-[#6da398]">/{TOTAL_LEVELS}</span>
            </button>
            <span className="hidden md:inline truncate text-xs font-medium text-[#9fd4b9]">
              · {hud.levelName}
            </span>
            {hud.doubleJump && (
              <span className="hidden sm:inline text-[11px] font-bold text-[#e5a02c] whitespace-nowrap">
                · 2× Jump
              </span>
            )}
            {hud.gravityDir === -1 && (
              <span className="hidden sm:inline text-[11px] font-bold text-[#7be0d3] whitespace-nowrap">
                · Flipped
              </span>
            )}
            {hud.reversedControls && (
              <span className="text-[11px] font-bold text-[#f08378] whitespace-nowrap">
                · ⇄
              </span>
            )}
          </div>

          {/* Zone 2: Timer & Deaths */}
          <div className="flex items-center gap-3 sm:gap-5 font-mono text-xs sm:text-sm tabular-nums shrink-0">
            <div className="flex items-center gap-1.5 text-[#c9ebd8]" title="Timer">
              <Timer className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#9fd4b9]" />
              <span>{formatTime(hud.time)}</span>
            </div>
            <div className="flex items-center gap-1.5 text-[#f6b8b2]" title="Deaths this level">
              <Skull className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#e0483a]" />
              <span>{hud.deaths}</span>
            </div>
          </div>

          {/* Zone 3: Quick Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleToggleSound}
              aria-label={save.settings.soundEnabled ? 'Mute sound' : 'Unmute sound'}
              className="inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center border border-[#072224] bg-[#16565a] text-[#c9ebd8] hover:bg-[#1e6f74] cursor-pointer"
            >
              {save.settings.soundEnabled ? (
                <Volume2 className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
              ) : (
                <VolumeX className="h-4 w-4 sm:h-4.5 sm:w-4.5 text-[#9fd4b9]" />
              )}
            </button>
            <button
              type="button"
              onClick={handleRestart}
              aria-label="Restart level"
              title="Restart (R)"
              className="inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center border border-[#072224] bg-[#16565a] text-[#c9ebd8] hover:bg-[#1e6f74] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
            </button>
            <button
              type="button"
              onClick={handleTogglePause}
              aria-label={screen === 'PAUSED' ? 'Resume game' : 'Pause game'}
              title="Pause (P / Esc)"
              className="inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center border border-[#072224] bg-[#c9ebd8] text-[#082729] hover:bg-[#dcf5e7] cursor-pointer"
            >
              {screen === 'PAUSED' ? (
                <Play className="h-4 w-4 sm:h-4.5 sm:w-4.5 fill-current" />
              ) : (
                <Pause className="h-4 w-4 sm:h-4.5 sm:w-4.5 fill-current" />
              )}
            </button>
          </div>
        </header>
      )}

      {/* Main Playfield Area */}
      <main className="relative flex flex-1 min-h-0 w-full flex-col items-center justify-center overflow-hidden bg-[#082729] p-2 sm:p-4">
        <div
          className={`relative flex items-center justify-center w-full h-full ${
            usePortraitControlsBelow ? 'max-h-[calc(100%-6rem)]' : ''
          }`}
        >
          <canvas
            ref={canvasRef}
            className="pixelated max-h-full max-w-full aspect-[960/512] w-auto h-auto border-2 sm:border-4 border-[#05191b] bg-[#c9ebd8] shadow-[0_8px_0_0_#041315]"
          />

          {/* Title Screen Overlay over Live Demo Canvas */}
          {screen === 'TITLE' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-4">
              <div className="flex flex-col items-center text-center">
                {/* Tiny corner sound & install utility buttons */}
                <div className="mb-4 flex items-center gap-2 text-xs font-semibold text-[#0d3b3e]">
                  <span>105 Levels</span>
                  <span aria-hidden="true">·</span>
                  <span>Offline Ready</span>
                  {save.totalDeaths > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{save.totalDeaths} Deaths</span>
                    </>
                  )}
                </div>

                <h1
                  className="font-[family-name:var(--font-pixel)] text-[clamp(2.2rem,6vw,4.5rem)] leading-none tracking-tight text-[#0d3b3e] drop-shadow-[0_4px_0_#eaf7f0]"
                  style={{ textWrap: 'balance' }}
                >
                  TRAP DEVIL
                </h1>
                <p className="mt-2 font-[family-name:var(--font-pixel)] text-[clamp(0.75rem,1.6vw,1.05rem)] text-[#16565a]">
                  Impossible Adventure
                </p>

                <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => startLevel(save.currentLevel)}
                    className="pixel-btn inline-flex items-center justify-center gap-2.5 border-2 border-[#05191b] bg-[#0d3b3e] px-8 py-3.5 font-[family-name:var(--font-pixel)] text-base sm:text-lg text-[#c9ebd8] hover:bg-[#145357] cursor-pointer whitespace-nowrap"
                  >
                    <Play className="h-5 w-5 fill-current" />
                    <span>{save.currentLevel > 1 ? `PLAY LVL ${save.currentLevel}` : 'PLAY'}</span>
                  </button>
                </div>

                <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      sound.unlock();
                      sound.playClick();
                      setShowLevels(true);
                    }}
                    className="pixel-btn inline-flex items-center gap-2 border-2 border-[#05191b] bg-[#16565a] px-4 py-2.5 text-sm font-bold text-[#eaf7f0] hover:bg-[#1e6f74] cursor-pointer whitespace-nowrap"
                  >
                    <Grid3X3 className="h-4 w-4" />
                    <span>Levels</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      sound.unlock();
                      sound.playClick();
                      setShowSettings(true);
                    }}
                    className="pixel-btn inline-flex items-center gap-2 border-2 border-[#05191b] bg-[#16565a] px-4 py-2.5 text-sm font-bold text-[#eaf7f0] hover:bg-[#1e6f74] cursor-pointer whitespace-nowrap"
                  >
                    <Settings className="h-4 w-4" />
                    <span>Settings</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleSound}
                    aria-label={save.settings.soundEnabled ? 'Mute sound' : 'Unmute sound'}
                    className="pixel-btn inline-flex items-center gap-2 border-2 border-[#05191b] bg-[#16565a] px-3.5 py-2.5 text-sm font-bold text-[#eaf7f0] hover:bg-[#1e6f74] cursor-pointer whitespace-nowrap"
                  >
                    {save.settings.soundEnabled ? (
                      <Volume2 className="h-4 w-4" />
                    ) : (
                      <VolumeX className="h-4 w-4" />
                    )}
                    <span className="hidden sm:inline">
                      {save.settings.soundEnabled ? 'Sound On' : 'Muted'}
                    </span>
                  </button>

                  <PWAInstallButton />
                </div>

                <p className="mt-6 hidden sm:block text-xs font-medium text-[#16565a]">
                  Move: Arrows / A D · Jump: Space / W · Restart: R · Pause: P
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Portrait Mobile Touch Controls docked cleanly below canvas */}
        {usePortraitControlsBelow && (
          <TouchControls
            onInput={handleTouchInput}
            doubleJump={hud.doubleJump}
            canDoubleJump={hud.canDoubleJump}
            overlayMode={false}
          />
        )}
      </main>

      {/* Landscape Mobile Touch Controls anchored at bottom corners */}
      {showTouchControls && !usePortraitControlsBelow && (
        <TouchControls
          onInput={handleTouchInput}
          doubleJump={hud.doubleJump}
          canDoubleJump={hud.canDoubleJump}
          overlayMode={true}
        />
      )}

      {/* Pause Modal */}
      {screen === 'PAUSED' && !showLevels && !showSettings && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4">
          <div className="animate-modal-pop pixel-panel w-full max-w-xs border-2 border-[#05191b] bg-[#0d3b3e] p-6 text-center text-[#eaf7f0]">
            <h2 className="font-[family-name:var(--font-pixel)] text-xl text-[#c9ebd8]">
              PAUSED
            </h2>
            <p className="mt-1 text-xs text-[#9fd4b9] tabular-nums">
              Level {hud.levelId} · {hud.levelName}
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleTogglePause}
                className="pixel-btn-mint inline-flex w-full items-center justify-center gap-2 border-2 border-[#05191b] bg-[#c9ebd8] py-3 text-sm font-bold text-[#082729] hover:bg-[#dbf5e6] cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Resume</span>
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="pixel-btn inline-flex w-full items-center justify-center gap-2 border-2 border-[#072224] bg-[#16565a] py-2.5 text-sm font-bold text-[#eaf7f0] hover:bg-[#1e6f74] cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Restart Level</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setShowLevels(true);
                }}
                className="pixel-btn inline-flex w-full items-center justify-center gap-2 border-2 border-[#072224] bg-[#16565a] py-2.5 text-sm font-bold text-[#eaf7f0] hover:bg-[#1e6f74] cursor-pointer"
              >
                <Grid3X3 className="h-4 w-4" />
                <span>Level Select</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setShowSettings(true);
                }}
                className="pixel-btn inline-flex w-full items-center justify-center gap-2 border-2 border-[#072224] bg-[#16565a] py-2.5 text-sm font-bold text-[#eaf7f0] hover:bg-[#1e6f74] cursor-pointer"
              >
                <Settings className="h-4 w-4" />
                <span>Settings</span>
              </button>
              <button
                type="button"
                onClick={handleGoTitle}
                className="inline-flex w-full items-center justify-center gap-2 py-2 text-xs font-semibold text-[#9fd4b9] hover:text-white cursor-pointer"
              >
                <Home className="h-3.5 w-3.5" />
                <span>Main Menu</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Level Completed Modal */}
      {screen === 'COMPLETED' && completionStats && !showLevels && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4">
          <div className="animate-modal-pop pixel-panel w-full max-w-sm border-2 border-[#05191b] bg-[#0d3b3e] p-6 text-center text-[#eaf7f0]">
            <div className="mx-auto flex h-12 w-12 items-center justify-center border-2 border-[#05191b] bg-[#e5a02c] text-[#082729]">
              <Trophy className="h-7 w-7" />
            </div>
            <h2 className="mt-4 font-[family-name:var(--font-pixel)] text-lg sm:text-xl text-[#c9ebd8]">
              {completionStats.levelId >= TOTAL_LEVELS ? 'ALL CLEARED!' : 'LEVEL COMPLETED'}
            </h2>
            <p className="mt-1 text-xs text-[#9fd4b9]">
              Level {completionStats.levelId} · {hud.levelName}
            </p>

            <div className="mt-5 grid grid-cols-2 gap-3 border-y-2 border-[#072224] py-4 tabular-nums">
              <div>
                <div className="text-[11px] text-[#9fd4b9]">Time</div>
                <div className="mt-0.5 font-mono text-lg font-bold text-[#c9ebd8]">
                  {formatTime(completionStats.time)}
                </div>
                {completionStats.isNewBestTime && (
                  <div className="text-[10px] font-bold text-[#e5a02c]">New Best</div>
                )}
              </div>
              <div>
                <div className="text-[11px] text-[#9fd4b9]">Deaths</div>
                <div className="mt-0.5 font-mono text-lg font-bold text-[#f6b8b2]">
                  {completionStats.deaths}
                </div>
                {completionStats.isNewBestDeaths && completionStats.deaths === 0 && (
                  <div className="text-[10px] font-bold text-[#7be0a0]">Flawless</div>
                )}
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2.5">
              {completionStats.levelId < TOTAL_LEVELS ? (
                <button
                  type="button"
                  onClick={() => startLevel(completionStats.levelId + 1)}
                  className="pixel-btn-mint inline-flex w-full items-center justify-center gap-2 border-2 border-[#05191b] bg-[#c9ebd8] py-3 font-[family-name:var(--font-pixel)] text-sm text-[#082729] hover:bg-[#dbf5e6] cursor-pointer"
                >
                  <span>NEXT LEVEL</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleGoTitle}
                  className="pixel-btn-mint inline-flex w-full items-center justify-center gap-2 border-2 border-[#05191b] bg-[#e5a02c] py-3 font-[family-name:var(--font-pixel)] text-sm text-[#082729] hover:bg-[#f0b144] cursor-pointer"
                >
                  <Home className="h-4 w-4" />
                  <span>VICTORY MENU</span>
                </button>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => startLevel(completionStats.levelId)}
                  className="pixel-btn inline-flex items-center justify-center gap-1.5 border-2 border-[#072224] bg-[#16565a] py-2.5 text-xs font-bold text-[#eaf7f0] hover:bg-[#1e6f74] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Replay</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setShowLevels(true);
                  }}
                  className="pixel-btn inline-flex items-center justify-center gap-1.5 border-2 border-[#072224] bg-[#16565a] py-2.5 text-xs font-bold text-[#eaf7f0] hover:bg-[#1e6f74] cursor-pointer"
                >
                  <Grid3X3 className="h-3.5 w-3.5" />
                  <span>Levels</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Level Select Modal */}
      {showLevels && (
        <LevelSelectModal
          levels={LEVELS}
          unlockedLevel={save.unlockedLevel}
          unlockAll={save.settings.unlockAll}
          currentLevelId={hud.levelId}
          completedLevels={save.completedLevels}
          onSelect={(id) => startLevel(id)}
          onClose={() => {
            sound.playClick();
            setShowLevels(false);
          }}
        />
      )}

      {/* Settings Modal */}
      {showSettings && (
        <SettingsModal
          settings={save.settings}
          totalDeaths={save.totalDeaths}
          completedCount={Object.keys(save.completedLevels).length}
          totalLevels={TOTAL_LEVELS}
          onChange={handleSettingsChange}
          onResetProgress={handleResetProgress}
          onClose={() => {
            sound.playClick();
            setShowSettings(false);
          }}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
