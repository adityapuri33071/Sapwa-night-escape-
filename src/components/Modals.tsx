import React from 'react';
import { LEVELS } from '../game/levels';
import type {
  AudioSlotId,
  AudioSlotStatus,
  GameSettings,
  GraphicsQuality,
  RunSummary,
  SaveData,
  TouchControlsMode,
} from '../game/types';
import { LockIcon, MoonKeyIcon } from './GameIcons';

// ============================================================================
// PAUSE MODAL
// ============================================================================
export const PauseModal: React.FC<{
  levelTitle: string;
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onMainMenu: () => void;
}> = ({ levelTitle, onResume, onRestart, onOpenSettings, onMainMenu }) => (
  <div className="fixed inset-0 z-30 bg-[#0d132e]/78 flex items-center justify-center p-4">
    <div
      role="dialog"
      aria-label="Game Paused"
      className="cartoon-card w-full max-w-sm rounded-3xl p-6 flex flex-col gap-4 text-center"
    >
      <div>
        <div className="text-xs font-extrabold tracking-widest uppercase text-[#4cc9f0]">
          {levelTitle}
        </div>
        <h2 className="font-display text-3xl font-bold text-[#ffd166] cartoon-outline mt-1">
          PAUSED
        </h2>
      </div>

      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onResume}
          className="cartoon-btn-primary font-display text-lg font-bold py-3 rounded-2xl cursor-pointer"
        >
          RESUME
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="cartoon-btn-secondary font-display text-base font-bold py-2.5 rounded-xl cursor-pointer"
        >
          RESTART LEVEL
        </button>
        <button
          type="button"
          onClick={onOpenSettings}
          className="cartoon-btn-dark font-display text-base font-bold py-2.5 rounded-xl cursor-pointer"
        >
          SOUND & SETTINGS
        </button>
        <button
          type="button"
          onClick={onMainMenu}
          className="cartoon-btn-danger font-display text-base font-bold py-2.5 rounded-xl cursor-pointer"
        >
          MAIN MENU
        </button>
      </div>
    </div>
  </div>
);

// ============================================================================
// VICTORY / GAME OVER MODAL
// ============================================================================
export const OutcomeModal: React.FC<{
  summary: RunSummary;
  onPrimaryAction: () => void;
  onMainMenu: () => void;
}> = ({ summary, onPrimaryAction, onMainMenu }) => {
  const isVictory = summary.outcome === 'victory';

  return (
    <div className="fixed inset-0 z-30 bg-[#0d132e]/78 flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-label={isVictory ? 'Victory' : 'Game Over'}
        className="cartoon-card w-full max-w-md rounded-3xl p-6 flex flex-col gap-5 text-center"
      >
        <div>
          <div className="text-xs font-extrabold tracking-widest uppercase text-[#4cc9f0]">
            LEVEL {summary.levelId} · {summary.levelTitle}
          </div>
          <h2
            className={`font-display text-3xl sm:text-4xl font-bold cartoon-outline mt-1 ${
              isVictory ? 'text-[#4ad66d]' : 'text-[#ff5964]'
            }`}
          >
            {isVictory ? 'YOU ESCAPED!' : 'SAPWA CAUGHT YOU!'}
          </h2>
          <p className="text-sm font-bold text-[#d8e5ff] mt-1">
            {isVictory
              ? 'The green crocodile outsmarted SAPWA and broke free!'
              : 'SAPWA tipped his shades and caught you sneaking around!'}
          </p>
        </div>

        {/* 3 World-Matched Tabular Stat Tiles */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl bg-[#141e47] border-2 border-[#4cc9f0]/60 p-3 flex flex-col items-center">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#90b4ff]">
              MOON KEYS
            </span>
            <div className="flex items-center gap-1 mt-1">
              <MoonKeyIcon collected={summary.keysCollected > 0} size={20} />
              <span className="font-display text-xl font-bold text-[#ffd166] tabular-nums">
                {summary.keysCollected}/{summary.totalKeys}
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-[#141e47] border-2 border-[#4cc9f0]/60 p-3 flex flex-col items-center">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#90b4ff]">
              TIME
            </span>
            <span className="font-display text-xl font-bold text-[#fff8e7] tabular-nums mt-1">
              {Math.round(summary.elapsedSeconds)}s
            </span>
          </div>

          <div className="rounded-2xl bg-[#141e47] border-2 border-[#4cc9f0]/60 p-3 flex flex-col items-center">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#90b4ff]">
              HIDES
            </span>
            <span className="font-display text-xl font-bold text-[#06d6a0] tabular-nums mt-1">
              {summary.timesHidden}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onPrimaryAction}
            className="cartoon-btn-primary font-display text-xl font-bold py-3.5 rounded-2xl cursor-pointer"
          >
            {isVictory
              ? summary.hasNextLevel
                ? 'NEXT LEVEL'
                : 'PLAY AGAIN'
              : 'TRY AGAIN'}
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="cartoon-btn-dark font-display text-base font-bold py-2.5 rounded-xl cursor-pointer"
          >
            MAIN MENU
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// LEVEL SELECTION MODAL
// ============================================================================
export const LevelSelectModal: React.FC<{
  save: SaveData;
  onSelectLevel: (levelId: number) => void;
  onClose: () => void;
}> = ({ save, onSelectLevel, onClose }) => (
  <div className="fixed inset-0 z-30 bg-[#0d132e]/80 flex items-center justify-center p-4">
    <div
      role="dialog"
      aria-label="Level Selection"
      className="cartoon-card w-full max-w-lg rounded-3xl p-6 flex flex-col gap-4"
    >
      <div className="flex items-center justify-between">
        <h2 className="font-display text-2xl font-bold text-[#ffd166] cartoon-outline">
          SELECT LEVEL
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="cartoon-btn-dark font-display text-sm font-bold px-3.5 py-1.5 rounded-xl cursor-pointer"
        >
          CLOSE
        </button>
      </div>

      <div className="flex flex-col gap-3">
        {LEVELS.map((lvl) => {
          const locked = lvl.id > save.unlockedLevel;
          const completed = save.completedLevels.includes(lvl.id);
          const bestTime = save.bestTimes[lvl.id];

          return (
            <button
              key={lvl.id}
              type="button"
              disabled={locked}
              onClick={() => onSelectLevel(lvl.id)}
              className={`w-full text-left p-4 rounded-2xl border-3 transition-transform flex items-center justify-between gap-4 ${
                locked
                  ? 'bg-[#161f42]/70 border-[#36447a] text-[#7a8cc4] cursor-not-allowed opacity-75'
                  : 'bg-[#22326e] border-[#4cc9f0] text-[#fff8e7] hover:bg-[#2b3f87] cursor-pointer'
              }`}
            >
              <div className="flex flex-col gap-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-display text-lg font-bold text-[#ffd166]">
                    LEVEL {lvl.id} · {lvl.title}
                  </span>
                  <span className="text-[11px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-[#131c42] text-[#72efdd]">
                    {lvl.difficulty}
                  </span>
                </div>
                <span className="text-xs font-bold text-[#c7d7ff]">{lvl.subtitle}</span>
              </div>

              <div className="flex flex-col items-end shrink-0">
                {locked ? (
                  <span className="flex items-center gap-1 text-xs font-extrabold uppercase text-[#8899cc]">
                    <LockIcon /> LOCKED
                  </span>
                ) : completed ? (
                  <span className="text-xs font-extrabold uppercase text-[#4ad66d] tabular-nums">
                    CLEARED · {Math.round(bestTime ?? 0)}s
                  </span>
                ) : (
                  <span className="px-3 py-1 rounded-lg bg-[#ffb703] text-[#1a1423] font-display text-xs font-bold">
                    PLAY
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  </div>
);

// ============================================================================
// SETTINGS & CUSTOM AUDIO MANAGER MODAL
// ============================================================================
export const SettingsModal: React.FC<{
  settings: GameSettings;
  audioSlots: AudioSlotStatus[];
  onChangeSettings: (next: GameSettings) => void;
  onPreviewAudio: (slotId: AudioSlotId) => void;
  onClose: () => void;
}> = ({
  settings,
  audioSlots,
  onChangeSettings,
  onPreviewAudio,
  onClose,
}) => {
  const qualities: GraphicsQuality[] = ['low', 'medium', 'high'];
  const touchModes: { id: TouchControlsMode; label: string }[] = [
    { id: 'auto', label: 'Auto' },
    { id: 'always', label: 'Always' },
    { id: 'off', label: 'Off' },
  ];

  return (
    <div className="fixed inset-0 z-40 bg-[#0d132e]/84 flex items-center justify-center p-3">
      <div
        role="dialog"
        aria-label="Settings and Audio Manager"
        className="cartoon-card w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-3xl p-4 sm:p-5 flex flex-col gap-3.5 text-[#fff8e7]"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-[#ffd166] cartoon-outline">
            SETTINGS & AUDIO
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="cartoon-btn-primary font-display text-sm font-bold px-4 py-1.5 rounded-xl cursor-pointer"
          >
            DONE
          </button>
        </div>

        {/* Graphics & Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#15204d] p-3.5 rounded-2xl border-2 border-[#39529e]">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#90b4ff]">
              Graphics Quality
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {qualities.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onChangeSettings({ ...settings, graphicsQuality: q })}
                  className={`py-1.5 rounded-lg font-display text-xs font-bold uppercase cursor-pointer ${
                    settings.graphicsQuality === q
                      ? 'bg-[#ffd166] text-[#171321]'
                      : 'bg-[#22326e] text-[#c7d7ff]'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#90b4ff]">
              Touch Controls
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {touchModes.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChangeSettings({ ...settings, touchControlsMode: m.id })}
                  className={`py-1.5 rounded-lg font-display text-xs font-bold uppercase cursor-pointer ${
                    settings.touchControlsMode === m.id
                      ? 'bg-[#2ec4b6] text-[#0c1d24]'
                      : 'bg-[#22326e] text-[#c7d7ff]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <label className="sm:col-span-2 flex flex-col gap-1">
            <span className="flex justify-between text-xs font-extrabold uppercase tracking-wider text-[#90b4ff]">
              <span>Camera Distance</span>
              <span className="tabular-nums text-[#ffd166]">
                {settings.cameraDistance.toFixed(1)}m
              </span>
            </span>
            <input
              type="range"
              min={3.8}
              max={8.2}
              step={0.2}
              value={settings.cameraDistance}
              onChange={(e) =>
                onChangeSettings({ ...settings, cameraDistance: Number(e.target.value) })
              }
              className="accent-[#ffd166]"
            />
          </label>
        </div>

        {/* Volume Sliders */}
        <div className="flex flex-col gap-2 bg-[#15204d] p-3.5 rounded-2xl border-2 border-[#39529e]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#90b4ff]">
              Sound Volumes
            </span>
            <button
              type="button"
              onClick={() => onChangeSettings({ ...settings, muted: !settings.muted })}
              className={`px-3 py-1 rounded-lg font-display text-xs font-bold cursor-pointer ${
                settings.muted
                  ? 'bg-[#ff5964] text-white'
                  : 'bg-[#06d6a0] text-[#0c2620]'
              }`}
            >
              {settings.muted ? 'MUTED' : 'SOUND ON'}
            </button>
          </div>

          <label className="flex flex-col gap-0.5">
            <span className="flex justify-between text-xs font-bold text-[#d8e5ff]">
              <span>Master Volume</span>
              <span className="tabular-nums">{Math.round(settings.masterVolume * 100)}%</span>
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.masterVolume}
              onChange={(e) =>
                onChangeSettings({ ...settings, masterVolume: Number(e.target.value) })
              }
              className="accent-[#4cc9f0]"
            />
          </label>

          <label className="flex flex-col gap-0.5">
            <span className="flex justify-between text-xs font-bold text-[#d8e5ff]">
              <span>SAPWA Voice Volume</span>
              <span className="tabular-nums">{Math.round(settings.voiceVolume * 100)}%</span>
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.voiceVolume}
              onChange={(e) =>
                onChangeSettings({ ...settings, voiceVolume: Number(e.target.value) })
              }
              className="accent-[#ffd166]"
            />
          </label>

          <label className="flex flex-col gap-0.5">
            <span className="flex justify-between text-xs font-bold text-[#d8e5ff]">
              <span>Sound Effects & Ambience</span>
              <span className="tabular-nums">{Math.round(settings.sfxVolume * 100)}%</span>
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) =>
                onChangeSettings({ ...settings, sfxVolume: Number(e.target.value) })
              }
              className="accent-[#06d6a0]"
            />
          </label>
        </div>

        {/* Game Audio Slots (All Permanently Locked) */}
        <div className="flex flex-col gap-1.5 bg-[#15204d] p-3.5 rounded-2xl border-2 border-[#39529e]">
          <div className="text-xs font-extrabold uppercase tracking-wider text-[#ffd166]">
            Game Audio Slots (Locked)
          </div>
          {audioSlots.map((slot) => (
            <div
              key={slot.id}
              className="flex flex-wrap items-center justify-between gap-2 py-1.5 border-b border-[#293d80] last:border-b-0"
            >
              <div className="flex flex-col">
                <span className="font-display text-sm font-bold text-[#fff8e7]">
                  {slot.label}
                </span>
                <span className="text-[11px] font-bold text-[#94b0ff]">
                  {slot.sourceType === 'bundled-audio'
                    ? 'Custom Audio Installed'
                    : 'Default Game Audio'}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onPreviewAudio(slot.id)}
                  className="px-2.5 py-1 rounded-lg bg-[#2ec4b6] text-[#0b1f24] font-display text-xs font-bold cursor-pointer"
                >
                  TEST
                </button>
                <span className="px-2.5 py-1 rounded-lg bg-[#22326e] text-[#72efdd] font-display text-xs font-bold flex items-center gap-1">
                  <LockIcon /> LOCKED
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// CREDITS MODAL
// ============================================================================
export const CreditsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <div className="fixed inset-0 z-30 bg-[#0d132e]/80 flex items-center justify-center p-4">
    <div
      role="dialog"
      aria-label="Credits"
      className="cartoon-card w-full max-w-sm rounded-3xl p-6 flex flex-col gap-4 text-center text-[#fff8e7]"
    >
      <h2 className="font-display text-2xl font-bold text-[#ffd166] cartoon-outline">
        CREDITS
      </h2>
      <div className="flex flex-col gap-2 text-sm font-bold text-[#d4e2ff]">
        <p className="text-[#4ad66d] font-display text-lg">SAPWA: NIGHT ESCAPE</p>
        <p>Starring Cute Green Crocodile & SAPWA the Gangster Snake</p>
        <p className="text-xs text-[#94b0ff]">
          3D Cartoon Stealth Horror-Comedy · Custom Audio Slots · 3 Playable House Levels
        </p>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="cartoon-btn-primary font-display text-base font-bold py-2.5 rounded-xl cursor-pointer"
      >
        BACK
      </button>
    </div>
  </div>
);
