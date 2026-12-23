export type GameMode = 'moto' | 'boat' | 'skydive' | 'rocket' | 'crashed' | 'won';
export type PlayMode = 'endless' | 'story';
export type MorphForm = 'none' | 'flat' | 'ball';

export interface InputState {
  gas: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  morph: boolean;
  restartPressed: boolean;
}

export interface BikeState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  angularVel: number;
  wheelAngle: number;
  grounded: boolean;
  suspensionOffset: number;
  panicTimer: number;
  flipAccum: number;
  morph: MorphForm;
  ballAngle: number;
}

export interface SkydiveState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  chuteOpen: boolean;
  chuteMorph: number;
  swingAngle: number;
  targetLandingX: number;
}

export interface RocketState {
  x: number;
  y: number; // climbs from 0 up to targetHeight!
  vx: number;
  vy: number;
  tilt: number;
  targetHeight: number;
  landingX: number;
}

export interface ChaserState {
  active: boolean;
  kind: 'bull' | 'shark';
  x: number;
  y: number;
  speed: number;
  animTime: number;
}

export interface SpringPad {
  x: number;
  y: number;
  compress: number;
}

export interface LowBarrier {
  x: number;
  y: number;
  width: number;
}

export interface RocketPad {
  x: number;
  y: number;
  used: boolean;
}

export interface TribeThrower {
  x: number;
  y: number;
  cooldown: number;
}

export interface Spear {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  life: number;
  nearMissChecked?: boolean;
}

export interface SkyObstacle {
  id: number;
  x: number;
  y: number;
  vx: number;
  radius: number;
  kind: 'cloud' | 'bird' | 'star' | 'rock' | 'fuel';
  planetIndex?: number;
  collected?: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
  kind: 'exhaust' | 'spark' | 'scribble' | 'star' | 'splash' | 'dust';
}

export interface ComicBubble {
  text: string;
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
  shake: number;
}

export interface RGB {
  r: number;
  g: number;
  b: number;
}
