import {
  BikeState,
  CameraState,
  ChaserState,
  ComicBubble,
  GameMode,
  LowBarrier,
  Particle,
  RGB,
  RocketPad,
  RocketState,
  SkydiveState,
  SkyObstacle,
  Spear,
  SpringPad,
  TribeThrower,
} from './types';
import { Terrain } from './terrain';
import { SpriteBank } from './sprites';

const MOOD_COLORS: Record<'normal' | 'boost' | 'panic' | 'skydive' | 'water' | 'rocket' | 'love', RGB> = {
  normal: { r: 8, g: 88, b: 46 },    // Classic Emerald
  boost: { r: 196, g: 78, b: 18 },   // Energetic Warm Orange
  panic: { r: 162, g: 22, b: 30 },   // Angry / Danger Red
  skydive: { r: 12, g: 56, b: 102 }, // Deep Night/Sky Blue
  water: { r: 10, g: 88, b: 112 },   // Deep Ocean Teal
  rocket: { r: 0, g: 0, b: 0 },      // Pure Space Black
  love: { r: 176, g: 18, b: 42 },    // Romantic Red
};

export class LaLineaRenderer {
  private currentBg: RGB = { ...MOOD_COLORS.normal };
  private sprites = new SpriteBank();

  private lerpBg(target: RGB, dt: number): RGB {
    const t = Math.min(1, dt * 4.5);
    this.currentBg.r += (target.r - this.currentBg.r) * t;
    this.currentBg.g += (target.g - this.currentBg.g) * t;
    this.currentBg.b += (target.b - this.currentBg.b) * t;
    return this.currentBg;
  }

  private rgbStr(c: RGB, mult = 1): string {
    return `rgb(${Math.round(c.r * mult)}, ${Math.round(c.g * mult)}, ${Math.round(c.b * mult)})`;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    dt: number,
    time: number,
    mode: GameMode,
    camera: CameraState,
    terrain: Terrain,
    bike: BikeState,
    skydive: SkydiveState,
    rocket: RocketState,
    chaser: ChaserState,
    spears: Spear[],
    obstacles: SkyObstacle[],
    particles: Particle[],
    bubble: ComicBubble | null,
    introProgress: number,
    crashOffsetY: number,
    _crashSpin: number,
    crashKind: 'moto' | 'shark' | 'rocket' = 'moto',
    stageFinished = false
  ): void {
    let targetMood = MOOD_COLORS.normal;
    if (stageFinished && terrain.hasMrsLine) {
      targetMood = MOOD_COLORS.love;
    } else if (mode === 'crashed') {
      targetMood = MOOD_COLORS.panic;
    } else if (mode === 'won') {
      targetMood = terrain.hasMrsLine ? MOOD_COLORS.love : MOOD_COLORS.boost;
    } else if (mode === 'rocket') {
      const nearPlanet = obstacles.some(
        (o) => o.kind === 'rock' && !o.collected && Math.abs(o.y - rocket.y) < 280 && Math.abs(o.x - rocket.x) < 170
      );
      targetMood = nearPlanet ? MOOD_COLORS.panic : MOOD_COLORS.rocket;
    } else if (mode === 'skydive') {
      targetMood = skydive.y < 180 ? MOOD_COLORS.boost : MOOD_COLORS.skydive;
    } else if (chaser.active && bike.x - chaser.x < 190) {
      targetMood = MOOD_COLORS.panic;
    } else if (mode === 'boat') {
      targetMood = MOOD_COLORS.water;
    } else if (chaser.active) {
      targetMood = MOOD_COLORS.boost;
    } else if (bike.panicTimer > 0) {
      targetMood = MOOD_COLORS.panic;
    } else if (Math.abs(bike.vx) > 520) {
      targetMood = MOOD_COLORS.boost;
    }

    const bg = this.lerpBg(targetMood, dt);
    const bgCss = this.rgbStr(bg);

    ctx.fillStyle = bgCss;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.strokeStyle = '#FFFFFF';
    ctx.fillStyle = '#FFFFFF';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const shakeX = camera.shake > 0 ? (Math.random() - 0.5) * camera.shake * 14 : 0;
    const shakeY = camera.shake > 0 ? (Math.random() - 0.5) * camera.shake * 14 : 0;

    if (mode === 'skydive') {
      this.renderSkydive(
        ctx,
        width,
        height,
        time,
        skydive,
        obstacles,
        particles,
        bubble,
        bgCss,
        shakeX,
        shakeY
      );
    } else if (mode === 'rocket' || (mode === 'crashed' && crashKind === 'rocket')) {
      this.renderRocket(
        ctx,
        width,
        height,
        time,
        rocket,
        obstacles,
        particles,
        bubble,
        bgCss,
        shakeX,
        shakeY,
        mode === 'crashed'
      );
    } else {
      this.renderMotoWorld(
        ctx,
        width,
        height,
        time,
        mode,
        camera,
        terrain,
        bike,
        chaser,
        spears,
        particles,
        bubble,
        introProgress,
        crashOffsetY,
        _crashSpin,
        crashKind,
        stageFinished,
        bgCss,
        shakeX,
        shakeY
      );
    }

    ctx.restore();
  }

  private renderMotoWorld(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    time: number,
    mode: GameMode,
    camera: CameraState,
    terrain: Terrain,
    bike: BikeState,
    chaser: ChaserState,
    spears: Spear[],
    particles: Particle[],
    bubble: ComicBubble | null,
    introProgress: number,
    crashOffsetY: number,
    _crashSpin: number,
    crashKind: 'moto' | 'shark' | 'rocket',
    stageFinished: boolean,
    bgCss: string,
    shakeX: number,
    shakeY: number
  ): void {
    if (Math.abs(bike.vx) > 540 && mode !== 'crashed') {
      ctx.save();
      ctx.globalAlpha = 0.24;
      ctx.lineWidth = 2.6;
      for (let i = 0; i < 5; i++) {
        const ly = height * (0.2 + i * 0.12);
        const lx = ((time * 1450 + i * 230) % (width + 200)) - 150;
        ctx.beginPath();
        ctx.moveTo(width - lx, ly);
        ctx.lineTo(width - lx - 70, ly);
        ctx.stroke();
      }
      ctx.restore();
    }

    const baseScale = Math.max(0.84, Math.min(1.32, height / 540));
    const scale = baseScale * camera.zoom;

    ctx.save();
    const anchorX = chaser.active ? width * 0.43 : width * 0.36;
    ctx.translate(anchorX + shakeX, height * 0.52 + shakeY);
    ctx.scale(scale, scale);
    ctx.translate(-camera.x, -camera.y);

    const viewLeft = camera.x - (width * 0.55) / scale - 160;
    const viewRight = camera.x + (width * 0.85) / scale + 160;
    const drawnMaxX =
      introProgress < 1 ? bike.x - 160 + introProgress * 560 : viewRight + 200;

    // 1. Continuous Living White Ground Line (smooth 6px step!)
    ctx.lineWidth = 5.2;
    ctx.beginPath();
    let drawing = false;
    const step = 6;
    const maxSampleX = Math.min(viewRight, drawnMaxX);

    for (let x = Math.floor(viewLeft / step) * step; x <= maxSampleX; x += step) {
      const gap = terrain.getGapAt(x);
      if (gap) {
        if (drawing) {
          ctx.stroke();
          drawing = false;
          const prevY = terrain.getHeightAt(x - step, time);
          ctx.beginPath();
          ctx.arc(x - step + 4, prevY + 10, 7, -Math.PI * 0.5, Math.PI * 0.7);
          ctx.stroke();
        }
        continue;
      }

      const y = terrain.getHeightAt(x, time);
      if (!drawing) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        drawing = true;
      } else {
        ctx.lineTo(x, y);
      }
    }
    if (drawing) {
      ctx.stroke();
    }

    // 2. Spring Pads, Low Barriers & Rocket Pads
    for (const pad of terrain.springPads) {
      if (pad.x >= viewLeft && pad.x <= maxSampleX) {
        this.drawSpringPad(ctx, pad, bgCss);
      }
    }
    for (const lb of terrain.lowBarriers) {
      if (lb.x >= viewLeft && lb.x <= maxSampleX) {
        this.drawLowBarrier(ctx, lb, bgCss);
      }
    }
    for (const rp of terrain.rocketPads) {
      if (!rp.used && rp.x >= viewLeft && rp.x <= maxSampleX) {
        this.drawRocketPad(ctx, rp, time, bgCss);
      }
    }

    // 3. Tribe Throwers & Spears
    for (const t of terrain.tribeThrowers) {
      if (t.x >= viewLeft - 40 && t.x <= maxSampleX + 40) {
        this.drawTribeThrower(ctx, t, time, bgCss);
      }
    }
    for (const sp of spears) {
      this.drawSpear(ctx, sp);
    }

    // 4. Finish Flag & Mrs. Line
    if (
      terrain.finishX !== null &&
      terrain.finishX >= viewLeft - 60 &&
      terrain.finishX <= viewRight + 80
    ) {
      const fy = terrain.getHeightAt(terrain.finishX, time);
      this.drawFinishAndMrsLine(ctx, terrain.finishX, fy, terrain.hasMrsLine, stageFinished, time, bgCss);
    }

    // 5. Chaser (Bull or Shark)
    if (chaser.active && chaser.x >= viewLeft - 120 && !(mode === 'crashed' && crashKind === 'shark')) {
      this.drawChaser(ctx, chaser, terrain, time, bgCss, bike.x - chaser.x, mode === 'crashed');
    }

    // 6. Particles
    this.drawParticles(ctx, particles, bgCss);

    // 7. Hero Sprite / Active Morph / Crash
    if (mode === 'crashed' && crashKind === 'shark') {
      const sy = terrain.getHeightAt(bike.x, time);
      ctx.save();
      ctx.translate(bike.x, sy + 8);
      this.sprites.drawMasked(ctx, this.sprites.sharkEat, bgCss, 0, 0, 148, 122, 0.5, 0.88);
      ctx.restore();
    } else if (mode === 'boat') {
      this.drawSpriteBoat(ctx, bike, time, bgCss);
    } else if (bike.morph === 'flat' && mode !== 'crashed') {
      this.drawMorphFlatLine(ctx, bike, bgCss);
    } else if (bike.morph === 'ball' && mode !== 'crashed') {
      this.drawMorphBall(ctx, bike, bgCss);
    } else {
      this.drawSpriteBike(
        ctx,
        bike,
        mode === 'crashed',
        bgCss,
        crashOffsetY,
        _crashSpin
      );
    }

    // 8. Animator's Hand
    if (introProgress < 1) {
      const hx = drawnMaxX;
      const hy = terrain.getHeightAt(hx, time);
      this.drawAnimatorsHand(ctx, hx, hy, time, false, bgCss);
    } else {
      const nextCliff = terrain.getNextCliffAfter(bike.x - 160);
      if (nextCliff && nextCliff.startX > viewLeft && nextCliff.startX < viewRight) {
        const cliffY = terrain.getHeightAt(nextCliff.startX - 10, time);
        this.drawAnimatorsHand(ctx, nextCliff.startX, cliffY, time, true, bgCss);
      }
    }

    // 9. Single Clamped Comic Speech Bubble
    if (bubble) {
      const minBx = camera.x - (width * 0.34) / scale + 65;
      const maxBx = camera.x + (width * 0.56) / scale - 65;
      this.drawBubble(ctx, bubble, minBx, maxBx, bgCss);
    }

    ctx.restore();
  }

  private drawMorphFlatLine(
    ctx: CanvasRenderingContext2D,
    bike: BikeState,
    bgCss: string
  ): void {
    // Stretched sleek horizontal La Linea form gliding along the road!
    ctx.save();
    ctx.translate(bike.x, bike.y - 4);
    ctx.rotate(bike.angle);
    ctx.fillStyle = bgCss;
    ctx.lineWidth = 5;

    ctx.beginPath();
    ctx.moveTo(-48, 0);
    ctx.quadraticCurveTo(-30, -10, 12, -10);
    ctx.quadraticCurveTo(32, -16, 44, -12);
    // Cute jutting La Linea nose at front tip!
    ctx.quadraticCurveTo(54, -10, 50, -4);
    ctx.lineTo(40, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Eye brow slit
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(32, -11);
    ctx.lineTo(38, -10);
    ctx.stroke();

    ctx.restore();
  }

  private drawMorphBall(
    ctx: CanvasRenderingContext2D,
    bike: BikeState,
    bgCss: string
  ): void {
    // Rolling/bouncing Cavandoli Ball with nose peeking from the rim!
    ctx.save();
    ctx.translate(bike.x, bike.y - 24);
    ctx.rotate(bike.ballAngle);
    ctx.fillStyle = bgCss;
    ctx.lineWidth = 5;

    ctx.beginPath();
    ctx.arc(0, 0, 24, -0.2, Math.PI * 1.85);
    // Cute nose bump sticking out of the ball!
    ctx.quadraticCurveTo(34, -8, 28, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tiny brow slit
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(12, -10);
    ctx.lineTo(18, -8);
    ctx.stroke();

    ctx.restore();
  }

  private drawSpriteBike(
    ctx: CanvasRenderingContext2D,
    bike: BikeState,
    crashed: boolean,
    bgCss: string,
    crashOffsetY: number,
    _crashSpin: number
  ): void {
    const squash = Math.min(0.12, bike.suspensionOffset * 0.012);
    const sx = 1 + squash * 0.6;
    const sy = 1 - squash;

    if (crashed) {
      ctx.save();
      ctx.translate(bike.x, bike.y - 38 + Math.min(0, crashOffsetY * 0.4));
      ctx.rotate(0.22);
      this.sprites.drawMaskedByHeight(ctx, this.sprites.motoCrash, bgCss, 0, 0, 104, 0.5, 0.5);
      ctx.restore();
      return;
    }

    ctx.save();
    ctx.translate(bike.x, bike.y + Math.min(0, bike.suspensionOffset) - 2);
    ctx.rotate(bike.angle);
    ctx.scale(sx, sy);

    if (Math.abs(bike.vx) > 420) {
      this.sprites.drawMaskedByHeight(ctx, this.sprites.motoBoost, bgCss, 0, 0, 92, 0.64, 1.0);
    } else {
      this.sprites.drawMaskedByHeight(ctx, this.sprites.motoRider, bgCss, 0, 0, 96, 0.5, 1.0);
    }

    ctx.restore();
  }

  private drawSpriteBoat(
    ctx: CanvasRenderingContext2D,
    bike: BikeState,
    time: number,
    bgCss: string
  ): void {
    const bob = Math.sin(time * 10) * 2.5;
    ctx.save();
    ctx.translate(bike.x, bike.y + 2 + bob + Math.min(0, bike.suspensionOffset));
    ctx.rotate(bike.angle * 0.85);
    this.sprites.drawMaskedByHeight(ctx, this.sprites.boatRider, bgCss, 0, 0, 106, 0.5, 0.88);
    ctx.restore();
  }

  private drawChaser(
    ctx: CanvasRenderingContext2D,
    chaser: ChaserState,
    terrain: Terrain,
    time: number,
    bgCss: string,
    distToBike: number,
    frozen = false
  ): void {
    ctx.save();
    const y = terrain.getHeightAt(chaser.x, time);
    const slope = terrain.getSlopeAngleAt(chaser.x, time);
    ctx.translate(chaser.x, y);

    if (chaser.kind === 'shark') {
      const bob = Math.sin(time * 12) * 3.5;
      const lunge = distToBike < 185 ? Math.sin(time * 18) * 0.08 : 0;
      ctx.translate(0, 10 + bob);
      ctx.rotate(slope * 0.35 + lunge);
      this.sprites.drawMasked(ctx, this.sprites.shark, bgCss, 0, 0, 122, 102, 0.5, 0.88);
    } else if (frozen) {
      ctx.rotate(slope * 0.5);
      this.sprites.drawMasked(ctx, this.sprites.bull1, bgCss, 0, 0, 128, 107, 0.5, 0.985);
    } else {
      const gallop = Math.sin(time * 22);
      const bullFrame = Math.floor(time * 10) % 2 === 0 ? this.sprites.bull1 : this.sprites.bull2;
      ctx.translate(0, 2 - Math.abs(gallop) * 6);
      ctx.rotate(slope * 0.5 + gallop * 0.06);
      this.sprites.drawMasked(ctx, bullFrame, bgCss, 0, 0, 128, 107, 0.5, 0.985);
    }

    ctx.restore();
  }

  private drawLowBarrier(
    ctx: CanvasRenderingContext2D,
    lb: LowBarrier,
    bgCss: string
  ): void {
    ctx.save();
    ctx.translate(lb.x, lb.y);
    ctx.fillStyle = bgCss;
    ctx.lineWidth = 4.8;

    // Suspended hanging block from top + downward clearance cue
    ctx.beginPath();
    ctx.moveTo(0, -320);
    ctx.lineTo(0, -116);
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(-lb.width * 0.5, -116, lb.width, 76, 12);
    ctx.fill();
    ctx.stroke();

    // Bold "!" inside hanging block
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', 0, -68);

    ctx.restore();
  }

  private drawRocketPad(
    ctx: CanvasRenderingContext2D,
    rp: RocketPad,
    _time: number,
    bgCss: string
  ): void {
    ctx.save();
    ctx.translate(rp.x, rp.y - 2);
    this.sprites.drawMaskedByHeight(ctx, this.sprites.rocketPad, bgCss, 0, 0, 220, 0.5, 1.0);
    ctx.restore();
  }

  private drawTribeThrower(
    ctx: CanvasRenderingContext2D,
    t: TribeThrower,
    time: number,
    bgCss: string
  ): void {
    const frame =
      t.cooldown < 0.45
        ? this.sprites.tribeAim
        : t.cooldown < 1.1
          ? this.sprites.tribePull
          : this.sprites.tribeIdle;
    ctx.save();
    ctx.translate(t.x, t.y - 1);
    ctx.rotate(Math.sin(time * 0) * 0);
    this.sprites.drawMaskedByHeight(ctx, frame, bgCss, 0, 0, 134, 0.54, 1.0);
    ctx.restore();
  }

  private drawFinishAndMrsLine(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    hasMrsLine: boolean,
    stageFinished: boolean,
    time: number,
    bgCss: string
  ): void {
    ctx.save();
    ctx.translate(x, y);
    this.sprites.drawMaskedByHeight(ctx, this.sprites.finishFlag, bgCss, 0, 0, 116, 0.2, 1.0);

    if (hasMrsLine) {
      const bob = stageFinished ? Math.abs(Math.sin(time * 6)) * 5 : 0;
      const mrsSprite = stageFinished ? this.sprites.mrsHappy : this.sprites.mrsLine;
      ctx.save();
      ctx.translate(128, -bob - 1);
      ctx.scale(-1, 1);
      this.sprites.drawMaskedByHeight(
        ctx,
        mrsSprite,
        bgCss,
        0,
        0,
        138,
        0.5,
        1.0
      );
      ctx.restore();

      if (stageFinished) {
        const hy = -168 - Math.sin(time * 4) * 6;
        this.sprites.drawMaskedByHeight(ctx, this.sprites.heart, bgCss, 112, hy, 52, 0.5, 0.5);
      }
    }

    ctx.restore();
  }

  private drawAnimatorsHand(
    ctx: CanvasRenderingContext2D,
    tipX: number,
    tipY: number,
    time: number,
    isErasing: boolean,
    _bgCss: string
  ): void {
    const wiggleX = isErasing ? Math.sin(time * 24) * 7 : Math.sin(time * 8) * 3;
    const wiggleY = isErasing ? Math.cos(time * 18) * 5 : Math.sin(time * 6) * 4;

    ctx.save();
    ctx.translate(tipX + wiggleX, tipY - 4 + wiggleY);
    this.sprites.drawPlain(ctx, this.sprites.animatorHand, 0, 0, 210, 146, 0.04, 0.44);

    if (isErasing) {
      ctx.font = '900 32px system-ui, sans-serif';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('!', -28, -10);
    }

    ctx.restore();
  }

  private drawSpringPad(
    ctx: CanvasRenderingContext2D,
    pad: SpringPad,
    _bgCss: string
  ): void {
    const img = pad.compress > 0.35 ? this.sprites.springOpen : this.sprites.springClosed;
    const h = 34 + pad.compress * 28;
    this.sprites.drawPlain(ctx, img, pad.x, pad.y + 2, 46, h, 0.5, 1);
  }

  private drawSpear(ctx: CanvasRenderingContext2D, sp: Spear): void {
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.rotate(sp.angle + Math.PI);
    this.sprites.drawPlainByHeight(ctx, this.sprites.spear.line, 0, 0, 52, 0.5, 0.5);
    ctx.restore();
  }

  private drawBubble(
    ctx: CanvasRenderingContext2D,
    b: ComicBubble,
    minX: number,
    maxX: number,
    bgCss: string
  ): void {
    ctx.save();
    ctx.font = '800 17px system-ui, Tahoma, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = 'rtl';

    const alpha = Math.min(1, (b.life / b.maxLife) * 2.4);
    ctx.globalAlpha = alpha;
    const w = Math.max(76, ctx.measureText(b.text).width + 28);
    const h = 34;
    const bx = Math.max(minX, Math.min(maxX, b.x));

    ctx.fillStyle = bgCss;
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.roundRect(bx - w / 2, b.y - h / 2, w, h, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(b.text, bx, b.y + 1);
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  private renderSkydive(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    time: number,
    skydive: SkydiveState,
    obstacles: SkyObstacle[],
    particles: Particle[],
    bubble: ComicBubble | null,
    bgCss: string,
    shakeX: number,
    shakeY: number
  ): void {
    const scale = Math.max(0.84, Math.min(1.3, Math.min(width, height) / 540));

    ctx.save();
    ctx.translate(width * 0.5 + shakeX, height * 0.50 + shakeY);
    ctx.scale(scale, scale);

    ctx.lineWidth = 2.6;
    ctx.globalAlpha = 0.35;
    for (let i = -5; i <= 5; i++) {
      const lx = i * 95 + Math.sin(i * 3.1) * 20;
      const ly = ((time * (skydive.chuteOpen ? 240 : 620) + i * 130) % 700) - 250;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx, ly + (skydive.chuteOpen ? 35 : 85));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    ctx.translate(-skydive.x * 0.45, 0);

    if (skydive.y < 360) {
      const groundScreenY = skydive.y + 42;
      ctx.lineWidth = 5.2;
      ctx.beginPath();
      ctx.moveTo(-900, groundScreenY);
      ctx.lineTo(900, groundScreenY);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('▼ فرود روی مسیر ▼', skydive.x, groundScreenY - 14);
    }

    this.drawSkyObstacles(ctx, obstacles, skydive.y, time, bgCss, false);
    this.drawParticles(ctx, particles, bgCss);

    // Authentic skydive_chute / skydive_fall La Linea sprites!
    ctx.save();
    ctx.translate(skydive.x, 0);
    ctx.rotate(skydive.swingAngle);

    if (skydive.chuteMorph > 0.45 && this.sprites.skydiveChute.ready) {
      const pop = Math.min(1, 0.75 + skydive.chuteMorph * 0.25);
      this.sprites.drawMasked(
        ctx,
        this.sprites.skydiveChute,
        bgCss,
        0,
        0,
        122 * pop,
        220 * pop,
        0.5,
        0.72
      );
    } else {
      if (!skydive.chuteOpen) {
        ctx.rotate(Math.sin(time * 18) * 0.08);
      }
      this.sprites.drawMasked(
        ctx,
        this.sprites.skydiveFall,
        bgCss,
        0,
        0,
        80,
        112,
        0.5,
        0.5
      );
    }

    ctx.restore();

    if (bubble) {
      this.drawBubble(ctx, bubble, skydive.x - 160, skydive.x + 160, bgCss);
    }

    ctx.restore();
  }

  private renderRocket(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    time: number,
    rocket: RocketState,
    obstacles: SkyObstacle[],
    particles: Particle[],
    bubble: ComicBubble | null,
    bgCss: string,
    shakeX: number,
    shakeY: number,
    crashed = false
  ): void {
    const scale = Math.max(0.84, Math.min(1.3, Math.min(width, height) / 540));

    ctx.save();
    ctx.translate(width * 0.5 + shakeX, height * 0.58 + shakeY);
    ctx.scale(scale, scale);

    // Upward speed streaks rushing downward!
    ctx.lineWidth = 2.6;
    ctx.globalAlpha = 0.38;
    for (let i = -5; i <= 5; i++) {
      const lx = i * 95 + Math.sin(i * 2.7) * 20;
      const ly = ((time * 720 + i * 130) % 700) - 350;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx, ly + 75);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    ctx.translate(-rocket.x * 0.45, 0);

    // Sky Finish line approaching from above (full-width tiled)!
    const distToTop = rocket.targetHeight - rocket.y;
    if (distToTop < 360) {
      const topY = -distToTop - 36;
      const tileW = this.sprites.drawPlainByHeight(ctx, this.sprites.finishLine, 0, topY, 26, 0.5, 0.5) || 320;
      for (let tx = tileW; tx <= 1100; tx += tileW) {
        this.sprites.drawPlainByHeight(ctx, this.sprites.finishLine, tx, topY, 26, 0.5, 0.5);
        this.sprites.drawPlainByHeight(ctx, this.sprites.finishLine, -tx, topY, 26, 0.5, 0.5);
      }
    }

    this.drawSkyObstacles(ctx, obstacles, rocket.y, time, bgCss, true);
    this.drawParticles(ctx, particles, bgCss);

    // Draw authentic La Linea Rocket + Mr. Line sprite (or explosion on planet hit)!
    ctx.save();
    ctx.translate(rocket.x, 0);
    if (crashed) {
      this.sprites.drawMasked(
        ctx,
        this.sprites.rocketExplode,
        bgCss,
        0,
        0,
        150,
        156,
        0.5,
        0.5
      );
    } else {
      ctx.rotate(rocket.tilt);
      this.sprites.drawMaskedByHeight(
        ctx,
        this.sprites.rocketRider,
        bgCss,
        0,
        0,
        136,
        0.5,
        0.52
      );
    }
    ctx.restore();

    if (bubble) {
      this.drawBubble(ctx, bubble, rocket.x - 160, rocket.x + 160, bgCss);
    }

    ctx.restore();
  }

  private drawSkyObstacles(
    ctx: CanvasRenderingContext2D,
    obstacles: SkyObstacle[],
    altY: number,
    time: number,
    bgCss: string,
    isClimbing: boolean
  ): void {
    ctx.lineWidth = 4.6;
    ctx.fillStyle = bgCss;
    for (const obs of obstacles) {
      if (obs.collected) continue;
      // In skydive, altY falls downward so higher-y obstacles are above; in rocket, altY climbs upward!
      const relY = isClimbing ? altY - obs.y : altY - obs.y;
      if (relY < -320 || relY > 480) continue;

      ctx.save();
      ctx.translate(obs.x, relY);
      if (obs.kind === 'cloud') {
        const clouds = [this.sprites.cloud1, this.sprites.cloud2, this.sprites.cloud3];
        const cSprite = clouds[Math.abs(obs.id) % clouds.length];
        this.sprites.drawMaskedByHeight(ctx, cSprite, bgCss, 0, 0, 52, 0.5, 0.5);
      } else if (obs.kind === 'bird') {
        const flap = Math.sin(time * 14 + obs.id) * 10;
        ctx.beginPath();
        ctx.moveTo(-22, -flap);
        ctx.quadraticCurveTo(-8, -14, 0, 0);
        ctx.quadraticCurveTo(8, -14, 22, -flap);
        ctx.quadraticCurveTo(6, 4, 0, 6);
        ctx.quadraticCurveTo(-6, 4, -22, -flap);
        ctx.fill();
        ctx.stroke();
      } else if (obs.kind === 'rock') {
        const planets = [
          this.sprites.planetSaturn,
          this.sprites.planetEarth,
          this.sprites.planetMars,
          this.sprites.planetJupiter,
        ];
        const idx = obs.planetIndex !== undefined ? obs.planetIndex : Math.abs(obs.id);
        const pSprite = planets[idx % planets.length];
        ctx.rotate(Math.sin(time * 0.8 + obs.id) * 0.12);
        this.sprites.drawMaskedByHeight(ctx, pSprite, bgCss, 0, 0, obs.radius * 2.5, 0.5, 0.5);
      } else if (obs.kind === 'fuel') {
        this.sprites.drawMaskedByHeight(ctx, this.sprites.fuelPod, bgCss, 0, 0, 62, 0.5, 0.5);
      } else if (obs.kind === 'star') {
        ctx.rotate(time * 2.5);
        this.sprites.drawMaskedByHeight(ctx, this.sprites.star, bgCss, 0, 0, 38, 0.5, 0.5);
      }
      ctx.restore();
    }
  }

  private drawParticles(
    ctx: CanvasRenderingContext2D,
    particles: Particle[],
    _bgCss: string
  ): void {
    ctx.lineWidth = 3;
    for (const p of particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      if (p.radius > 7) {
        const sImg = p.radius > 11 ? this.sprites.smoke2 : this.sprites.smoke1;
        this.sprites.drawPlain(ctx, sImg, p.x, p.y, p.radius * 3.2, p.radius * 2.2, 0.5, 0.5);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }
}
