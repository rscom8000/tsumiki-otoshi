import { useState } from 'react';
import { MODES } from '../game/engine.js';
import { formatTime } from '../lib/storage.js';

const recordText = (mode, r) => (MODES[mode].rank === 'time' ? formatTime(r.time) : `${r.score.toLocaleString()} 点`);

function RankList({ mode, list, highlight = -1 }) {
  if (!list.length) return <p className="empty">まだ記録がありません</p>;
  return (
    <ol className="rank">
      {list.map((r, i) => (
        <li key={i} className={i === highlight ? 'me' : undefined}>
          <span className="pos">{i + 1}</span>
          <b>{recordText(mode, r)}</b>
          <span className="sub">{r.date}</span>
        </li>
      ))}
    </ol>
  );
}

export function Menu({ ranks, settings, onStart, onSetting }) {
  const [view, setView] = useState(null);
  if (view) {
    return (
      <div className="ov">
        <h3>{MODES[view].name}の記録</h3>
        <RankList mode={view} list={ranks[view]} />
        <button type="button" className="ghost-btn wood" onClick={() => setView(null)}>もどる</button>
      </div>
    );
  }
  return (
    <div className="ov menu">
      <h3>モードをえらぶ</h3>
      <div className="modes">
        {Object.entries(MODES).map(([id, m]) => (
          <div key={id} className="mode">
            <button type="button" className="go painted" onClick={() => onStart(id)}>{m.name}</button>
            <p>{m.desc}</p>
            <button type="button" className="best" onClick={() => setView(id)}>
              ベスト {ranks[id][0] ? recordText(id, ranks[id][0]) : '—'} ›
            </button>
          </div>
        ))}
      </div>
      <div className="toggles" role="group" aria-label="設定">
        {[['sound', '効果音'], ['ghost', '落下位置'], ['vibrate', '振動']].map(([k, label]) => (
          <button key={k} type="button" aria-pressed={settings[k]} onClick={() => onSetting(k, !settings[k])}>
            {label} {settings[k] ? 'オン' : 'オフ'}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Pause({ onResume, onQuit }) {
  return (
    <div className="ov">
      <h3>一時停止</h3>
      <button type="button" className="go painted" onClick={onResume}>つづける</button>
      <button type="button" className="ghost-btn wood" onClick={onQuit}>やめてメニューへ</button>
    </div>
  );
}

export function Result({ result, onRetry, onMenu }) {
  const { mode, state, game, place, ranks } = result;
  const timeMode = MODES[mode].rank === 'time';
  const cleared = state === 'done';
  const title = cleared ? (timeMode ? 'クリア!' : 'タイムアップ!') : 'ゲームオーバー';
  const main = timeMode
    ? (cleared ? formatTime(game.time) : `${game.lines} / ${MODES[mode].goal} ライン`)
    : `${game.score.toLocaleString()} 点`;
  return (
    <div className="ov result">
      <h3>{title}</h3>
      <div className="big">{main}</div>
      {place === 0 && <div className="badge">ベスト更新!</div>}
      {place > 0 && <div className="badge soft">{place + 1} 位に入りました</div>}
      <dl className="stats">
        <dt>ライン</dt><dd>{game.lines}</dd>
        <dt>タイム</dt><dd>{formatTime(game.time)}</dd>
        <dt>ブロック</dt><dd>{game.pieces}</dd>
        <dt>最大コンボ</dt><dd>{Math.max(0, game.maxCombo)}</dd>
        <dt>4段消し</dt><dd>{game.quads}</dd>
        <dt>Tスピン</dt><dd>{game.tspins}</dd>
      </dl>
      {timeMode && !cleared ? null : <RankList mode={mode} list={ranks[mode]} highlight={place} />}
      <div className="btns">
        <button type="button" className="go painted" onClick={onRetry}>もう一回</button>
        <button type="button" className="ghost-btn wood" onClick={onMenu}>メニュー</button>
      </div>
    </div>
  );
}
