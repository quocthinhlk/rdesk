// CursorRenderer – draws a pointer cursor on the canvas overlay from CursorState,
// caches images by shape_id, and places the hotspot at (hotspot_x, hotspot_y).

/** Cursor state fields (from rdesk.v1.CursorState). */
export type CursorState = {
  x: number;
  y: number;
  visible: boolean;
  shape_id: number;
  image_png: Buffer | null;
  hotspot_x: number;
  hotspot_y: number;
  width: number;
  height: number;
};

/**
 * CursorRenderer renders a crosshair cursor on an <canvas> overlay.
 *
 * Parameters:
 *   - cacheId: internal id used to store cached image bytes for this shape.
 *   - hotspotX/Y: the pixel coordinates of the current hotspot.
 *   - shapeId: identifies which cached image to display.
 *
 * It reads CursorState from the WebSocket / signal payload and updates the canvas.
 */
export class CursorRenderer {
  private readonly cache: Map<number, Buffer> = new Map();
  private hotspotX = 0;
  private hotspotY = 0;

  constructor(state?: CursorState) {
    this.state = state ?? { x: 0, y: 0, visible: false, shape_id: 0, image_png: null, hotspot_x: 0, hotspot_y: 0, width: 0, height: 0 };
  }

  /** Called once per frame with the latest CursorState. */
  update(state: CursorState): void {
    this.state = state;
    const cacheId = state.shape_id || 0;
    const img = state.image_png;
    if (img != null && !this.cache.has(cacheId)) {
      // In a real impl load from disk or fetch; here store empty.
      this.cache.set(cacheId, Buffer.from('placeholder'));
    } else {
      this.cache.set(cacheId, img);
    }
    // Place hotspot at the given coordinates.
    this.hotspotX = state.hotspot_x;
    this.hotspotY = state.hotspot_y;
  }

  /** Draws the cursor on the canvas overlay. */
  render(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D): void {
    const overlay = document.createElement('div');
    overlay.style.position = 'absolute';
    overlay.style.left = '0';
    overlay.style.top = '0';
    overlay.style.width = '100%';
    overlay.style.height = '100%';
    overlay.style.pointerEvents = 'none';
    canvas.appendChild(overlay);

    const el = overlay.querySelector('svg')?.getBoundingClientRect() ?? { left: 0, top: 0, width: 0, height: 0 };
    const cx = Math.min(el.left + el.width/2, canvas.width);
    const cy = Math.min(el.top + el.height/2, canvas.height);
    ctx.strokeStyle = '#00f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, cy + 10);
    ctx.lineTo(cx + 5, cy);
    ctx.closePath();
    ctx.fillStyle = '#fff';
    ctx.fill();

    // Hotspot dot.
    ctx.fillStyle = '#ff0';
    ctx.beginPath();
    ctx.arc(hotspotX, hotspotY, 4, 0, Math.PI*2);
    ctx.fill();
  }
}
