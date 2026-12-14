import type { AudioSlotId, AudioSlotStatus, GameSettings } from './types';

const SAPWA_SPOTTED_AUDIO_URL =
  '/assets/aistudio/vid-20261214-063622-405_7fRfA0Vz_ba9e48a1.mp3';
const GAME_OVER_AUDIO_URL =
  '/assets/aistudio/EK_GAND_PE_RAPTA_MARANA_SADAK_PE_HAGTA_FIREGA._ABHIJEET_CID_MEME_TEMPLATE__mp3cut.net__68ac9efd.mp3';

interface SlotRecord {
  id: AudioSlotId;
  label: string;
  bundledUrl: string | null;
  fileName: string | null;
  locked: boolean;
}

export class GameAudioManager {
  private ctx: AudioContext | null = null;
  private settings: GameSettings;
  private slots: Record<AudioSlotId, SlotRecord>;
  private activeMediaEl: HTMLMediaElement | null = null;
  private mediaStopTimer: number | null = null;
  private ambienceTimer: number | null = null;
  private ambienceActive = false;
  private lastSpottedPlayedMs = 0;

  constructor(initialSettings: GameSettings) {
    this.settings = { ...initialSettings };
    this.slots = {
      sapwaSpotted: {
        id: 'sapwaSpotted',
        label: 'SAPWA Spots Crocodile',
        bundledUrl: SAPWA_SPOTTED_AUDIO_URL,
        fileName: 'vid-20261214-063622-405_7fRfA0Vz_ba9e48a1.mp3',
        locked: true,
      },
      moonKey: {
        id: 'moonKey',
        label: 'Moon Key Collection',
        bundledUrl: null,
        fileName: null,
        locked: true,
      },
      victory: {
        id: 'victory',
        label: 'Victory Sound',
        bundledUrl: null,
        fileName: null,
        locked: true,
      },
      gameOver: {
        id: 'gameOver',
        label: 'Game Over Sound',
        bundledUrl: GAME_OVER_AUDIO_URL,
        fileName: 'EK_GAND_PE_RAPTA_MARANA_SADAK_PE_HAGTA_FIREGA._ABHIJEET_CID_MEME_TEMPLATE__mp3cut.net__68ac9efd.mp3',
        locked: true,
      },
      catch: {
        id: 'catch',
        label: 'SAPWA Catch Effect',
        bundledUrl: null,
        fileName: null,
        locked: true,
      },
    };
  }

  public updateSettings(next: GameSettings): void {
    this.settings = { ...next };
    if (this.settings.muted) {
      this.stopActiveVoice();
    } else if (this.activeMediaEl) {
      this.activeMediaEl.volume = this.getVoiceGain();
    }
  }

  public getSlotStatuses(): AudioSlotStatus[] {
    return (Object.values(this.slots) as SlotRecord[]).map((slot) => ({
      id: slot.id,
      label: slot.label,
      sourceType: slot.bundledUrl ? 'bundled-audio' : 'synth-fallback',
      fileName: slot.fileName,
      locked: true,
    }));
  }

  public resetRunFlags(): void {
    this.lastSpottedPlayedMs = 0;
    this.stopActiveVoice();
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  private getSfxGain(): number {
    if (this.settings.muted) return 0;
    return Math.max(0, Math.min(1, this.settings.masterVolume * this.settings.sfxVolume));
  }

  private getVoiceGain(): number {
    if (this.settings.muted) return 0;
    return Math.max(0, Math.min(1, this.settings.masterVolume * this.settings.voiceVolume));
  }

  public stopActiveVoice(): void {
    if (this.mediaStopTimer !== null) {
      window.clearTimeout(this.mediaStopTimer);
      this.mediaStopTimer = null;
    }
    if (this.activeMediaEl) {
      try {
        this.activeMediaEl.pause();
        this.activeMediaEl.currentTime = 0;
      } catch {
        // ignore
      }
      this.activeMediaEl = null;
    }
  }

  private playMediaElement(
    url: string,
    isVideo: boolean,
    volume: number,
    startSec = 0,
    durationMs?: number,
  ): boolean {
    if (volume <= 0.001) return true;
    try {
      const el: HTMLMediaElement = isVideo
        ? document.createElement('video')
        : new Audio();
      el.src = url;
      el.preload = 'auto';
      el.volume = volume;
      el.muted = false;
      if (isVideo) {
        (el as HTMLVideoElement).playsInline = true;
      }
      this.stopActiveVoice();
      this.activeMediaEl = el;

      const startPlayback = () => {
        if (startSec > 0) {
          try {
            el.currentTime = startSec;
          } catch {
            // ignore seek error before metadata
          }
        }
        void el.play().catch(() => {
          // Autoplay may be blocked before gesture; ignore silently
        });
        if (durationMs) {
          this.mediaStopTimer = window.setTimeout(() => {
            if (this.activeMediaEl === el) {
              this.stopActiveVoice();
            }
          }, durationMs);
        }
      };

      if (el.readyState >= 1) {
        startPlayback();
      } else {
        el.addEventListener('loadedmetadata', startPlayback, { once: true });
      }
      return true;
    } catch {
      return false;
    }
  }

  private playSlotMedia(slot: SlotRecord, volume: number): boolean {
    if (slot.bundledUrl) {
      return this.playMediaElement(slot.bundledUrl, false, volume);
    }
    return false;
  }

  // =========================================================================
  // EVENT 1: SAPWA SPOTS CROCODILE (Audio 1 — Locked)
  // =========================================================================
  public playSapwaSpotted(forcePreview = false): void {
    const now = performance.now();
    if (!forcePreview && now - this.lastSpottedPlayedMs < 4200) return;
    if (!forcePreview) this.lastSpottedPlayedMs = now;

    const vol = this.getVoiceGain();
    if (vol <= 0.001) return;
    this.playSlotMedia(this.slots.sapwaSpotted, vol);
  }

  // =========================================================================
  // EVENT 2: MOON KEY COLLECTION (Default Magical Chime — Locked)
  // =========================================================================
  public playMoonKey(forcePreview = false): void {
    const vol = this.getSfxGain();
    if (vol <= 0.001) return;
    if (forcePreview) this.unlock();
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [587.33, 880, 1174.66, 1567.98];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.18 * vol, now + idx * 0.055 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.055 + 0.34);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.36);
    });
  }

  // =========================================================================
  // EVENT 3: VICTORY SOUND
  // =========================================================================
  public playVictory(): void {
    const vol = this.getSfxGain();
    if (vol <= 0.001) return;
    if (this.playSlotMedia(this.slots.victory, vol)) return;

    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const fanfare = [
      { f: 523.25, t: 0.0, d: 0.14 },
      { f: 659.25, t: 0.12, d: 0.14 },
      { f: 783.99, t: 0.24, d: 0.16 },
      { f: 1046.5, t: 0.4, d: 0.45 },
    ];
    fanfare.forEach((n) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.f, now + n.t);
      gain.gain.setValueAtTime(0.001, now + n.t);
      gain.gain.exponentialRampToValueAtTime(0.22 * vol, now + n.t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + n.t);
      osc.stop(now + n.t + n.d + 0.05);
    });
  }

  // =========================================================================
  // EVENT 4: GAME OVER SOUND (Custom Audio — Locked)
  // =========================================================================
  public playGameOver(): void {
    const vol = this.getVoiceGain();
    if (vol <= 0.001) return;
    this.playSlotMedia(this.slots.gameOver, vol);
  }

  // =========================================================================
  // EVENT 5: CATCH SOUND (Default Cartoon Stinger — Locked)
  // =========================================================================
  public playCatch(): void {
    const vol = this.getSfxGain();
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Cartoon dramatic catch stab + comedic low boing
    const stabNotes = [
      { f1: 311.13, f2: 196.0, t: 0.0, d: 0.16 },
      { f1: 233.08, f2: 110.0, t: 0.14, d: 0.28 },
    ];
    stabNotes.forEach((n) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(n.f1, now + n.t);
      osc.frequency.exponentialRampToValueAtTime(n.f2, now + n.t + n.d);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, now + n.t);
      filter.frequency.exponentialRampToValueAtTime(340, now + n.t + n.d);

      gain.gain.setValueAtTime(0.001, now + n.t);
      gain.gain.exponentialRampToValueAtTime(0.24 * vol, now + n.t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);

      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(now + n.t);
      osc.stop(now + n.t + n.d + 0.04);
    });
  }

  public previewSlot(slotId: AudioSlotId): void {
    this.unlock();
    switch (slotId) {
      case 'sapwaSpotted':
        this.playSapwaSpotted(true);
        break;
      case 'moonKey':
        this.playMoonKey(true);
        break;
      case 'victory':
        this.playVictory();
        break;
      case 'gameOver':
        this.playGameOver();
        break;
      case 'catch':
        this.playCatch();
        break;
    }
  }

  // =========================================================================
  // ADDITIONAL GAMEPLAY & AMBIENCE SFX
  // =========================================================================
  public playFootstep(running: boolean, crouching: boolean): void {
    const vol = this.getSfxGain() * (crouching ? 0.25 : running ? 0.65 : 0.42);
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const pitchJitter = 0.92 + Math.random() * 0.16;
    osc.type = 'sine';
    osc.frequency.setValueAtTime((running ? 165 : 135) * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.07);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.14 * vol, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playJump(): void {
    const vol = this.getSfxGain();
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.16 * vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playHideToggle(entering: boolean): void {
    const vol = this.getSfxGain();
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(entering ? 380 : 250, now);
    osc.frequency.exponentialRampToValueAtTime(entering ? 190 : 410, now + 0.13);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.13 * vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playDoorUnlock(): void {
    const vol = this.getSfxGain();
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.07);
      gain.gain.setValueAtTime(0.001, now + idx * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.16 * vol, now + idx * 0.07 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.38);
    });
  }

  public playWindowCreak(): void {
    const vol = this.getSfxGain();
    if (vol <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.linearRampToValueAtTime(420, now + 0.25);
    osc.frequency.linearRampToValueAtTime(230, now + 0.55);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 650;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.09 * vol, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.6);
  }

  public playSnakeHiss(proximityFactor: number): void {
    const vol = this.getSfxGain() * Math.max(0.05, Math.min(0.45, proximityFactor * 0.4));
    if (vol <= 0.005) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.14);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 3400;
    const gain = ctx.createGain();
    gain.gain.value = vol * 0.3;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
  }

  public setAmbienceEnabled(enabled: boolean): void {
    this.ambienceActive = enabled;
    if (!enabled) {
      if (this.ambienceTimer !== null) {
        window.clearInterval(this.ambienceTimer);
        this.ambienceTimer = null;
      }
      return;
    }
    if (this.ambienceTimer !== null) return;
    this.ambienceTimer = window.setInterval(() => {
      if (!this.ambienceActive) return;
      const vol = this.getSfxGain();
      if (vol <= 0.001 || !this.ctx || this.ctx.state !== 'running') return;
      if (Math.random() > 0.55) return;
      const now = this.ctx.currentTime;
      for (let c = 0; c < 3; c++) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = 4150 + c * 90;
        const t = now + c * 0.075;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.022 * vol, t + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
        osc.connect(gain).connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.06);
      }
    }, 2400);
  }

  public dispose(): void {
    this.setAmbienceEnabled(false);
    this.stopActiveVoice();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
