// Keyboard and mouse for Emberhedge. Input only reports intent through
// callbacks; the game state in main.js decides what intent means.
//
//   Arrows / WASD   walk (hold to keep walking, diagonals allowed)
//   Click / drag    mark a path on the ground and walk it
//   P or Esc        pause        R  restart garden
//   M               mute         Enter / Space  confirm

const KEY_DIRS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export function makeInput(canvas, handlers) {
  const held = new Set();
  let dragging = false;

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return; // leave browser shortcuts alone
    if (event.repeat) {
      if (KEY_DIRS[event.code]) event.preventDefault();
      return;
    }
    if (KEY_DIRS[event.code]) {
      held.add(event.code);
      event.preventDefault();
      handlers.onAnyKey?.();
      return;
    }
    switch (event.code) {
      case 'KeyP':
      case 'Escape':
        handlers.onPause?.();
        break;
      case 'KeyR':
        handlers.onRestart?.();
        break;
      case 'KeyM':
        handlers.onMute?.();
        break;
      case 'Enter':
      case 'Space':
        event.preventDefault();
        handlers.onConfirm?.();
        break;
      default:
        break;
    }
  });

  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture?.(event.pointerId);
    dragging = true;
    const point = toLogical(event);
    handlers.onPointerDown?.(point);
  });
  canvas.addEventListener('pointermove', (event) => {
    const point = toLogical(event);
    handlers.onPointerMove?.(point, dragging);
  });
  const release = (event) => {
    if (!dragging) return;
    dragging = false;
    handlers.onPointerUp?.(toLogical(event));
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    /** Current held direction as a unit vector, or null when no key is down. */
    direction() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const dir = KEY_DIRS[code];
        if (dir) {
          x += dir[0];
          y += dir[1];
        }
      }
      if (x === 0 && y === 0) return null;
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    get anyHeld() {
      return held.size > 0;
    },
  };
}
