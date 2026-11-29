// ゲームのルールと得点計算。React に依存しない純粋なロジック。
export const W = 10;
export const H = 20;
export const CLEAR_MS = 220;
export const LOCK_MS = 500;
const LOCK_RESETS = 15;

export const COLORS = {
  I: '#3fa7d6', O: '#f2c14e', T: '#a565b0', S: '#6dbb5a',
  Z: '#e25a4a', J: '#3d6fc4', L: '#f08a3c',
};

export const SHAPES = {
  I: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
  O: [[1, 1], [1, 1]],
  T: [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
  S: [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
  Z: [[1, 1, 0], [0, 1, 1], [0, 0, 0]],
  J: [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
  L: [[0, 0, 1], [1, 1, 1], [0, 0, 0]],
};

export const MODES = {
  marathon: { name: 'マラソン', desc: '10ラインごとに速くなる。どこまで続く?', rank: 'score' },
  sprint: { name: '40ライン', desc: '40ライン消すまでのタイムを競う', rank: 'time', goal: 40 },
  ultra: { name: '2分アタック', desc: '2分間でどれだけ点を取れるか', rank: 'score', limit: 120000 },
};

const KICKS = [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0], [-1, -1], [1, -1]];
const LINE_PTS = [0, 100, 300, 500, 800];
const TSPIN_PTS = [400, 800, 1200, 1600];

export const rotate = (m, d) => {
  const n = m.length;
  const r = m.map((row) => row.slice());
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) r[y][x] = d > 0 ? m[n - 1 - x][y] : m[x][n - 1 - y];
  }
  return r;
};

export const gravityMs = (level) => Math.max(30, 800 * Math.pow(0.84, level - 1));

export class Game {
  constructor(mode = 'marathon', rand = Math.random) {
    this.mode = mode;
    this.rand = rand;
    this.grid = Array.from({ length: H }, () => Array(W).fill(null));
    this.bag = [];
    this.queue = [];
    this.held = null;
    this.canHold = true;
    this.score = 0;
    this.lines = 0;
    this.level = 1;
    this.combo = -1;
    this.maxCombo = 0;
    this.b2b = false;
    this.pieces = 0;
    this.tspins = 0;
    this.quads = 0;
    this.time = 0;
    this.state = 'play'; // play | over | done
    this.clearing = null;
    this.clearT = 0;
    this.events = [];
    this.spawn();
  }

  takeNext() {
    while (this.queue.length < 5) {
      if (!this.bag.length) {
        const b = Object.keys(SHAPES);
        for (let i = b.length - 1; i > 0; i--) {
          const j = Math.floor(this.rand() * (i + 1));
          [b[i], b[j]] = [b[j], b[i]];
        }
        this.bag = b;
      }
      this.queue.push(this.bag.pop());
    }
    return this.queue.shift();
  }

  spawn(kind) {
    const k = kind || this.takeNext();
    this.cur = { k, m: SHAPES[k].map((r) => r.slice()), x: k === 'O' ? 4 : 3, y: k === 'I' ? -1 : 0 };
    this.dropAcc = 0;
    this.lockT = 0;
    this.lockMoves = 0;
    this.lastRot = false;
    if (this.collides(this.cur)) this.end('over');
  }

  collides(p, dx = 0, dy = 0, m = p.m) {
    for (let y = 0; y < m.length; y++) {
      for (let x = 0; x < m.length; x++) {
        if (!m[y][x]) continue;
        const gx = p.x + x + dx;
        const gy = p.y + y + dy;
        if (gx < 0 || gx >= W || gy >= H) return true;
        if (gy >= 0 && this.grid[gy][gx]) return true;
      }
    }
    return false;
  }

  active() {
    return this.state === 'play' && !this.clearing && !!this.cur;
  }

  ghostY() {
    if (!this.cur) return 0;
    let g = 0;
    while (!this.collides(this.cur, 0, g + 1)) g++;
    return this.cur.y + g;
  }

  grounded() {
    return this.collides(this.cur, 0, 1);
  }

  touched() {
    if (this.lockT > 0 && this.lockMoves < LOCK_RESETS) {
      this.lockT = 0;
      this.lockMoves++;
    }
  }

  move(dx) {
    if (!this.active() || this.collides(this.cur, dx, 0)) return false;
    this.cur.x += dx;
    this.lastRot = false;
    this.touched();
    this.events.push({ type: 'move' });
    return true;
  }

  rotate(d) {
    if (!this.active() || this.cur.k === 'O') return false;
    const m = rotate(this.cur.m, d);
    for (const [ox, oy] of KICKS) {
      if (!this.collides(this.cur, ox, oy, m)) {
        this.cur.m = m;
        this.cur.x += ox;
        this.cur.y += oy;
        this.lastRot = true;
        this.touched();
        this.events.push({ type: 'rotate' });
        return true;
      }
    }
    return false;
  }

  softDrop() {
    if (!this.active() || this.grounded()) return false;
    this.cur.y++;
    this.score += 1;
    this.dropAcc = 0;
    this.lastRot = false;
    return true;
  }

  hardDrop() {
    if (!this.active()) return 0;
    let n = 0;
    while (!this.grounded()) {
      this.cur.y++;
      n++;
    }
    if (n) this.lastRot = false;
    this.score += n * 2;
    this.events.push({ type: 'harddrop', dist: n });
    this.lock();
    return n;
  }

  hold() {
    if (!this.active() || !this.canHold) return false;
    const k = this.cur.k;
    if (this.held) {
      const h = this.held;
      this.held = k;
      this.spawn(h);
    } else {
      this.held = k;
      this.spawn();
    }
    this.canHold = false;
    this.events.push({ type: 'hold' });
    return true;
  }

  // Tスピン判定: 最後の操作が回転で、Tの中心の四隅のうち3つ以上が埋まっている
  isTSpin() {
    const p = this.cur;
    if (p.k !== 'T' || !this.lastRot) return false;
    let n = 0;
    for (const [cx, cy] of [[0, 0], [2, 0], [0, 2], [2, 2]]) {
      const gx = p.x + cx;
      const gy = p.y + cy;
      if (gx < 0 || gx >= W || gy >= H || (gy >= 0 && this.grid[gy][gx])) n++;
    }
    return n >= 3;
  }

  lock() {
    const p = this.cur;
    const tspin = this.isTSpin();
    let lockOut = false;
    for (let y = 0; y < p.m.length; y++) {
      for (let x = 0; x < p.m.length; x++) {
        if (!p.m[y][x]) continue;
        const gy = p.y + y;
        if (gy < 0) lockOut = true;
        else this.grid[gy][p.x + x] = p.k;
      }
    }
    this.pieces++;
    this.cur = null;
    this.canHold = true;
    if (lockOut) {
      this.end('over');
      return;
    }

    const full = [];
    this.grid.forEach((r, i) => { if (r.every(Boolean)) full.push(i); });
    const n = full.length;
    let base = tspin ? TSPIN_PTS[n] : LINE_PTS[n];
    const hard = n > 0 && (n === 4 || tspin);
    let b2b = false;
    if (n > 0) {
      this.combo++;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      if (hard && this.b2b) {
        base *= 1.5;
        b2b = true;
      }
      this.b2b = hard;
    } else {
      this.combo = -1;
    }
    if (tspin) this.tspins++;
    if (n === 4) this.quads++;
    const pc = n > 0 && this.grid.every((r, i) => full.includes(i) || r.every((c) => !c));
    const comboPts = n > 0 && this.combo > 0 ? 50 * this.combo * this.level : 0;
    const pcPts = pc ? 2000 * this.level : 0;
    const points = Math.floor(base * this.level) + comboPts + pcPts;
    this.score += points;

    this.events.push({ type: 'lock' });
    if (n > 0 || tspin) {
      this.events.push({ type: 'clear', lines: n, tspin, b2b, pc, combo: n > 0 ? this.combo : -1, points });
    }
    if (n > 0) {
      this.clearing = full;
      this.clearT = 0;
    } else {
      this.spawn();
    }
  }

  finishClear() {
    const rows = this.clearing;
    const keep = this.grid.filter((_, i) => !rows.includes(i));
    while (keep.length < H) keep.unshift(Array(W).fill(null));
    this.grid = keep;
    this.clearing = null;
    this.lines += rows.length;
    const lv = Math.min(20, Math.floor(this.lines / 10) + 1);
    if (lv > this.level) {
      this.level = lv;
      this.events.push({ type: 'levelup', level: lv });
    }
    const goal = MODES[this.mode].goal;
    if (goal && this.lines >= goal) {
      this.end('done');
      return;
    }
    this.spawn();
  }

  end(state) {
    if (this.state !== 'play') return;
    this.state = state;
    this.events.push({ type: state });
  }

  step(dt) {
    if (this.state !== 'play') return;
    this.time += dt;
    const limit = MODES[this.mode].limit;
    if (limit && this.time >= limit) {
      this.time = limit;
      this.end('done');
      return;
    }
    if (this.clearing) {
      this.clearT += dt;
      if (this.clearT >= CLEAR_MS) this.finishClear();
      return;
    }
    if (!this.cur) return;
    if (this.grounded()) {
      this.lockT += dt;
      if (this.lockT >= LOCK_MS) this.lock();
    } else {
      this.lockT = 0;
      this.dropAcc += dt;
      const g = gravityMs(this.level);
      while (this.dropAcc >= g && !this.grounded()) {
        this.cur.y++;
        this.dropAcc -= g;
        this.lastRot = false;
      }
    }
  }

  drain() {
    const e = this.events;
    this.events = [];
    return e;
  }
}
