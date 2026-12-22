// Keyboard + mouse input. Keys drive the kart; the mouse clicks menu
// buttons, fires the item, and can hold left/right thirds to steer.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: 0, y: 0, down: false, clicked: false };
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    });
    canvas.addEventListener('mousedown', () => { this.mouse.down = true; this.mouse.clicked = true; });
    window.addEventListener('mouseup', () => { this.mouse.down = false; });
  }
  down(...codes) { return codes.some((c) => this.keys.has(c)); }
  hit(...codes) { return codes.some((c) => this.pressed.has(c)); }
  kartInput(canvasWidth) {
    let throttle = 0, steer = 0;
    if (this.down('ArrowUp', 'KeyW')) throttle = 1;
    if (this.down('ArrowDown', 'KeyS')) throttle = -1;
    if (this.down('ArrowLeft', 'KeyA')) steer = -1;
    if (this.down('ArrowRight', 'KeyD')) steer = 1;
    if (this.mouse.down && throttle === 0) {
      throttle = 1;
      if (this.mouse.x < canvasWidth * 0.38) steer = -1;
      else if (this.mouse.x > canvasWidth * 0.62) steer = 1;
    }
    return { throttle, steer, drift: this.down('Space', 'ShiftLeft', 'ShiftRight') };
  }
  endFrame() { this.pressed.clear(); this.mouse.clicked = false; }
}
