export interface SpritePair {
  line: HTMLImageElement;
  mask: HTMLImageElement;
  width: number;
  height: number;
  ready: boolean;
}

export class SpriteBank {
  public motoRider!: SpritePair;
  public motoBoost!: SpritePair;
  public motoCrash!: SpritePair;
  public motoCouple!: SpritePair;
  public motoRival!: SpritePair;
  public motoEmpty!: SpritePair;

  public skydiveFall!: SpritePair;
  public skydiveChute!: SpritePair;
  public rocketPad!: SpritePair;
  public rocketRider!: SpritePair;
  public rocketExplode!: SpritePair;
  public boatRider!: SpritePair;
  public boatEmpty!: SpritePair;

  public bull1!: SpritePair;
  public bull2!: SpritePair;
  public shark!: SpritePair;
  public sharkEat!: SpritePair;
  public mrsLine!: SpritePair;
  public mrsHappy!: SpritePair;

  public tribeIdle!: SpritePair;
  public tribePull!: SpritePair;
  public tribeAim!: SpritePair;
  public spear!: SpritePair;

  public mrHappy1!: SpritePair;
  public mrHappy2!: SpritePair;
  public mrTongue!: SpritePair;
  public mrRant1!: SpritePair;
  public mrRant2!: SpritePair;
  public mrRant3!: SpritePair;

  public cloud1!: SpritePair;
  public cloud2!: SpritePair;
  public cloud3!: SpritePair;
  public star!: SpritePair;
  public heart!: SpritePair;
  public pencilItem!: SpritePair;
  public fuelPod!: SpritePair;
  public moon!: SpritePair;
  public finishFlag!: SpritePair;
  public planetSaturn!: SpritePair;
  public planetEarth!: SpritePair;
  public planetMars!: SpritePair;
  public planetJupiter!: SpritePair;

  public animatorHand!: HTMLImageElement;
  public springOpen!: HTMLImageElement;
  public springClosed!: HTMLImageElement;
  public smoke1!: HTMLImageElement;
  public smoke2!: HTMLImageElement;
  public finishLine!: HTMLImageElement;

  private offscreen: HTMLCanvasElement;
  private offCtx: CanvasRenderingContext2D;

  constructor() {
    this.offscreen = document.createElement('canvas');
    this.offscreen.width = 400;
    this.offscreen.height = 400;
    this.offCtx = this.offscreen.getContext('2d')!;

    this.motoRider = this.loadPngPair('moto_rider');
    this.motoBoost = this.loadPngPair('moto_boost');
    this.motoCrash = this.loadPngPair('moto_crash');
    this.motoCouple = this.loadPngPair('moto_couple');
    this.motoRival = this.loadPngPair('moto_rival');
    this.motoEmpty = this.loadPngPair('moto_empty');

    this.skydiveFall = this.loadPngPair('skydive_fall');
    this.skydiveChute = this.loadPngPair('skydive_chute');
    this.rocketPad = this.loadPngPair('rocket_pad');
    this.rocketRider = this.loadPngPair('rocket_rider');
    this.rocketExplode = this.loadPngPair('rocket_explode');
    this.boatRider = this.loadPngPair('boat_rider');
    this.boatEmpty = this.loadPngPair('boat_empty');

    this.bull1 = this.loadPngPair('bull_1');
    this.bull2 = this.loadPngPair('bull_2');
    this.shark = this.loadPngPair('shark');
    this.sharkEat = this.loadPngPair('shark_eat');
    this.mrsLine = this.loadPngPair('mrs_line');
    this.mrsHappy = this.loadPngPair('mrs_happy');

    this.tribeIdle = this.loadPngPair('tribe_idle');
    this.tribePull = this.loadPngPair('tribe_pull');
    this.tribeAim = this.loadPngPair('tribe_aim');
    this.spear = this.loadPngPair('spear');

    this.mrHappy1 = this.loadPngPair('mr_happy_1');
    this.mrHappy2 = this.loadPngPair('mr_happy_2');
    this.mrTongue = this.loadPngPair('mr_tongue');
    this.mrRant1 = this.loadPngPair('mr_rant_1');
    this.mrRant2 = this.loadPngPair('mr_rant_2');
    this.mrRant3 = this.loadPngPair('mr_rant_3');

    this.cloud1 = this.loadPngPair('cloud_1');
    this.cloud2 = this.loadPngPair('cloud_2');
    this.cloud3 = this.loadPngPair('cloud_3');
    this.star = this.loadPngPair('star');
    this.heart = this.loadPngPair('heart');
    this.pencilItem = this.loadPngPair('pencil_item');
    this.fuelPod = this.loadPngPair('fuel_pod');
    this.moon = this.loadPngPair('moon');
    this.finishFlag = this.loadPngPair('finish_flag');
    this.planetSaturn = this.loadPngPair('planet_saturn');
    this.planetEarth = this.loadPngPair('planet_earth');
    this.planetMars = this.loadPngPair('planet_mars');
    this.planetJupiter = this.loadPngPair('planet_jupiter');

    this.animatorHand = this.loadPlain('animator_hand');
    this.springOpen = this.loadPlain('spring_open');
    this.springClosed = this.loadPlain('spring_closed');
    this.smoke1 = this.loadPlain('smoke_1');
    this.smoke2 = this.loadPlain('smoke_2');
    this.finishLine = this.loadPlain('finish_line');
  }

  private loadPlain(name: string): HTMLImageElement {
    const img = new Image();
    img.src = `./sprites/${name}.png`;
    return img;
  }

  private loadPngPair(name: string): SpritePair {
    const line = new Image();
    const mask = new Image();
    const pair: SpritePair = { line, mask, width: 0, height: 0, ready: false };

    const checkReady = () => {
      if (line.complete && line.naturalWidth > 0 && mask.complete && mask.naturalWidth > 0) {
        pair.width = mask.naturalWidth;
        pair.height = mask.naturalHeight;
        pair.ready = true;
      }
    };

    line.onload = checkReady;
    mask.onload = checkReady;
    line.src = `./sprites/${name}.png`;
    mask.src = `./sprites/${name}_mask.png`;
    return pair;
  }

  public drawMasked(
    ctx: CanvasRenderingContext2D,
    pair: SpritePair,
    bgCss: string,
    x: number,
    y: number,
    w: number,
    h: number,
    anchorX = 0.5,
    anchorY = 1.0
  ): void {
    if (!pair.ready) return;

    const dx = x - w * anchorX;
    const dy = y - h * anchorY;

    const mw = pair.width;
    const mh = pair.height;
    if (this.offscreen.width !== mw || this.offscreen.height !== mh) {
      this.offscreen.width = mw;
      this.offscreen.height = mh;
    }

    const oc = this.offCtx;
    oc.globalCompositeOperation = 'source-over';
    oc.clearRect(0, 0, mw, mh);
    oc.drawImage(pair.mask, 0, 0, mw, mh);
    oc.globalCompositeOperation = 'source-in';
    oc.fillStyle = bgCss;
    oc.fillRect(0, 0, mw, mh);
    oc.globalCompositeOperation = 'source-over';

    ctx.drawImage(this.offscreen, dx, dy, w, h);
    ctx.drawImage(pair.line, dx, dy, w, h);
  }

  public drawMaskedByHeight(
    ctx: CanvasRenderingContext2D,
    pair: SpritePair,
    bgCss: string,
    x: number,
    y: number,
    targetH: number,
    anchorX = 0.5,
    anchorY = 0.5
  ): void {
    if (!pair.ready || pair.height === 0) return;
    const w = targetH * (pair.width / pair.height);
    this.drawMasked(ctx, pair, bgCss, x, y, w, targetH, anchorX, anchorY);
  }

  public drawPlain(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    x: number,
    y: number,
    w: number,
    h: number,
    anchorX = 0.5,
    anchorY = 0.5
  ): void {
    if (!img.complete || img.naturalWidth === 0) return;
    ctx.drawImage(img, x - w * anchorX, y - h * anchorY, w, h);
  }

  public drawPlainByHeight(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    x: number,
    y: number,
    targetH: number,
    anchorX = 0.5,
    anchorY = 0.5
  ): number {
    if (!img.complete || img.naturalWidth === 0 || img.naturalHeight === 0) return 0;
    const w = targetH * (img.naturalWidth / img.naturalHeight);
    ctx.drawImage(img, x - w * anchorX, y - targetH * anchorY, w, targetH);
    return w;
  }
}
