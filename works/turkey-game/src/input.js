// Input: keyboard and mouse, kept in one place so the game loop never
// touches DOM events directly. Jump / slide are edge-triggered (pressed
// once per key-down), pace changes are held keys, clicks jump or press
// the on-screen button depending on the game state.
export class Input {
  constructor(canvas, onJump, onAction) {
    this.jumpPressed = false;
    this.slidePressed = false;
    this.slideHeld = false;
    this.paceUp = false;
    this.paceDown = false;
    this.clickX = -1;
    this.clickY = -1;
    this.clicked = false;
    this.onJump = onJump; // called on jump key / canvas click
    this.onAction = onAction; // called on any key / click (start, restart)
    this._keys = new Set();

    // Space doubles as the start / restart key; arrows never scroll the page.
    window.addEventListener('keydown', (event) => {
      if (event.repeat) return;
      const code = event.code;
      this._keys.add(code);
      if (code === 'ArrowUp' || code === 'KeyW' || code === 'Space') {
        this.jumpPressed = true;
        this.onJump();
        event.preventDefault();
      }
      if (code === 'ArrowDown' || code === 'KeyS') {
        this.slidePressed = true;
        this.slideHeld = true;
        event.preventDefault();
      }
      if (code === 'ArrowRight' || code === 'KeyD') this.paceUp = true;
      if (code === 'ArrowLeft' || code === 'KeyA') this.paceDown = true;
      this.onAction();
    });

    window.addEventListener('keyup', (event) => {
      const code = event.code;
      this._keys.delete(code);
      if (code === 'ArrowDown' || code === 'KeyS') this.slideHeld = false;
      if (code === 'ArrowRight' || code === 'KeyD') this.paceUp = false;
      if (code === 'ArrowLeft' || code === 'KeyA') this.paceDown = false;
    });

    canvas.addEventListener('pointerdown', (event) => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      this.clickX = (event.clientX - rect.left) * scaleX;
      this.clickY = (event.clientY - rect.top) * scaleY;
      this.clicked = true;
      this.onJump();
      this.onAction();
    });
  }

  // The loop calls this after each update so one press is never read twice.
  consumeEdges() {
    this.jumpPressed = false;
    this.slidePressed = false;
    this.clicked = false;
  }

  // True while the player holds a key that should keep the turkey sliding.
  get sliding() {
    return this.slideHeld;
  }
}
