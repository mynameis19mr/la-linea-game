import {
  BikeState,
  CameraState,
  ChaserState,
  ComicBubble,
  GameMode,
  InputState,
  Particle,
  PlayMode,
  RocketState,
  SkydiveState,
  SkyObstacle,
  Spear,
} from './types';
import { Terrain } from './terrain';
import { LaLineaRenderer } from './renderer';

const BEST_STORAGE_KEY = 'lalinea_moto_best_m';

export class Game {
  public mode: GameMode = 'moto';
  public playMode: PlayMode = 'endless';
  public stageId = 1;

  public terrain = new Terrain('endless', 1);
  public renderer = new LaLineaRenderer();

  public bike: BikeState = this.createInitialBike();
  public skydive: SkydiveState = this.createInitialSkydive(0);
  public rocket: RocketState = this.createInitialRocket(0);
  public chaser: ChaserState = { active: false, kind: 'bull', x: 0, y: 0, speed: 0, animTime: 0 };
  public camera: CameraState = { x: 140, y: -20, zoom: 0.94, shake: 0 };
  public spears: Spear[] = [];
  public particles: Particle[] = [];
  public obstacles: SkyObstacle[] = [];
  public bubble: ComicBubble | null = null;

  public time = 0;
  public introProgress = 0;
  public crashTimer = 0;
  public crashOffsetY = 0;
  public crashVy = 0;
  public crashSpin = 0;
  public crashKind: 'moto' | 'shark' | 'rocket' = 'moto';

  public bonusMeters = 0;
  public bestMeters = 0;

  private exhaustTimer = 0;
  private skydiveElapsed = 0;
  private nextObstacleId = 1;
  private chaserDustTimer = 0;
  private clearedBarriers = new Set<number>();

  constructor() {
    const saved = localStorage.getItem(BEST_STORAGE_KEY);
    if (saved) {
      this.bestMeters = Number(saved) || 0;
    }
  }

  private createInitialBike(): BikeState {
    return {
      x: 80,
      y: 0,
      vx: 0,
      vy: 0,
      angle: 0,
      angularVel: 0,
      wheelAngle: 0,
      grounded: true,
      suspensionOffset: 0,
      panicTimer: 0,
      flipAccum: 0,
      morph: 'none',
      ballAngle: 0,
    };
  }

  private createInitialSkydive(landingX: number): SkydiveState {
    return {
      x: 0,
      y: 1250,
      vx: 0,
      vy: 300,
      chuteOpen: false,
      chuteMorph: 0,
      swingAngle: 0,
      targetLandingX: landingX,
    };
  }

  private createInitialRocket(landingX: number): RocketState {
    return {
      x: 0,
      y: 0,
      vx: 0,
      vy: 280,
      tilt: 0,
      targetHeight: 9600,
      landingX,
    };
  }

  public setMode(playMode: PlayMode, stageId = 1): void {
    this.playMode = playMode;
    this.stageId = stageId;
    this.reset();
  }

  public reset(): void {
    this.mode = 'moto';
    this.terrain = new Terrain(this.playMode, this.stageId);
    this.bike = this.createInitialBike();
    this.chaser = { active: false, kind: 'bull', x: 0, y: 0, speed: 0, animTime: 0 };
    this.camera = { x: this.bike.x + 60, y: -20, zoom: 0.94, shake: 0 };
    this.spears = [];
    this.particles = [];
    this.obstacles = [];
    this.bubble = null;
    this.clearedBarriers.clear();
    this.bonusMeters = 0;
    this.exhaustTimer = 0;
    this.introProgress = 0;
    this.crashTimer = 0;
    this.crashOffsetY = 0;
    this.crashVy = 0;
    this.crashSpin = 0;
  }

  public getDistanceMeters(): number {
    const base = Math.max(0, Math.floor((this.bike.x - 80) / 20));
    return base + this.bonusMeters;
  }

  public setBubble(text: string, x: number, y: number, duration = 1.05): void {
    this.bubble = {
      text,
      x,
      y,
      life: duration,
      maxLife: duration,
    };
  }

  public update(dt: number, input: InputState): void {
    this.time += dt;
    this.camera.shake = Math.max(0, this.camera.shake - dt * 3.0);
    this.updateParticles(dt);

    if (this.bubble) {
      this.bubble.y -= 14 * dt;
      this.bubble.life -= dt;
      if (this.bubble.life <= 0) {
        this.bubble = null;
      }
    }

    if (this.introProgress < 1) {
      const introRate = input.gas || input.right || input.morph ? 2.8 : 1.0;
      this.introProgress = Math.min(1, this.introProgress + dt * introRate);
      if (this.introProgress >= 1) {
        this.setBubble('بزن بریم!', this.bike.x, this.bike.y - 115, 0.85);
      }
    }

    if (this.mode === 'crashed') {
      this.crashTimer += dt;
      this.crashVy += 1150 * dt;
      this.crashOffsetY += this.crashVy * dt;
      // Strictly clamp tumbling Mr. Line above the ground line so he NEVER sinks underground!
      if (this.crashOffsetY >= 0) {
        this.crashOffsetY = 0;
        if (this.crashVy > 80) {
          this.crashVy = -this.crashVy * 0.42;
        } else {
          this.crashVy = 0;
        }
      }
      this.crashSpin += dt * (this.crashOffsetY < -2 ? 10 : 0);
      return;
    }

    if (this.mode === 'won') {
      return;
    }

    if (this.mode === 'moto' || this.mode === 'boat') {
      this.updateMotoOrBoat(dt, input);
    } else if (this.mode === 'skydive') {
      this.updateSkydive(dt, input);
    } else if (this.mode === 'rocket') {
      this.updateRocket(dt, input);
    }

    if (this.playMode === 'endless') {
      const dist = this.getDistanceMeters();
      if (dist > this.bestMeters) {
        this.bestMeters = dist;
        localStorage.setItem(BEST_STORAGE_KEY, String(this.bestMeters));
      }
    }
  }

  private updateMotoOrBoat(dt: number, input: InputState): void {
    const b = this.bike;
    this.terrain.ensureGeneratedUpTo(b.x + 2000);
    b.panicTimer = Math.max(0, b.panicTimer - dt);

    const inWater = this.terrain.isWaterAt(b.x);
    if (inWater && this.mode === 'moto') {
      this.mode = 'boat';
      b.morph = 'none';
      this.spawnBurst(b.x, b.y, 12, 'splash');
      this.setBubble('قایق شد!', b.x, b.y - 115, 0.9);
    } else if (!inWater && this.mode === 'boat') {
      this.mode = 'moto';
      this.spawnBurst(b.x, b.y, 10, 'spark');
    }

    // Active Morph choice in Moto mode!
    const prevMorph = b.morph;
    if (this.mode === 'moto' && input.morph) {
      if (b.grounded && prevMorph !== 'ball') {
        b.morph = 'flat';
      } else {
        b.morph = 'ball';
      }
    } else {
      b.morph = 'none';
    }

    if (b.morph !== prevMorph && b.morph !== 'none') {
      this.spawnBurst(b.x, b.y - 24, 8, 'spark');
      this.setBubble(b.morph === 'flat' ? 'خط صاف!' : 'توپ جهنده!', b.x, b.y - 90, 0.75);
    }

    const gravity = this.mode === 'boat' ? 980 : 1180;
    const preImpactVy = b.vy;
    b.vy += gravity * dt;

    const cos = Math.cos(b.angle);
    const rearX = b.x - cos * 24;
    const frontX = b.x + cos * 25;

    const rearGap = this.terrain.getGapAt(rearX);
    const frontGap = this.terrain.getGapAt(frontX);
    const centerGap = this.terrain.getGapAt(b.x);

    const groundY = !centerGap
      ? this.terrain.getHeightAt(b.x, this.time)
      : !rearGap
        ? this.terrain.getHeightAt(rearX, this.time)
        : !frontGap
          ? this.terrain.getHeightAt(frontX, this.time)
          : 99999;

    const wasGrounded = b.grounded;

    if (b.y >= groundY - 2 && b.vy >= -40 && groundY < 5000) {
      const slopeAngle = this.terrain.getSlopeAngleAt(b.x, this.time);
      const angleDiff = this.normalizeAngle(b.angle - slopeAngle);

      if (!wasGrounded && this.mode === 'moto' && b.morph !== 'ball' && Math.abs(angleDiff) > 1.75) {
        this.triggerCrash('اوه نه!');
        return;
      }

      b.y = groundY;

      // Bouncy Ball Morph launches right back up on landing!
      if (!wasGrounded && b.morph === 'ball') {
        b.vy = -Math.max(460, Math.min(720, preImpactVy * 0.86));
        b.grounded = false;
        this.camera.shake = 0.35;
        this.spawnBurst(b.x, b.y - 10, 8, 'spark');
      } else {
        b.vy = Math.min(0, b.vy);
        b.grounded = true;

        if (!wasGrounded) {
          b.suspensionOffset = 8;
          if (this.mode === 'moto' && Math.abs(b.flipAccum) >= Math.PI * 1.65) {
            this.bonusMeters += 15;
            this.spawnBurst(b.x, b.y - 24, 12, 'star');
            this.setBubble('پشتک عالی!', b.x, b.y - 115, 1.0);
          }
          b.flipAccum = 0;
        }
        b.suspensionOffset += (0 - b.suspensionOffset) * Math.min(1, dt * 14);

        const leanTarget = input.left ? -0.32 : input.right ? 0.22 : 0;
        const targetAngle = b.morph === 'flat' ? slopeAngle : slopeAngle + leanTarget;
        b.angle += this.normalizeAngle(targetAngle - b.angle) * Math.min(1, dt * 14);
        b.angularVel = 0;

        const accel = this.mode === 'boat' ? 860 : 920;
        const maxSpeed = b.morph === 'flat' ? 820 : this.mode === 'boat' ? 720 : 760;
        if (input.gas || b.morph === 'flat') {
          b.vx = Math.min(maxSpeed, b.vx + accel * dt);
        } else if (input.brake) {
          b.vx = Math.max(-240, b.vx - 820 * dt);
        } else {
          b.vx *= Math.pow(0.45, dt);
        }

        b.vx += Math.sin(slopeAngle) * 420 * dt;
      }
    } else {
      b.grounded = false;
      b.suspensionOffset += (0 - b.suspensionOffset) * Math.min(1, dt * 8);

      const airTorque = 7.2;
      if (input.left) b.angularVel -= airTorque * dt;
      if (input.right) b.angularVel += airTorque * dt;
      b.angularVel *= Math.pow(0.18, dt);
      b.angularVel = Math.max(-6.5, Math.min(6.5, b.angularVel));

      const dAngle = b.angularVel * dt;
      b.angle += dAngle;
      b.flipAccum += dAngle;
    }

    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.x = Math.max(20, b.x);
    b.wheelAngle += (b.vx * dt) / 15;
    b.ballAngle += (b.vx * dt) / 22;

    // Low Overhead Barriers (must duck as Flat Line or jump high!)
    for (let idx = 0; idx < this.terrain.lowBarriers.length; idx++) {
      const lb = this.terrain.lowBarriers[idx];
      if (Math.abs(b.x - lb.x) < lb.width * 0.52) {
        // Rider head reaches up to ~b.y - 82 normally; flat morph shrinks to b.y - 16!
        const riderTop = b.y - (b.morph === 'flat' ? 16 : 74);
        const riderBot = b.y - 6;
        const barTop = lb.y - 125;
        const barBot = lb.y - 38;
        if (riderTop < barBot && riderBot > barTop) {
          this.triggerCrash('آخ! سرم');
          return;
        }
      } else if (
        b.x > lb.x + lb.width * 0.6 &&
        !this.clearedBarriers.has(idx)
      ) {
        this.clearedBarriers.add(idx);
        this.bonusMeters += 10;
        this.setBubble('عالی رد شدی!', b.x, b.y - 110, 0.85);
      }
    }

    // Spring Pads
    for (const pad of this.terrain.springPads) {
      pad.compress = Math.max(0, pad.compress - dt * 3.5);
      if (Math.abs(b.x - pad.x) < 32 && Math.abs(b.y - pad.y) < 34 && b.vy >= -50) {
        b.vy = -680;
        b.vx = Math.max(b.vx, 430);
        b.grounded = false;
        pad.compress = 1;
        this.camera.shake = 0.45;
        this.spawnBurst(pad.x, pad.y - 12, 10, 'spark');
        this.setBubble('پرش!', b.x, b.y - 115, 0.8);
      }
    }

    // Rocket Pads -> Vertical Climb Mode!
    for (const rp of this.terrain.rocketPads) {
      if (!rp.used && Math.abs(b.x - rp.x) < 34 && Math.abs(b.y - rp.y) < 42) {
        rp.used = true;
        this.enterRocket(rp.x + 360);
        return;
      }
    }

    // Tribe throwers & spears
    this.updateTribeAndSpears(dt);
    if ((this.mode as GameMode) === 'crashed') return;

    // Chaser (Shark / Bull)
    this.updateChaser(dt);
    if ((this.mode as GameMode) === 'crashed') return;

    // Finish line check for Story Mode
    if (this.terrain.finishX !== null && b.x >= this.terrain.finishX - 42) {
      b.x = this.terrain.finishX - 42;
      this.mode = 'won';
      this.chaser.active = false;
      b.morph = 'none';
      this.spawnBurst(b.x, b.y - 45, 22, 'star');
      this.setBubble(this.terrain.hasMrsLine ? 'عشقم ♥' : 'هورا!', b.x, b.y - 118, 2.2);
      return;
    }

    // Splash for boat (skip circle smoke rings on Moto because moto_boost.png already has comic exhaust!)
    this.exhaustTimer -= dt;
    if (this.mode === 'boat' && this.exhaustTimer <= 0 && (input.gas || Math.abs(b.vx) > 120)) {
      this.exhaustTimer = 0.08;
      this.particles.push({
        x: b.x - Math.cos(b.angle) * 46,
        y: b.y - 2 - Math.sin(b.angle) * 46,
        vx: -b.vx * 0.2 - 35 + (Math.random() - 0.5) * 20,
        vy: -25 + (Math.random() - 0.5) * 20,
        radius: 5 + Math.random() * 4,
        life: 0.4,
        maxLife: 0.4,
        kind: 'splash',
      });
    }

    // Cliff drop -> Sky-Dive
    const gapHere = this.terrain.getGapAt(b.x);
    if (
      gapHere &&
      gapHere.isCliffDrop &&
      b.y > this.terrain.getHeightAt(gapHere.startX - 10, this.time) + 15
    ) {
      this.enterSkydive(gapHere.endX + 120);
      return;
    }

    if (b.y > 310) {
      this.triggerCrash('اوه نه!');
      return;
    }

    const lookAhead = Math.min(165, Math.max(-30, b.vx * 0.21));
    const targetCamX = this.chaser.active ? b.x + lookAhead * 0.45 - 35 : b.x + lookAhead;
    const focusY = groundY < 5000 ? b.y * 0.55 + groundY * 0.45 : b.y;
    this.camera.x += (targetCamX - this.camera.x) * Math.min(1, dt * 6.5);
    this.camera.y += (focusY - 18 - this.camera.y) * Math.min(1, dt * 5.2);

    const targetZoom = this.chaser.active ? 0.85 : b.grounded ? 0.94 : 0.84;
    this.camera.zoom += (targetZoom - this.camera.zoom) * Math.min(1, dt * 3.5);
  }

  private updateTribeAndSpears(dt: number): void {
    const b = this.bike;
    for (const t of this.terrain.tribeThrowers) {
      t.cooldown -= dt;
      const dist = t.x - b.x;
      if (dist > 140 && dist < 560 && t.cooldown <= 0) {
        t.cooldown = 1.45;
        // Aim spear right at standing rider torso height so you must duck (Flat), bounce, or jump!
        this.spears.push({
          x: t.x - 18,
          y: t.y - 46,
          vx: -320,
          vy: -200,
          angle: -Math.PI * 0.82,
          life: 2.6,
        });
      }
    }

    for (let i = this.spears.length - 1; i >= 0; i--) {
      const sp = this.spears[i];
      sp.vy += 580 * dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.angle = Math.atan2(sp.vy, sp.vx);
      sp.life -= dt;

      // Flat Line morph lowers hitbox center & radius so chest-level spears sail right overhead!
      const hitCenterY = b.y - (b.morph === 'flat' ? 8 : 34);
      const hitRadius = b.morph === 'flat' ? 12 : 24;
      const dx = sp.x - b.x;
      const dy = sp.y - hitCenterY;
      const distSq = dx * dx + dy * dy;

      if (distSq < hitRadius * hitRadius) {
        this.triggerCrash('آخ! نیزه');
        return;
      }

      if (!sp.nearMissChecked && sp.x < b.x - 28 && distSq < 95 * 95) {
        sp.nearMissChecked = true;
        this.bonusMeters += 5;
        this.setBubble('نزدیک بود!', b.x, b.y - 115, 0.85);
      }

      if (sp.life <= 0 || sp.y > 300) {
        this.spears.splice(i, 1);
      }
    }
  }

  private updateChaser(dt: number): void {
    const b = this.bike;
    const bullZone = this.terrain.getBullZoneAt(b.x);

    if (this.mode === 'boat') {
      if (!this.chaser.active || this.chaser.kind !== 'shark') {
        this.chaser = {
          active: true,
          kind: 'shark',
          x: b.x - 175,
          y: b.y,
          speed: 520,
          animTime: 0,
        };
        this.setBubble('کوسه!', b.x, b.y - 115, 0.9);
      }
      const targetSpeed = b.x - this.chaser.x > 195 ? Math.max(660, b.vx + 40) : 520;
      this.chaser.speed += (targetSpeed - this.chaser.speed) * Math.min(1, dt * 4);
      this.chaser.x += this.chaser.speed * dt;
      this.chaser.x = Math.max(this.chaser.x, b.x - 210);
    } else if (bullZone) {
      if (!this.chaser.active || this.chaser.kind !== 'bull') {
        this.chaser = {
          active: true,
          kind: 'bull',
          x: b.x - 185,
          y: b.y,
          speed: 560,
          animTime: 0,
        };
        this.setBubble('فرار کن!', b.x, b.y - 115, 0.95);
      }
      const targetSpeed = b.x - this.chaser.x > 200 ? Math.max(700, b.vx + 40) : 545;
      this.chaser.speed += (targetSpeed - this.chaser.speed) * Math.min(1, dt * 4);
      this.chaser.x += this.chaser.speed * dt;
      this.chaser.x = Math.max(this.chaser.x, b.x - 215);

      this.chaserDustTimer -= dt;
      if (this.chaserDustTimer <= 0) {
        this.chaserDustTimer = 0.09;
        this.particles.push({
          x: this.chaser.x - 24,
          y: this.terrain.getHeightAt(this.chaser.x, this.time) - 6,
          vx: -90,
          vy: -40 - Math.random() * 40,
          radius: 5 + Math.random() * 4,
          life: 0.35,
          maxLife: 0.35,
          kind: 'dust',
        });
      }
    } else {
      this.chaser.active = false;
    }

    if (
      this.chaser.active &&
      this.chaser.x >= b.x - 32 &&
      Math.abs(b.y - this.terrain.getHeightAt(b.x, this.time)) < 45
    ) {
      if (this.chaser.kind === 'bull') {
        b.x += 115;
        this.chaser.x -= 20;
      }
      this.triggerCrash(
        this.chaser.kind === 'shark' ? 'نوش جان!' : 'شاخ زدا!',
        this.chaser.kind === 'shark' ? 'shark' : 'moto'
      );
    }
  }

  private enterSkydive(landingX: number): void {
    this.mode = 'skydive';
    this.chaser.active = false;
    this.spears = [];
    this.bike.morph = 'none';
    this.skydive = this.createInitialSkydive(landingX);
    this.skydiveElapsed = 0;
    this.particles = [];
    this.obstacles = this.generateSkyObstacles('skydive');
    this.setBubble('یا ابوالفضل!', 0, -145, 0.95);
  }

  private enterRocket(landingX: number): void {
    this.mode = 'rocket';
    this.chaser.active = false;
    this.spears = [];
    this.bike.morph = 'none';
    this.rocket = this.createInitialRocket(landingX);
    this.particles = [];
    this.obstacles = this.generateSkyObstacles('rocket');
    this.setBubble('موشک به آسمان!', 0, -110, 1.0);
  }

  private generateSkyObstacles(kindMode: 'skydive' | 'rocket'): SkyObstacle[] {
    const list: SkyObstacle[] = [];
    if (kindMode === 'rocket') {
      // 4 unique planets spaced far apart (~30s flight), plus fuel pods & stars
      const planetHeights = [1800, 3800, 5800, 7800];
      planetHeights.forEach((py, idx) => {
        list.push({
          id: this.nextObstacleId++,
          x: (idx % 2 === 0 ? -1 : 1) * (100 + Math.random() * 130),
          y: py,
          vx: 0,
          radius: 85,
          kind: 'rock',
          planetIndex: idx,
        });
      });

      for (let y = 700; y <= 8800; y += 750) {
        const isFuel = y % 1500 === 700;
        list.push({
          id: this.nextObstacleId++,
          x: (Math.random() - 0.5) * 380,
          y,
          vx: 0,
          radius: isFuel ? 26 : 18,
          kind: isFuel ? 'fuel' : 'star',
        });
      }
      return list;
    }

    for (let y = 240; y <= 1120; y += 125) {
      const x = (Math.random() - 0.5) * 400;
      const roll = Math.random();
      const kind: SkyObstacle['kind'] =
        roll < 0.36 ? 'cloud' : roll < 0.7 ? 'bird' : 'star';
      list.push({
        id: this.nextObstacleId++,
        x,
        y,
        vx: kind === 'bird' ? (Math.random() < 0.5 ? -95 : 95) : 0,
        radius: kind === 'star' ? 16 : 24,
        kind,
      });
    }
    return list;
  }

  private updateSkydive(dt: number, input: InputState): void {
    const s = this.skydive;
    this.skydiveElapsed += dt;

    if (input.brake) {
      s.chuteOpen = false;
    } else if (input.gas || this.skydiveElapsed > 0.45) {
      s.chuteOpen = true;
    }

    const targetMorph = s.chuteOpen ? 1 : 0;
    s.chuteMorph += (targetMorph - s.chuteMorph) * Math.min(1, dt * 10);

    // Punchier descent so parachute takes ~4-5s instead of stalling!
    const targetVy = s.chuteOpen ? 255 : 640;
    s.vy += (targetVy - s.vy) * Math.min(1, dt * 5);
    s.y -= s.vy * dt;

    const steerAccel = s.chuteOpen ? 980 : 1240;
    if (input.left) s.vx -= steerAccel * dt;
    if (input.right) s.vx += steerAccel * dt;
    s.vx *= Math.pow(0.08, dt);
    s.vx = Math.max(-340, Math.min(340, s.vx));
    s.x += s.vx * dt;
    s.x = Math.max(-350, Math.min(350, s.x));

    const targetSwing = -s.vx * 0.0012;
    s.swingAngle += (targetSwing - s.swingAngle) * Math.min(1, dt * 8);

    for (const obs of this.obstacles) {
      if (obs.collected) continue;
      obs.x += obs.vx * dt;
      if (obs.x > 360) obs.vx = -Math.abs(obs.vx);
      if (obs.x < -360) obs.vx = Math.abs(obs.vx);

      const dx = s.x - obs.x;
      const dy = s.y - obs.y;
      if (dx * dx + dy * dy < (obs.radius + 16) * (obs.radius + 16)) {
        if (obs.kind === 'star') {
          obs.collected = true;
          this.bonusMeters += 25;
          this.spawnBurst(s.x, 0, 8, 'star');
          this.setBubble('ستاره!', s.x, -145, 0.75);
        } else if (obs.kind === 'bird') {
          obs.collected = true;
          this.camera.shake = 0.8;
          s.vx += (dx >= 0 ? 1 : -1) * 240;
          this.spawnBurst(s.x, 0, 8, 'spark');
          this.setBubble('آی پرنده!', s.x, -145, 0.85);
        } else if (obs.kind === 'cloud') {
          s.vy = Math.min(s.vy, 140);
        }
      }
    }

    if (s.y <= 0) {
      if (!s.chuteOpen && s.vy > 480) {
        this.bike.x = s.targetLandingX;
        this.bike.y = this.terrain.getHeightAt(s.targetLandingX, this.time);
        this.triggerCrash('چتر باز نشد!');
        return;
      }

      this.mode = 'moto';
      this.bike.x = s.targetLandingX;
      this.bike.y = this.terrain.getHeightAt(s.targetLandingX, this.time);
      this.bike.vx = 280;
      this.bike.vy = 0;
      this.bike.angle = this.terrain.getSlopeAngleAt(s.targetLandingX, this.time);
      this.bike.grounded = true;
      this.bike.suspensionOffset = 9;
      this.camera.x = this.bike.x + 80;
      this.camera.y = this.bike.y - 20;
      this.particles = [];
      this.spawnBurst(this.bike.x, this.bike.y - 20, 12, 'spark');
      this.setBubble('فرود عالی!', this.bike.x, this.bike.y - 115, 0.9);
    }
  }

  private updateRocket(dt: number, input: InputState): void {
    const r = this.rocket;
    const targetVy = input.gas || input.morph ? 490 : 280;
    r.vy += (targetVy - r.vy) * Math.min(1, dt * 6);
    r.y += r.vy * dt;

    const steerAccel = 1100;
    if (input.left) r.vx -= steerAccel * dt;
    if (input.right) r.vx += steerAccel * dt;
    r.vx *= Math.pow(0.08, dt);
    r.vx = Math.max(-340, Math.min(340, r.vx));
    r.x += r.vx * dt;
    r.x = Math.max(-340, Math.min(340, r.x));
    r.tilt += (r.vx * 0.0012 - r.tilt) * Math.min(1, dt * 10);

    // Exhaust sparks downward
    this.exhaustTimer -= dt;
    if (this.exhaustTimer <= 0) {
      this.exhaustTimer = 0.05;
      this.particles.push({
        x: r.x + (Math.random() - 0.5) * 14,
        y: 42,
        vx: (Math.random() - 0.5) * 40,
        vy: 180 + Math.random() * 120,
        radius: 4 + Math.random() * 4,
        life: 0.35,
        maxLife: 0.35,
        kind: 'spark',
      });
    }

    for (const obs of this.obstacles) {
      if (obs.collected) continue;
      const dx = r.x - obs.x;
      const dy = r.y - obs.y;
      if (dx * dx + dy * dy < (obs.radius + 18) * (obs.radius + 18)) {
        if (obs.kind === 'star') {
          obs.collected = true;
          this.bonusMeters += 25;
          this.spawnBurst(r.x, -10, 8, 'star');
          this.setBubble('ستاره!', r.x, -110, 0.75);
        } else if (obs.kind === 'fuel') {
          obs.collected = true;
          r.vy = 640;
          this.bonusMeters += 40;
          this.spawnBurst(r.x, 10, 10, 'star');
          this.setBubble('سوخت کامل!', r.x, -110, 0.85);
        } else if (obs.kind === 'rock') {
          obs.collected = true;
          this.triggerCrash('بوم! برخورد با سیاره!', 'rocket');
          return;
        }
      }
    }

    if (r.y >= r.targetHeight) {
      this.mode = 'moto';
      this.bike.x = r.landingX;
      this.bike.y = this.terrain.getHeightAt(r.landingX, this.time);
      this.bike.vx = 320;
      this.bike.vy = 0;
      this.bike.angle = this.terrain.getSlopeAngleAt(r.landingX, this.time);
      this.bike.grounded = true;
      this.bike.suspensionOffset = 9;
      this.camera.x = this.bike.x + 80;
      this.camera.y = this.bike.y - 20;
      this.particles = [];
      this.spawnBurst(this.bike.x, this.bike.y - 20, 14, 'star');
      this.setBubble('پرواز تمام!', this.bike.x, this.bike.y - 115, 0.95);
    }
  }

  private triggerCrash(
    quip = 'اوه نه!',
    kind: 'moto' | 'shark' | 'rocket' = 'moto'
  ): void {
    this.mode = 'crashed';
    this.crashKind = kind;
    this.bike.morph = 'none';
    const groundY = this.terrain.getHeightAt(this.bike.x, this.time);
    this.bike.y = Math.min(this.bike.y, groundY);
    this.crashTimer = 0;
    this.crashOffsetY = -14;
    this.crashVy = -420;
    this.crashSpin = 0;
    this.camera.shake = 1.1;
    this.spawnBurst(this.bike.x, this.bike.y - 28, 16, 'spark');
    this.setBubble(quip, this.bike.x, this.bike.y - 118, 1.8);
  }

  private spawnBurst(x: number, y: number, count: number, kind: Particle['kind']): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 80 + Math.random() * 180;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 40,
        radius: 3 + Math.random() * 4,
        life: 0.55,
        maxLife: 0.55,
        kind,
      });
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  private normalizeAngle(a: number): number {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }
}
