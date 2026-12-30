/* newdrone 無人機飛行模擬器 © 2026 何政學（新北市立中正國民中學）｜授權 CC BY-NC-SA 4.0，見 LICENSE.md；請保留本聲明 */
/* rule-students.js — 規則教室裡的中正學生紙娃娃（v0.7，2026-12-30）。線稿在 core/student.js（換裝台同一份）。
   · 場邊紙立牌 3 個（老師定案：學生是配角，最多 2～3 個，不擋畫面、不影響過關）：你、紅隊飛手、加油的同學；再加一位裁判（條紋衣、哨子、黃旗），判罰時舉旗。
   · 「我的角色」：學生選髮型、臉型、制服；只記在這個分頁，關掉就沒了，不上傳。 */
import * as THREE from 'three';
import './student.js';
const ST=window.ST, KEY='nd.rule.me';
export const PICK={ hair:['髮型',{tuft:'翹髮',buzz:'平頭',side:'旁分',middle:'中分',curly:'捲髮',high:'馬尾',twin:'雙馬尾',pony:'側馬尾',buns:'丸子頭',bob:'鮑伯頭',wavy:'長髮'}], hc:['髮色',{K:'黑',D:'深棕',L:'淺棕'}], face:['臉型',{round:'圓臉',oval:'鵝蛋臉',square:'方臉',chubby:'肉肉臉'}], blush:['腮紅',{'':'沒有',soft:'淡淡的',strong:'明顯'}], bot:['制服',{shorts:'短褲',skirt:'裙子',long:'長褲'}] };
const any=()=>Object.fromEntries(Object.entries(PICK).map(([k,[,v]])=>{ const a=Object.keys(v); return [k,a[Math.random()*a.length|0]]; }));
export const random=any;
export function load(){ try{ const s=JSON.parse(sessionStorage.getItem(KEY)); if(s&&Object.keys(PICK).every(k=>s[k] in PICK[k][1]))return s; }catch{} return {hair:'tuft',hc:'K',face:'round',blush:'soft',bot:'shorts'}; }
export function save(q){ try{ sessionStorage.setItem(KEY,JSON.stringify(q)); }catch{} }
export const svg=q=>ST.svg(q);
export const live=(el,q)=>{ const a=ST.live(el,()=>!matchMedia('(prefers-reduced-motion:reduce)').matches); a.set(q); return a; };
/* 立牌貼圖：線稿外面加一圈白邊，像剪下來的紙 */
async function sheet(q){ const src=await ST.shot(q,440), p=16, c=document.createElement('canvas'); c.width=src.width+p*2; c.height=src.height+p*2; const g=c.getContext('2d');
  const w=document.createElement('canvas'); w.width=src.width; w.height=src.height; const h=w.getContext('2d'); h.drawImage(src,0,0); h.globalCompositeOperation='source-in'; h.fillStyle='#fff'; h.fillRect(0,0,w.width,w.height);
  for(let i=0;i<24;i++){ const a=i/24*Math.PI*2; g.drawImage(w,p+Math.cos(a)*p*.85,p+Math.sin(a)*p*.85); } g.drawImage(src,p,p);
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=8; return t; }
const H=1.5;
export class Students{
  constructor(stage){
    this.t=0; this.g=new THREE.Group(); stage.g.add(this.g); this.me=load();
    const rnd=()=>any();
    this.cast=[ {p:[2.75,-1.75],n:()=>({...this.me,pose:'rc',eye:'work'}),c:()=>({...this.me,pose:'thumb',eye:'happy'})},
      ((q)=>({p:[2.75,1.75],n:()=>({...q,pose:'rc',eye:'work'}),c:()=>({...q,pose:'wave',eye:'wow'})}))(rnd()),
      ((q)=>({p:[-1.0,4.3],n:()=>({...q,pose:'sign',word:'加油',col:'O',eye:'happy'}),c:()=>({...q,pose:'heart',eye:'happy'})}))(rnd()),
      ((q)=>({ref:true,k0:1.2,p:[2.3,0],n:()=>({...q,pose:'flagdown',eye:'work'}),c:()=>({...q,pose:'flag',eye:'work'})}))({role:'ref',hair:'side',hc:'K',face:'square',blush:''}) ];
    this.cast.forEach((s,i)=>{ const o=s.o=new THREE.Group(); o.position.set(s.p[0],-.045,s.p[1]); o.scale.setScalar(s.k0||1); this.g.add(o);
      s.m=new THREE.Mesh(new THREE.PlaneGeometry(H,H*1.03),new THREE.MeshBasicMaterial({transparent:true,alphaTest:.4,side:THREE.DoubleSide})); s.m.position.y=H*.515+.05; s.m.visible=false; o.add(s.m);
      const b=new THREE.Mesh(new THREE.BoxGeometry(.62,.07,.26),new THREE.MeshBasicMaterial({color:[0x1f63e0,0xe8352e,0xf0932b,0x14181f][i]})); b.position.y=.035; o.add(b);
      this.draw(s); });
  }
  async draw(s){ const k=s.k=(s.k||0)+1; try{ const [a,b]=await Promise.all([sheet(s.n()),sheet(s.c())]); if(k!==s.k){ a.dispose(); b.dispose(); return; }
      s.a?.dispose(); s.b?.dispose(); s.a=a; s.b=b; s.now=null; s.m.visible=true; }catch(e){ console.warn('學生立牌畫不出來',e); } }
  setMe(q){ this.me=q; save(q); this.draw(this.cast[0]); }
  update(dt,cam,cheer,flag=false,tight=false){ this.t+=dt; this.cast.forEach((s,i)=>{ const o=s.o; o.rotation.y=Math.atan2(cam.position.x-o.position.x,cam.position.z-o.position.z); o.visible=!tight||i===2;          // 跟在球機後面飛的視角：場邊的人會擋畫面，只留對面加油的同學
      const up=s.ref?flag:cheer>0, t=up?s.b:s.a; if(up&&!s.up)s.hop=.4; s.up=up; s.hop=Math.max(0,(s.hop||0)-dt); if(t&&s.now!==t){ s.now=t; s.m.material.map=t; s.m.material.needsUpdate=true; }
      s.m.position.y=H*.515+.05+(s.ref?Math.sin(s.hop/.4*Math.PI)*.16:up?Math.abs(Math.sin(this.t*8+i))*.13:0); }); }
}
