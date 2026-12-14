import { useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import {
  CreditsModal,
  LevelSelectModal,
  OutcomeModal,
  PauseModal,
  SettingsModal,
} from './components/Modals';
import { TitleOverlay } from './components/TitleOverlay';
import { SapwaGameEngine } from './game/engine';
import { loadSaveData, persistSaveData, recordLevelCompletion } from './game/storage';
import type {
  AudioSlotId,
  AudioSlotStatus,
  GamePhase,
  GameSettings,
  HudSnapshot,
  RunSummary,
  SaveData,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  levelId: 1,
  levelTitle: 'The Bedroom',
  keysCollected: 0,
  totalKeys: 3,
  doorUnlocked: false,
  isHidden: false,
  isCrouching: false,
  isRunning: false,
  nearbyHideLabel: null,
  nearbyDoorPrompt: null,
  sapwaState: 'ENTERING',
  sapwaDistance: 10,
  alertBanner: null,
  elapsedSeconds: 0,
  cinematicCaption: null,
  cinematicProgress: 0,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SapwaGameEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const [phase, setPhase] = useState<GamePhase>('title');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const [audioSlots, setAudioSlots] = useState<AudioSlotStatus[]>([]);

  const [showLevels, setShowLevels] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showCredits, setShowCredits] = useState(false);

  const saveRef = useRef(save);
  saveRef.current = save;

  // Mount Three.js engine once in isolated container so React UI updates never reset WebGL
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new SapwaGameEngine(mount, saveRef.current.settings, {
      onHudUpdate: (nextHud) => setHud(nextHud),
      onPhaseChange: (nextPhase) => setPhase(nextPhase),
      onRunEnd: (summary) => {
        if (summary.outcome === 'victory') {
          const updated = recordLevelCompletion(
            saveRef.current,
            summary.levelId,
            summary.elapsedSeconds,
          );
          setSave(updated);
          setRunSummary({
            ...summary,
            bestTime: updated.bestTimes[summary.levelId] ?? summary.elapsedSeconds,
          });
        } else {
          setRunSummary(summary);
        }
      },
    });

    engineRef.current = engine;
    setAudioSlots(engine.audio.getSlotStatuses());

    // Support ?autostart=1 for automated testing and direct jump-in
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startLevel(1);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Global keyboard shortcuts for Title Start Handshake (Enter/Space) & Mute (M)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyM' && !showSettings) {
        handleUpdateSettings({
          ...saveRef.current.settings,
          muted: !saveRef.current.settings.muted,
        });
        return;
      }
      if (
        phase === 'title' &&
        !showLevels &&
        !showSettings &&
        !showCredits &&
        (e.code === 'Enter' || e.code === 'Space')
      ) {
        e.preventDefault();
        handleStartLevel(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, showLevels, showSettings, showCredits]);

  const handleStartLevel = (levelId: number) => {
    setShowLevels(false);
    setShowSettings(false);
    setShowCredits(false);
    setRunSummary(null);
    engineRef.current?.startLevel(levelId);
  };

  const handleWatchIntro = () => {
    setShowLevels(false);
    setShowSettings(false);
    setShowCredits(false);
    setRunSummary(null);
    engineRef.current?.startOpeningCinematic();
  };

  const handleReturnTitle = () => {
    setShowLevels(false);
    setShowSettings(false);
    setShowCredits(false);
    setRunSummary(null);
    engineRef.current?.returnToTitle();
  };

  const handleUpdateSettings = (nextSettings: GameSettings) => {
    const nextSave: SaveData = { ...saveRef.current, settings: nextSettings };
    setSave(nextSave);
    persistSaveData(nextSave);
    engineRef.current?.applySettings(nextSettings);
  };

  const handlePreviewAudio = (slotId: AudioSlotId) => {
    engineRef.current?.audio.previewSlot(slotId);
  };

  const handleOutcomePrimary = () => {
    if (!runSummary) return;
    if (runSummary.outcome === 'victory') {
      const nextId = runSummary.hasNextLevel ? runSummary.levelId + 1 : 1;
      handleStartLevel(nextId);
    } else {
      handleStartLevel(runSummary.levelId);
    }
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#162447]">
      {/* Isolated WebGL Canvas Container */}
      <div
        ref={canvasMountRef}
        data-testid="game-canvas-container"
        className="absolute inset-0 w-full h-full"
      />

      {/* Title Screen */}
      {phase === 'title' && (
        <TitleOverlay
          save={save}
          onPlay={() => handleStartLevel(1)}
          onContinue={() => handleStartLevel(save.unlockedLevel)}
          onWatchIntro={handleWatchIntro}
          onOpenLevels={() => setShowLevels(true)}
          onOpenSettings={() => setShowSettings(true)}
          onOpenCredits={() => setShowCredits(true)}
        />
      )}

      {/* Active Gameplay HUD, Opening Cinematic Bar & Mobile Landscape Touch Controls */}
      <GameHud
        hud={hud}
        muted={save.settings.muted}
        touchMode={save.settings.touchControlsMode}
        onPause={() => engineRef.current?.setPaused(true)}
        onRestart={() => engineRef.current?.restartLevel()}
        onToggleMute={() =>
          handleUpdateSettings({ ...save.settings, muted: !save.settings.muted })
        }
        onSkipCinematic={() => engineRef.current?.skipCinematicToPlay()}
        onJoystickMove={(nx, nz) => engineRef.current?.setTouchJoystick(nx, nz)}
        onTouchJump={() => engineRef.current?.triggerTouchJump()}
        onTouchHide={() => engineRef.current?.triggerTouchHide()}
        onTouchCrouch={() => engineRef.current?.toggleTouchCrouch()}
        onCameraDrag={(dx, dy) => engineRef.current?.rotateCameraByDelta(dx, dy)}
      />

      {/* Pause Modal */}
      {phase === 'paused' && !showSettings && (
        <PauseModal
          levelTitle={`Level ${hud.levelId} · ${hud.levelTitle}`}
          onResume={() => engineRef.current?.setPaused(false)}
          onRestart={() => engineRef.current?.restartLevel()}
          onOpenSettings={() => setShowSettings(true)}
          onMainMenu={handleReturnTitle}
        />
      )}

      {/* Victory / Game Over Modal */}
      {(phase === 'victory' || phase === 'gameover') && runSummary && (
        <OutcomeModal
          summary={runSummary}
          onPrimaryAction={handleOutcomePrimary}
          onMainMenu={handleReturnTitle}
        />
      )}

      {/* Sub-Modals */}
      {showLevels && (
        <LevelSelectModal
          save={save}
          onSelectLevel={handleStartLevel}
          onClose={() => setShowLevels(false)}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={save.settings}
          audioSlots={audioSlots}
          onChangeSettings={handleUpdateSettings}
          onPreviewAudio={handlePreviewAudio}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showCredits && <CreditsModal onClose={() => setShowCredits(false)} />}
    </div>
  );
}
