// 面取りした木の積み木を 1 マス描く
export function drawBlock(c, x, y, s, color, alpha = 1) {
  c.globalAlpha = alpha;
  const b = Math.max(2, s * 0.14);
  c.fillStyle = color;
  c.fillRect(x, y, s, s);
  c.fillStyle = 'rgba(255,255,255,.38)';
  c.beginPath();
  c.moveTo(x, y); c.lineTo(x + s, y); c.lineTo(x + s - b, y + b);
  c.lineTo(x + b, y + b); c.lineTo(x + b, y + s - b); c.lineTo(x, y + s);
  c.fill();
  c.fillStyle = 'rgba(0,0,0,.28)';
  c.beginPath();
  c.moveTo(x + s, y + s); c.lineTo(x, y + s); c.lineTo(x + b, y + s - b);
  c.lineTo(x + s - b, y + s - b); c.lineTo(x + s - b, y + b); c.lineTo(x + s, y);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,.12)';
  c.fillRect(x + s * 0.32, y + s * 0.32, s * 0.36, s * 0.36);
  c.strokeStyle = 'rgba(0,0,0,.35)';
  c.lineWidth = 1;
  c.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);
  c.globalAlpha = 1;
}

// キャンバスを CSS ピクセルサイズに合わせ、高解像度でくっきり描けるようにする
export function fitCanvas(cv, w, h) {
  const dpr = window.devicePixelRatio || 1;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
  }
  cv.style.width = `${w}px`;
  cv.style.height = `${h}px`;
  const c = cv.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  return c;
}
