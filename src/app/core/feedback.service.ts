import { Injectable, inject } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

import { SettingsService } from './settings.service';

type AudioContextCtor = new () => AudioContext;

/** How long each cue lasts. `select` stays under `complete`. */
const COMPLETE_CUE_MS = 140;
const SELECT_CUE_MS = 80;

/**
 * Small, dependency-free feedback cues: a synthesised tick and a light haptic.
 * Both are optional per the user's settings and never block the UI.
 */
@Injectable({ providedIn: 'root' })
export class FeedbackService {
  private readonly settings = inject(SettingsService);
  private audioContext: AudioContext | null = null;

  /** Completing a task: slightly fuller two-step tick. */
  async complete(): Promise<void> {
    await Promise.all([this.playTick(COMPLETE_CUE_MS, 880, 1174.66), this.haptic(12)]);
  }

  /** Selecting or opening something: shorter and quieter. */
  async select(): Promise<void> {
    await Promise.all([this.playTick(SELECT_CUE_MS, 1046.5, 1046.5), this.haptic(6)]);
  }

  /** A positive confirmation, for example after saving a place. */
  async success(): Promise<void> {
    await Promise.all([this.playTick(COMPLETE_CUE_MS, 659.25, 987.77), this.haptic(10)]);
  }

  /** Play the cue without a haptic, used by the settings screen preview. */
  async preview(): Promise<void> {
    await this.playTick(COMPLETE_CUE_MS, 880, 1174.66);
  }

  private async haptic(durationMs: number): Promise<void> {
    if (!this.settings.settings().hapticsEnabled) {
      return;
    }
    try {
      if (Capacitor.isNativePlatform()) {
        await Haptics.impact({ style: ImpactStyle.Light });
        return;
      }
      navigator.vibrate?.(durationMs);
    } catch {
      // Haptics are best effort and never break an interaction.
    }
  }

  /**
   * A two-step soft tick built with Web Audio; no asset is loaded. The context
   * is created lazily and resumed on demand because browsers start it
   * suspended until a user gesture.
   */
  private async playTick(durationMs: number, startHz: number, endHz: number): Promise<void> {
    if (!this.settings.settings().soundEnabled) {
      return;
    }
    try {
      const context = this.getContext();
      if (!context) {
        return;
      }
      if (context.state === 'suspended') {
        await context.resume();
      }
      const now = context.currentTime;
      const seconds = durationMs / 1000;

      const oscillator = context.createOscillator();
      oscillator.type = 'triangle';
      oscillator.frequency.setValueAtTime(startHz, now);
      oscillator.frequency.exponentialRampToValueAtTime(endHz, now + seconds * 0.45);

      const gain = context.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.06, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);

      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(now);
      oscillator.stop(now + seconds);
      oscillator.onended = () => {
        try {
          gain.disconnect();
          oscillator.disconnect();
        } catch {
          // Already torn down.
        }
      };
    } catch {
      // Audio is a nicety; ignore blocked or unsupported contexts.
    }
  }

  private getContext(): AudioContext | null {
    if (this.audioContext) {
      return this.audioContext;
    }
    const w = window as unknown as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor };
    const Ctor = w.AudioContext ?? w.webkitAudioContext;
    if (!Ctor) {
      return null;
    }
    try {
      this.audioContext = new Ctor();
    } catch {
      return null;
    }
    return this.audioContext;
  }
}
