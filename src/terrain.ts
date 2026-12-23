import { LowBarrier, PlayMode, RocketPad, SpringPad, TribeThrower } from './types';

export interface GapZone {
  startX: number;
  endX: number;
  isCliffDrop: boolean;
}

export interface ZoneRange {
  startX: number;
  endX: number;
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

export class Terrain {
  private cliffZones: GapZone[] = [];
  private smallGaps: GapZone[] = [];
  private waterZones: ZoneRange[] = [];
  private bullZones: ZoneRange[] = [];
  public springPads: SpringPad[] = [];
  public lowBarriers: LowBarrier[] = [];
  public rocketPads: RocketPad[] = [];
  public tribeThrowers: TribeThrower[] = [];

  public playMode: PlayMode = 'endless';
  public stageId = 1;
  public finishX: number | null = null;
  public hasMrsLine = false;

  private readonly cycleLen = 5800;
  private readonly cliffWidth = 900;

  constructor(playMode: PlayMode = 'endless', stageId = 1) {
    this.configure(playMode, stageId);
  }

  public configure(playMode: PlayMode, stageId = 1): void {
    this.playMode = playMode;
    this.stageId = stageId;
    this.cliffZones = [];
    this.smallGaps = [];
    this.waterZones = [];
    this.bullZones = [];
    this.springPads = [];
    this.lowBarriers = [];
    this.rocketPads = [];
    this.tribeThrowers = [];
    this.finishX = null;
    this.hasMrsLine = false;

    if (playMode === 'story') {
      this.setupStoryStage(stageId);
    } else {
      this.precomputeEndless(25);
    }
  }

  private setupStoryStage(stageId: number): void {
    if (stageId === 1) {
      // Stage 1: Low Barrier (hold Morph to flatten!) -> Gap -> Bull Chase + Spring -> Parachute Cliff Drop -> Finish
      this.lowBarriers.push({ x: 640, y: 0, width: 70 });
      this.smallGaps.push({ startX: 980, endX: 1175, isCliffDrop: false });
      this.bullZones.push({ startX: 1380, endX: 2550 });
      this.springPads.push({ x: 2050, y: 0, compress: 0 });
      this.cliffZones.push({ startX: 2850, endX: 3750, isCliffDrop: true });
      this.finishX = 4350;
    } else if (stageId === 2) {
      // Stage 2: Shark Sea (Boat) -> Firm shore exit -> Rocket Launch Pad (Bottom-to-Top climb!) -> Finish!
      this.waterZones.push({ startX: 1000, endX: 2550 });
      this.rocketPads.push({ x: 3050, y: 0, used: false });
      this.finishX = 3950;
    } else {
      // Stage 3: Pure Tribe Spear Gauntlet (use Morph flat/ball or Springs!) -> Mrs. Line Finale!
      this.lowBarriers.push({ x: 760, y: 0, width: 70 });
      this.springPads.push(
        { x: 1120, y: 0, compress: 0 },
        { x: 2050, y: 0, compress: 0 },
        { x: 2980, y: 0, compress: 0 }
      );
      this.tribeThrowers.push(
        { x: 1520, y: 0, cooldown: 0.7 },
        { x: 2450, y: 0, cooldown: 0.9 },
        { x: 3380, y: 0, cooldown: 0.5 }
      );
      this.finishX = 4150;
      this.hasMrsLine = true;
    }

    this.refreshObjectHeights();
  }

  private precomputeEndless(count: number): void {
    this.cliffZones = [];
    this.smallGaps = [];
    this.waterZones = [];
    this.bullZones = [];
    this.springPads = [];
    this.lowBarriers = [];
    this.rocketPads = [];
    this.tribeThrowers = [];

    for (let i = 0; i < count; i++) {
      const base = i * this.cycleLen;

      this.lowBarriers.push({ x: base + 680, y: 0, width: 70 });

      const gapStart = base + 1060;
      this.smallGaps.push({
        startX: gapStart,
        endX: gapStart + 185,
        isCliffDrop: false,
      });

      this.waterZones.push({
        startX: base + 1750,
        endX: base + 2900,
      });

      // Safe distance past shoreline exit (2900 + 200)
      this.springPads.push(
        { x: base + 3280, y: 0, compress: 0 },
        { x: base + 4120, y: 0, compress: 0 }
      );

      this.bullZones.push({
        startX: base + 3450,
        endX: base + 4480,
      });

      this.tribeThrowers.push({ x: base + 4850, y: 0, cooldown: 0.7 });

      // Alternate Rocket Climb and Parachute Cliff every cycle!
      if (i % 2 === 1) {
        this.rocketPads.push({ x: base + 5350, y: 0, used: false });
      } else {
        const cliffStart = (i + 1) * this.cycleLen;
        this.cliffZones.push({
          startX: cliffStart,
          endX: cliffStart + this.cliffWidth,
          isCliffDrop: true,
        });
      }
    }

    this.refreshObjectHeights();
  }

  private refreshObjectHeights(): void {
    for (const pad of this.springPads) {
      pad.y = this.getHeightAt(pad.x, 0);
    }
    for (const b of this.lowBarriers) {
      b.y = this.getHeightAt(b.x, 0);
    }
    for (const r of this.rocketPads) {
      r.y = this.getHeightAt(r.x, 0);
    }
    for (const t of this.tribeThrowers) {
      t.y = this.getHeightAt(t.x, 0);
    }
  }

  public ensureGeneratedUpTo(x: number): void {
    if (this.playMode === 'story') return;
    const needed = Math.ceil(x / this.cycleLen) + 5;
    if (needed > this.smallGaps.length) {
      this.precomputeEndless(needed);
    }
  }

  public getGapAt(x: number): GapZone | null {
    for (const g of this.cliffZones) {
      if (x >= g.startX && x <= g.endX) return g;
    }
    for (const g of this.smallGaps) {
      if (x >= g.startX && x <= g.endX) return g;
    }
    return null;
  }

  public isWaterAt(x: number): boolean {
    for (const w of this.waterZones) {
      if (x >= w.startX && x <= w.endX) return true;
    }
    return false;
  }

  public getBullZoneAt(x: number): ZoneRange | null {
    for (const b of this.bullZones) {
      if (x >= b.startX && x <= b.endX) return b;
    }
    return null;
  }

  public getNextCliffAfter(x: number): GapZone | null {
    for (const g of this.cliffZones) {
      if (g.endX >= x) return g;
    }
    return null;
  }

  public getHeightAt(x: number, time = 0): number {
    if (x < 320) return 0;

    // Smooth S-curve flatten approaching finish line (ZERO sharp triangular kink!)
    let finishFactor = 1;
    if (this.finishX !== null && x > this.finishX - 420) {
      finishFactor = 1 - smoothstep((x - (this.finishX - 420)) / 320);
    }

    for (const w of this.waterZones) {
      if (x >= w.startX && x <= w.endX) {
        const edgeFade = Math.min(
          smoothstep((x - w.startX) / 110),
          smoothstep((w.endX - x) / 110)
        );
        const wave =
          Math.sin(x * 0.024 - time * 4.5) * 14 +
          Math.cos(x * 0.011 + time * 2.5) * 8;
        return 35 + wave * edgeFade;
      }
      if (x > w.startX - 220 && x < w.startX) {
        const t = smoothstep((x - (w.startX - 220)) / 220);
        return this.landHeight(x, finishFactor) * (1 - t) + 35 * t;
      }
      if (x > w.endX && x < w.endX + 220) {
        const t = smoothstep((x - w.endX) / 220);
        return 35 * (1 - t) + this.landHeight(x, finishFactor) * t;
      }
    }

    return this.landHeight(x, finishFactor);
  }

  private landHeight(x: number, finishFactor = 1): number {
    const startBlend = smoothstep((x - 320) / 360);

    let flatFactor = 1;
    for (const g of this.cliffZones) {
      const distAfter = x - g.endX;
      if (distAfter >= 0 && distAfter < 380) {
        flatFactor = Math.min(flatFactor, smoothstep(distAfter / 380));
      }
    }
    for (const lb of this.lowBarriers) {
      const d = Math.abs(x - lb.x);
      if (d < 160) {
        flatFactor = Math.min(flatFactor, 0.35 + 0.65 * smoothstep(d / 160));
      }
    }

    const wave = this.baseWave(x) * startBlend * flatFactor * finishFactor;

    for (const g of this.cliffZones) {
      const distBefore = g.startX - x;
      if (distBefore > 0 && distBefore < 320) {
        const smooth = smoothstep(1 - distBefore / 320);
        return wave * (1 - smooth) + -72 * smooth;
      }
    }

    for (const g of this.smallGaps) {
      const distBefore = g.startX - x;
      if (distBefore > 0 && distBefore < 280) {
        const smooth = smoothstep(1 - distBefore / 280);
        return wave * (1 - smooth) + -58 * smooth;
      }
    }

    return wave;
  }

  private baseWave(x: number): number {
    const w1 = Math.sin(x * 0.0026) * 62;
    const w2 = Math.sin(x * 0.0062 + 1.2) * 28;
    const w3 = Math.cos(x * 0.0012) * 42;
    return w1 + w2 + w3;
  }

  public getSlopeAngleAt(x: number, time = 0): number {
    const dx = 4;
    const h1 = this.getHeightAt(x - dx, time);
    const h2 = this.getHeightAt(x + dx, time);
    return Math.atan2(h2 - h1, dx * 2);
  }
}
