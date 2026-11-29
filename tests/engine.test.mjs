import { Game, H, W } from '../src/game/engine.js';
import assert from 'node:assert';
const run=(g,ms)=>{for(let t=0;t<ms;t+=16)g.step(16)};
// 1. 4段消し + 全消し
{ const g=new Game('marathon');
  for(let y=H-4;y<H;y++)for(let x=0;x<W-1;x++)g.grid[y][x]='Z';
  g.cur={k:'I',m:[[0,1,0,0],[0,1,0,0],[0,1,0,0],[0,1,0,0]],x:W-2,y:0};
  g.hardDrop(); const ev=g.drain(); const c=ev.find(e=>e.type==='clear');
  assert.equal(c.lines,4); assert.ok(c.pc,'全消し'); run(g,300); assert.equal(g.lines,4);
  assert.ok(g.grid.every(r=>r.every(v=>!v))); console.log('quad+pc ok', g.score); }
// 2. Tスピンダブル
{ const g=new Game('marathon');
  // 穴: x=1..3 列に T の形の穴
  for(let y=H-2;y<H;y++)for(let x=0;x<W;x++)g.grid[y][x]='J';
  g.grid[H-2][1]=g.grid[H-2][2]=g.grid[H-2][3]=null; g.grid[H-1][2]=null;
  g.grid[H-3][1]='J'; // 上の角
  g.cur={k:'T',m:[[0,0,0],[1,1,1],[0,1,0]],x:1,y:H-3}; g.lastRot=true;
  g.lock(); const c=g.drain().find(e=>e.type==='clear');
  assert.ok(c&&c.tspin,'tspin'); assert.equal(c.lines,2); console.log('tspin double ok',c.points); }
// 3. 40ラインでクリア
{ const g=new Game('sprint'); g.lines=39;
  for(let x=0;x<W-1;x++)g.grid[H-1][x]='S';
  g.cur={k:'I',m:[[0,1,0,0],[0,1,0,0],[0,1,0,0],[0,1,0,0]],x:W-2,y:0}; g.hardDrop(); run(g,300);
  assert.equal(g.state,'done'); console.log('sprint done ok'); }
// 4. 2分で終了
{ const g=new Game('ultra'); let n=0; while(g.state==='play'&&n<20000){g.step(16); if(n%5===0)g.hardDrop(); n++;}
  console.log('ultra end', g.state, Math.round(g.time)); }
// 5. 積み上げでゲームオーバー、7種バッグ
{ const g=new Game('marathon'); const seen=new Set([g.cur.k,...g.queue,...g.bag]); assert.equal(seen.size,7);
  let i=0; while(g.state==='play'&&i<500){g.hardDrop(); g.step(16); i++;} assert.equal(g.state,'over'); console.log('gameover ok after',g.pieces,'pieces'); }
// 6. ホールド
{ const g=new Game(); const k=g.cur.k; g.hold(); assert.equal(g.held,k); assert.equal(g.hold(),false); g.hardDrop(); assert.equal(g.canHold,true); console.log('hold ok'); }
