/* newdrone 無人機飛行模擬器 © 2026 何政學（新北市立中正國民中學）｜授權 CC BY-NC-SA 4.0，見 LICENSE.md；請保留本聲明 */
/* rule-eggs.js — 規則小學堂的彩蛋：創客社的小零、阿Z（v0.12，2026-12-30）。
   · 造型用老師的「小零阿Z 立體換裝台」原模型（core/zzz-model.js），沒有改；要換裝扮只改下面 LOOK。
   · 開場各拍兩張圖（平常、歡呼）貼成立牌，拍完就丟掉立體模型，不拖慢畫面。
   · 只站在背景（工具箱、列印機上），得分會跳；五條全過才在過關畫面出現。不影響規則和判定，拍不出來就不放。 */
import * as THREE from 'three';
import * as Z from './zzz-model.js';
const base={head:'',lh:'',rh:'',buddy:'',card:true};
const LOOK={ a:[{...base,pose:'wave',face:'wink'},{...base,pose:'cheer',face:'happy'}], c:[{...base,rh:'wrench',face:'focus'},{...base,pose:'cheer',face:'wow'}] };
const N=384;
function shot(R,who,look,turn){
  const o={...Z.DEFAULTS[who],...look}, ch=Z.makeChar(who,o), k=Z.poseKinds(o.pose); for(const n of ['L','R'])ch['arm'+n].quaternion.copy(Z.armTarget(ch,o,n,k[n])); Z.holdTool(ch);
  ch.root.rotation.y=turn; const sc=new THREE.Scene(), cam=new THREE.PerspectiveCamera(24,1,.1,40); sc.add(ch.root,new THREE.HemisphereLight(0xffffff,0xb9c2d0,2.2));
  const l=new THREE.DirectionalLight(0xfff3e2,2.2); l.position.set(-3,6,5); sc.add(l); cam.position.set(0,2.1,9.6); cam.lookAt(0,1.75,0);
  const rt=new THREE.WebGLRenderTarget(N,N,{samples:4}), px=new Uint8Array(N*N*4), a=R.getClearAlpha(), c=R.getClearColor(new THREE.Color()), tm=R.toneMapping, sh=R.shadowMap.enabled;
  try{ R.toneMapping=THREE.NoToneMapping; R.shadowMap.enabled=false; R.setClearColor(0xffffff,0); R.setRenderTarget(rt); R.clear(); R.render(sc,cam); R.readRenderTargetPixels(rt,0,0,N,N,px); }
  finally{ R.setRenderTarget(null); R.setClearColor(c,a); R.toneMapping=tm; R.shadowMap.enabled=sh; rt.dispose(); ch.root.traverse(m=>m.geometry?.dispose()); }
  const cv=document.createElement('canvas'); cv.width=cv.height=N; const g=cv.getContext('2d'), im=g.createImageData(N,N), G=[...Array(256)].map((_,v)=>{ v/=255; return Math.round(255*(v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055)); });
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){ const p=((N-1-y)*N+x)*4, q=(y*N+x)*4; for(let i=0;i<3;i++)im.data[q+i]=G[px[p+i]]; im.data[q+3]=px[p+3]; } g.putImageData(im,0,0); return cv; }
export class Eggs{
  constructor(stage,R){ this.t=0; this.s=[]; this.pic={};
    const put=[['c',6.35,1.38,3.62,1.25],['a',6.35,2.68,-2.2,1.2]];          // 阿Z 站工具箱、小零站列印機上面
    setTimeout(()=>{ try{ for(const [w,x,y,z,h] of put){ const cv=LOOK[w].map((q,i)=>shot(R,w,q,i?0:w==='a'?.25:-.25)); this.pic[w]=cv[1];
        const t=cv.map(c=>{ const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=8; return t; }), H=h*1.36;
        const m=new THREE.Mesh(new THREE.PlaneGeometry(H,H),new THREE.MeshBasicMaterial({map:t[0],transparent:true,alphaTest:.3,side:THREE.DoubleSide})); m.position.set(x,y,z); stage.g.add(m); this.s.push({m,t,y:y+H*.5-H*.075,up:null}); } }
      catch(e){ console.warn('小零、阿Z 畫不出來',e); } },60); }
  update(dt,cam,cheer){ this.t+=dt; this.s.forEach((s,i)=>{ const m=s.m, up=cheer>0; if(up!==s.up){ s.up=up; m.material.map=s.t[up?1:0]; } m.rotation.y=Math.atan2(cam.position.x-m.position.x,cam.position.z-m.position.z); m.position.y=s.y+(up?Math.abs(Math.sin(this.t*7+i*1.3))*.22:0); }); }
  /* 過關畫面用：兩隻一起歡呼 */
  duo(cv){ if(!this.pic.a||!this.pic.c||!cv)return false; cv.width=N*1.5; cv.height=N; const g=cv.getContext('2d'); g.drawImage(this.pic.a,-N*.08,0); g.drawImage(this.pic.c,N*.58,0); return true; }
}
