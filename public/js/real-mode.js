import { PACE } from '../shared/game.js';

// All game state stays in Table. The isolated renderer only receives visible pieces.
export function seats(v) {
  const n=v.players.length, order=n===2?[1]:n===3?[0,2]:[0,1,2];
  return order.map((seat,k)=>({seat,i:(v.me+k+1)%n}));
}
export function cast(v) {
  const free=new Set([0,1,2]), picks=[];
  for(const {seat,i} of seats(v)){
    const preferred=v.players[i].char%3;
    picks[seat]=free.has(preferred)?preferred:free.values().next().value;
    free.delete(picks[seat]);
  }
  const rest=[...free]; return [0,1,2].map(k=>picks[k]??rest.shift());
}
export function letter(t) {
  const {l,b}=t.userData;
  return b ? l.toLowerCase() : l;
}
export class RealMode {
  constructor(table, view, send, toast, disable) {
    Object.assign(this,{table,view,send,toast,disable});
  }
  stop(msg) {
    if(!this.frame) return;
    clearInterval(this.timer);
    const t=this.table();
    t.realPoint=t.realLand=null;
    t.canvas.style.opacity='';
    t.busy=performance.now();
    this.active=false;
    this.frame.remove(); this.controls.remove();
    this.frame=this.s=this.people=null;
    if(msg){this.disable();this.toast(msg);}
  }
  async start() {
    if(this.frame) return;
    if(!navigator.gpu){this.disable();return this.toast('เครื่องนี้ไม่รองรับ WebGPU ใช้ฉากเดิมแล้ว');}
    const f=this.frame=document.createElement('iframe'), t=this.table();
    f.title='คาเฟ่สมจริง'; f.tabIndex=-1;
    f.style.cssText='position:fixed;inset:0;border:0;width:100%;height:100%;pointer-events:none;opacity:0';
    const bar=this.controls=document.createElement('div');
    bar.id='realBar';
    bar.innerHTML='<button>กำลังโหลดฉาก · ยกเลิก</button>';
    bar.firstChild.onclick=()=>{this.disable();this.stop();};
    document.body.append(bar);
    f.src='real/index.html?still&q=1&cast='+cast(this.view()).join('');
    t.canvas.before(f);
    const started=performance.now();
    let slow=0, previous=0;
    const fail=()=>{if(this.frame===f) this.stop('เปิดฉากสมจริงไม่ได้ กลับฉากเดิมแล้ว');};
    f.onload=()=>{ f.contentWindow.addEventListener('error',fail); };
    this.timer=setInterval(()=>{
      if(this.frame!==f) return;
      try {
        const w=f.contentWindow, now=performance.now();
        if(w.failed || (!this.active && now-started>60000)) return fail();
        if(!w.READY) return;
        if(!this.active) {
          if(w.S.api!=='WebGPU') return fail();
          this.attach(w.S,t,bar);
          f.style.opacity='1'; t.canvas.style.opacity='0';
          this.active=true;
          this.toast('แตะเบี้ยแล้วแตะช่อง หรือกดมุมบนเพื่อจัดคำ');
        }
        if(document.hidden){previous=slow=0;return;}
        const time=this.s.t;
        if(previous && time===previous) slow+=1;
        else if(this.s.fps && this.s.fps<12) slow+=1;
        else slow=0;
        previous=time;
        if(slow>=10) this.stop('ภาพช้าเกินไป กลับฉากเดิมแล้ว');
      } catch(err){console.error(err);fail();}
    },500);
  }
  attach(s,t,bar) {
    this.s=s;
    const ray=new s.THREE.Raycaster(), plane=new s.THREE.Plane(s.V(0,1,0),-.7572);
    t.realPoint=e=>{
      ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},s.cam);
      const p=ray.ray.intersectPlane(plane,s.V());
      return p && p.set(p.x/.032,0,p.z/.032);
    };
    this.flights=new Map();
    t.realLand=(i,tile,j,pi)=>this.flights.set(i,{tile,at:performance.now()+j*PACE.tile,pi});
    s.me.rack.visible=false;
    bar.innerHTML='<button>มุมบน</button><select aria-label="ท่าทาง"><option value="">ท่าทาง</option><option value="wave">โบกมือ</option><option value="wai">ไหว้</option><option value="thumb">ยกนิ้ว</option><option value="clap">ปรบมือ</option><option value="laugh">หัวเราะ</option><option value="wow">ว้าว</option></select><button>ฉากเดิม</button>';
    bar.firstChild.onclick=()=>this.camera();
    bar.lastChild.onclick=()=>{this.disable();this.stop();};
    const menu=bar.children[1];
    menu.onchange=()=>{
      const kind=menu.value; menu.selectedIndex=0;
      if(!kind) return;
      const target=kind.startsWith('to')?Number(kind.slice(2)):null;
      const m={t:'pose',kind:target===null?kind:'look',target};
      this.pose(this.view().me,m.kind,target);this.send(m);
    };
    this.signature='';
    s.sync=()=>{if(this.s===s) this.sync(s,t,menu);};
    s.sync();
  }
  camera(){
    const s=this.s;
    s.view=s.view==='seat'?'top':'seat';
    s.yawTo=s.pitchTo=0;
    this.controls.firstChild.textContent=s.view==='seat'?'มุมบน':'มุมที่นั่ง';
  }
  pose(i,kind,target){
    const p=this.people?.get(i), q=this.people?.get(target), s=this.s;
    if(!p) return;
    if(kind==='look'){
      if(!q) return;
      p.lookAt=q.me?s.cam.position.clone():q.bones.Head.getWorldPosition(s.V());
      if(p.me){s.yawTo=-Math.atan2(p.lookAt.x,.765-p.lookAt.z);s.pitchTo=.35;}
    } else if(!p.busy) s.gesture(p,kind).catch(console.warn);
  }
  sync(s,t,menu) {
    const v=this.view(); if(!v) return;
    const signature=JSON.stringify([v.me,...v.players.map(p=>p.name)]);
    if(signature!==this.signature){
      this.signature=signature;
      this.people=new Map([[v.me,s.me]]);
      while(menu.options.length>7) menu.remove(7);
      for(const p of s.people) p.rack.visible=p.root.visible=false;
      for(const {seat,i} of seats(v)){
        const p=s.people[seat];p.root.visible=p.rack.visible=true;
        this.people.set(i,p);p.name=v.players[i].name;
        menu.add(new Option('มอง '+p.name,'to'+i));
      }
    }
    for(const [i,p] of this.people) if(!p.me){
      p.tiles.forEach((tile,k)=>tile.visible=k<(v.players[i].n??7));
    }
    const {l,r,b,t:top}=t.inset;
    this.controls.style.bottom=(b+5)+'px';
    if(s.view==='top'){
      const span=Math.max(.59*innerHeight/Math.max(150,innerHeight-top-b-50),.59*innerHeight/Math.max(150,innerWidth-l-r));
      const x=(r-l)*span/(2*innerHeight),z=(b+50-top)*span/(2*innerHeight);
      s.free=[[x,1.76,z+.012],[x,.74,z],Math.atan(span/2.04)*360/Math.PI];
    } else s.free=null;
    for(const [i,obj] of s.board2) if(!t.board.has(i)&&!t.pending.has(i)){
      obj.removeFromParent();s.board2.delete(i);this.flights.delete(i);
    }
    for(const source of [t.board,t.pending]) for(const [i,tile] of source){
      let obj=s.board2.get(i);
      const l=letter(tile), row=Math.floor(i/15), col=i%15;
      let flight=this.flights.get(i);
      if(flight?.tile!==tile){this.flights.delete(i);flight=null;}
      if(flight && performance.now()<flight.at) continue;
      if(!obj || obj.userData.l!==l){
        obj?.removeFromParent();obj=s.put({l,r:row,c:col});
      }
      const dst=s.cellPos(row,col,source===t.pending ? .008 : .0046);
      obj.position.copy(dst);
      if(flight){
        const a=Math.min(1,(performance.now()-flight.at)/PACE.fly), p=this.people.get(flight.pi);
        if(p && a<1){
          p.lookAt=dst;
          obj.position.lerpVectors(p.rack.position,dst,a*a*(3-2*a));
          obj.position.y+=.05*(1-a)+.105*Math.sin(a*Math.PI);
        } else this.flights.delete(i);
      }
    }
    const focus=t.ghost.visible?t.ghost.position:t.cursor.visible?t.cursor.position:null;
    s.spot.visible=!!focus&&!t.locked;
    if(focus) s.spot.position.copy(s.cellPos(focus.z+7,focus.x+7,.0015));
  }
}
