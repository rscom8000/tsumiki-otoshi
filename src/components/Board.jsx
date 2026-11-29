import { useEffect, useRef } from 'react';
import { W, H, COLORS, CLEAR_MS } from '../game/engine.js';
import { drawBlock, fitCanvas } from '../game/draw.js';

// 盤面。毎フレーム game の状態をそのままキャンバスに描く。
// 盤面へのタッチ: タップ=回転 / 横ドラッグ=移動 / 下ドラッグ=ゆっくり落とす / 下フリック=即落下
export default function Board({ gameRef, cell, ghost, onAction, children }) {
  const cvRef = useRef(null);
  const gesture = useRef(null);

  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const cv = cvRef.current;
      if (cv) {
        const s = cell;
        const c = fitCanvas(cv, W * s, H * s);
        c.fillStyle = '#24170e';
        c.fillRect(0, 0, W * s, H * s);
        c.strokeStyle = 'rgba(255,220,170,.06)';
        c.lineWidth = 1;
        for (let x = 1; x < W; x++) { c.beginPath(); c.moveTo(x * s + 0.5, 0); c.lineTo(x * s + 0.5, H * s); c.stroke(); }
        for (let y = 1; y < H; y++) { c.beginPath(); c.moveTo(0, y * s + 0.5); c.lineTo(W * s, y * s + 0.5); c.stroke(); }
        const g = gameRef.current;
        if (g) {
          for (let y = 0; y < H; y++) {
            for (let x = 0; x < W; x++) if (g.grid[y][x]) drawBlock(c, x * s, y * s, s, COLORS[g.grid[y][x]]);
          }
          if (g.clearing) {
            const t = Math.min(1, g.clearT / CLEAR_MS);
            c.fillStyle = `rgba(255,245,220,${0.85 * (1 - t) + 0.15})`;
            for (const r of g.clearing) c.fillRect((W * s * t) / 2, r * s, W * s * (1 - t), s);
          }
          const p = g.cur;
          if (p && g.state === 'play') {
            const gy = g.ghostY();
            for (let y = 0; y < p.m.length; y++) {
              for (let x = 0; x < p.m.length; x++) {
                if (!p.m[y][x]) continue;
                const px = (p.x + x) * s;
                if (ghost && gy !== p.y) {
                  c.globalAlpha = 0.55;
                  c.strokeStyle = COLORS[p.k];
                  c.lineWidth = 2;
                  c.strokeRect(px + 2, (gy + y) * s + 2, s - 4, s - 4);
                  c.globalAlpha = 1;
                }
                if (p.y + y >= 0) drawBlock(c, px, (p.y + y) * s, s, COLORS[p.k]);
              }
            }
          }
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [gameRef, cell, ghost]);

  const down = (e) => {
    const g = gameRef.current;
    if (!g || g.state !== 'play') return;
    e.preventDefault();
    cvRef.current.setPointerCapture?.(e.pointerId);
    gesture.current = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false };
  };
  const move = (e) => {
    const gs = gesture.current;
    if (!gs) return;
    while (Math.abs(e.clientX - gs.x) >= cell) {
      const d = Math.sign(e.clientX - gs.x);
      onAction('left-right', d);
      gs.x += d * cell;
      gs.moved = true;
    }
    if (e.clientY - gs.y >= cell * 1.2 && Math.abs(e.clientX - gs.sx) < cell) {
      onAction('down');
      gs.y += cell;
      gs.moved = true;
    }
  };
  const up = (e) => {
    const gs = gesture.current;
    if (!gs) return;
    const dy = e.clientY - gs.sy;
    const dt = performance.now() - gs.t;
    if (dy > cell * 2.5 && dt < 260 && Math.abs(e.clientX - gs.sx) < cell * 1.5) onAction('drop');
    else if (!gs.moved && dt < 300) onAction('rot');
    gesture.current = null;
  };

  return (
    <div className="bwrap" style={{ width: W * cell, height: H * cell }}>
      <canvas
        ref={cvRef}
        className="board"
        aria-label="ゲーム盤面"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => { gesture.current = null; }}
      />
      {children}
    </div>
  );
}
