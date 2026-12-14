import React, { useRef, useState } from 'react';
import type { HudSnapshot, TouchControlsMode } from '../game/types';
import { MoonKeyIcon, PauseIcon, RestartIcon, VolumeIcon } from './GameIcons';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  touchMode: TouchControlsMode;
  onPause: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onSkipCinematic: () => void;
  onJoystickMove: (nx: number, nz: number) => void;
  onTouchJump: () => void;
  onTouchHide: () => void;
  onTouchCrouch: () => void;
  onCameraDrag: (dx: number, dy: number) => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  touchMode,
  onPause,
  onRestart,
  onToggleMute,
  onSkipCinematic,
  onJoystickMove,
  onTouchJump,
  onTouchHide,
  onTouchCrouch,
  onCameraDrag,
}) => {
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const camPointerId = useRef<number | null>(null);
  const camLastPos = useRef({ x: 0, y: 0 });

  const isTouchDevice =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 920);
  const showTouchControls =
    hud.phase === 'playing' &&
    (touchMode === 'always' || (touchMode === 'auto' && isTouchDevice));

  // Opening Cinematic overlay bar (clean letterbox caption + Skip button)
  if (hud.phase === 'cinematic') {
    return (
      <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-5 sm:p-8">
        <div className="flex justify-between items-center">
          <div className="px-4 py-1.5 rounded-xl bg-[#151d42]/90 border-2 border-[#ffd166] font-display text-sm font-bold text-[#ffd166] tracking-wider">
            SAPWA: NIGHT ESCAPE · INTRO
          </div>
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onSkipCinematic();
            }}
            className="pointer-events-auto cartoon-btn-primary font-display text-sm sm:text-base font-bold px-5 py-2 rounded-xl cursor-pointer"
          >
            SKIP INTRO
          </button>
        </div>

        <div className="max-w-xl mx-auto w-full flex flex-col items-center gap-2.5">
          {hud.cinematicCaption && (
            <div className="px-5 py-3 rounded-2xl bg-[#141c3d]/92 border-3 border-[#4cc9f0] text-center font-display text-base sm:text-xl font-bold text-[#fff8e7] shadow-lg">
              {hud.cinematicCaption}
            </div>
          )}
          <div className="w-full max-w-sm h-2.5 rounded-full bg-[#101633] border-2 border-[#4cc9f0]/60 overflow-hidden">
            <div
              className="h-full bg-[#ffd166]"
              style={{ width: `${Math.round(hud.cinematicProgress * 100)}%` }}
            />
          </div>
        </div>
      </div>
    );
  }

  if (hud.phase !== 'playing') return null;

  const statusTone =
    hud.sapwaState === 'CHASING' || hud.sapwaState === 'CATCHING'
      ? { label: 'SAPWA CHASING!', bg: 'bg-[#ff5964]', text: 'text-white', border: 'border-[#2b0f16]' }
      : hud.isHidden
        ? { label: 'HIDDEN SAFE', bg: 'bg-[#06d6a0]', text: 'text-[#0c2620]', border: 'border-[#0c2620]' }
        : hud.sapwaState === 'INVESTIGATING' || hud.sapwaState === 'SEARCHING'
          ? { label: 'SAPWA SEARCHING', bg: 'bg-[#ffd166]', text: 'text-[#1c1626]', border: 'border-[#1c1626]' }
          : hud.isCrouching
            ? { label: 'SNEAKING', bg: 'bg-[#4cc9f0]', text: 'text-[#0f1d36]', border: 'border-[#0f1d36]' }
            : { label: 'EXPLORING', bg: 'bg-[#263673]', text: 'text-[#e8f0ff]', border: 'border-[#10183a]' };

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    joyPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateJoystickFromClient(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoystickFromClient(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    joyPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onJoystickMove(0, 0);
  };

  const updateJoystickFromClient = (clientX: number, clientY: number) => {
    const base = joyBaseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = rect.width * 0.36;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);
    const ox = Math.cos(angle) * clampedDist;
    const oy = Math.sin(angle) * clampedDist;
    setKnobOffset({ x: ox, y: oy });
    onJoystickMove(ox / maxR, oy / maxR);
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* Subtle coral danger vignette when SAPWA is actively chasing */}
      {(hud.sapwaState === 'CHASING' || hud.sapwaState === 'CATCHING') && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 90px rgba(255, 65, 95, 0.55)',
          }}
        />
      )}

      {/* TOP-LEFT PERIMETER CLUSTER: Moon Keys Counter + Stealth State */}
      <div className="fixed top-4 left-4 flex flex-col gap-2">
        <div
          data-testid="moon-keys-hud"
          className="flex items-center gap-3 px-4 py-2 rounded-2xl bg-[#192554]/92 border-3 border-[#ffd166] shadow-[0_5px_0_#0e1536]"
        >
          <div className="flex items-center gap-1">
            {Array.from({ length: hud.totalKeys }).map((_, i) => (
              <MoonKeyIcon key={i} collected={i < hud.keysCollected} size={28} />
            ))}
          </div>
          <div className="flex flex-col leading-none">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#94b0ff]">
              MOON KEYS
            </span>
            <span className="font-display text-2xl font-bold text-[#ffd166] tabular-nums">
              {hud.keysCollected}/{hud.totalKeys}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-[#15204a]/90 border-2 border-[#4cc9f0]/70 font-display text-xs font-bold text-[#fff8e7] tabular-nums">
            LV {hud.levelId} · {hud.elapsedSeconds}s
          </span>
          <span
            className={`px-2.5 py-1 rounded-lg border-2 font-display text-xs font-bold ${statusTone.bg} ${statusTone.text} ${statusTone.border}`}
          >
            {statusTone.label}
          </span>
        </div>
      </div>

      {/* TOP-RIGHT UTILITY BUTTONS: Mute [M], Restart [R], Pause [P] */}
      <div className="fixed top-4 right-4 flex items-center gap-2 pointer-events-auto">
        <button
          type="button"
          tabIndex={-1}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          className="cartoon-btn-dark w-11 h-11 rounded-xl flex items-center justify-center cursor-pointer"
        >
          <VolumeIcon muted={muted} />
        </button>
        <button
          type="button"
          tabIndex={-1}
          aria-label="Restart level"
          onClick={(e) => {
            e.currentTarget.blur();
            onRestart();
          }}
          className="cartoon-btn-dark w-11 h-11 rounded-xl flex items-center justify-center cursor-pointer"
        >
          <RestartIcon />
        </button>
        <button
          type="button"
          tabIndex={-1}
          aria-label="Pause game"
          onClick={(e) => {
            e.currentTarget.blur();
            onPause();
          }}
          className="cartoon-btn-primary w-11 h-11 rounded-xl flex items-center justify-center cursor-pointer"
        >
          <PauseIcon />
        </button>
      </div>

      {/* UPPER-CENTER EVENT BANNER (Brief feedback on key collect / SAPWA spot / door unlock) */}
      {hud.alertBanner && (
        <div className="fixed top-20 lg:top-4 left-1/2 -translate-x-1/2 max-w-[82vw] lg:max-w-md px-4 py-1.5 lg:px-5 lg:py-2 rounded-2xl bg-[#182352]/95 border-3 border-[#ffd166] shadow-[0_4px_0_#0d1433] font-display text-xs sm:text-sm lg:text-base font-bold text-[#fff8e7] text-center">
          {hud.alertBanner}
        </div>
      )}

      {/* DIEGETIC CONTEXT PROMPT (Hide spot / Exit door near crocodile) */}
      {(hud.nearbyHideLabel || hud.nearbyDoorPrompt) && (
        <div className="fixed bottom-24 sm:bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5">
          {hud.nearbyHideLabel && (
            <div className="px-4 py-2 rounded-xl bg-[#06d6a0] border-3 border-[#0c2620] shadow-[0_4px_0_#0b4d3e] font-display text-sm font-bold text-[#0c2620]">
              {hud.isHidden
                ? `[E] Exit Hiding · ${hud.nearbyHideLabel}`
                : `[E] Hide · ${hud.nearbyHideLabel}`}
            </div>
          )}
          {hud.nearbyDoorPrompt && (
            <div className="px-4 py-2 rounded-xl bg-[#ffd166] border-3 border-[#1b1526] shadow-[0_4px_0_#a66b00] font-display text-sm font-bold text-[#1b1526]">
              {hud.nearbyDoorPrompt}
            </div>
          )}
        </div>
      )}

      {/* ANDROID / MOBILE LANDSCAPE TOUCH CONTROLS */}
      {showTouchControls && (
        <>
          {/* Right-half camera look touch pad (behind buttons) */}
          <div
            aria-label="Camera rotation touch pad"
            className="fixed top-18 right-0 bottom-0 w-1/2 pointer-events-auto"
            onPointerDown={(e) => {
              camPointerId.current = e.pointerId;
              camLastPos.current = { x: e.clientX, y: e.clientY };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (camPointerId.current !== e.pointerId) return;
              const dx = e.clientX - camLastPos.current.x;
              const dy = e.clientY - camLastPos.current.y;
              camLastPos.current = { x: e.clientX, y: e.clientY };
              onCameraDrag(dx, dy);
            }}
            onPointerUp={(e) => {
              if (camPointerId.current === e.pointerId) camPointerId.current = null;
            }}
            onPointerCancel={() => {
              camPointerId.current = null;
            }}
          />

          {/* Bottom-left Virtual Movement Joystick */}
          <div
            ref={joyBaseRef}
            data-testid="touch-joystick"
            onPointerDown={handleJoyDown}
            onPointerMove={handleJoyMove}
            onPointerUp={handleJoyUp}
            onPointerCancel={handleJoyUp}
            className="fixed bottom-5 left-5 w-32 h-32 rounded-full bg-[#16214d]/75 border-3 border-[#4cc9f0] flex items-center justify-center pointer-events-auto touch-none"
          >
            <div
              className="w-14 h-14 rounded-full bg-[#ffd166] border-3 border-[#141a38] shadow-[0_3px_0_#b57400]"
              style={{
                transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
              }}
            />
          </div>

          {/* Bottom-right Action Buttons: JUMP, HIDE, CROUCH */}
          <div className="fixed bottom-5 right-5 flex items-end gap-3 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              aria-label="Crouch"
              onPointerDown={(e) => {
                e.stopPropagation();
                onTouchCrouch();
              }}
              className={`w-16 h-16 rounded-2xl font-display text-xs font-bold cursor-pointer ${
                hud.isCrouching ? 'cartoon-btn-secondary' : 'cartoon-btn-dark'
              }`}
            >
              CROUCH
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Hide"
              onPointerDown={(e) => {
                e.stopPropagation();
                onTouchHide();
              }}
              className={`w-16 h-16 rounded-2xl font-display text-xs font-bold cursor-pointer ${
                hud.isHidden || hud.nearbyHideLabel
                  ? 'cartoon-btn-secondary'
                  : 'cartoon-btn-dark opacity-75'
              }`}
            >
              {hud.isHidden ? 'EXIT' : 'HIDE'}
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Jump"
              onPointerDown={(e) => {
                e.stopPropagation();
                onTouchJump();
              }}
              className="w-20 h-20 rounded-full cartoon-btn-primary font-display text-sm font-bold cursor-pointer"
            >
              JUMP
            </button>
          </div>
        </>
      )}
    </div>
  );
};
