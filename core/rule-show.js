/* newdrone 無人機飛行模擬器 © 2026 何政學（新北市立中正國民中學）｜授權 CC BY-NC-SA 4.0，見 LICENSE.md；請保留本聲明 */
/* rule-show.js — 規則教室的「節目效果」（v0.6，2026-12-30）。只管好不好看，不碰物理和判定。
   場景＝科技中心的工作桌：切割墊上的球場，旁邊是放大的 3D 列印機、齒輪、鉛筆、尺、工具箱。
   球機＝newdrone 原版（關卡自己用 buildDroneStyle('soccer-cage') 建的那顆），這裡完全不改造型、顏色、材質，只加地上的影子和拖尾（老師 12-30）。
   球機是配暗場設計的（銀色細框＋發光環燈），所以場景用深色，讓環燈亮、框線清楚。
   字幕＝小正的牌子（黑框＋彩色內框）和對話框。大字是從上面掛下來的牌子。
   系統開「減少動態效果」時不晃、不轉場。 */
import * as THREE from 'three';
const INK=0x14181f, TEAM=[0x1f63e0,0xe8352e], calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const flat=(c,o={})=>new THREE.MeshBasicMaterial({color:c,...o});
const lit=c=>new THREE.MeshLambertMaterial({color:c});
/* 黑色外框：沿法線往外推一點，只畫背面 */
export function outline(mesh,t=.012){ const g=mesh.geometry.clone(), p=g.attributes.position, n=g.attributes.normal;
  for(let i=0;i<p.count;i++)p.setXYZ(i,p.getX(i)+n.getX(i)*t,p.getY(i)+n.getY(i)*t,p.getZ(i)+n.getZ(i)*t);
  const o=new THREE.Mesh(g,flat(INK,{side:THREE.BackSide})); mesh.add(o); return o; }
const LEN=18;
export class Stage{
  constructor(engine,F,drones){
    this.e=engine; this.F=F; this.drones=drones; this.keep=new Set(); this.cheer=0; this.t=0;
    const s=engine.scene, r=engine.renderer; r.toneMapping=THREE.NoToneMapping; r.shadowMap.enabled=false;
    const g=this.g=new THREE.Group(); s.add(g); this.keep.add(g);
    const sun=new THREE.DirectionalLight(0xffffff,1.5); sun.position.set(-3,6,-1); g.add(sun,new THREE.HemisphereLight(0xffffff,0xd8dff0,2.1));
    const add=(geo,m,x=0,y=0,z=0)=>{ const o=new THREE.Mesh(geo,m); o.position.set(x,y,z); g.add(o); return o; };
    const floor=(geo,c,y,x=0,z=0,o)=>{ const m=add(geo,flat(c,o),x,y,z); m.rotation.x=-Math.PI/2; return m; };
    /* 桌面＋切割墊（一格 0.5 m） */
    floor(new THREE.PlaneGeometry(60,60),0x6b4a2f,-.07); floor(new THREE.PlaneGeometry(7.3,10.3),INK,-.055); floor(new THREE.PlaneGeometry(7.2,10.2),0x143a4c,-.045);
    { const P=[]; for(let x=-3.5;x<=3.51;x+=.5)P.push(x,-.03,-5,x,-.03,5); for(let z=-5;z<=5.01;z+=.5)P.push(-3.5,-.03,z,3.5,-.03,z);
      g.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(P,3)),new THREE.LineBasicMaterial({color:0x2c6378}))); }
    floor(new THREE.PlaneGeometry(F.FW+.12,F.HL*2+.12),0xffffff,-.02);
    for(const q of [-1,1]){ floor(new THREE.PlaneGeometry(F.FW,F.HL),q<0?0x1c3f8a:0x7c2230,0,0,q*F.HL/2);
      floor(new THREE.PlaneGeometry(1.5,.7),q<0?0x3766c9:0xb83a48,.004,0,q*(F.HL-.45)); }
    floor(new THREE.PlaneGeometry(F.FW,.045),0xffffff,.008); floor(new THREE.RingGeometry(.48,.52,48),0xffffff,.008);
    /* 框架與網 */
    const H=F.FH, bar=(l,x,y,z,ax)=>{ const b=add(new THREE.CylinderGeometry(.018,.018,l,8),flat(0x9fb3c4),x,y,z); if(ax==='x')b.rotation.z=Math.PI/2; if(ax==='z')b.rotation.x=Math.PI/2; };
    for(const x of [-1,1]){ bar(F.HL*2,x*F.HW,H,0,'z'); for(const z of x<0?[-1,1]:[-1,0,1])bar(H,x*F.HW,H/2,z*F.HL); } for(const z of [-1,1])bar(F.FW,0,H,z*F.HL,'x');
    const L=[]; for(let z=-F.HL;z<=F.HL+.01;z+=.3)L.push(F.HW,0,z,F.HW,H,z); for(let y=.3;y<H;y+=.3)L.push(F.HW,y,-F.HL,F.HW,y,F.HL);
    for(const q of [-1,1]){ for(let x=-F.HW;x<=F.HW+.01;x+=.3)L.push(x,0,q*F.HL,x,H,q*F.HL); for(let y=.3;y<H;y+=.3)L.push(-F.HW,y,q*F.HL,F.HW,y,q*F.HL); }
    const net=new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(L,3)),new THREE.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.16})); g.add(net);
    this.desk(add);
    /* 球門 */
    this.goals=[-1,1].map(q=>{ const o=new THREE.Group(); o.position.set(0,F.GY,q*F.GZ); g.add(o);
      const R=(F.GI+.35)/2, t=(.35-F.GI)/2, sh2=new THREE.Shape().absarc(0,0,R+t,0,Math.PI*2); sh2.holes.push(new THREE.Path().absarc(0,0,F.GI,0,Math.PI*2,true));
      const eg=new THREE.ExtrudeGeometry(sh2,{depth:t*1.5,bevelEnabled:false,curveSegments:40}); eg.translate(0,0,-t*.75); const ring=new THREE.Mesh(eg,lit(TEAM[q<0?0:1])); o.add(ring);
      for(const [r0,r1] of [[R+t-.004,R+t+.014],[F.GI-.012,F.GI+.004]])for(const f of [-1,1]){ const e=new THREE.Mesh(new THREE.RingGeometry(r0,r1,56),flat(0xffffff,{side:THREE.DoubleSide})); e.position.z=f*(t*.75+.002); o.add(e); }
      for(let i=0;i<16;i++){ const a=i*Math.PI/8, w=new THREE.Mesh(new THREE.BoxGeometry(.034,.034,t*1.5+.012),flat(0xffffff)); w.position.set(Math.cos(a)*R,Math.sin(a)*R,0); w.rotation.z=a; o.add(w); }
      for(const x of [-.2,.2]){ const k=new THREE.Mesh(new THREE.CylinderGeometry(.007,.007,H-F.GY-.28,6),flat(0x9fb3c4)); k.position.set(x,(H-F.GY+.28)/2,0); o.add(k); }
      const sh=floor(new THREE.PlaneGeometry(.7,.16),INK,.012,0,q*F.GZ,{transparent:true,opacity:.16}); sh.renderOrder=3;
      o.traverse(m=>{ if(m.material)m.material.transparent=false; }); return o; });
    this.shadows=drones.map(()=>{ const sh=floor(new THREE.CircleGeometry(F.BR,28),INK,.056,0,0,{transparent:true,opacity:.2,depthWrite:false}); sh.renderOrder=4; return sh; });
    /* 拖尾 */
    this.trails=drones.map(d=>{ const geo=new THREE.BufferGeometry(), col=new Float32Array(LEN*8), c=new THREE.Color(TEAM[d.team]), idx=[];
      for(let i=0;i<LEN;i++)for(let k=0;k<2;k++)col.set([c.r,c.g,c.b,.55*Math.pow(1-i/(LEN-1),1.3)],(i*2+k)*4);
      for(let i=0;i<LEN-1;i++)idx.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2);
      geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(LEN*6),3)); geo.setAttribute('color',new THREE.BufferAttribute(col,4)); geo.setIndex(idx);
      const m=new THREE.Mesh(geo,flat(0xffffff,{vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide})); m.frustumCulled=false; m.renderOrder=5; g.add(m); return {m,pts:[],acc:0}; });
  }
  /* 球機照片：給選單預覽用 */
  photo(cv,mesh){ const N=cv.width=cv.height=360, R=this.e.renderer, sc=new THREE.Scene(), cam=new THREE.PerspectiveCamera(30,1,.01,5), b=mesh.clone(true), rt=new THREE.WebGLRenderTarget(N,N,{samples:4});
    b.visible=true; b.position.set(0,0,0); b.rotation.set(0,Math.PI+.5,0); b.scale.setScalar(.198); b.traverse(m=>{ if(m.name==='striker-ribbon')m.visible=false; }); sc.add(b,new THREE.HemisphereLight(0xffffff,0xd8dff0,2.1)); const l=new THREE.DirectionalLight(0xffffff,1.5); l.position.set(-2,4,3); sc.add(l);
    cam.position.set(0,.13,.5); cam.lookAt(0,0,0); const a=R.getClearAlpha(), c=R.getClearColor(new THREE.Color()), px=new Uint8Array(N*N*4); R.setClearColor(0xffffff,0); R.setRenderTarget(rt); R.clear(); R.render(sc,cam); R.readRenderTargetPixels(rt,0,0,N,N,px); R.setRenderTarget(null); R.setClearColor(c,a); rt.dispose();
    const g=cv.getContext('2d'), im=g.createImageData(N,N), G=[...Array(256)].map((_,v)=>{ v/=255; return Math.round(255*(v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055)); });
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){ const p=((N-1-y)*N+x)*4,q=(y*N+x)*4; im.data[q]=G[px[p]]; im.data[q+1]=G[px[p+1]]; im.data[q+2]=G[px[p+2]]; im.data[q+3]=px[p+3]; } g.putImageData(im,0,0); }
  desk(add){ const G=new THREE.Group(); this.g.add(G); this.spin=[];
    const M=(geo,c,x,y,z,p=G,t=.03)=>{ const m=new THREE.Mesh(geo,lit(c)); m.position.set(x,y,z); p.add(m); if(t)outline(m,t); return m; }, B=(w,h,d)=>new THREE.BoxGeometry(w,h,d), C=(r,h,n=28,r2=r)=>new THREE.CylinderGeometry(r2,r,h,n);
    const at=(x,z,ry=0)=>{ const g=new THREE.Group(); g.position.set(x,-.06,z); g.rotation.y=ry; G.add(g); return g; };
    /* 後牆：洞洞板 */
    { const cv=document.createElement('canvas'); cv.width=cv.height=64; const q=cv.getContext('2d'); q.fillStyle='#1D3B5E'; q.fillRect(0,0,64,64); q.fillStyle='#2E5680'; q.beginPath(); q.arc(32,32,6,0,7); q.fill();
      const tx=new THREE.CanvasTexture(cv); tx.colorSpace=THREE.SRGBColorSpace; tx.wrapS=tx.wrapT=THREE.RepeatWrapping; tx.repeat.set(44,14); tx.anisotropy=8;
      for(const [x,z,ry] of [[10,0,-Math.PI/2],[-11,0,Math.PI/2],[0,11,Math.PI],[0,-11,0]]){ const w=add(new THREE.PlaneGeometry(26,8.4),new THREE.MeshBasicMaterial({map:tx}),x,4.1,z); w.rotation.y=ry; } }
    /* 齒輪（得分時轉快） */
    const gear=(r,n,c,x,y,z,ry)=>{ const s=new THREE.Shape(); for(let i=0;i<n*4;i++){ const a=(i+.5)/(n*4)*Math.PI*2, q=(i%4<2)?r:r*.84; s[i?'lineTo':'moveTo'](Math.cos(a)*q,Math.sin(a)*q); } s.closePath(); s.holes.push(new THREE.Path().absarc(0,0,r*.34,0,7,true));
      const e=new THREE.ExtrudeGeometry(s,{depth:.3,bevelEnabled:false}), h=new THREE.Group(); h.position.set(x,y,z); h.rotation.y=ry; G.add(h); const m=new THREE.Mesh(e,lit(c)); h.add(m); const k=new THREE.Mesh(new THREE.ExtrudeGeometry(s,{depth:.28,bevelEnabled:false}),flat(INK)); k.scale.set(1.035,1.035,1); k.position.z=-.03; m.add(k); this.spin.push([m,(this.spin.length%2?-1:1)*1.2/r]); };
    const W=-Math.PI/2; gear(1.15,12,0xf0932b,9.6,4.5,-1.2,W); gear(.72,8,0xffd84f,9.6,3.35,.55,W); gear(.9,10,0x41c463,9.6,4.9,1.45,W);
    gear(1.1,12,0xf0932b,-2.6,4.3,10.6,Math.PI); gear(.75,8,0xffd84f,-1.1,3.2,10.6,Math.PI);
    /* 3D 列印機（正在印一個燈框） */
    const printer=(x,z,ry)=>{ const p=at(x,z,ry); M(B(2.2,.4,1.9),0x4a5560,0,.2,0,p); for(const s of [-1,1])M(B(.2,2.3,.24),0x4a5560,s*1,1.5,0,p); M(B(2.2,.24,.28),0x4a5560,0,2.62,0,p); M(B(1.8,.12,.18),0xd3dae0,0,1.6,.05,p,.02); this.head=M(B(.36,.42,.36),0xf0932b,.2,1.48,.2,p);
      M(B(1.5,.07,1.4),0x2b333d,0,.46,0,p,.02); const r=M(new THREE.TorusGeometry(.42,.09,10,32),0xffffff,0,.62,.1,p,.025); r.rotation.x=Math.PI/2; const s=M(C(.42,.22),0x41c463,-.55,3.05,0,p); s.rotation.x=Math.PI/2; };
    printer(6.4,-2.7,W); printer(2.6,8.3,Math.PI);
    /* 工具箱 */
    { const p=at(6.5,3,W); M(B(2.3,.95,1.1),0xf4c93c,0,.48,0,p); M(B(2.36,.22,1.16),0x14181f,0,1.02,0,p,0); M(B(2.3,.34,1.1),0xf4c93c,0,1.28,0,p); M(B(1.1,.12,.14),0x14181f,0,1.75,0,p,0); for(const s of [-1,1])M(B(.12,.34,.14),0x14181f,s*.5,1.58,0,p,0); M(B(.36,.32,.06),0xffffff,0,1.02,.6,p,.02); }
    /* 筆筒、鉛筆 */
    const cup=(x,z)=>{ const p=at(x,z); M(C(.62,1.35,28,.68),0xffffff,0,.68,0,p); [[0xf0932b,-.25,.1,.12],[0x41c463,.18,-.15,-.1],[0xffd84f,.1,.28,.05]].forEach(([c,a,b,t],i)=>{ const q=new THREE.Group(); q.position.set(a,1.1,b); q.rotation.set(t,0,-a*.6); p.add(q); M(C(.11,1.7,6),c,0,.7,0,q,.025); M(C(.11,.3,6,.015),0xf6cfa8,0,1.7,0,q,.02); }); };
    cup(6.6,.55); cup(-3.2,8);
    /* 場邊的大尺：剛好量出 6 公尺 */
    { const cv=document.createElement('canvas'); cv.width=2048; cv.height=128; const q=cv.getContext('2d'); q.fillStyle='#FFE27A'; q.fillRect(0,0,2048,128); q.fillStyle='#14181F'; q.font='900 60px sans-serif'; q.textAlign='center';
      for(let i=0;i<=60;i++){ const X=24+i*2000/60; q.fillRect(X-2,0,i%10?3:7,i%10?(i%5?26:40):60); if(i%10===0&&i<60&&i)q.fillText(i/10+' m',X,116); }
      const tx=new THREE.CanvasTexture(cv); tx.colorSpace=THREE.SRGBColorSpace; tx.anisotropy=8; const m=add(new THREE.PlaneGeometry(6.14,.42),new THREE.MeshBasicMaterial({map:tx}),1.95,-.012,0); m.rotation.set(-Math.PI/2,0,-Math.PI/2); }
  }
  /* 球門 q：0 藍、1 紅。mode：'show'｜'hide'｜'ghost'（鏡頭在門後）｜'glass'（近看，要看得到球在環裡） */
  goal(q,mode){ const o=this.goals[q]; if(o._m===mode)return; o._m=mode; o.visible=mode!=='hide'; const a={ghost:.3,glass:.45}[mode]||1, gh=a<1;
    o.traverse(m=>{ const t=m.material; if(!t)return; const line=t.color.getHex()===0xffffff; t.transparent=gh; t.opacity=gh?(line?a*.6:a):1; t.depthWrite=!gh; t.needsUpdate=true; }); }
  update(dt,k,cam){
    this.t+=dt; const s=this.e.scene; s.children.forEach(o=>{ if(!this.keep.has(o))o.visible=false; });   // 競技場可能重建，所以每一幀都確認
    s.fog=null; if(!this.bg)this.bg=new THREE.Color(0x1d3b5e); s.background=this.bg;
    if(!calm){ this.cheer=Math.max(0,this.cheer-dt); this.spin.forEach(([m,v])=>m.rotation.z+=dt*v*(this.cheer>0?5:.35)); }
    this.drones.forEach((d,i)=>{ const p=d.pos, sh=this.shadows[i]; d.mesh.visible=true;
      sh.position.set(p.x,.056,p.z); sh.scale.setScalar(k*(.8+p.y*.16)); sh.material.opacity=.5-p.y*.08;
      const T=this.trails[i], v=T.pts, far=v[0]&&v[0].distanceTo(p)>.45; if(far)v.length=0; T.acc+=dt; if(!v.length||T.acc>.022){ T.acc=0; v.unshift(p.clone()); if(v.length>LEN)v.pop(); }
      const len=v.length>1?v[0].distanceTo(v[v.length-1]):0; T.m.visible=len>.12; if(!T.m.visible)return;
      const A=T.m.geometry.attributes.position, dir=new THREE.Vector3(), w=new THREE.Vector3(), e=new THREE.Vector3();
      for(let j=0;j<LEN;j++){ const q=j===0?p:v[Math.min(j,v.length-1)], n=v[Math.min(j+1,v.length-1)]; if(n!==q&&n.distanceToSquared(q)>1e-7)dir.subVectors(q,n); w.crossVectors(dir,e.subVectors(cam.position,q)); if(w.lengthSq()<1e-9)w.set(0,1,0); w.setLength(this.F.BR*.62*k*(1-j/LEN*.7)); A.setXYZ(j*2,q.x+w.x,q.y+w.y,q.z+w.z); A.setXYZ(j*2+1,q.x-w.x,q.y-w.y,q.z-w.z); }
      A.needsUpdate=true; });
  }
}
export class FX{
  constructor(canvas){
    this.cv=canvas; const st=document.createElement('style'); st.textContent=`
#fx{position:fixed;left:0;top:0;z-index:24;pointer-events:none;overflow:hidden;font-family:"Noto Sans TC","Microsoft JhengHei",sans-serif;font-weight:900;color:#14181F}
#fx .lb{position:absolute;left:0;top:0;white-space:nowrap;font-size:16px;line-height:1.2}#fx .lb span{display:block;padding:3px 11px;border:2px solid #14181F;border-radius:6px;background:#fff;transform:translate(-50%,-100%)}
#fx .lb::after{content:"";position:absolute;left:-6px;top:-2px;border:6px solid transparent;border-top-color:#14181F}#fx .lb.r span{box-shadow:inset 0 -5px 0 #E8352E}#fx .lb.b span{box-shadow:inset 0 -5px 0 #1F63E0}#fx .lb.me span{background:#FFD84F}
/* 重點：取景框四個角 */
#fx .fc{position:absolute;left:0;top:0;width:0;height:0;--k:#F0932B}#fx .fc.g{--k:#41C463}
#fx .fc i{position:absolute;left:0;top:0;width:var(--d);height:var(--d);margin:calc(var(--d)/-2);box-sizing:border-box;animation:fxin .35s ease-out;--w:9px;--n:28%;background:linear-gradient(var(--k),var(--k)) 0 0/var(--n) var(--w),linear-gradient(var(--k),var(--k)) 0 0/var(--w) var(--n),linear-gradient(var(--k),var(--k)) 100% 0/var(--n) var(--w),linear-gradient(var(--k),var(--k)) 100% 0/var(--w) var(--n),linear-gradient(var(--k),var(--k)) 0 100%/var(--n) var(--w),linear-gradient(var(--k),var(--k)) 0 100%/var(--w) var(--n),linear-gradient(var(--k),var(--k)) 100% 100%/var(--n) var(--w),linear-gradient(var(--k),var(--k)) 100% 100%/var(--w) var(--n);background-repeat:no-repeat;filter:drop-shadow(0 0 0 #14181F) drop-shadow(1.5px 0 0 #14181F) drop-shadow(-1.5px 0 0 #14181F) drop-shadow(0 1.5px 0 #14181F) drop-shadow(0 -1.5px 0 #14181F)}
#fx .fc b{position:absolute;left:0;top:calc(var(--d)/2 + 9px);transform:translateX(-50%);white-space:nowrap;background:#14181F;color:#fff;border-radius:6px;padding:5px 14px;font-size:20px}
/* 轉場：藍圖紙捲下來 */
#fx .wp{position:absolute;z-index:5;left:0;top:0;width:100%;height:100%;display:none;align-items:center;justify-content:center;background:repeating-linear-gradient(0deg,#ffffff2e 0 1px,transparent 1px 34px),repeating-linear-gradient(90deg,#ffffff2e 0 1px,transparent 1px 34px),#1F6CAB;border-bottom:12px solid #14181F;box-sizing:border-box;color:#fff;font-size:min(56px,8.4vw);text-align:center;line-height:1.35}
#fx .wp.on{display:flex;animation:fxwp var(--s,1.1s) cubic-bezier(.3,.9,.7,.1) both}#fx .wp.good{background-color:#1E7F45}#fx .wp div{border:3px solid #fff;border-radius:8px;padding:.35em .9em .45em}#fx .wp small{display:block;font-size:.46em;font-weight:700}
#fx .cf{position:absolute;top:-20px;width:11px;height:11px;animation:fxcf linear both}
/* 大字：掛下來的牌子（黑框＋彩色內框，跟小正拿的一樣） */
#call{display:none;position:fixed;left:50%;top:0;transform:translateX(-50%);transform-origin:50% -60px;z-index:30;pointer-events:none;text-align:center;white-space:nowrap;font-weight:900;line-height:1.2;color:#14181F;background:#fff!important;border:4px solid #14181F!important;border-radius:0!important;padding:6px!important;--k:#E8352E;margin-top:var(--h,96px)}
#call::before,#call::after{content:"";position:absolute;bottom:100%;width:4px;height:220px;background:#14181F}#call::before{left:18%}#call::after{right:18%}
#call>div{border:8px solid var(--k);padding:10px 30px 12px}#call b{display:block;font-size:min(58px,9vw)}#call small{display:block;font-size:min(23px,4.6vw);font-weight:700}
#call.goal{--k:#1F6CAB}#call.good{--k:#41C463}#call.wait{--k:#F4D94E}#call.pop{animation:fxdrop .75s cubic-bezier(.3,1.35,.5,1)}
body.demo:not(.nd-portrait) #call{left:77%}#nd-aq-tip{bottom:76px!important}
@keyframes fxin{from{transform:scale(2.2);opacity:0}}@keyframes fxdrop{0%{transform:translateX(-50%) translateY(-320px) rotate(0)}55%{transform:translateX(-50%) rotate(3.2deg)}78%{transform:translateX(-50%) rotate(-1.8deg)}100%{transform:translateX(-50%)}}
@keyframes fxwp{0%{transform:translateY(-101%)}36%,64%{transform:none}100%{transform:translateY(-101%)}}@keyframes fxcf{to{transform:translate(var(--x),105vh) rotate(var(--r))}}
@media(max-width:760px),(max-height:520px){#fx .lb{font-size:13px}#fx .lb span{padding:2px 7px}#fx .fc b{font-size:14px;padding:3px 9px}#fx .fc i{--w:6px}#call{--h:62px;padding:4px!important;border-width:3px!important}#call>div{border-width:5px;padding:5px 16px 6px}#call b{font-size:30px}#call small{font-size:15px}}
body.nd-portrait #nd-aq-tip{bottom:auto!important;top:112px}
body.demo.nd-portrait #call{top:60%;--h:78px}body.demo.nd-portrait #call::before,body.demo.nd-portrait #call::after{height:78px}body.demo.nd-portrait{background:#1D3B5E}
@media(prefers-reduced-motion:reduce){#fx *,#call{animation-duration:.01s!important}}`; document.head.appendChild(st);
    this.el=document.createElement('div'); this.el.id='fx'; this.el.innerHTML='<div class="wp"></div>'; document.body.appendChild(this.el);
    this.wp=this.el.firstChild; this.lb=new Map(); this.fc=null; this.v=new THREE.Vector3();
  }
  re(e,c){ e.classList.remove(c); void e.offsetWidth; e.classList.add(c); }
  /* 大字：'🚩 搶飛！藍隊罰點球' → 大字「搶飛！」＋小字「藍隊罰點球」 */
  big(e,text,cls){ const t=text.replace(/^[^\p{L}\p{N}]+/u,''), k=t.indexOf('！'), a=k>0&&k<t.length-1?t.slice(0,k+1):t, b=k>0&&k<t.length-1?t.slice(k+1):'';
    e.className=cls; e.innerHTML='<div><b></b>'+(b?'<small></small>':'')+'</div>'; e.querySelector('b').textContent=a; if(b)e.querySelector('small').textContent=b; this.re(e,'pop'); }
  wipe(small,text,cls='',sec=1.1){ if(calm)return; const w=this.wp; w.className='wp '+cls; w.style.setProperty('--s',sec+'s'); w.innerHTML='<div><small></small><span></span></div>'; w.querySelector('small').textContent=small; w.querySelector('span').textContent=text; this.re(w,'on'); clearTimeout(this._w); this._w=setTimeout(()=>w.classList.remove('on'),sec*1000); }
  confetti(){ if(calm)return; const C=['#E8352E','#1F63E0','#FFD84F','#41C463','#F0932B','#fff']; for(let i=0;i<60;i++){ const c=document.createElement('div'); c.className='cf'; c.style.cssText=`left:${Math.random()*100}%;background:${C[i%6]};--x:${(Math.random()-.5)*240}px;--r:${Math.random()*1400-700}deg;animation-duration:${1.8+Math.random()*1.6}s;animation-delay:${Math.random()*.5}s`; this.el.appendChild(c); setTimeout(()=>c.remove(),4200); } }
  focus(d,text='',good=false){ this.fc?.el.remove(); this.fc=null; if(!d)return; const el=document.createElement('div'); el.className='fc'+(good?' g':''); el.innerHTML='<i></i>'+(text?'<b></b>':''); if(text)el.querySelector('b').textContent=text; this.el.appendChild(el); this.fc={el,d}; }
  /* list：[{d:哪一台, text, cls:'r'|'b'|'me'|''}] */
  labels(list,k,cam){ const W=this.cv.clientWidth, H=this.cv.clientHeight; this.el.style.width=W+'px'; this.el.style.height=H+'px'; const v=this.v, seen=new Set();
    const pr=(p,dy)=>{ v.copy(p); v.y+=dy; v.project(cam); return v.z<1?[(v.x+1)*W/2,(1-v.y)*H/2]:null; };
    for(const {d,text,cls} of list){ const at=pr(d.pos,.12*k); if(!at)continue; const key=d.i??d, id=text; let e=this.lb.get(key); if(!e){ e=document.createElement('div'); e.innerHTML='<span></span>'; this.el.appendChild(e); this.lb.set(key,e); }
      if(e.dataset.t!==id){ e.dataset.t=id; e.firstChild.textContent=text; e.className='lb '+cls; } e.style.transform=`translate(${at[0].toFixed(1)}px,${(at[1]-11).toFixed(1)}px)`; seen.add(key); }
    for(const [key,e] of this.lb)if(!seen.has(key)){ e.remove(); this.lb.delete(key); }
    if(this.fc){ const {el,d}=this.fc, a=pr(d.pos,0), ax=a&&[...a], b=pr(d.pos,.11*k); if(ax&&b){ el.style.transform=`translate(${ax[0].toFixed(1)}px,${ax[1].toFixed(1)}px)`; el.style.setProperty('--d',Math.max(64,Math.abs(b[1]-ax[1])*3).toFixed(0)+'px'); } }
  }
}
