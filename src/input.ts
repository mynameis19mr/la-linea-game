import { InputState } from './types';

type TouchField = 'gas' | 'brake' | 'left' | 'right' | 'morph';

export class InputManager {
  public state: InputState = {
    gas: false,
    brake: false,
    left: false,
    right: false,
    morph: false,
    restartPressed: false,
  };

  private keyState = new Set<string>();
  private touchState: Record<TouchField, boolean> = {
    gas: false,
    brake: false,
    left: false,
    right: false,
    morph: false,
  };

  constructor() {
    this.bindKeyboard();
    this.bindTouchButtons();
  }

  private bindKeyboard(): void {
    window.addEventListener('keydown', (e) => {
      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)
      ) {
        e.preventDefault();
      }
      if (e.code === 'KeyR') {
        this.state.restartPressed = true;
      }
      this.keyState.add(e.code);
      this.sync();
    });

    window.addEventListener('keyup', (e) => {
      this.keyState.delete(e.code);
      this.sync();
    });

    window.addEventListener('blur', () => {
      this.keyState.clear();
      this.touchState.gas = false;
      this.touchState.brake = false;
      this.touchState.left = false;
      this.touchState.right = false;
      this.touchState.morph = false;
      this.sync();
    });
  }

  private bindTouchButtons(): void {
    const map: Array<{ id: string; field: TouchField }> = [
      { id: 'btn-gas', field: 'gas' },
      { id: 'btn-brake', field: 'brake' },
      { id: 'btn-left', field: 'left' },
      { id: 'btn-right', field: 'right' },
      { id: 'btn-morph', field: 'morph' },
    ];

    for (const item of map) {
      const el = document.getElementById(item.id);
      if (!el) continue;

      const setDown = (e: Event) => {
        e.preventDefault();
        this.touchState[item.field] = true;
        el.classList.add('active');
        this.sync();
      };

      const setUp = (e: Event) => {
        e.preventDefault();
        this.touchState[item.field] = false;
        el.classList.remove('active');
        this.sync();
      };

      el.addEventListener('pointerdown', setDown);
      el.addEventListener('pointerup', setUp);
      el.addEventListener('pointercancel', setUp);
      el.addEventListener('pointerleave', setUp);
    }

    const restartBtn = document.getElementById('restart-btn');
    if (restartBtn) {
      restartBtn.addEventListener('click', () => {
        this.state.restartPressed = true;
      });
    }
  }

  private sync(): void {
    this.state.gas =
      this.touchState.gas || this.keyState.has('ArrowUp') || this.keyState.has('KeyW');
    this.state.brake =
      this.touchState.brake || this.keyState.has('ArrowDown') || this.keyState.has('KeyS');
    this.state.left =
      this.touchState.left || this.keyState.has('ArrowLeft') || this.keyState.has('KeyA');
    this.state.right =
      this.touchState.right || this.keyState.has('ArrowRight') || this.keyState.has('KeyD');
    this.state.morph =
      this.touchState.morph ||
      this.keyState.has('Space') ||
      this.keyState.has('ShiftLeft') ||
      this.keyState.has('ShiftRight') ||
      this.keyState.has('KeyE');
  }

  public consumeRestart(): boolean {
    if (this.state.restartPressed) {
      this.state.restartPressed = false;
      return true;
    }
    return false;
  }
}
