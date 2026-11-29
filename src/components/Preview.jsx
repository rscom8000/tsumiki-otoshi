import { useEffect, useRef } from 'react';
import { SHAPES, COLORS } from '../game/engine.js';
import { drawBlock, fitCanvas } from '../game/draw.js';

// ホールドとネクストの小さな表示
export default function Preview({ pieces, slot, dim = false }) {
  const ref = useRef(null);
  const key = pieces.join(',');

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const w = cv.parentElement.clientWidth - 16;
    const h = slot * pieces.length;
    const c = fitCanvas(cv, w, h);
    c.clearRect(0, 0, w, h);
    pieces.forEach((k, i) => {
      if (!k) return;
      const m = SHAPES[k];
      const rows = m.map((r, y) => (r.some(Boolean) ? y : -1)).filter((v) => v >= 0);
      const cols = [...Array(m.length).keys()].filter((x) => m.some((r) => r[x]));
      const bs = Math.min(w / 4.6, slot / 2.6);
      const ox = (w - cols.length * bs) / 2 - cols[0] * bs;
      const oy = i * slot + (slot - rows.length * bs) / 2 - rows[0] * bs;
      for (let y = 0; y < m.length; y++) {
        for (let x = 0; x < m.length; x++) if (m[y][x]) drawBlock(c, ox + x * bs, oy + y * bs, bs, COLORS[k], dim ? 0.4 : 1, x + y * 2);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, slot, dim]);

  return <canvas ref={ref} className="preview" />;
}
