// 画面下の操作ボタン。押している間はリピートする(App 側で処理)
const BUTTONS = [
  { a: 'left', icon: '◀', label: '左' },
  { a: 'right', icon: '▶', label: '右' },
  { a: 'rot', icon: '⟳', label: '回転' },
  { a: 'down', icon: '▼', label: '下' },
  { a: 'drop', icon: '⤓', label: '即落下', cls: 'painted' },
  { a: 'hold', icon: '⇄', label: 'ホールド' },
];

export default function Controls({ onPress, onRelease }) {
  return (
    <div className="pad">
      {BUTTONS.map((b) => (
        <button
          key={b.a}
          type="button"
          className={b.cls || 'wood'}
          aria-label={b.label}
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture?.(e.pointerId);
            e.currentTarget.classList.add('on');
            onPress(b.a);
          }}
          onPointerUp={(e) => { e.currentTarget.classList.remove('on'); onRelease(b.a); }}
          onPointerCancel={(e) => { e.currentTarget.classList.remove('on'); onRelease(b.a); }}
          onLostPointerCapture={(e) => { e.currentTarget.classList.remove('on'); onRelease(b.a); }}
          onContextMenu={(e) => e.preventDefault()}
        >
          {b.icon}
          <small>{b.label}</small>
        </button>
      ))}
    </div>
  );
}
