/**
 * Pure Web Audio API sound effects synthesizer & tablet haptics helper
 * powering BOTH platform-wide UI interactions AND all 6 Computing Arcade games.
 * Supports persisted Enable/Disable Sound, Mute/Unmute, Master Volume (0-100%),
 * and Teacher "Silent Lab Mode" classroom override.
 */

const MUTE_STORAGE_KEY = 'mycomputing_audio_muted_v1';
const ENABLED_STORAGE_KEY = 'mycomputing_audio_enabled_v1';
const VOLUME_STORAGE_KEY = 'mycomputing_audio_volume_v1';

type AudioListener = () => void;

function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 0.7;
  return Math.max(0, Math.min(1, Math.round(value * 100) / 100));
}

class MagicSoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private userMuted = false;
  private volume = 0.7;
  private teacherSilentLab = false;
  private listeners = new Set<AudioListener>();

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const rawEnabled = window.localStorage.getItem(ENABLED_STORAGE_KEY);
        this.enabled = rawEnabled === null ? true : rawEnabled !== 'false';
        this.userMuted = window.localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
        const rawVol = window.localStorage.getItem(VOLUME_STORAGE_KEY);
        if (rawVol !== null) {
          this.volume = clampVolume(parseFloat(rawVol));
        }
      } catch {
        this.enabled = true;
        this.userMuted = false;
        this.volume = 0.7;
      }
    }
  }

  public subscribe(listener: AudioListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    this.listeners.forEach((fn) => fn());
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(val: boolean): void {
    this.enabled = Boolean(val);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(ENABLED_STORAGE_KEY, this.enabled ? 'true' : 'false');
      } catch {
        // Ignore storage errors
      }
    }
    this.notify();
  }

  public toggleEnabled(): boolean {
    const next = !this.enabled;
    this.setEnabled(next);
    return next;
  }

  public getVolume(): number {
    return this.volume;
  }

  public setVolume(val: number): number {
    this.volume = clampVolume(val);
    if (this.volume > 0 && this.userMuted) {
      this.userMuted = false;
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(MUTE_STORAGE_KEY, 'false');
        } catch {
          // Ignore storage errors
        }
      }
    }
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(VOLUME_STORAGE_KEY, String(this.volume));
      } catch {
        // Ignore storage errors
      }
    }
    this.notify();
    return this.volume;
  }

  public volumeUp(step = 0.1): number {
    if (!this.enabled) this.setEnabled(true);
    return this.setVolume(this.volume + step);
  }

  public volumeDown(step = 0.1): number {
    return this.setVolume(this.volume - step);
  }

  public isTeacherSilentLab(): boolean {
    return this.teacherSilentLab;
  }

  public isMuted(): boolean {
    return this.userMuted || !this.enabled || this.teacherSilentLab || this.volume <= 0;
  }

  public isUserMuted(): boolean {
    return this.userMuted;
  }

  public isAudible(): boolean {
    return !this.isMuted();
  }

  public setTeacherSilentLab(silent: boolean): void {
    if (this.teacherSilentLab === silent) return;
    this.teacherSilentLab = silent;
    this.notify();
  }

  public setMuted(val: boolean): void {
    this.userMuted = Boolean(val);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(MUTE_STORAGE_KEY, this.userMuted ? 'true' : 'false');
      } catch {
        // Ignore storage errors
      }
    }
    this.notify();
  }

  public toggleMuted(): boolean {
    const next = !this.userMuted;
    this.setMuted(next);
    return next;
  }

  /** Subtle tablet/mobile haptic pulse when supported and audible */
  public vibrate(pattern: number | number[] = 14): void {
    if (this.isMuted()) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore unsupported devices
      }
    }
  }

  private getContext(): AudioContext | null {
    if (this.isMuted() || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    durationSec: number,
    startOffsetSec = 0,
    type: OscillatorType = 'sine',
    peakGain = 0.09,
    endFreq?: number
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const scaledGain = Math.max(0.0002, peakGain * this.volume);
    const now = ctx.currentTime + startOffsetSec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (typeof endFreq === 'number' && endFreq > 0) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + durationSec);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(scaledGain, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.025);
  }

  // ===== PLATFORM UI INTERACTION CUES =====

  /** Crisp, gentle liquid-glass button click */
  public playButtonClick(): void {
    this.playTone(540, 0.055, 0, 'triangle', 0.042, 420);
  }

  /** Light ascending tick for switching tabs or 3D pathway steps */
  public playTabSwitch(): void {
    this.playTone(523.25, 0.06, 0, 'sine', 0.04);
    this.playTone(698.46, 0.075, 0.032, 'triangle', 0.038);
  }

  /** Tactile dual-tone toggle for switches and checkboxes */
  public playToggle(on: boolean): void {
    if (on) {
      this.playTone(440, 0.06, 0, 'sine', 0.045, 660);
    } else {
      this.playTone(580, 0.06, 0, 'sine', 0.04, 390);
    }
  }

  /** Soft step-forward chime when advancing along the lesson pathway */
  public playStepAdvance(): void {
    this.playTone(523.25, 0.09, 0, 'triangle', 0.055);
    this.playTone(659.25, 0.11, 0.055, 'sine', 0.055);
    this.playTone(783.99, 0.15, 0.11, 'sine', 0.05);
  }

  /** Warm confirmation ping when saving plans/settings */
  public playSaveSuccess(): void {
    this.playTone(587.33, 0.1, 0, 'sine', 0.055);
    this.playTone(880, 0.16, 0.065, 'triangle', 0.055);
  }

  /** Distinct gentle double-buzz alert when anti-code-sharing blocks a login */
  public playBlockedAlert(): void {
    this.playTone(230, 0.11, 0, 'sawtooth', 0.045, 195);
    this.playTone(185, 0.15, 0.12, 'sawtooth', 0.04, 160);
    this.vibrate([18, 30, 24]);
  }

  /** Quick audible test ping when adjusting the volume slider / +/- buttons */
  public playVolumePreview(): void {
    this.playTone(659.25, 0.09, 0, 'sine', 0.065);
  }

  // ===== SHARED & ARCADE GAME CUES =====

  /** Soft crystal tap for selecting a rune, bit switch, or letter tile */
  public playTap(): void {
    this.playTone(587.33, 0.075, 0, 'triangle', 0.058);
    this.vibrate(8);
  }

  /** Precision plasma laser zap for Bug Buster Defence manual click-to-zap */
  public playLaserZap(): void {
    this.playTone(980, 0.11, 0, 'sawtooth', 0.052, 240);
    this.playTone(1320, 0.06, 0.015, 'triangle', 0.032, 420);
    this.vibrate(10);
  }

  /** Sweeping EMP stun pulse for Bug Buster active wave */
  public playEmpWave(): void {
    this.playTone(220, 0.36, 0, 'sine', 0.085, 760);
    this.playTone(165, 0.38, 0.04, 'triangle', 0.065, 88);
    this.vibrate([25, 25, 35]);
  }

  /** Crisp clean swoosh when routing a data packet to the correct port */
  public playPacketRoute(): void {
    this.playTone(493.88, 0.08, 0, 'triangle', 0.055, 740);
    this.playTone(987.77, 0.12, 0.05, 'sine', 0.052);
    this.vibrate(10);
  }

  /** Satisfying firewall zap when blocking malware or phishing */
  public playMalwareZap(): void {
    this.playTone(640, 0.07, 0, 'square', 0.04, 180);
    this.playTone(880, 0.12, 0.055, 'triangle', 0.055, 1174.66);
    this.vibrate(14);
  }

  /** Rising combo sparkle chime */
  public playComboRise(streak = 1): void {
    const base = 523.25 * Math.pow(1.06, Math.min(Math.max(streak, 1) - 1, 10));
    this.playTone(base, 0.14, 0, 'sine', 0.075);
    this.playTone(base * 1.25, 0.16, 0.055, 'triangle', 0.068);
  }

  /** Shield impact thud when a packet or drone breaches */
  public playShieldHit(): void {
    this.playTone(190, 0.16, 0, 'sawtooth', 0.065, 92);
    this.playTone(140, 0.18, 0.05, 'triangle', 0.055, 72);
    this.vibrate([20, 28, 20]);
  }

  /** Wave completion triumphant chord */
  public playWaveClear(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.22, idx * 0.065, 'triangle', 0.075);
    });
    this.vibrate([16, 24, 24]);
  }

  /** Exciting crystalline fanfare when a new arcade game unlocks */
  public playGameUnlock(): void {
    const notes = [587.33, 739.99, 880, 1174.66, 1479.98];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.26, idx * 0.07, idx % 2 === 0 ? 'triangle' : 'sine', 0.085);
    });
    this.vibrate([16, 25, 18, 25, 30]);
  }

  /** Sparkle chime that rises in pitch with the pupil's combo streak */
  public playSpellMatch(streak = 1): void {
    const base = 523.25 * Math.pow(1.06, Math.min(streak - 1, 8));
    this.playTone(base, 0.16, 0, 'sine', 0.09);
    this.playTone(base * 1.25, 0.18, 0.06, 'triangle', 0.08);
    this.playTone(base * 1.5, 0.24, 0.12, 'sine', 0.07);
    this.vibrate(15);
  }

  /** Gentle hint wand shimmer */
  public playHintShimmer(): void {
    this.playTone(659.25, 0.12, 0, 'sine', 0.06);
    this.playTone(880, 0.18, 0.07, 'sine', 0.06);
  }

  /** Soft non-punitive nudge on wrong try */
  public playGentleMiss(): void {
    this.playTone(260, 0.12, 0, 'triangle', 0.06);
    this.playTone(220, 0.16, 0.08, 'triangle', 0.05);
    this.vibrate([12, 30, 12]);
  }

  /** Magical victory arpeggio */
  public playVictoryFanfare(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.28, idx * 0.08, idx % 2 === 0 ? 'triangle' : 'sine', 0.085);
    });
    this.vibrate([18, 30, 24]);
  }

  /** Rising crystalline swell used during cinematic egg wobble/charge */
  public playFlip(): void {
    this.playTone(392, 0.14, 0, 'triangle', 0.075);
    this.playTone(523.25, 0.18, 0.08, 'sine', 0.08);
    this.playTone(698.46, 0.22, 0.16, 'sine', 0.085);
  }

  /** Crisp positive reward chime */
  public playSuccess(): void {
    this.playSpellMatch(2);
  }

  /** Gentle encouraging nudge on wrong answer */
  public playTryAgain(): void {
    this.playGentleMiss();
  }

  /** Grand AAA cinematic hatch reveal fanfare */
  public playFanfare(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.34, idx * 0.075, idx % 2 === 0 ? 'triangle' : 'sine', 0.095);
    });
    this.vibrate([20, 35, 30, 35, 40]);
  }
}

export const magicSoundFx = new MagicSoundEngine();
