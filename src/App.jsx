import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Game, MODES, W, H } from './game/engine.js';
import Board from './components/Board.jsx';
import Preview from './components/Preview.jsx';
import Controls from './components/Controls.jsx';
import { Menu, Pause, Result } from './components/Screens.jsx';
import { canVibrate, haptic, sfx, setSoundEnabled, unlockAudio, vibrate } from './lib/sound.js';
import { addRecord, formatTime, loadRanks, loadSettings, saveSettings } from './lib/storage.js';

const KEYS = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'down', ArrowUp: 'rot',
  KeyX: 'rot', KeyZ: 'rotL', Space: 'drop', KeyC: 'hold', ShiftLeft: 'hold', ShiftRight: 'hold',
};
const REPEAT = { left: [170, 50], right: [170, 50], down: [60, 35] };
const SIDE_W = 92;
let popId = 0;

function popupFor(e) {
  const out = [];
  if (e.type === 'clear') {
    if (e.pc) out.push('全消し!!');
    if (e.tspin) out.push(`Tスピン${['', 'シングル', 'ダブル', 'トリプル'][e.lines] || ''}`);
    else if (e.lines >= 2) out.push(['', '', '2段消し', '3段消し', '4段消し!'][e.lines]);
    if (e.b2b) out.unshift('れんぞく');
    if (e.combo > 0) out.push(`${e.combo} コンボ`);
    if (out.length && e.points) out.push(`+${e.points.toLocaleString()}`);
  } else if (e.type === 'levelup') {
    out.push(`レベル ${e.level}`);
  }
  return out;
}

export default function App() {
  const gameRef = useRef(null);
  const [screen, setScreenState] = useState('menu'); // menu | play | pause | result
  const screenRef = useRef('menu');
  const [mode, setMode] = useState('marathon');
  const [settings, setSettings] = useState(loadSettings);
  const settingsRef = useRef(settings);
  const [ranks, setRanks] = useState(loadRanks);
  const [hud, setHud] = useState(null);
  const hudSig = useRef('');
  const [popups, setPopups] = useState([]);
  const [result, setResult] = useState(null);
  const [cell, setCell] = useState(24);
  const cellRef = useRef(24);
  const held = useRef({});
  const wrapRef = useRef(null);

  const setScreen = (s) => {
    screenRef.current = s;
    setScreenState(s);
  };

  useEffect(() => {
    settingsRef.current = settings;
    setSoundEnabled(settings.sound);
    saveSettings(settings);
  }, [settings]);

  const start = useCallback((m) => {
    unlockAudio();
    gameRef.current = new Game(m);
    held.current = {};
    hudSig.current = '';
    setMode(m);
    setPopups([]);
    setResult(null);
    setScreen('play');
  }, []);

  const act = useCallback((a, d) => {
    const g = gameRef.current;
    if (!g || screenRef.current !== 'play') return;
    if (a === 'left') g.move(-1);
    else if (a === 'right') g.move(1);
    else if (a === 'left-right') g.move(d);
    else if (a === 'rot') g.rotate(1);
    else if (a === 'rotL') g.rotate(-1);
    else if (a === 'down') g.softDrop();
    else if (a === 'drop') g.hardDrop();
    else if (a === 'hold') g.hold();
  }, []);

  // iPhone の触覚はタップの処理の中でしか効かないので、即落下はここで鳴らす
  const tapFeedback = useCallback((a) => {
    if (a === 'drop' && !canVibrate && settingsRef.current.vibrate) haptic();
  }, []);

  const press = useCallback((a) => {
    unlockAudio();
    if (screenRef.current !== 'play') return;
    act(a);
    tapFeedback(a);
    if (REPEAT[a]) held.current[a] = { t: 0, first: true };
  }, [act, tapFeedback]);

  const release = useCallback((a) => {
    delete held.current[a];
  }, []);

  const pause = useCallback(() => {
    if (screenRef.current === 'play') {
      held.current = {};
      setScreen('pause');
    } else if (screenRef.current === 'pause') {
      setScreen('play');
    }
  }, []);

  const finish = useCallback((g) => {
    const timeMode = MODES[g.mode].rank === 'time';
    if (g.state === 'done') sfx.done(); else sfx.over();
    if (settingsRef.current.vibrate) vibrate(g.state === 'done' ? [40, 60, 40] : 200);
    let place = -1;
    let next = loadRanks();
    if (!(timeMode && g.state !== 'done')) {
      const rec = { score: g.score, lines: g.lines, time: Math.round(g.time), date: new Date().toLocaleDateString('ja-JP') };
      ({ ranks: next, place } = addRecord(g.mode, rec));
    }
    setRanks(next);
    setResult({ mode: g.mode, state: g.state, game: g, place, ranks: next });
    setScreen('result');
  }, []);

  // ゲームの進行(毎フレーム)
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const frame = (t) => {
      const dt = Math.min(100, t - last);
      last = t;
      const g = gameRef.current;
      if (g && screenRef.current === 'play') {
        g.step(dt);
        for (const [a, h] of Object.entries(held.current)) {
          h.t += dt;
          const [first, rep] = REPEAT[a];
          if (h.t >= (h.first ? first : rep)) {
            h.t = 0;
            h.first = false;
            act(a);
          }
        }
        const s = settingsRef.current;
        const newPops = [];
        for (const e of g.drain()) {
          if (e.type === 'move') sfx.move();
          else if (e.type === 'rotate') sfx.rotate();
          else if (e.type === 'hold') sfx.hold();
          else if (e.type === 'harddrop') { sfx.harddrop(); if (s.vibrate) vibrate(15); }
          else if (e.type === 'lock') sfx.lock();
          else if (e.type === 'clear') {
            sfx.clear(e.lines, e.tspin || e.pc || e.b2b);
            if (s.vibrate && e.lines >= 2) vibrate(e.lines * 15);
          } else if (e.type === 'levelup') sfx.levelup();
          const text = popupFor(e);
          if (text.length) newPops.push({ id: ++popId, text, big: e.type === 'clear' && (e.lines === 4 || e.pc || e.tspin) });
        }
        if (newPops.length) {
          setPopups((p) => [...p.slice(-2), ...newPops]);
          const ids = newPops.map((p) => p.id);
          setTimeout(() => setPopups((p) => p.filter((x) => !ids.includes(x.id))), 1200);
        }
        const limit = MODES[g.mode].limit;
        const clock = limit ? limit - g.time : g.time;
        const sig = [g.score, g.lines, g.level, g.held, g.canHold, g.queue.slice(0, 3).join(''), Math.floor(clock / 100)].join('|');
        if (sig !== hudSig.current) {
          hudSig.current = sig;
          setHud({ score: g.score, lines: g.lines, level: g.level, held: g.held, canHold: g.canHold, next: g.queue.slice(0, 3), clock });
        }
        if (g.state !== 'play') finish(g);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [act, finish]);

  // キーボード
  useEffect(() => {
    const down = (e) => {
      if (e.code === 'KeyP' || e.code === 'Escape') { pause(); e.preventDefault(); return; }
      if (e.code === 'Enter' && screenRef.current !== 'play') {
        if (screenRef.current === 'pause') pause(); else start(screenRef.current === 'result' && result ? result.mode : mode);
        e.preventDefault();
        return;
      }
      const a = KEYS[e.code];
      if (!a) return;
      e.preventDefault();
      if (!e.repeat) press(a);
    };
    const up = (e) => { const a = KEYS[e.code]; if (a) release(a); };
    const hide = () => { if (document.hidden && screenRef.current === 'play') pause(); };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    document.addEventListener('visibilitychange', hide);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [mode, result, pause, press, release, start]);

  // 画面の高さに収まるようにマスの大きさを決める
  const fit = useCallback(() => {
    const el = wrapRef.current;
    if (!el) return;
    const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    const avW = Math.min(560, window.innerWidth) - 24 - 20 - 10 - SIDE_W;
    const overhead = el.getBoundingClientRect().height - H * cellRef.current;
    const c = Math.max(12, Math.min(34, Math.floor(avW / W), Math.floor((vh - overhead - 2) / H)));
    if (c !== cellRef.current) {
      cellRef.current = c;
      setCell(c);
    }
  }, []);
  useLayoutEffect(() => { fit(); }, [fit, cell, screen]);
  useEffect(() => {
    window.addEventListener('resize', fit);
    window.visualViewport?.addEventListener('resize', fit);
    document.fonts?.ready.then(fit);
    return () => {
      window.removeEventListener('resize', fit);
      window.visualViewport?.removeEventListener('resize', fit);
    };
  }, [fit]);

  const m = MODES[mode];
  const slot = Math.round(cell * 2.2);
  const playing = screen === 'play' || screen === 'pause';

  return (
    <div className="wrap" ref={wrapRef}>
      <header>
        <h1>WOOD <b>STACK</b></h1>
        {playing && <span className="chip wood">{m.name}</span>}
        <button type="button" className="pause wood" onClick={pause} disabled={!playing}>
          {screen === 'pause' ? 'つづける' : '一時停止'}
        </button>
      </header>
      <div className="case" style={{ gridTemplateColumns: `${W * cell}px minmax(0,1fr)` }}>
        <Board gameRef={gameRef} cell={cell} ghost={settings.ghost} onAction={(a, d) => { unlockAudio(); act(a, d); if (screenRef.current === 'play') tapFeedback(a); }}>
          <div className="pops" aria-live="polite">
            {popups.map((p) => (
              <div key={p.id} className={p.big ? 'pop big' : 'pop'}>
                {p.text.map((t, i) => <span key={i}>{t}</span>)}
              </div>
            ))}
          </div>
        </Board>
        <div className="side">
          <div className="box"><h2>ホールド</h2><Preview pieces={[hud?.held]} slot={slot} dim={hud ? !hud.canHold : false} /></div>
          <div className="box"><h2>ネクスト</h2><Preview pieces={hud?.next || []} slot={slot} /></div>
          <div className="box st">
            <h2>{m.rank === 'time' ? 'のこり' : 'スコア'}</h2>
            <div className="num">{m.rank === 'time' ? Math.max(0, m.goal - (hud?.lines || 0)) : (hud?.score || 0).toLocaleString()}</div>
            <div className="row"><span>{m.limit ? 'のこり' : 'タイム'}</span><b>{formatTime(hud?.clock ?? (m.limit || 0))}</b></div>
            <div className="row"><span>ライン</span><b>{hud?.lines || 0}</b></div>
            <div className="row"><span>レベル</span><b>{hud?.level || 1}</b></div>
          </div>
        </div>
        {screen === 'menu' && (
          <Menu ranks={ranks} settings={settings} onStart={start} onSetting={(k, v) => { if (k === 'vibrate' && v) haptic(); if (k === 'sound' && v) { setSoundEnabled(true); unlockAudio(); sfx.rotate(); } setSettings((s) => ({ ...s, [k]: v })); }} />
        )}
        {screen === 'pause' && <Pause onResume={pause} onQuit={() => { gameRef.current = null; setHud(null); setScreen('menu'); }} />}
        {screen === 'result' && result && (
          <Result result={result} onRetry={() => start(result.mode)} onMenu={() => { gameRef.current = null; setHud(null); setScreen('menu'); }} />
        )}
      </div>
      <Controls onPress={press} onRelease={release} />
      <p className="keys">← → 移動 / ↑・X 回転 / Z 左回転 / ↓ 下 / スペース 即落下 / C ホールド / P 一時停止 / Enter スタート</p>
    </div>
  );
}
