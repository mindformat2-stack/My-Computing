/**
 * Pure Web Audio API Futuristic & Calm synthesizer + tablet haptics helper
 * powering BOTH platform-wide UI interactions AND all 6 Computing Arcade games.
 *
 * Audio Architecture (Calm Master Bus):
 *   Voice -> busInput -> [Dry (0.85)] + [Dual-Tap Filtered Shimmer Delay (0.18)]
 *         -> Warm Lowpass (6200 Hz) -> Soft DynamicsCompressor -> MasterGain -> Destination
 *
 * Harmonic Palette: D Lydian / Major 9 — serene, crystalline, luminous, zero harsh buzzes.
 * Supports persisted Enable/Disable Sound, Mute/Unmute, Master Volume (0-100%),
 * and Teacher "Silent Lab Mode" classroom override.
 */

const MUTE_STORAGE_KEY = 'mycomputing_audio_muted_v1';
const ENABLED_STORAGE_KEY = 'mycomputing_audio_enabled_v1';
const VOLUME_STORAGE_KEY = 'mycomputing_audio_volume_v1';

type AudioListener = () => void;

// D Lydian / Major 9 note constants (Hz)
const NOTE = {
  D4: 293.66,
  E4: 329.63,
  Fs4: 369.99,
  A4: 440.0,
  B4: 493.88,
  D5: 587.33,
  E5: 659.25,
  Fs5: 739.99,
  Gs5: 830.61,
  A5: 880.0,
  B5: 987.77,
  Cs6: 1108.73,
  D6: 1174.66,
  E6: 1318.51,
  Fs6: 1479.98,
  A6: 1760.0,
} as const;

const LYDIAN_SCALE = [
  NOTE.D5,
  NOTE.E5,
  NOTE.Fs5,
  NOTE.A5,
  NOTE.B5,
  NOTE.D6,
  NOTE.E6,
  NOTE.Fs6,
  NOTE.A6,
] as const;

function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 0.7;
  return Math.max(0, Math.min(1, Math.round(value * 100) / 100));
}

interface GlassBellOpts {
  overtoneRatio?: number;
  overtoneGain?: number;
  detuneCents?: number;
  filterStart?: number;
  filterEnd?: number;
  attackSec?: number;
}

interface HoloSwellOpts {
  q?: number;
  filterStart?: number;
  filterEnd?: number;
  filterType?: BiquadFilterType;
}

interface AudioBus {
  ctx: AudioContext;
  busInput: GainNode;
  masterGain: GainNode;
  noiseBuffer: AudioBuffer;
}

class MagicSoundEngine {
  private ctx: AudioContext | null = null;
  private bus: AudioBus | null = null;
  private enabled = true;
  private userMuted = false;
  private volume = 0.7;
  private teacherSilentLab = false;
  private listeners = new Set<AudioListener>();
  private narrationStoppers = new Set<() => void>();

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

  public registerNarrationStopper(stopper: () => void): () => void {
    this.narrationStoppers.add(stopper);
    return () => {
      this.narrationStoppers.delete(stopper);
    };
  }

  public stopAllNarration(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore speechSynthesis errors in restricted environments
      }
    }
    this.narrationStoppers.forEach((fn) => {
      try {
        fn();
      } catch {
        // Ignore stopper cleanup errors
      }
    });
  }

  private notify(): void {
    this.listeners.forEach((fn) => fn());
  }

  private syncMasterGain(): void {
    const muted = this.isMuted();
    if (muted) {
      this.stopAllNarration();
    }
    if (this.bus) {
      const target = muted ? 0 : this.volume;
      try {
        this.bus.masterGain.gain.setTargetAtTime(target, this.bus.ctx.currentTime, 0.02);
      } catch {
        this.bus.masterGain.gain.value = target;
      }
    }
    if (this.ctx) {
      try {
        if (muted && this.ctx.state === 'running') {
          this.ctx.suspend().catch(() => {});
        } else if (!muted && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
      } catch {
        // Ignore AudioContext state errors
      }
    }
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
    this.syncMasterGain();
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
    this.syncMasterGain();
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
    this.syncMasterGain();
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
    this.syncMasterGain();
    this.notify();
  }

  public toggleMuted(): boolean {
    const next = !this.userMuted;
    this.setMuted(next);
    return next;
  }

  /** Subtle tablet/mobile haptic pulse when supported, audible, and motion-safe */
  public vibrate(pattern: number | number[] = 12): void {
    if (this.isMuted()) return;
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore unsupported devices
      }
    }
  }

  private getBus(): AudioBus | null {
    if (this.isMuted() || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    try {
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }

    if (!this.bus || this.bus.ctx !== this.ctx) {
      const ctx = this.ctx;
      const busInput = ctx.createGain();
      busInput.gain.value = 1;

      const dryGain = ctx.createGain();
      dryGain.gain.value = 0.72;

      // Dual-tap Spatial Glass Shimmer delay
      const delayA = ctx.createDelay(0.5);
      delayA.delayTime.value = 0.115;
      const delayB = ctx.createDelay(0.5);
      delayB.delayTime.value = 0.175;
      const feedbackA = ctx.createGain();
      feedbackA.gain.value = 0.14;

      const wetFilter = ctx.createBiquadFilter();
      wetFilter.type = 'lowpass';
      wetFilter.frequency.value = 2400;
      wetFilter.Q.value = 0.7;

      const wetGain = ctx.createGain();
      wetGain.gain.value = 0.14;

      const warmLowpass = ctx.createBiquadFilter();
      warmLowpass.type = 'lowpass';
      warmLowpass.frequency.value = 5800;
      warmLowpass.Q.value = 0.65;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -18;
      compressor.knee.value = 20;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.16;

      const masterGain = ctx.createGain();
      masterGain.gain.value = this.isMuted() ? 0 : Math.min(0.75, this.volume);

      // Routing
      busInput.connect(dryGain);
      dryGain.connect(warmLowpass);

      busInput.connect(delayA);
      delayA.connect(feedbackA);
      feedbackA.connect(delayA);
      delayA.connect(wetFilter);

      busInput.connect(delayB);
      delayB.connect(wetFilter);

      wetFilter.connect(wetGain);
      wetGain.connect(warmLowpass);

      warmLowpass.connect(compressor);
      compressor.connect(masterGain);
      masterGain.connect(ctx.destination);

      // Cached 150ms velvet white-noise buffer for filtered air pulses
      const sampleRate = ctx.sampleRate || 44100;
      const len = Math.floor(sampleRate * 0.15);
      const noiseBuffer = ctx.createBuffer(1, len, sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        // Slightly smoothed noise feels softer & airier than raw static
        data[i] = (Math.random() * 2 - 1) * 0.65;
      }

      this.bus = { ctx, busInput, masterGain, noiseBuffer };
    }

    return this.bus;
    } catch {
      this.ctx = null;
      this.bus = null;
      return null;
    }
  }

  // ===== 4 FUTURISTIC & CALM SYNTHESIS PRIMITIVES =====

  /** 1. Crystalline glass bell: sine + harmonic overtone + softly detuned twin through warm lowpass sweep */
  private playGlassBell(
    freq: number,
    durationSec: number,
    startOffsetSec = 0,
    peakGain = 0.08,
    opts: GlassBellOpts = {}
  ): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, busInput } = bus;
    const {
      overtoneRatio = 2.0,
      overtoneGain = 0.14,
      detuneCents = 3.5,
      filterStart = 3200,
      filterEnd = 900,
      attackSec = 0.014,
    } = opts;

    const now = ctx.currentTime + startOffsetSec;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterStart, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(240, filterEnd), now + durationSec);
    filter.Q.value = 0.9;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0003, peakGain), now + attackSec);
    env.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    const oscMain = ctx.createOscillator();
    oscMain.type = 'sine';
    oscMain.frequency.setValueAtTime(freq, now);

    const oscTwin = ctx.createOscillator();
    oscTwin.type = 'sine';
    oscTwin.frequency.setValueAtTime(freq, now);
    oscTwin.detune.setValueAtTime(detuneCents, now);
    const twinGain = ctx.createGain();
    twinGain.gain.value = 0.35;

    const oscOver = ctx.createOscillator();
    oscOver.type = 'sine';
    oscOver.frequency.setValueAtTime(freq * overtoneRatio, now);
    const overGain = ctx.createGain();
    overGain.gain.value = overtoneGain;

    oscMain.connect(filter);
    oscTwin.connect(twinGain);
    twinGain.connect(filter);
    oscOver.connect(overGain);
    overGain.connect(filter);
    filter.connect(env);
    env.connect(busInput);

    oscMain.onended = () => {
      try {
        oscMain.disconnect();
        oscTwin.disconnect();
        twinGain.disconnect();
        oscOver.disconnect();
        overGain.disconnect();
        filter.disconnect();
        env.disconnect();
      } catch {
        // Ignore disconnect teardown errors
      }
    };

    oscMain.start(now);
    oscTwin.start(now);
    oscOver.start(now);
    const stopAt = now + durationSec + 0.04;
    oscMain.stop(stopAt);
    oscTwin.stop(stopAt);
    oscOver.stop(stopAt);
  }

  /** 2. Silky holographic pad glide through a resonant filter */
  private playHoloSwell(
    startFreq: number,
    endFreq: number,
    durationSec: number,
    startOffsetSec = 0,
    peakGain = 0.055,
    opts: HoloSwellOpts = {}
  ): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, busInput } = bus;
    const {
      q = 2.0,
      filterStart = 950,
      filterEnd = 2600,
      filterType = 'lowpass',
    } = opts;

    const now = ctx.currentTime + startOffsetSec;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(180, filterStart), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(200, filterEnd), now + durationSec);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0003, peakGain), now + durationSec * 0.28);
    env.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    const oscA = ctx.createOscillator();
    oscA.type = 'sine';
    oscA.frequency.setValueAtTime(startFreq, now);
    oscA.frequency.exponentialRampToValueAtTime(Math.max(60, endFreq), now + durationSec);

    const oscB = ctx.createOscillator();
    oscB.type = 'triangle';
    oscB.frequency.setValueAtTime(startFreq * 1.004, now);
    oscB.frequency.exponentialRampToValueAtTime(Math.max(60, endFreq * 1.004), now + durationSec);
    const bGain = ctx.createGain();
    bGain.gain.value = 0.42;

    oscA.connect(filter);
    oscB.connect(bGain);
    bGain.connect(filter);
    filter.connect(env);
    env.connect(busInput);

    oscA.onended = () => {
      try {
        oscA.disconnect();
        oscB.disconnect();
        bGain.disconnect();
        filter.disconnect();
        env.disconnect();
      } catch {
        // Ignore disconnect teardown errors
      }
    };

    oscA.start(now);
    oscB.start(now);
    const stopAt = now + durationSec + 0.04;
    oscA.stop(stopAt);
    oscB.stop(stopAt);
  }

  /** 3. Delicate breathy bandpass air pulse for futuristic glass-touch realism */
  private playAirPulse(
    durationSec: number,
    startOffsetSec = 0,
    centerFreq = 2400,
    q = 2.0,
    peakGain = 0.02
  ): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, busInput, noiseBuffer } = bus;

    const now = ctx.currentTime + startOffsetSec;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(centerFreq, now);
    filter.Q.value = q;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, peakGain), now + Math.min(0.008, durationSec * 0.35));
    env.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    src.connect(filter);
    filter.connect(env);
    env.connect(busInput);

    src.onended = () => {
      try {
        src.disconnect();
        filter.disconnect();
        env.disconnect();
      } catch {
        // Ignore disconnect teardown errors
      }
    };

    src.start(now);
    src.stop(now + durationSec + 0.02);
  }

  /** 4. Warm rounded sine sub-bloom replacing harsh buzzy waveforms */
  private playSoftSub(
    startFreq: number,
    endFreq: number,
    durationSec: number,
    startOffsetSec = 0,
    peakGain = 0.08
  ): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, busInput } = bus;

    const now = ctx.currentTime + startOffsetSec;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + durationSec);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0003, peakGain), now + 0.016);
    env.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + durationSec);

    osc.connect(filter);
    filter.connect(env);
    env.connect(busInput);

    osc.onended = () => {
      try {
        osc.disconnect();
        filter.disconnect();
        env.disconnect();
      } catch {
        // Ignore disconnect teardown errors
      }
    };

    osc.start(now);
    osc.stop(now + durationSec + 0.03);
  }

  // ===== PLATFORM UI INTERACTION CUES (D LYDIAN / MAJOR 9) =====

  /** Soft holographic glass-drop tap */
  public playButtonClick(): void {
    this.playAirPulse(0.018, 0, 2400, 2.2, 0.022);
    this.playGlassBell(NOTE.E5, 0.075, 0, 0.048, {
      overtoneRatio: 2.0,
      overtoneGain: 0.12,
      filterStart: 2800,
      filterEnd: 1100,
      attackSec: 0.008,
    });
  }

  /** Silky glass pane glide for switching tabs or spatial menu selections */
  public playTabSwitch(): void {
    this.playAirPulse(0.028, 0, 2100, 1.8, 0.018);
    this.playGlassBell(NOTE.D5, 0.09, 0, 0.045, { filterStart: 2600, filterEnd: 1000 });
    this.playGlassBell(NOTE.A5, 0.12, 0.036, 0.042, { overtoneRatio: 2.998, overtoneGain: 0.1 });
  }

  /** Futuristic silky upward glass shutter bloom when opening menus or sections */
  public playHoloExpand(): void {
    this.playAirPulse(0.032, 0, 2200, 1.6, 0.02);
    this.playHoloSwell(NOTE.A4, NOTE.E5, 0.14, 0, 0.042, { filterStart: 850, filterEnd: 2600, q: 1.9 });
    this.playGlassBell(NOTE.A5, 0.15, 0.045, 0.045, { overtoneRatio: 2.0, overtoneGain: 0.12 });
  }

  /** Calm downward glass hush when collapsing menus or sections */
  public playHoloCollapse(): void {
    this.playHoloSwell(NOTE.Fs5, NOTE.A4, 0.12, 0, 0.038, { filterStart: 2200, filterEnd: 750, q: 1.6 });
    this.playGlassBell(NOTE.D5, 0.09, 0.02, 0.032, { filterStart: 1900, filterEnd: 700 });
  }

  /** Crystalline ascending/descending toggle chime */
  public playToggle(on: boolean): void {
    if (on) {
      this.playGlassBell(NOTE.D5, 0.085, 0, 0.042);
      this.playGlassBell(NOTE.Fs5, 0.1, 0.035, 0.045);
      this.playGlassBell(NOTE.A5, 0.14, 0.07, 0.048, { overtoneRatio: 2.998, overtoneGain: 0.1 });
    } else {
      this.playHoloSwell(NOTE.A5, NOTE.E5, 0.095, 0, 0.036, { filterStart: 2100, filterEnd: 820 });
      this.playGlassBell(NOTE.E5, 0.09, 0.025, 0.03);
    }
  }

  /** Tranquil 4-note D Lydian ascension along the 3D lesson pathway */
  public playStepAdvance(): void {
    this.playGlassBell(NOTE.D5, 0.16, 0, 0.052);
    this.playGlassBell(NOTE.Fs5, 0.18, 0.055, 0.05);
    this.playGlassBell(NOTE.A5, 0.22, 0.11, 0.05);
    this.playGlassBell(NOTE.Cs6, 0.28, 0.165, 0.046, { overtoneRatio: 2.0, overtoneGain: 0.15 });
  }

  /** Warm crystalline fifth blooming into a D6 glass halo */
  public playSaveSuccess(): void {
    this.playGlassBell(NOTE.D5, 0.2, 0, 0.052);
    this.playGlassBell(NOTE.A5, 0.24, 0.05, 0.05);
    this.playGlassBell(NOTE.D6, 0.34, 0.1, 0.048, { overtoneRatio: 2.0, overtoneGain: 0.16 });
  }

  /** Calm, unmistakable damped low dual-pulse when anti-code-sharing pauses login */
  public playBlockedAlert(): void {
    this.playSoftSub(NOTE.D4, 220, 0.13, 0, 0.06);
    this.playSoftSub(220, 174.61, 0.18, 0.13, 0.055);
    this.vibrate([16, 26, 18]);
  }

  /** Luminous glass droplet chord for testing or adjusting master volume */
  public playVolumePreview(): void {
    this.playAirPulse(0.024, 0, 2600, 1.9, 0.016);
    this.playGlassBell(NOTE.A5, 0.24, 0, 0.062, { overtoneRatio: 2.0, overtoneGain: 0.16 });
    this.playGlassBell(NOTE.E6, 0.32, 0.045, 0.048, { overtoneRatio: 2.0, overtoneGain: 0.12 });
  }

  // ===== SHARED & ALL 6 COMPUTING ARCADE GAME CUES =====

  /** Soft holo-crystal touch for selecting a tile, switch, or port */
  public playTap(): void {
    this.playAirPulse(0.016, 0, 2700, 2.4, 0.018);
    this.playGlassBell(NOTE.Fs5, 0.085, 0, 0.052, { attackSec: 0.008 });
    this.vibrate(7);
  }

  /** Sleek futuristic photon pulse (ear-friendly resonant sweep, zero harsh buzz) */
  public playLaserZap(): void {
    this.playAirPulse(0.022, 0, 3000, 2.0, 0.026);
    this.playHoloSwell(1680, 420, 0.13, 0, 0.052, {
      filterType: 'lowpass',
      filterStart: 3800,
      filterEnd: 680,
      q: 2.3,
    });
    this.playGlassBell(NOTE.D6, 0.09, 0.01, 0.032, { filterStart: 3200, filterEnd: 950 });
    this.vibrate(9);
  }

  /** Calm cinematic gravity-wave bloom for EMP Pulse */
  public playEmpWave(): void {
    this.playSoftSub(145, 58, 0.44, 0, 0.095);
    this.playAirPulse(0.08, 0, 1900, 1.4, 0.024);
    this.playHoloSwell(NOTE.D4, NOTE.A5, 0.4, 0.02, 0.06, {
      filterType: 'bandpass',
      filterStart: 620,
      filterEnd: 2800,
      q: 2.1,
    });
    this.vibrate([18, 22, 26]);
  }

  /** Silky hyper-tube data whoosh when routing a packet correctly */
  public playPacketRoute(): void {
    this.playAirPulse(0.038, 0, 2500, 1.8, 0.022);
    this.playHoloSwell(NOTE.E5, NOTE.B5, 0.11, 0, 0.044, { filterStart: 1200, filterEnd: 3200, q: 1.8 });
    this.playGlassBell(NOTE.B5, 0.16, 0.04, 0.048, { overtoneRatio: 2.0, overtoneGain: 0.15 });
    this.vibrate(9);
  }

  /** Clean shield-purge sweep resolving into a serene D6 cleanse chime */
  public playMalwareZap(): void {
    this.playHoloSwell(840, 260, 0.1, 0, 0.045, { filterStart: 2400, filterEnd: 650, q: 2.2 });
    this.playSoftSub(180, 74, 0.11, 0, 0.045);
    this.playGlassBell(NOTE.D6, 0.22, 0.055, 0.052, { overtoneRatio: 2.998, overtoneGain: 0.12 });
    this.vibrate(12);
  }

  /** Ascending D-Lydian crystal shimmer that rises smoothly with any combo streak */
  public playComboRise(streak = 1): void {
    const idx = Math.min(Math.max(Math.round(streak) - 1, 0), LYDIAN_SCALE.length - 2);
    const root = LYDIAN_SCALE[idx];
    const next = LYDIAN_SCALE[idx + 1];
    this.playGlassBell(root, 0.18, 0, 0.06);
    this.playGlassBell(next, 0.24, 0.055, 0.058, { overtoneRatio: 2.0, overtoneGain: 0.16 });
  }

  /** Warm forcefield ripple (rounded sub-thump + soft damped harmonic shimmer) */
  public playShieldHit(): void {
    this.playSoftSub(160, 72, 0.2, 0, 0.075);
    this.playHoloSwell(310, 140, 0.18, 0.01, 0.036, { filterStart: 1200, filterEnd: 380, q: 1.5 });
    this.vibrate([16, 24, 16]);
  }

  /** Serene ascending chord bloom on wave completion */
  public playWaveClear(): void {
    [NOTE.D5, NOTE.Fs5, NOTE.A5, NOTE.Cs6, NOTE.D6].forEach((n, idx) => {
      this.playGlassBell(n, 0.34, idx * 0.065, 0.058, { overtoneRatio: 2.0, overtoneGain: 0.16 });
    });
    this.vibrate([14, 22, 20]);
  }

  /** Ethereal crystalline unlock fanfare when a new arcade game opens */
  public playGameUnlock(): void {
    this.playAirPulse(0.05, 0, 2600, 1.5, 0.02);
    this.playHoloSwell(NOTE.D4, NOTE.D5, 0.28, 0, 0.04, { filterStart: 600, filterEnd: 2400 });
    [NOTE.D5, NOTE.Fs5, NOTE.A5, NOTE.B5, NOTE.D6, NOTE.Fs6].forEach((n, idx) => {
      this.playGlassBell(n, 0.38, idx * 0.07, 0.062, { overtoneRatio: 2.0, overtoneGain: 0.18 });
    });
    this.vibrate([14, 22, 16, 22, 24]);
  }

  /** Luminous D-Lydian triad sparkle rising with pupil mastery streak */
  public playSpellMatch(streak = 1): void {
    const idx = Math.min(Math.max(Math.round(streak) - 1, 0), LYDIAN_SCALE.length - 3);
    this.playGlassBell(LYDIAN_SCALE[idx], 0.18, 0, 0.062);
    this.playGlassBell(LYDIAN_SCALE[idx + 1], 0.22, 0.055, 0.058);
    this.playGlassBell(LYDIAN_SCALE[idx + 2], 0.28, 0.11, 0.054, { overtoneRatio: 2.998, overtoneGain: 0.12 });
    this.vibrate(12);
  }

  /** Gentle hint glass shimmer */
  public playHintShimmer(): void {
    this.playAirPulse(0.03, 0, 2800, 1.8, 0.014);
    this.playGlassBell(NOTE.A5, 0.2, 0, 0.048);
    this.playGlassBell(NOTE.D6, 0.28, 0.065, 0.046);
  }

  /** Soft non-punitive encouraging hush on wrong try */
  public playGentleMiss(): void {
    this.playHoloSwell(NOTE.E4, NOTE.D4, 0.16, 0, 0.042, { filterStart: 1200, filterEnd: 460, q: 1.2 });
    this.playSoftSub(NOTE.D4, 220, 0.14, 0.03, 0.036);
    this.vibrate([10, 24, 10]);
  }

  /** Tranquil futuristic victory cascade */
  public playVictoryFanfare(): void {
    this.playHoloSwell(NOTE.D4, NOTE.A4, 0.36, 0, 0.045, { filterStart: 500, filterEnd: 2200 });
    [NOTE.D5, NOTE.Fs5, NOTE.A5, NOTE.D6, NOTE.E6].forEach((n, idx) => {
      this.playGlassBell(n, 0.38, idx * 0.08, 0.062, { overtoneRatio: 2.0, overtoneGain: 0.17 });
    });
    this.vibrate([16, 26, 20]);
  }

  /** Rising crystalline swell used during milestone reveal/charge */
  public playFlip(): void {
    this.playHoloSwell(NOTE.D4, NOTE.D5, 0.24, 0, 0.052, { filterStart: 700, filterEnd: 2900, q: 2.0 });
    this.playGlassBell(NOTE.A5, 0.24, 0.09, 0.054);
    this.playGlassBell(NOTE.D6, 0.3, 0.16, 0.052);
  }

  /** Crisp calm positive reward chime */
  public playSuccess(): void {
    this.playSpellMatch(2);
  }

  /** Gentle encouraging nudge on wrong answer */
  public playTryAgain(): void {
    this.playGentleMiss();
  }

  /** Grand calm futuristic reveal fanfare */
  public playFanfare(): void {
    this.playAirPulse(0.06, 0, 2400, 1.5, 0.02);
    this.playSoftSub(146.83, 146.83, 0.55, 0, 0.055);
    [NOTE.D5, NOTE.Fs5, NOTE.A5, NOTE.Cs6, NOTE.E6, NOTE.A6].forEach((n, idx) => {
      this.playGlassBell(n, 0.44, idx * 0.075, 0.064, { overtoneRatio: 2.0, overtoneGain: 0.16 });
    });
    this.vibrate([18, 28, 24, 28, 32]);
  }

  /** Theme-matched tactile audio cues for the 3D Simulator Signal Flow switcher */
  public playSignalFlowSfx(
    style:
      | 'auto'
      | 'satellite'
      | 'pneumatic'
      | 'binary'
      | 'underground'
      | 'pcb'
      | 'wireless'
      | 'arc'
  ): void {
    switch (style) {
      case 'satellite':
        // High crisp orbital ping & gentle echo response
        this.playGlassBell(NOTE.E6, 0.18, 0, 0.048, { overtoneRatio: 2.0, overtoneGain: 0.22 });
        this.playGlassBell(NOTE.A6, 0.22, 0.09, 0.042, { overtoneRatio: 1.5, overtoneGain: 0.14 });
        this.vibrate(10);
        break;
      case 'pneumatic':
        // Smooth air-tube courier whoosh + soft arrival pop
        this.playAirPulse(0.18, 0, 1300, 1.4, 0.045);
        this.playGlassBell(NOTE.A5, 0.14, 0.12, 0.042);
        this.vibrate(12);
        break;
      case 'binary':
        // Crisp 0 / 1 / 0 / 1 crystalline digital blips
        this.playGlassBell(NOTE.D5, 0.07, 0, 0.042);
        this.playGlassBell(NOTE.A5, 0.07, 0.055, 0.044);
        this.playGlassBell(NOTE.D5, 0.07, 0.11, 0.04);
        this.playGlassBell(NOTE.D6, 0.1, 0.165, 0.048);
        this.vibrate(8);
        break;
      case 'underground':
        // Warm deep fibre-optic sub pulse rising smoothly
        this.playSoftSub(146.83, 220, 0.24, 0, 0.075);
        this.playHoloSwell(NOTE.D4, NOTE.Fs4, 0.22, 0.02, 0.036, {
          filterStart: 420,
          filterEnd: 1150,
          q: 1.8,
        });
        this.vibrate(14);
        break;
      case 'pcb':
        // Precision motherboard trace click-chime
        this.playAirPulse(0.025, 0, 3200, 2.2, 0.022);
        this.playGlassBell(NOTE.Fs5, 0.12, 0.015, 0.048, { overtoneRatio: 3.0, overtoneGain: 0.1 });
        this.playGlassBell(NOTE.Cs6, 0.15, 0.06, 0.042);
        this.vibrate(8);
        break;
      case 'wireless':
        // Harmonic concentric sonar ripple
        this.playHoloSwell(NOTE.A4, NOTE.E5, 0.22, 0, 0.038, {
          filterStart: 900,
          filterEnd: 2400,
          q: 2.2,
        });
        this.playGlassBell(NOTE.B5, 0.2, 0.05, 0.038);
        this.playGlassBell(NOTE.E6, 0.24, 0.11, 0.032);
        this.vibrate(10);
        break;
      case 'arc':
        // Bright energetic plasma-arc shimmer chord
        this.playHoloSwell(NOTE.Fs4, NOTE.D5, 0.18, 0, 0.044, {
          filterStart: 1000,
          filterEnd: 3400,
          q: 1.6,
        });
        this.playGlassBell(NOTE.A5, 0.16, 0.04, 0.048, { overtoneRatio: 2.5, overtoneGain: 0.15 });
        this.vibrate(12);
        break;
      case 'auto':
      default:
        this.playHintShimmer();
        break;
    }
  }

  /** Joyful rising sparkle chime when a roaming companion celebrates with a pupil */
  public playCompanionCheer(): void {
    this.playAirPulse(0.04, 0, 2800, 1.6, 0.018);
    [NOTE.D5, NOTE.Fs5, NOTE.A5, NOTE.D6].forEach((n, idx) => {
      this.playGlassBell(n, 0.24, idx * 0.055, 0.056, { overtoneRatio: 2.0, overtoneGain: 0.18 });
    });
    this.vibrate([12, 18, 16]);
  }

  /** Rising fibre-optic packet-send pulse for the Packet Routing & Wi-Fi Simulator */
  public playPacketPulse(packetIndex = 0): void {
    const note = LYDIAN_SCALE[Math.abs(packetIndex) % LYDIAN_SCALE.length];
    this.playAirPulse(0.03, 0, 2400, 1.8, 0.014);
    this.playGlassBell(note, 0.16, 0.01, 0.044, { overtoneRatio: 2.0, overtoneGain: 0.12 });
    this.vibrate(8);
  }

  /** Crisp rhythmic step tick for the Code & Variable Trace Lab */
  public playLoopTick(stepIndex = 0): void {
    const note = stepIndex % 4 === 0 ? NOTE.A5 : NOTE.Fs5;
    this.playGlassBell(note, 0.09, 0, 0.038, { overtoneRatio: 2.5, overtoneGain: 0.08 });
    this.vibrate(6);
  }

  /** Reassuring hexagonal shield deflection chime for the Phishing & Privacy Detective */
  public playShieldDeflect(): void {
    this.playHoloSwell(NOTE.D5, NOTE.A5, 0.22, 0, 0.04, {
      filterStart: 900,
      filterEnd: 2600,
      q: 1.8,
    });
    this.playGlassBell(NOTE.D6, 0.24, 0.05, 0.046, { overtoneRatio: 2.0, overtoneGain: 0.15 });
    this.vibrate([10, 14]);
  }

  /** Tactile pixel snap chime for the Bitmap Pixel & RGB Colour Mixer */
  public playPixelSnap(channelBias = 0): void {
    const idx = Math.max(0, Math.min(LYDIAN_SCALE.length - 1, Math.round(channelBias)));
    this.playGlassBell(LYDIAN_SCALE[idx], 0.1, 0, 0.036, { overtoneRatio: 1.5, overtoneGain: 0.1 });
    this.vibrate(5);
  }

  /** Gentle telemetry pulse for the Smart Classroom Sensor & Branching Database Simulator */
  public playSensorChime(optimal = true): void {
    if (optimal) {
      this.playGlassBell(NOTE.Fs5, 0.16, 0, 0.04);
      this.playGlassBell(NOTE.A5, 0.2, 0.06, 0.044);
    } else {
      this.playGlassBell(NOTE.E5, 0.14, 0, 0.038);
      this.playGlassBell(NOTE.D5, 0.18, 0.06, 0.036);
    }
    this.vibrate(7);
  }

  // ===== CALM-FUTURISTIC ARCADE SYNTH CUES =====

  /** Ascending crystalline harmonic chime pitching up cleanly with combo streak (1..5+) */
  public playArcadeCombo(streak = 1): void {
    const safeStreak = Number.isFinite(streak) ? Math.max(1, Math.round(streak)) : 1;
    const idx = Math.min(safeStreak - 1, LYDIAN_SCALE.length - 3);
    this.playAirPulse(0.02, 0, 2600 + idx * 140, 2.0, 0.016);
    this.playGlassBell(LYDIAN_SCALE[idx], 0.16, 0, 0.056, {
      overtoneRatio: 2.0,
      overtoneGain: 0.16,
      attackSec: 0.01,
    });
    this.playGlassBell(LYDIAN_SCALE[idx + 1], 0.2, 0.045, 0.054, {
      overtoneRatio: 2.0,
      overtoneGain: 0.18,
    });
    if (safeStreak >= 3) {
      this.playGlassBell(LYDIAN_SCALE[idx + 2], 0.26, 0.09, 0.048, {
        overtoneRatio: 2.998,
        overtoneGain: 0.12,
      });
    }
    this.vibrate(safeStreak >= 3 ? [8, 14, 10] : 9);
  }

  /** Warm futuristic shimmer chord for power-ups, shields, and bonus unlocks */
  public playArcadePowerUp(): void {
    this.playAirPulse(0.045, 0, 2400, 1.6, 0.02);
    this.playHoloSwell(NOTE.D4, NOTE.A4, 0.28, 0, 0.048, {
      filterStart: 700,
      filterEnd: 2800,
      q: 1.9,
    });
    [NOTE.D5, NOTE.Fs5, NOTE.A5, NOTE.E6].forEach((n, idx) => {
      this.playGlassBell(n, 0.34, idx * 0.045, 0.054, {
        overtoneRatio: 2.0,
        overtoneGain: 0.18,
        detuneCents: 4.5,
      });
    });
    this.vibrate([10, 16, 14]);
  }

  /** Soft tactile bass thump (non-jarring for classroom labs) */
  public playArcadeImpact(): void {
    this.playSoftSub(135, 56, 0.16, 0, 0.085);
    this.playAirPulse(0.024, 0, 950, 1.4, 0.018);
    this.vibrate(14);
  }

  /** Uplifting 4-note Royal-grade victory arpeggio */
  public playArcadeVictory(): void {
    this.playAirPulse(0.04, 0, 2600, 1.6, 0.018);
    this.playHoloSwell(NOTE.D4, NOTE.D5, 0.32, 0, 0.042, {
      filterStart: 600,
      filterEnd: 2600,
      q: 1.7,
    });
    [NOTE.D5, NOTE.Fs5, NOTE.A5, NOTE.D6].forEach((n, idx) => {
      this.playGlassBell(n, idx === 3 ? 0.48 : 0.28, idx * 0.08, 0.06, {
        overtoneRatio: 2.0,
        overtoneGain: 0.18,
      });
    });
    this.vibrate([14, 22, 16, 22, 24]);
  }

  /** Subtle soft countdown pulse */
  public playArcadeTick(): void {
    this.playGlassBell(NOTE.A5, 0.065, 0, 0.032, {
      overtoneRatio: 2.0,
      overtoneGain: 0.08,
      filterStart: 2200,
      filterEnd: 900,
      attackSec: 0.006,
    });
    this.vibrate(5);
  }
}

export const magicSoundFx = new MagicSoundEngine();
