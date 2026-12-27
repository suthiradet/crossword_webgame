import test from 'node:test';
import assert from 'node:assert/strict';
import { Lobby } from '../server/rooms.js';
import { RealMode, seats, cast, letter } from '../public/js/real-mode.js';
import { readFileSync } from 'node:fs';

test('2–4 players, all perspectives, unique models and no self opponent',()=>{
  for(let n=2;n<=4;n++) for(let me=0;me<n;me++){
    const v={me,players:Array.from({length:n},()=>({char:2}))};
    assert.deepEqual(new Set([me,...seats(v).map(p=>p.i)]),new Set(v.players.keys()));
    assert.deepEqual(cast(v).sort(),[0,1,2]);
    assert.equal(seats(v).length,n-1);
  }
});
test('room poses are validated, scoped and throttled',()=>{
  const l=new Lobby({}), inbox=[], a={token:'a'}, b={send:m=>inbox.push(m)};
  a.room={game:{},seats:[{c:a},{c:b}]};
  for(const m of [{kind:'bad'},{kind:'look',target:4},{kind:'look',target:1},{kind:'wave'}]) l.handle(a,{t:'pose',...m});
  assert.deepEqual(inbox,[{t:'pose',i:0,kind:'look',target:1}]);l.close();
});
test('renderer mirrors pending, confirmed, blank and challenged tiles',()=>{
  const v={me:0,players:[{name:'A'},{name:'B',n:3}]};
  const mode=new RealMode(null,()=>v);
  const person=()=>({rack:{},root:{},tiles:Array.from({length:7},()=>({}))});
  const s={board2:new Map(),people:[person(),person(),person()],spot:{},cellPos:(r,c)=>[r,c],put({l,r,c}){const o={userData:{l},position:{copy(p){this.p=p}},removeFromParent(){}};this.board2.set(r*15+c,o);return o;}};
  const t={inset:{b:80},board:new Map(),pending:new Map(),ghost:{},cursor:{}};
  mode.controls={style:{}};mode.flights=new Map();mode.signature=JSON.stringify([0,'A','B']);mode.people=new Map([[1,s.people[1]]]);
  const tick=()=>mode.sync(s,t,{});
  const tile={userData:{l:'Q',b:true}};
  t.pending.set(112,tile);tick();assert.equal(letter(tile),'q');
  assert.deepEqual(s.board2.get(112).position.p,[7,7]);
  assert.equal(s.people[1].tiles.filter(t=>t.visible).length,3);
  t.pending.clear();t.board.set(112,tile);tick();assert.equal(s.board2.size,1);
  t.board.clear();tick();assert.equal(s.board2.size,0);
});
test('scene model buffers and renderer entry points',()=>{
  for(const name of ['room','ton','arthur','mali','me','candle','plant','cup','vase']){
    const b=readFileSync('public/real/a/'+name+'.glb');
    assert.equal(b.toString('ascii',0,4),'glTF');assert.equal(b.readUInt32LE(8),b.length);
  }
  const js=readFileSync('public/real/real.js','utf8');
  assert.match(js,/W.sync\?\.\(\)/);assert.ok(!js.includes('for(let T of iV)rV(T)'));
});
import {createServer} from '../server/index.js';
test('HTTP routes and file types without a network listener',()=>{
  const {server,lobby,wss}=createServer();
  try{
    for(const [url,type] of Object.entries({'/':'text/html','/js/real-mode.js':'text/javascript','/real/index.html?still&q=1&cast=012':'text/html','/real/real.js':'text/javascript','/real/a/ton.glb':'model/gltf-binary','/real/a/light.webp':'image/webp','/real/a/env.hdr':'application/octet-stream'})){
      let ok=false;
      server.emit('request',{method:'GET',url,headers:{}},{writeHead(status,h){assert.equal(status,200);assert.equal(h['content-type'].split(';')[0],type);return this;},end(data){ok=data.length>0;}});
      assert.ok(ok);
    }
  } finally {lobby.close();wss.close();server.emit('close');}
});
test('unsupported WebGPU leaves original board running',async()=>{
  let disabled=false,notice='';
  const mode=new RealMode(null,null,null,t=>notice=t,()=>disabled=true);
  if(!navigator.gpu){await mode.start();assert.ok(disabled);assert.match(notice,/WebGPU/);}
});
