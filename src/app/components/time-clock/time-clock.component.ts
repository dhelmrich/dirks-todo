import { Component, computed, effect, model, signal } from '@angular/core';

const CENTER = 120;
const HOUR_LENGTH = 54;
const MINUTE_LENGTH = 78;
/** Taps inside this radius set the hour hand; outside it, the minute hand. */
const HOUR_TAP_LIMIT = (HOUR_LENGTH + MINUTE_LENGTH) / 2;
const FACE_RADIUS = 112;

/**
 * Analogue clock face used to pick a time.
 *
 * Both hands are set by tapping: the inner ring sets the hour, the outer ring
 * sets the minute. The hand jumps straight to the tapped angle, which avoids
 * the momentum and accidental changes of a drag gesture. The 24h value stays
 * in sync through two-way binding.
 */
@Component({
  selector: 'app-time-clock',
  template: `
    <div class="clock">
      <svg viewBox="0 0 240 240" role="img" aria-label="Analogue clock" (pointerdown)="pick($event)">
        <circle class="face" cx="120" cy="120" r="116" />

        <circle class="ring hour-ring" cx="120" cy="120" [attr.r]="hourLength" />
        <circle class="ring minute-ring" cx="120" cy="120" [attr.r]="minuteLength" />

        @for (tick of ticks; track tick.index) {
          <line
            class="tick"
            [class.major]="tick.major"
            [attr.x1]="tick.x1"
            [attr.y1]="tick.y1"
            [attr.x2]="tick.x2"
            [attr.y2]="tick.y2"
          />
        }
        @for (label of labels; track label.hour) {
          <text class="label" [attr.x]="label.x" [attr.y]="label.y">{{ label.hour }}</text>
        }

        <line class="hand hour-hand" x1="120" y1="120" [attr.x2]="hourX()" [attr.y2]="hourY()" />
        <line class="hand minute-hand" x1="120" y1="120" [attr.x2]="minuteX()" [attr.y2]="minuteY()" />

        <circle class="tip hour-tip" [attr.cx]="hourX()" [attr.cy]="hourY()" r="5" />
        <circle class="tip minute-tip" [attr.cx]="minuteX()" [attr.cy]="minuteY()" r="5" />
        <circle class="pin" cx="120" cy="120" r="7" />
      </svg>

      <div class="digital" aria-live="polite">
        <span>{{ display() }}</span>
        <div class="period">
          <button type="button" [class.active]="hour() < 12" (click)="setPeriod(false)">AM</button>
          <button type="button" [class.active]="hour() >= 12" (click)="setPeriod(true)">PM</button>
        </div>
      </div>

      <p class="hint">Tap the inner ring for hours · outer ring for minutes</p>
    </div>
  `,
  styles: [
    `
      .clock {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
      }
      svg {
        width: min(72vw, 280px);
        height: min(72vw, 280px);
        touch-action: none;
        user-select: none;
        cursor: pointer;
      }
      .face {
        fill: var(--app-surface-2, #1f232b);
        stroke: var(--app-line-hair);
        stroke-width: 2;
      }
      .ring {
        fill: none;
        stroke-width: 1.5;
        stroke-dasharray: 2 6;
        pointer-events: none;
      }
      .hour-ring {
        stroke: var(--app-clock-ring);
      }
      .minute-ring {
        stroke: rgba(95, 211, 168, 0.45);
      }
      .tick {
        stroke: var(--app-clock-tick);
        stroke-width: 2;
        stroke-linecap: round;
      }
      .tick.major {
        stroke: var(--app-clock-tick-major);
        stroke-width: 3;
      }
      .label {
        fill: var(--app-muted, #8a94a3);
        font-size: 13px;
        text-anchor: middle;
        dominant-baseline: central;
        font-family: inherit;
      }
      .hand {
        stroke-linecap: round;
      }
      .hour-hand {
        stroke: var(--app-text, #eef1f5);
        stroke-width: 6;
      }
      .minute-hand {
        stroke: var(--app-accent, #5fd3a8);
        stroke-width: 4;
      }
      .tip {
        pointer-events: none;
      }
      .hour-tip {
        fill: var(--app-text, #eef1f5);
      }
      .minute-tip {
        fill: var(--app-accent, #5fd3a8);
      }
      .pin {
        fill: var(--app-accent, #5fd3a8);
        stroke: var(--app-surface-2, #1f232b);
        stroke-width: 3;
        pointer-events: none;
      }
      .digital {
        display: flex;
        align-items: center;
        gap: 12px;
        color: var(--app-text, #eef1f5);
        font-size: 24px;
        font-variant-numeric: tabular-nums;
        font-weight: 600;
      }
      .period {
        display: flex;
        border: 1px solid var(--app-line-strong);
        border-radius: 999px;
        overflow: hidden;
      }
      .period button {
        border: 0;
        background: transparent;
        color: var(--app-muted, #8a94a3);
        font: inherit;
        font-size: 12px;
        padding: 4px 8px;
      }
      .period button.active {
        background: var(--app-accent, #5fd3a8);
        color: var(--app-on-accent-ink);
      }
      .hint {
        margin: 0;
        color: var(--app-muted, #8a94a3);
        font-size: 11px;
        text-align: center;
      }
    `,
  ],
})
export class TimeClockComponent {
  readonly hourLength = HOUR_LENGTH;
  readonly minuteLength = MINUTE_LENGTH;

  /** 24h time, HH:mm. */
  readonly value = model('09:00');

  readonly hour = signal(9);
  readonly minute = signal(0);

  readonly ticks = Array.from({ length: 60 }, (_, index) => {
    const major = index % 5 === 0;
    const angle = (index * Math.PI) / 30;
    const outer = 108;
    const inner = major ? 99 : 103;
    return {
      index,
      major,
      x1: CENTER + Math.sin(angle) * inner,
      y1: CENTER - Math.cos(angle) * inner,
      x2: CENTER + Math.sin(angle) * outer,
      y2: CENTER - Math.cos(angle) * outer,
    };
  });

  readonly labels = Array.from({ length: 12 }, (_, index) => {
    const hour = index === 0 ? 12 : index;
    const angle = (index * Math.PI) / 6;
    return {
      hour,
      x: CENTER + Math.sin(angle) * 82,
      y: CENTER - Math.cos(angle) * 82,
    };
  });

  readonly display = computed(() => `${`${this.hour()}`.padStart(2, '0')}:${`${this.minute()}`.padStart(2, '0')}`);

  private readonly hourAngle = computed(() => (this.hour() % 12) * 30 + this.minute() * 0.5);
  private readonly minuteAngle = computed(() => this.minute() * 6);

  readonly hourX = computed(() => CENTER + Math.sin((this.hourAngle() * Math.PI) / 180) * HOUR_LENGTH);
  readonly hourY = computed(() => CENTER - Math.cos((this.hourAngle() * Math.PI) / 180) * HOUR_LENGTH);
  readonly minuteX = computed(() => CENTER + Math.sin((this.minuteAngle() * Math.PI) / 180) * MINUTE_LENGTH);
  readonly minuteY = computed(() => CENTER - Math.cos((this.minuteAngle() * Math.PI) / 180) * MINUTE_LENGTH);

  constructor() {
    this.readValue(this.value());
    effect(() => {
      const next = this.value();
      if (next !== this.display() && /^\d{2}:\d{2}$/.test(next)) {
        this.readValue(next);
      }
    });
  }

  /**
   * A tap chooses the hand by distance from the centre, then snaps that hand to
   * the tapped angle. No pointer movement is tracked, so the value only
   * changes on a deliberate tap.
   */
  pick(event: PointerEvent): void {
    event.preventDefault();
    const svg = event.currentTarget as SVGSVGElement | null;
    if (!svg) {
      return;
    }
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      return;
    }
    const scale = 240 / Math.min(rect.width, rect.height);
    const x = (event.clientX - rect.left) * scale;
    const y = (event.clientY - rect.top) * scale;
    const dx = x - CENTER;
    const dy = y - CENTER;
    const distance = Math.hypot(dx, dy);

    // Ignore the very centre and anything outside the face.
    if (distance < 16 || distance > FACE_RADIUS) {
      return;
    }

    let angle = (Math.atan2(dx, -dy) * 180) / Math.PI;
    if (angle < 0) {
      angle += 360;
    }

    if (distance <= HOUR_TAP_LIMIT) {
      const hour12 = Math.round(angle / 30) % 12 || 12;
      const wasPm = this.hour() >= 12;
      const hour = wasPm ? (hour12 === 12 ? 12 : hour12 + 12) : hour12 === 12 ? 0 : hour12;
      this.update(hour, this.minute());
      return;
    }

    this.update(this.hour(), Math.round(angle / 6) % 60);
  }

  setPeriod(pm: boolean): void {
    const current = this.hour();
    let hour = current % 12;
    if (pm) {
      hour += 12;
    }
    this.update(hour, this.minute());
  }

  private readValue(value: string): void {
    const [hours, minutes] = value.split(':').map(Number);
    if (Number.isFinite(hours) && Number.isFinite(minutes)) {
      this.hour.set(Math.min(23, Math.max(0, hours)));
      this.minute.set(Math.min(59, Math.max(0, minutes)));
    }
  }

  private update(hour: number, minute: number): void {
    this.hour.set((hour + 24) % 24);
    this.minute.set((minute + 60) % 60);
    this.value.set(this.display());
  }
}
