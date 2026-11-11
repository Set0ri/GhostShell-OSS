/**
 * Window Resizer Component
 * Provides 8-direction edge and corner drag-to-resize handles for frameless
 * transparent Electron desktop windows, maintaining strict Zero Borders Policy,
 * smooth 60/90fps dragging, minimum bounds enforcement (800x520), and maximize sync.
 */

class WindowResizer {
  constructor(app = null) {
    this.app = app;
    this.handles = [];
    this.isDragging = false;
    this.activeDirection = null;
    this.startBounds = null;
    this.startPointer = null;
    this.isMaximized = false;

    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
  }

  init() {
    if (typeof document === 'undefined') return;
    this.attachHandles();
    this.checkMaximized();
  }

  attachHandles() {
    if (typeof document === 'undefined' || !document.body) return;

    // Prevent duplicate injections
    if (document.querySelector('.window-resize-handle')) return;

    const directions = [
      'top',
      'bottom',
      'left',
      'right',
      'top-left',
      'top-right',
      'bottom-left',
      'bottom-right'
    ];

    directions.forEach(dir => {
      const handle = document.createElement('div');
      handle.className = `window-resize-handle handle-${dir}`;
      handle.setAttribute('data-direction', dir);
      handle.addEventListener('pointerdown', (e) => this._onPointerDown(e, dir));
      document.body.appendChild(handle);
      this.handles.push(handle);
    });
  }

  removeHandles() {
    this.handles.forEach(h => {
      if (h && h.parentNode) h.parentNode.removeChild(h);
    });
    this.handles = [];
  }

  async checkMaximized() {
    if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.isWindowMaximized === 'function') {
      try {
        const isMax = await window.ghostShellApi.isWindowMaximized();
        this.setMaximized(isMax);
      } catch (err) {
        console.warn('[WindowResizer] Could not check maximized state:', err);
      }
    }
  }

  setMaximized(isMax) {
    this.isMaximized = !!isMax;
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.toggle('maximized', this.isMaximized);
    }
    const maxBtn = typeof document !== 'undefined' ? document.getElementById('btnMaximize') : null;
    if (maxBtn) {
      maxBtn.textContent = this.isMaximized ? '❐' : '□';
      maxBtn.title = this.isMaximized ? 'Restore Window' : 'Maximize / Restore Window';
    }
  }

  async _onPointerDown(e, direction) {
    if (e.button !== 0 || this.isMaximized) return; // Only primary mouse button and non-maximized
    e.preventDefault();
    e.stopPropagation();

    this.isDragging = true;
    this.activeDirection = direction;
    this.startPointer = { x: e.screenX, y: e.screenY };

    if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.getWindowBounds === 'function') {
      try {
        this.startBounds = await window.ghostShellApi.getWindowBounds();
      } catch (err) {
        this.startBounds = {
          x: window.screenX || 0,
          y: window.screenY || 0,
          width: window.outerWidth || 1180,
          height: window.outerHeight || 780
        };
      }
    } else if (typeof window !== 'undefined') {
      this.startBounds = {
        x: window.screenX || 0,
        y: window.screenY || 0,
        width: window.outerWidth || 1180,
        height: window.outerHeight || 780
      };
    } else {
      this.startBounds = { x: 0, y: 0, width: 1180, height: 780 };
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('pointermove', this._onPointerMove);
      window.addEventListener('pointerup', this._onPointerUp);
    }
  }

  _onPointerMove(e) {
    if (!this.isDragging || !this.startBounds || !this.startPointer) return;

    const dx = e.screenX - this.startPointer.x;
    const dy = e.screenY - this.startPointer.y;

    const newBounds = WindowResizer.calculateNewBounds(
      this.activeDirection,
      this.startBounds,
      dx,
      dy,
      800,
      520
    );

    if (typeof window !== 'undefined' && window.ghostShellApi && typeof window.ghostShellApi.setWindowBounds === 'function') {
      window.ghostShellApi.setWindowBounds(newBounds);
    }
  }

  _onPointerUp() {
    this.isDragging = false;
    this.activeDirection = null;
    this.startBounds = null;
    this.startPointer = null;

    if (typeof window !== 'undefined') {
      window.removeEventListener('pointermove', this._onPointerMove);
      window.removeEventListener('pointerup', this._onPointerUp);
    }
  }

  /**
   * Pure calculation helper for responsive window resizing across 8 directions.
   * Ensures minimum width (800) and height (520) constraints.
   */
  static calculateNewBounds(direction, startBounds, dx, dy, minWidth = 800, minHeight = 520) {
    let { x, y, width, height } = { ...startBounds };

    // Horizontal calculations
    if (direction.includes('right')) {
      width = Math.max(minWidth, startBounds.width + dx);
    } else if (direction.includes('left')) {
      const targetWidth = Math.max(minWidth, startBounds.width - dx);
      x = startBounds.x + (startBounds.width - targetWidth);
      width = targetWidth;
    }

    // Vertical calculations
    if (direction.includes('bottom')) {
      height = Math.max(minHeight, startBounds.height + dy);
    } else if (direction.includes('top')) {
      const targetHeight = Math.max(minHeight, startBounds.height - dy);
      y = startBounds.y + (startBounds.height - targetHeight);
      height = targetHeight;
    }

    return {
      x: Math.round(x),
      y: Math.round(y),
      width: Math.round(width),
      height: Math.round(height)
    };
  }
}

if (typeof module !== 'undefined') {
  module.exports = { WindowResizer };
}
