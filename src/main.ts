import './style.css';
import { InputManager } from './input';
import { Game } from './game';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

const distancePill = document.getElementById('distance-pill')!;
const bestPill = document.getElementById('best-pill')!;
const modePill = document.getElementById('mode-pill')!;
const banner = document.getElementById('banner')!;
const bannerTitle = document.getElementById('banner-title')!;
const bannerSub = document.getElementById('banner-sub')!;
const bannerNextBtn = document.getElementById('banner-next-btn')!;

const menuBtn = document.getElementById('menu-btn')!;
const menuOverlay = document.getElementById('menu-overlay')!;
const menuCloseBtn = document.getElementById('menu-close-btn')!;

const input = new InputManager();
const game = new Game();

let viewWidth = window.innerWidth;
let viewHeight = window.innerHeight;

function resize(): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewWidth = window.innerWidth;
  viewHeight = window.innerHeight;
  canvas.width = Math.floor(viewWidth * dpr);
  canvas.height = Math.floor(viewHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

window.addEventListener('resize', resize);
resize();

menuBtn.addEventListener('click', () => {
  menuOverlay.classList.remove('hidden');
});

menuCloseBtn.addEventListener('click', () => {
  menuOverlay.classList.add('hidden');
});

document.querySelectorAll<HTMLButtonElement>('.menu-item').forEach((btn) => {
  btn.addEventListener('click', () => {
    const choice = btn.dataset.mode;
    if (choice === 'endless') {
      game.setMode('endless', 1);
    } else if (choice === 'story-1') {
      game.setMode('story', 1);
    } else if (choice === 'story-2') {
      game.setMode('story', 2);
    } else if (choice === 'story-3') {
      game.setMode('story', 3);
    }
    menuOverlay.classList.add('hidden');
  });
});

bannerNextBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  if (game.playMode === 'story' && game.stageId < 3) {
    game.setMode('story', game.stageId + 1);
  } else {
    game.setMode('endless', 1);
  }
});

canvas.addEventListener('pointerdown', () => {
  if (game.mode === 'crashed' || game.mode === 'won') {
    game.reset();
  }
});

let lastTime = performance.now();
let accumulator = 0;
const fixedDt = 1 / 60;

function frame(now: number): void {
  const elapsed = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (input.consumeRestart()) {
    game.reset();
  }

  accumulator += elapsed;
  while (accumulator >= fixedDt) {
    game.update(fixedDt, input.state);
    accumulator -= fixedDt;
  }

  game.renderer.render(
    ctx,
    viewWidth,
    viewHeight,
    elapsed,
    game.time,
    game.mode,
    game.camera,
    game.terrain,
    game.bike,
    game.skydive,
    game.rocket,
    game.chaser,
    game.spears,
    game.obstacles,
    game.particles,
    game.bubble,
    game.introProgress,
    game.crashOffsetY,
    game.crashSpin,
    game.crashKind,
    game.mode === 'won'
  );

  distancePill.textContent = `${game.getDistanceMeters()} m`;
  bestPill.textContent =
    game.playMode === 'story' ? `📖 مرحله ${game.stageId}` : `🏆 ${game.bestMeters} m`;

  if (game.mode === 'skydive') {
    modePill.textContent = game.skydive.chuteOpen ? '🪂 چتر نجات' : '💨 سقوط آزاد';
  } else if (game.mode === 'rocket') {
    modePill.textContent = '🚀 موشک به آسمان';
  } else if (game.mode === 'boat') {
    modePill.textContent = '🚤 قایق و کوسه';
  } else if (game.mode === 'crashed') {
    modePill.textContent = '💥 تصادف';
  } else if (game.mode === 'won') {
    modePill.textContent = '🎉 خط پایان!';
  } else if (game.bike.morph === 'flat') {
    modePill.textContent = '➖ خط صاف';
  } else if (game.bike.morph === 'ball') {
    modePill.textContent = '⚽ توپ جهنده';
  } else if (game.chaser.active && game.chaser.kind === 'bull') {
    modePill.textContent = '🐂 فرار از گاو';
  } else {
    modePill.textContent = '🏍️ موتور';
  }

  if (game.mode === 'crashed' && game.crashTimer >= 0.85) {
    bannerTitle.textContent = 'اوه نه!';
    bannerSub.textContent = 'برای شروع مجدد لمس کن یا R بزن';
    bannerNextBtn.classList.add('hidden');
    banner.classList.remove('hidden');
  } else if (game.mode === 'won') {
    bannerTitle.textContent = game.stageId === 3 ? '💘 پایان داستان!' : '🎉 مرحله تکمیل شد!';
    bannerSub.textContent =
      game.stageId === 3
        ? 'آقای خط بالاخره به خانم خط رسید!'
        : 'عالی بود! آماده‌ای برای مرحله بعدی؟';
    bannerNextBtn.textContent = game.stageId < 3 ? 'مرحله بعد ▶' : 'حالت رکوردی ♾️';
    bannerNextBtn.classList.remove('hidden');
    banner.classList.remove('hidden');
  } else {
    banner.classList.add('hidden');
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
