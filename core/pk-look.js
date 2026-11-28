/* newdrone 無人機飛行模擬器 © 2026 何政學（新北市立中正國民中學）｜授權 CC BY-NC-SA 4.0（姓名標示─非商業性─相同方式分享），見 LICENSE.md；請保留本聲明 */
/* core/pk-look.js — PK 對戰每一席自己選機體外觀（2026-11-29 老師同意）
   開始畫面每席一列：隊色光球（原本的）／情境機（這關的專屬機，P1、P2 預設不同配色）／我的球機。
   選了不是隊色光球的外觀時，機身下方加一圈隊色環，分割畫面、互看都分得出誰是誰。
   每一席上次選的會記住（nd.pkLook.<關卡>.<席>）。
   用法（關卡）：meshes 建好後馬上
     const LOOK=pkLook({act:ACT,meshes,tints:TINTS,sceneCode:'agri-sprayer',labels:['P1','P2']});
   startPanel(...,{ ..., pkLook:LOOK })   → 開始畫面自動多兩列。 */
import * as THREE from 'three';
import { buildSceneDrone, buildMyBall, TASK_PALETTES, DRONE_STYLES } from './drone-styles.js';

const K=(act,i)=>'nd.pkLook.'+act+'.'+i;
export function pkLook({act,meshes,tints,sceneCode=null,labels=['P1','P2']}){
  const sceneName=sceneCode?(DRONE_STYLES.find(s=>s.code===sceneCode)?.name||'情境機'):null;
  const pals=sceneCode&&TASK_PALETTES[sceneCode]||null;
  const opts=[{v:'team',label:'隊色光球'}];
  if(sceneCode){ if(pals)pals.forEach((p,j)=>opts.push({v:'scene:'+j,label:sceneName+'・'+p.name.replace(/（.*）/,'')})); else opts.push({v:'scene:0',label:sceneName}); }
  opts.push({v:'ball',label:'我的球機'});
  const orig=meshes.map(m=>[...m.children]);   // 原本的外觀（之後關卡再掛上去的貨物等不算）
  const extra=meshes.map(()=>null);
  const get=i=>{ let v=null; try{ v=localStorage.getItem(K(act,i)); }catch{}
    if(!opts.some(o=>o.v===v))v=(sceneCode&&pals&&pals.length>1)?'scene:'+Math.min(i,pals.length-1):'team';   // 預設：有情境機就用情境機，兩席不同配色
    return v; };
  function apply(i){
    const v=get(i), m=meshes[i];
    if(extra[i]){ m.remove(extra[i]); extra[i]=null; }
    orig[i].forEach(c=>c.visible=v==='team');
    if(v==='team')return;
    const g=new THREE.Group(), s=m.scale.x||1; g.scale.setScalar(1/s);
    const body=v==='ball'?buildMyBall({scale:1}):buildSceneDrone(sceneCode,{palette:+v.split(':')[1]||0});
    if(body){ body.traverse(o=>{ if(o.isMesh)o.castShadow=true; }); g.add(body); }
    // 隊色環：照機體大小，水平一圈
    const box=body?new THREE.Box3().setFromObject(body):new THREE.Box3(new THREE.Vector3(-.25,-.1,-.25),new THREE.Vector3(.25,.1,.25));
    const sz=box.getSize(new THREE.Vector3()), c=box.getCenter(new THREE.Vector3());
    const r=Math.max(0.25,Math.max(sz.x,sz.z)*0.62);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(r,Math.max(0.018,r*0.05),8,48),new THREE.MeshBasicMaterial({color:tints[i]}));
    ring.rotation.x=Math.PI/2; ring.position.set(c.x,box.min.y+0.02,c.z); g.add(ring);
    m.add(g); extra[i]=g;
  }
  meshes.forEach((_,i)=>apply(i));
  return {
    rows(){ return meshes.map((_,i)=>({id:'look'+i,label:'🎨 '+(labels[i]||('P'+(i+1)))+' 機體',value:get(i),options:opts,
      hint:v=>v==='team'?'原本的隊色光球':'機身下方有一圈'+(i===0?'藍':'紅')+'色隊色環，分得出是誰',
      onChange:v=>{ try{ localStorage.setItem(K(act,i),v); }catch{} apply(i); }})); },
    apply,
  };
}
