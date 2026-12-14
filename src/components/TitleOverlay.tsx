import React from 'react';
import type { SaveData } from '../game/types';
import { TitleLockupSvg } from './GameIcons';

interface TitleOverlayProps {
  save: SaveData;
  onPlay: () => void;
  onContinue: () => void;
  onWatchIntro: () => void;
  onOpenLevels: () => void;
  onOpenSettings: () => void;
  onOpenCredits: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  save,
  onPlay,
  onContinue,
  onWatchIntro,
  onOpenLevels,
  onOpenSettings,
  onOpenCredits,
}) => {
  const canContinue = save.unlockedLevel > 1;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-5 sm:p-8">
      {/* Left-third negative-space title & CTA column (keeps live 3D sleeping croc & peeking SAPWA visible on the right!) */}
      <div className="my-auto max-w-md w-full pointer-events-auto flex flex-col gap-4">
        <TitleLockupSvg className="w-full max-w-[390px] h-auto" />

        <div className="flex flex-col gap-3 max-w-[310px]">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onPlay();
            }}
            className="cartoon-btn-primary font-display text-2xl font-bold tracking-wide py-3.5 px-6 rounded-2xl cursor-pointer flex items-center justify-center gap-2.5"
          >
            <span>PLAY</span>
          </button>

          {canContinue && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onContinue();
              }}
              className="cartoon-btn-secondary font-display text-lg font-bold py-2.5 px-5 rounded-xl cursor-pointer"
            >
              CONTINUE · LEVEL {save.unlockedLevel}
            </button>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenLevels();
              }}
              className="cartoon-btn-dark font-display text-sm font-bold py-2.5 px-3 rounded-xl cursor-pointer"
            >
              LEVELS
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onWatchIntro();
              }}
              className="cartoon-btn-dark font-display text-sm font-bold py-2.5 px-3 rounded-xl cursor-pointer"
            >
              OPENING INTRO
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSettings();
              }}
              className="cartoon-btn-dark font-display text-sm font-bold py-2.5 px-3 rounded-xl cursor-pointer"
            >
              SETTINGS
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenCredits();
              }}
              className="cartoon-btn-dark font-display text-sm font-bold py-2.5 px-3 rounded-xl cursor-pointer"
            >
              CREDITS
            </button>
          </div>
        </div>
      </div>

      {/* Single flat borderless control-hint line in bottom safe margin */}
      <div className="w-full text-center text-xs sm:text-sm font-bold tracking-wide text-[#e9f1ff]/90 cartoon-outline">
        WASD Move · Shift Run · Space Jump · C Crouch · E Hide · Drag Look · Esc Pause
      </div>
    </div>
  );
};
