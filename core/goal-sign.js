/* newdrone 無人機飛行模擬器 © 2026 何政學（新北市立中正國民中學）｜授權 CC BY-NC-SA 4.0（姓名標示─非商業性─相同方式分享），見 LICENSE.md；請保留本聲明 */
/* ============================================================
   core/goal-sign.js — 球門外觀＋計分數字盒（v3.3，2026-12-06 老師定）
   · 參考市面上的實體計分球門（不照抄品牌）：環頂一個黑色小盒、兩位數七段數字。
   · 分數＝攻這個門的那一隊的分數（紅方球門顯示藍方得分＝這個門被攻進幾球）。
   · 玩家可選（設定頁 🖥️ 畫面）：
       球門樣式 nd.settings.goalStyle：flat 扁平寬環（預設）／frame 流線細框（環頂鼓起一塊冠、數字盒嵌在裡面）／tube 圓管環（原本的樣子）
       球門配色 nd.settings.goalColor：lit 亮隊色環＋紅數字（預設；12/6 老師給比賽照片：半透明環整圈亮隊色、邊緣更亮）／white 白環＋隊色數字／red 淡隊色環＋紅數字／team 淡隊色環＋隊色數字
     亮隊色＝平穩的自發光顏色，不閃、沒有外散光暈。
   · 純外觀：碰撞、得分判定照舊（看 FIELD 的 GI／GO），換樣式不影響手感。
   · 數字是平的顏色＋暗暗的「88」底，不發光、不閃。
   · 用法：const s=addGoalSign(holder,{torus,team:'red'|'blue',GI,GO,depth}); s.setScore(n)（null＝不顯示數字）。
     holder＝不會轉的群組（球門環會慢慢自轉，盒子不能跟著轉），位置跟球門一樣、不要縮放。
   ============================================================ */
import * as THREE from 'three';

const SKEY='nd.settings.goalStyle', CKEY='nd.settings.goalColor';
export const GOAL_STYLES=[{v:'flat',label:'扁平寬環'},{v:'frame',label:'流線細框'},{v:'tube',label:'圓管環'}];
export const GOAL_COLORS=[{v:'lit',label:'亮隊色環＋紅數字'},{v:'white',label:'白環＋隊色數字'},{v:'red',label:'淡隊色環＋紅數字'},{v:'team',label:'淡隊色環＋隊色數字'}];
const get=(k,d,ok)=>{ try{ const v=localStorage.getItem(k); return ok.some(o=>o.v===v)?v:d; }catch{ return d; } };
export const goalStyle=()=>get(SKEY,'flat',GOAL_STYLES), goalColor=()=>get(CKEY,'lit',GOAL_COLORS);

const _signs=new Set(); globalThis.__ndGoalSigns=_signs;
/* 設定頁改了：所有球門當場換外觀 */
export function setGoalLook({style,color}={}){
  try{ if(style)localStorage.setItem(SKEY,style); if(color)localStorage.setItem(CKEY,color); }catch{}
  for(const s of _signs)s.rebuild();
}

const TEAM={red:{ring:0xf3c9c5,digit:'#ff3b30',lit:0xff6b6b,glow:0xff2a2a,edge:0xffd2d2},blue:{ring:0xc3d4f3,digit:'#3b82ff',lit:0x6f93ff,glow:0x2a5cff,edge:0xd2ddff}};
const WHITE=0xeceff3;

/* 七段數字（畫在畫布上）：亮的段用 col，沒亮的段畫很暗的底，看起來像真的數字盒 */
const SEG={0:'abcdef',1:'bc',2:'abged',3:'abgcd',4:'fgbc',5:'afgcd',6:'afgedc',7:'abc',8:'abcdefg',9:'abcdfg'};
function drawDigit(g,x,y,w,h,ch,col){
  const t=w*0.18, segs={a:[x+t,y,w-2*t,t],g:[x+t,y+h/2-t/2,w-2*t,t],d:[x+t,y+h-t,w-2*t,t],
    f:[x,y+t,t,h/2-t*1.5],b:[x+w-t,y+t,t,h/2-t*1.5],e:[x,y+h/2+t/2,t,h/2-t*1.5],c:[x+w-t,y+h/2+t/2,t,h/2-t*1.5]};
  const on=ch==null?'':SEG[ch]||'';
  for(const k in segs){ g.fillStyle=on.includes(k)?col:'rgba(255,255,255,.07)'; const [a,b,c,d]=segs[k]; g.fillRect(a,b,c,d); }
}

function annulus(r0,r1,depth){
  const sh=new THREE.Shape(); sh.absarc(0,0,r1,0,Math.PI*2,false);
  const ho=new THREE.Path(); ho.absarc(0,0,r0,0,Math.PI*2,true); sh.holes.push(ho);
  const geo=new THREE.ExtrudeGeometry(sh,{depth,bevelEnabled:false,curveSegments:64});
  geo.translate(0,0,-depth/2); return geo;
}

export function addGoalSign(holder,{torus=null,extra=[],team='red',GI=0.20,GO=0.35,depth=0.08,lit=true}={}){   // lit=false：場景燈很暗的關卡（守門員關）用不吃光的材質
  const c=document.createElement('canvas'); c.width=256; c.height=160;
  const tex=new THREE.CanvasTexture(c); tex.colorSpace=THREE.SRGBColorSpace; tex.anisotropy=4;
  const faceMat=new THREE.MeshBasicMaterial({map:tex,toneMapped:false});
  const st={score:null,drawn:''};
  let look=null;
  function draw(){
    const sc=goalColor(), col=(sc==='red'||sc==='lit')?TEAM.red.digit:TEAM[team].digit;
    const key=`${st.score}|${col}`; if(key===st.drawn)return; st.drawn=key;
    const g=c.getContext('2d'), W=c.width, H=c.height;
    g.fillStyle='#0b0f16'; g.fillRect(0,0,W,H);
    const s=st.score==null?null:Math.min(99,st.score);
    const d1=s==null?null:Math.floor(s/10), d2=s==null?null:s%10;
    drawDigit(g,34,22,82,116,d1,col); drawDigit(g,140,22,82,116,d2,col);
    tex.needsUpdate=true;
  }
  function build(){
    if(look){ holder.remove(look); look.traverse(o=>{ if(o.geometry)o.geometry.dispose(); if(o.material&&o.material!==faceMat)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose()); }); }
    look=new THREE.Group(); look.name='goal-look'; holder.add(look);
    const style=goalStyle(), scheme=goalColor();
    const ringCol=scheme==='white'?WHITE:TEAM[team].ring;
    let mat=lit?new THREE.MeshStandardMaterial({color:ringCol,roughness:.6,metalness:.05}):new THREE.MeshLambertMaterial({color:ringCol,emissive:ringCol,emissiveIntensity:.55});
    if(scheme==='lit'){   // 亮隊色：正反面一層隊色光、內外側壁（洞口和外緣）更亮，像環裡面裝燈條
      const T=TEAM[team];
      mat=[new THREE.MeshLambertMaterial({color:T.lit,emissive:T.glow,emissiveIntensity:.7}),
           new THREE.MeshLambertMaterial({color:T.edge,emissive:T.edge,emissiveIntensity:.8})];
    }
    const mat1=Array.isArray(mat)?mat[0]:mat;   // 單一材質用（細框上方長盒）
    const boxMat=new THREE.MeshStandardMaterial({color:0x1a1f27,roughness:.5});
    const small=(GO-GI)<0.1;   // 環很細（守門員關）：數字盒放在環頂上面，不然太小看不到
    for(const o of extra)o.visible=(style==='tube');   // 關卡另外加的裝飾（例：守門員關的細光圈）只在圓管樣式顯示
    if(torus){ torus.visible=(style==='tube');
      if(style==='tube'){ if(scheme==='lit'){ torus.material.color.setHex(TEAM[team].lit); torus.material.emissive.setHex(TEAM[team].glow); torus.material.emissiveIntensity=.6; }
        else{ torus.material.color.setHex(ringCol); torus.material.emissive.setHex(0x000000); } } }
    let bw,bh,by,bd;
    if(style==='flat'){
      look.add(new THREE.Mesh(annulus(GI,GO,depth),mat));
      bw=(GO-GI)*1.15; bh=(GO-GI)*0.62; by=(GI+GO)/2; bd=depth+0.012;           // 盒子嵌在環頂的寬面上
      if(small){ bw=0.13; bh=0.075; by=GO+bh/2-0.01; }
    }else if(style==='frame'){
      // 細框：環頂順順地鼓起一塊「冠」，數字盒嵌在裡面（12/7 老師：原本長盒像硬加上去的，要藝術一點）
      const w=Math.max(0.03,(GO-GI)*0.35), d=depth*0.6;
      bh=small?0.075:(GO-GI)*0.62; bw=small?0.13:(GO-GI)*1.15;
      by=GI+w*0.5+bh*0.55; const top=by+bh/2+w*0.45;          // 冠頂半徑
      const base=GI+w, extra=top-base, span=Math.min(1.1,Math.asin(Math.min(0.95,(bw*0.9)/top))+0.45);
      const sh=new THREE.Shape(), N=180;
      for(let i=0;i<=N;i++){ const th=i/N*Math.PI*2, dd=Math.atan2(Math.sin(th-Math.PI/2),Math.cos(th-Math.PI/2));
        const f=Math.abs(dd)<span?Math.pow(Math.cos(dd/span*Math.PI/2),2):0;
        const r=base+extra*f; i?sh.lineTo(Math.cos(th)*r,Math.sin(th)*r):sh.moveTo(Math.cos(th)*r,Math.sin(th)*r); }
      const ho=new THREE.Path(); ho.absarc(0,0,GI,0,Math.PI*2,true); sh.holes.push(ho);
      const g=new THREE.ExtrudeGeometry(sh,{depth:d,bevelEnabled:true,bevelThickness:Math.min(0.012,d*0.2),bevelSize:Math.min(0.008,w*0.15),bevelSegments:3,curveSegments:64});
      g.translate(0,0,-d/2); look.add(new THREE.Mesh(g,mat));
      bd=d+2*Math.min(0.012,d*0.2)+0.008;   // 比冠（含倒角）稍微凸出一點
    }else{   // tube：原本的圓管環（torus 本身），盒子放在管子正上方
      bw=(GO-GI)*1.15; bh=(GO-GI)*0.62; by=(GI+GO)/2; bd=depth+0.03;
      if(small){ bw=0.13; bh=0.075; by=GO+bh/2-0.01; }
    }
    const box=new THREE.Mesh(new THREE.BoxGeometry(bw,bh,bd),boxMat); box.position.y=by; look.add(box);
    for(const z of [1,-1]){   // 兩面都有數字（背面轉半圈，字不反）
      const f=new THREE.Mesh(new THREE.PlaneGeometry(bw*0.88,bh*0.82),faceMat);
      f.position.set(0,by,z*(bd/2+0.001)); if(z<0)f.rotation.y=Math.PI; look.add(f); }
    st.drawn=''; draw();
  }
  build();
  const api={get group(){ return look; },
    setScore(n){ const v=(n==null?null:Math.max(0,Math.floor(n))); if(v===st.score)return; st.score=v; draw(); },
    rebuild:build,
    dispose(){ if(look)holder.remove(look); tex.dispose(); faceMat.dispose(); _signs.delete(api); },
    get score(){ return st.score; }};
  _signs.add(api); return api;
}
