/**
 * Pure Web Audio API sound effects synthesizer for magical word games
 * and interactive lesson milestones. Zero external audio assets needed.
 */

class MagicSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(val: boolean): void {
    this.muted = val;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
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
    peakGain = 0.09
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + startOffsetSec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  /** Soft crystal tap for selecting a rune or letter tile */
  public playTap(): void {
    this.playTone(587.33, 0.08, 0, 'triangle', 0.06);
  }

  /** Sparkle chime that rises in pitch with the pupil's combo streak */
  public playSpellMatch(streak = 1): void {
    const base = 523.25 * Math.pow(1.06, Math.min(streak - 1, 8));
    this.playTone(base, 0.16, 0, 'sine', 0.09);
    this.playTone(base * 1.25, 0.18, 0.06, 'triangle', 0.08);
    this.playTone(base * 1.5, 0.24, 0.12, 'sine', 0.07);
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
  }

  /** Magical victory arpeggio */
  public playVictoryFanfare(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.28, idx * 0.08, idx % 2 === 0 ? 'triangle' : 'sine', 0.085);
    });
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
  }
}

export const magicSoundFx = new MagicSoundEngine();
