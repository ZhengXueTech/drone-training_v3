/* newdrone 無人機飛行模擬器 © 2026 何政學（新北市立中正國民中學）｜授權 CC BY-NC-SA 4.0（姓名標示─非商業性─相同方式分享），見 LICENSE.md；請保留本聲明 */
/* ============================================================
   layout-kit.js — 搖桿「外觀」（look）：畫外型＋零件、即時亮燈、範本、自動偵測新零件（2026-11-30）
   ------------------------------------------------------------
   老師同意的做法：搖桿精靈第 8 步改成「選範本／外觀 → 每個開關動一下（沒在圖上的自動加上去）→ 指派功能」，
   畫好的外觀存進設定檔 look，按鍵圖、起槳提示的遙控器圖都改用這張。
   pages/controller-layout.html（獨立的外觀配置頁）是同一套畫法的老師工具版。
   look 格式：{ shape:'pad'|'rc'|'box', scale:1, parts:[ part… ] }
   part：{ id, type:'stick'|'btn'|'sw', x, y, name, label:{kind,text,bg,ink},
           bind: stick→{y:{i,s,rest,free},x:{i,s,rest}}｜btn→{b}或{a,on,rest}｜sw→{a,on,mid}或{bs:[…]},
           fn, flyFn（選單／飛行用途不同時，飛行中的功能）, side（L／R＝哪支桿）, swPos:[…], spring }
   不依賴 three.js。
   ============================================================ */
export const VB_W=900, VB_H=600, CX=450, CY=320;
export const SHAPES={
  pad:{name:'手把',body:'M96,58 Q120,44 160,44 L230,47 Q260,52 290,47 L360,44 Q400,44 424,58 L462,128 Q492,178 494,226 Q496,272 460,284 Q430,292 410,264 L374,222 Q260,208 146,222 L110,264 Q90,292 60,284 Q24,272 26,226 Q28,178 58,128 Z',
       grip:'<path d="M58,130 Q30,180 28,226 Q26,270 60,282 Q88,290 108,262 L120,246 Q110,200 92,166 Q78,142 58,130 Z"/><path d="M462,130 Q490,180 492,226 Q494,270 460,282 Q432,290 412,262 L400,246 Q410,200 428,166 Q442,142 462,130 Z"/>'},
  rc:{name:'遙控器',body:'M84,62 Q92,42 130,40 L390,40 Q428,42 436,62 L472,140 Q498,196 496,238 Q494,284 452,290 Q420,292 400,264 L372,228 Q260,214 148,228 L120,264 Q100,292 68,290 Q26,284 24,238 Q22,196 48,140 Z',
       grip:'<path d="M48,142 Q22,196 24,238 Q26,282 68,288 Q98,290 116,262 L126,248 Q112,196 94,168 Q74,146 48,142 Z"/><path d="M472,142 Q498,196 496,238 Q494,282 452,288 Q422,290 404,262 L394,248 Q408,196 426,168 Q446,146 472,142 Z"/>'},
  box:{name:'方形遙控器',body:'M56,40 Q36,40 36,62 L36,250 Q36,276 62,276 L458,276 Q484,276 484,250 L484,62 Q484,40 464,40 Z',grip:''}
};
export const LABEL_SETS={
  xbox:{name:'Xbox',items:[['A','#3aa543','#fff'],['B','#d63c3c','#fff'],['X','#2f6fd6','#fff'],['Y','#e5b51c','#222']]},
  ps:{name:'PS',items:[['✕','#185e80','#7fb2ff'],['○','#185e80','#ff6b6b'],['△','#185e80','#4fd1a5'],['□','#185e80','#ff8ad0']]},
  ns:{name:'Switch',items:[['A','#e5b51c','#222'],['B','#d63c3c','#fff'],['X','#2f6fd6','#fff'],['Y','#3aa543','#fff']]},
  rc:{name:'遙控器常見',items:[['中央鍵'],['C1'],['C2'],['SA'],['SB'],['SC'],['SD'],['OK']]},
};
/* 功能名稱（跟 controller-diagram.js 的 FN_LABEL 一致） */
export const FN_TEXT={confirm:'確認',back:'返回／暫停',arm:'🔓起槳',gear:'檔位',mode:'模式',camCycle:'視角',action:'動作',selfLevel:'自穩',crouch:'蹲下',pilotCycle:'站位'};
export const FN_ORDER=['confirm','back','arm','gear','camCycle','action','mode','selfLevel','crouch','pilotCycle'];
/* 按住型（撥桿停在「開」那一邊＝按住／二檔）；其他＝按一下（撥桿撥任何一下算一次） */
export const HOLD_FNS=new Set(['arm','gear','selfLevel','crouch']);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export const SIZE={stick:[66,66],btn:[22,22],sw:[14,44]};

/* ── 範本 ── */
const P=(type,x,y,o={})=>({type,x,y,name:'',...o});
const STD_BTNS=(L,K,dx=360,dy=390)=>[   // dx,dy＝十字鍵中心（Xbox 在左下；PS 在左上，左桿在它下面）
    // 標準手把：A B X Y、LB RB LT RT、⧉ ≡、十字鍵（編號＝位置）
  P('btn',650,330,{name:L[0],label:{kind:K,...lbl(K,0)},bind:{b:0},fn:'confirm'}),P('btn',696,286,{name:L[1],label:{kind:K,...lbl(K,1)},bind:{b:1},fn:'back'}),
  P('btn',604,286,{name:L[2],label:{kind:K,...lbl(K,K==='ps'?3:2)},bind:{b:2}}),P('btn',650,242,{name:L[3],label:{kind:K,...lbl(K,K==='ps'?2:3)},bind:{b:3},fn:'arm'}),   // PS 字卡順序是 ✕○△□，按鈕 2＝□、3＝△
  P('btn',250,150,{name:L[4],label:{kind:'text',text:L[4]},bind:{b:4},fn:'action'}),P('btn',650,150,{name:L[5],label:{kind:'text',text:L[5]},bind:{b:5},fn:'selfLevel'}),
  P('btn',200,120,{name:L[6],label:{kind:'text',text:L[6]},bind:{b:6},fn:'mode'}),P('btn',700,120,{name:L[7],label:{kind:'text',text:L[7]},bind:{b:7},fn:'gear'}),
  P('btn',400,262,{name:L[8],label:{kind:'text',text:'⧉'},bind:{b:8},fn:'pilotCycle'}),P('btn',500,262,{name:L[9],label:{kind:'text',text:'≡'},bind:{b:9},fn:'camCycle'}),
  P('btn',dx,dy-40,{name:'十字↑',label:{kind:'text',text:'↑'},bind:{b:12}}),P('btn',dx,dy+40,{name:'十字↓',label:{kind:'text',text:'↓'},bind:{b:13},fn:'crouch'}),
  P('btn',dx-40,dy,{name:'十字←',label:{kind:'text',text:'←'},bind:{b:14}}),P('btn',dx+40,dy,{name:'十字→',label:{kind:'text',text:'→'},bind:{b:15}})];
function lbl(K,i){ const it=LABEL_SETS[K].items[i]; return {text:it[0],bg:it[1]||null,ink:it[2]||null}; }
export const TEMPLATES={
  s8:{name:'STARTRC S8',shape:'rc',test:id=>/startrc/i.test(id),parts:[
    P('stick',288,327,{name:'左桿',side:'L'}),P('stick',612,327,{name:'右桿',side:'R'}),
    P('btn',450,269,{name:'中央鍵',label:{kind:'rc',text:'中央鍵'},bind:{b:0},fn:'confirm',flyFn:'back'}),
    P('sw',174,103,{name:'左外撥桿',bind:{a:5,on:-1,mid:0},fn:'arm',swPos:[-1,1]}),P('sw',234,103,{name:'左內撥桿',bind:{a:6,on:-1,mid:0},fn:'back',flyFn:'action',swPos:[-1,0,1]}),
    P('sw',667,103,{name:'右內撥桿',bind:{a:4,on:-1,mid:0},fn:'camCycle',swPos:[-1,0,1]}),P('sw',727,103,{name:'右外撥桿',bind:{a:7,on:-1,mid:0},fn:'gear',swPos:[-1,1]})]},
  xbox:{name:'Xbox 手把',shape:'pad',test:(id,gp)=>gp&&gp.mapping==='standard'&&!(/dualsense|dualshock|wireless controller|054c|playstation/i.test(id)&&!/xbox|045e/i.test(id)),parts:[
    P('stick',300,300,{name:'左桿',side:'L'}),P('stick',560,390,{name:'右桿',side:'R'}),...STD_BTNS(['A','B','X','Y','LB','RB','LT','RT','檢視','選單'],'xbox')]},
  ps:{name:'PS 手把',shape:'pad',test:(id,gp)=>gp&&gp.mapping==='standard'&&/dualsense|dualshock|wireless controller|054c|playstation/i.test(id)&&!/xbox|045e/i.test(id),parts:[
    P('stick',360,400,{name:'左桿',side:'L'}),P('stick',540,400,{name:'右桿',side:'R'}),...STD_BTNS(['✕','○','□','△','L1','R1','L2','R2','Create','Options'],'ps',250,286)]},   // 2026-12-02：十字鍵原本跟左桿疊在一起
  rcBlank:{name:'空白遙控器',shape:'rc',parts:[P('stick',288,327,{name:'左桿',side:'L'}),P('stick',612,327,{name:'右桿',side:'R'})]},
  padBlank:{name:'空白手把',shape:'pad',parts:[P('stick',300,320,{name:'左桿',side:'L'}),P('stick',600,320,{name:'右桿',side:'R'})]},
};
export function templateFor(gp){ const id=gp?.id||''; for(const k of ['s8','ps','xbox'])if(TEMPLATES[k].test(id,gp))return k; return /rc|radiomaster|edgetx|opentx|frsky|jumper|pocket|zorro|boxer/i.test(id)||gp?.mapping!=='standard'?'rcBlank':'padBlank'; }
export function makeLook(key){ const T=TEMPLATES[key]; let n=1; return {shape:T.shape,scale:1,tpl:key,parts:T.parts.map(p=>JSON.parse(JSON.stringify({...p,id:n++})))}; }

/* 兩支桿子：用精靈前幾步抓到的軸（美國手：左＝油門／轉向，右＝前後／左右），不用再綁一次 */
export function bindSticks(look,axes){
  for(const p of look.parts){ if(p.type!=='stick')continue;
    const [yN,xN]=p.side==='R'?['pitch','roll']:['throttle','yaw'], ay=axes[yN], ax=axes[xN]; if(!ay||!ax)continue;
    p.bind={y:{i:ay.i,s:ay.inv?-1:1,rest:ay.rest??0,free:yN==='throttle'&&axes._throttleBottom,min:ay.min,max:ay.max},x:{i:ax.i,s:ax.inv?-1:1,rest:ax.rest??0,min:ax.min,max:ax.max}}; }
  return look;
}

/* 一個零件綁在哪些軸／按鈕上（主要的＋重複回報的） */
export function partInputs(p){ const b=p.bind, A=[],B=[]; if(!b)return {A,B};
  if(p.type==='stick'){ if(b.y)A.push(b.y.i); if(b.x)A.push(b.x.i); }
  else{ if(b.a!=null)A.push(b.a); if(b.b!=null)B.push(b.b); (b.bs||[]).forEach(i=>B.push(i)); }
  return {A,B}; }

export function fnText(p){ if(!p.fn&&!p.flyFn)return ''; const a=FN_TEXT[p.fn]||'—'; return p.flyFn&&p.flyFn!==p.fn?(p.fn?FN_TEXT[p.fn].replace('／暫停',''):'—')+'／'+(FN_TEXT[p.flyFn]||'').replace('返回／暫停','暫停'):a; }

/* ── 畫圖（SVG 字串）──
   style：'real'＝平常顯示（深灰寫實，跟首頁深色調、內建按鍵圖同一套，2026-11-30 老師同意統一）；
          'edit'＝排版中（老師草圖的配色：藍機身、綠桿、橘頭、紫撥桿，零件好分辨） */
const RC={body:'url(#lkBody)',bodyStroke:'#3b475c',grip:'url(#lkGrip)',gripStroke:'#3b475c',well:'url(#lkWell)',wellStroke:'#4a566b',cross:'#56627a',
  knob:'url(#lkKnob)',knobStroke:'#0d1118',btn:'#2b3344',btnStroke:'#56627a',btnInk:'#F2F6FB',track:'#11161f',trackStroke:'#56627a',sw:'#dfe4ec',swStroke:'#0d1118'};
const EC={body:'#185e80',bodyStroke:'#0b2b3d',grip:'#134a66',gripStroke:'#0b2b3d',well:'url(#lkStick)',wellStroke:'#5aa548',cross:'#5aa548',
  knob:'#e8732f',knobStroke:'#7a2d10',btn:'#185e80',btnStroke:'#0b2b3d',btnInk:'#fff',track:'#185e80',trackStroke:'#0b2b3d',sw:'#a12f9a',swStroke:'#fff'};
export function lookSvg(look,{sel,binding,tags=true,lockCam=false,style='real'}={}){
  const C=style==='edit'?EC:RC;
  const sh=SHAPES[look.shape]||SHAPES.pad, k=1.45*(look.scale||1);
  const parts=look.parts.map(p=>{
    const [hw,hh]=SIZE[p.type], sl=sel&&sel.has&&sel.has(p.id), bd=binding===p.id;
    let s=`<g data-id="${p.id}" transform="translate(${p.x},${p.y})"${style==='edit'?' style="cursor:move"':''}>`;
    if(p.type==='stick') s+=`${style==='real'?'<circle r="70" fill="#11161f"/>':''}<circle r="62" fill="${C.well}" stroke="${C.wellStroke}" stroke-width="3"/><line x1="-46" x2="46" stroke="${C.cross}" opacity=".45"/><line y1="-46" y2="46" stroke="${C.cross}" opacity=".45"/>
      <circle data-knob="${p.id}" r="${style==='real'?20:17}" fill="${C.knob}" stroke="${C.knobStroke}" stroke-width="3"/>`;
    else if(p.type==='btn'){ const L=p.label||{}, f=L.bg||C.btn, ink=L.ink||C.btnInk, t=L.text||'', fs=t.length>2?11:t.length>1?14:17;
      s+=`<circle data-btn="${p.id}" data-f="${f}" r="20" fill="${f}" stroke="${C.btnStroke}" stroke-width="3"/><text y="${fs/2.8}" text-anchor="middle" font-size="${fs}" font-weight="800" fill="${ink}" pointer-events="none">${esc(t)}</text>`; }
    else s+=`<rect x="-13" y="-42" width="26" height="84" rx="13" fill="${C.track}" stroke="${C.trackStroke}" stroke-width="3"/><circle data-sw="${p.id}" data-f="${C.sw}" r="12" fill="${C.sw}" stroke="${C.swStroke}" stroke-width="3"/>`;
    const ty=p.type==='stick'?(style==='real'?92:84):p.type==='sw'?62:38;
    const ft=fnText(p).replace('視角',lockCam&&(p.fn==='camCycle'||p.flyFn==='camCycle')?'視角🔒':'視角');
    if(p.type==='stick'){ const cap=p.side==='R'?'前後／左右':'油門／轉向'; s+=`<text y="${ty}" text-anchor="middle" font-size="15" fill="#B4C3D8" pointer-events="none">${esc(p.name?p.name+'：':'')}${cap}</text>`; }
    else{
      if(ft)s+=`<text y="${p.type==='sw'?-52:-28}" text-anchor="middle" font-size="14" font-weight="700" fill="#FFC85C" pointer-events="none">${esc(ft)}</text>`;
      if(tags){ const nm=p.name||'', tg=bindTag(p); s+=`<text y="${ty}" text-anchor="middle" font-size="13" fill="#B4C3D8" pointer-events="none">${esc(nm)}</text>`;
        s+=`<text y="${ty+(nm?16:0)}" text-anchor="middle" font-size="12" fill="${tg?'#34D3A6':'#8a97ad'}" pointer-events="none">${tg||'未綁定'}</text>`; }
    }
    if(sl||bd)s+=`<rect x="${-hw-6}" y="${-hh-6}" width="${hw*2+12}" height="${hh*2+12}" rx="8" fill="none" stroke="${bd?'#ff9f43':'#34D3A6'}" stroke-width="2.5" stroke-dasharray="7 5" pointer-events="none"/>`;
    return s+'</g>'; }).join('');
  return `<defs><radialGradient id="lkStick" cx=".45" cy=".35"><stop offset="0" stop-color="#b3dca8"/><stop offset="1" stop-color="#86c27a"/></radialGradient>
    <linearGradient id="lkBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a3446"/><stop offset="1" stop-color="#161c27"/></linearGradient>
    <radialGradient id="lkWell" cx="0.5" cy="0.45" r="0.6"><stop offset="0" stop-color="#3a4558"/><stop offset="1" stop-color="#202836"/></radialGradient>
    <radialGradient id="lkKnob" cx="0.4" cy="0.35" r="0.7"><stop offset="0" stop-color="#ffffff"/><stop offset="0.6" stop-color="#cfd6e2"/><stop offset="1" stop-color="#8b95a8"/></radialGradient>
    <linearGradient id="lkGrip" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c222d"/><stop offset="1" stop-color="#0f131a"/></linearGradient></defs>
    <g transform="translate(${CX},${CY}) scale(${k}) translate(-260,-165)"><path d="${sh.body}" fill="${C.body}" stroke="${C.bodyStroke}" stroke-width="2.5"/>
    <g fill="${C.grip}" stroke="${C.gripStroke}" stroke-width="1.5">${sh.grip}</g></g><g data-parts>${parts}</g>`;
}
export function bindTag(p){ const b=p.bind; if(!b)return '';
  if(p.type==='stick')return b.y&&b.x?`軸${b.y.i}・軸${b.x.i}`:'';
  if(b.a!=null)return '軸'+b.a; if(b.bs)return '鈕'+b.bs.join('+'); if(b.b!=null)return '鈕'+b.b; return ''; }

/* 即時更新：桿子跟著動、按鈕亮、撥桿滑 */
const nrm=(v,r)=>{ if(r.free)return Math.max(-1,Math.min(1,v*r.s));
  const rest=r.rest??0; let d=v-rest; const span=d>=0?((r.max??1)-rest):(rest-(r.min??-1)); d=span>0.05?d/span:d; return Math.max(-1,Math.min(1,d*r.s)); };
export function swValue(p,gp){ const b=p.bind; if(!gp||!b)return null;
  if(b.a!=null)return gp.axes[b.a]??0;
  if(b.bs){ const on=b.bs.map(i=>gp.buttons[i]?.pressed?1:0); return b.bs.length===1?(on[0]?1:-1):(on[0]?-1:on[1]?1:0); } return null; }
export function partActive(p,gp){ const b=p.bind; if(!b||!gp)return false;
  if(p.type==='btn')return b.b!=null?!!gp.buttons[b.b]?.pressed:((gp.axes[b.a]??0)-(b.rest??0))*(b.on||1)>0.5;
  if(p.type==='sw'){ const v=swValue(p,gp); if(v==null)return false; if(HOLD_FNS.has(p.fn)||HOLD_FNS.has(p.flyFn))return (v-(b.mid??0))*(b.on||1)>0.3; return false; }
  return false; }
export function liveLook(root,look,gp){
  if(!root||!gp)return;
  for(const p of look.parts){ const b=p.bind; if(!b)continue;
    if(p.type==='stick'){ const k=root.querySelector(`[data-knob="${p.id}"]`); if(!k||!b.x||!b.y)continue;
      k.setAttribute('cx',(nrm(gp.axes[b.x.i]??0,b.x)*42).toFixed(1)); k.setAttribute('cy',(-nrm(gp.axes[b.y.i]??0,b.y)*42).toFixed(1)); }
    else if(p.type==='btn'){ const d=root.querySelector(`[data-btn="${p.id}"]`); if(!d)continue; d.setAttribute('fill',partActive(p,gp)?'#34D3A6':d.dataset.f); }
    else{ const w=root.querySelector(`[data-sw="${p.id}"]`), v=swValue(p,gp); if(!w||v==null)continue;
      const up=-(b.on||1);   // 「開」＝撥上那一邊（綁定時從下往上撥）
      w.setAttribute('cy',(v*up*28).toFixed(1)); w.setAttribute('fill',partActive(p,gp)?'#34D3A6':(w.dataset.f||'#a12f9a')); }
  }
}

/* ── 依外觀產生設定檔的按鍵指派：選單用（buttons／axBtns）＋飛行中不同的（fly） ── */
export function lookToButtons(look){
  const mk=(useFly)=>{ const buttons={}, axBtns=[];
    // 有特別設「飛行中用途」的零件優先（例：中央鍵 飛行＝暫停，就不要被別的返回撥桿蓋掉）
    const ps=[...look.parts].sort((x,y)=>(useFly&&y.flyFn?1:0)-(useFly&&x.flyFn?1:0));
    for(const p of ps){ if(p.type==='stick'||!p.bind)continue;
      const fn=useFly&&p.flyFn?p.flyFn:p.fn; if(!fn)continue; const b=p.bind;
      if(b.b!=null){ if(buttons[fn]==null)buttons[fn]=b.b; continue; }
      if(b.bs&&b.bs.length){ if(buttons[fn]==null)buttons[fn]=b.bs[0]; continue; }
      if(b.a!=null){ if(axBtns.some(x=>x.fn===fn)||buttons[fn]!=null)continue;
        axBtns.push(HOLD_FNS.has(fn)||p.type==='btn'&&HOLD_FNS.has(fn)?{ax:b.a,type:'hold',fn,on:b.on||1,mid:b.mid??0}:{ax:b.a,type:'toggle',fn}); } }
    return {buttons,axBtns}; };
  const menu=mk(false), dual=look.parts.some(p=>p.flyFn&&p.flyFn!==p.fn);
  return dual?{...menu,fly:mk(true)}:menu;
}

/* ── 自動偵測：還沒在圖上的按鈕／撥桿一動就加上去；圖上已有的一動就選起來 ── */
export class Detector{
  constructor(){ this.base=null; this.pend=null; this.live={}; }
  reset(){ this.base=null; this.pend=null; }
  /* 回傳 {added:part|null, hit:partId|null} */
  tick(gp,look,dt,{stickAxes=new Set(),freeSpot}={}){
    const ax=gp.axes, bt=gp.buttons.map(b=>b.pressed);
    if(!this.base){ this.base={axes:[...ax],btns:bt.map(()=>false)}; return {}; }
    const B=this.base, owned={A:new Map(),B:new Map()};
    for(const p of look.parts){ const {A,B:bb}=partInputs(p); A.forEach(i=>owned.A.set(i,p.id)); bb.forEach(i=>owned.B.set(i,p.id));
      (p.dup?.a||[]).forEach(i=>owned.A.set(i,p.id)); (p.dup?.b||[]).forEach(i=>owned.B.set(i,p.id)); }
    let hit=null;
    bt.forEach((v,i)=>{ if(v&&!B.btns[i]&&owned.B.has(i))hit=owned.B.get(i); });
    ax.forEach((v,i)=>{ if(stickAxes.has(i))return; if(Math.abs(v-B.axes[i])>0.5&&owned.A.has(i)){ hit=owned.A.get(i); B.axes[i]=v; } });
    bt.forEach((v,i)=>{ if(owned.B.has(i))B.btns[i]=v; });
    // 撥桿種類：停過幾個位置、會不會自己彈回
    for(const p of look.parts) if(p.type==='sw'&&p.bind)this._trackSw(p,gp,dt);
    // 新的（還沒有零件的）變化
    const nA=ax.map((v,i)=>!stickAxes.has(i)&&!owned.A.has(i)&&Math.abs(v-B.axes[i])>0.5?i:-1).filter(i=>i>=0);
    const nB=bt.map((v,i)=>v&&!B.btns[i]&&!owned.B.has(i)?i:-1).filter(i=>i>=0);
    if(!this.pend){ if(!nA.length&&!nB.length)return {hit}; this.pend={t:0,a:new Map(),b:new Set(),stable:0,last:null}; }
    const w=this.pend; w.t+=dt;
    nA.forEach(i=>{ const d=ax[i]-B.axes[i]; if(!w.a.has(i)||Math.abs(d)>Math.abs(w.a.get(i)))w.a.set(i,d); });
    nB.forEach(i=>w.b.add(i));
    if(w.t<0.6)return {hit};
    this.pend=null;
    const A=[...w.a.entries()].sort((x,y)=>Math.abs(y[1])-Math.abs(x[1])), Bs=[...w.b];
    let part;
    const id=Math.max(0,...look.parts.map(p=>p.id))+1;
    if(A.length){ const [ai,d]=A[0], b0=B.axes[ai], v=b0+d;
      part={id,type:'sw',name:'',bind:{a:ai,on:Math.sign(d)||1,mid:+((b0+v)/2).toFixed(3)},dup:{a:A.slice(1).map(x=>x[0]),b:Bs},swPos:[]};
      B.axes[ai]=ax[ai]; A.slice(1).forEach(([i])=>B.axes[i]=ax[i]); }
    else if(Bs.length){ part={id,type:'btn',name:'',bind:{b:Bs[0]},dup:{a:[],b:Bs.slice(1)}}; }
    else return {hit};
    const [x,y]=freeSpot?freeSpot(part.type):[CX,CY]; part.x=x; part.y=y;
    look.parts.push(part);
    return {added:part,hit:part.id};
  }
  _trackSw(p,gp,dt){
    const v=swValue(p,gp); if(v==null)return;
    const L=this.live[p.id]||(this.live[p.id]={last:v,t:0,rest:null,away:0,awayT:0,stopped:false});
    if(Math.abs(v-L.last)<0.02)L.t+=dt; else{ L.t=0; L.last=v; }
    p.swPos=p.swPos||[];
    if(L.t>=0.25){ if(L.rest==null)L.rest=v;
      if(!p.swPos.some(q=>Math.abs(q-v)<0.15)){ p.swPos.push(+v.toFixed(2)); p.swPos.sort((a,b)=>a-b); }
      if(L.away&&Math.abs(v-L.rest)<0.15&&L.awayT<0.5&&!L.stopped)p.spring=true;
      if(Math.abs(v-L.rest)<0.15){ L.away=0; L.stopped=false; } else L.stopped=true; }
    if(L.rest!=null&&Math.abs(v-L.rest)>0.3){ if(!L.away){ L.away=1; L.awayT=0; L.stopped=false; } else L.awayT+=dt; }
  }
}
export function swKind(p){ const n=(p.swPos||[]).length; if(p.spring&&n<=1)return '微動'; if(n>=3)return '3 段'; if(n===2)return '2 段'; return ''; }
/* 依種類建議功能：還沒被用掉的優先 */
export function suggestFn(p,look){
  const used=new Set(look.parts.flatMap(q=>q===p?[]:[q.fn,q.flyFn]).filter(Boolean));
  const pref=p.type==='btn'?['confirm','back','camCycle','action','arm','gear','selfLevel','mode','crouch','pilotCycle']
    :(p.swPos||[]).length>=3?['camCycle','action','mode','back','confirm']
    :p.spring?['confirm','back','camCycle','action']:['arm','gear','back','selfLevel','camCycle','action'];
  return pref.find(f=>!used.has(f))||null;
}
export function freeSpotFor(look,type){
  // 空位：撥桿左右對稱排在上緣（外側先），按鈕排在中間一列（中間先、往兩邊），都滿了才往下排
  const k=1.45*(look.scale||1), free=(x,y)=>!look.parts.some(p=>Math.hypot(p.x-x,p.y-y)<44);
  const slots=type==='sw'?[-190,190,-120,120,-260,260,-50,50].map(dx=>[CX+dx*k,CY-150*k])
    :type==='btn'?[0,-45,45,-90,90,-135,135].flatMap(dx=>[[CX+dx,CY-20*k],[CX+dx,CY+40*k]])
    :[[CX-112*k,CY],[CX+112*k,CY]];
  for(const [x,y] of slots)if(free(x,y))return [Math.round(x),Math.round(y)];
  let x=CX, y=CY+80*k; while(!free(x,y)&&y<VB_H-30){ x+=46; if(x>VB_W-60){ x=60; y+=48; } }
  return [Math.round(x),Math.round(y)];
}

/* 2026-12-02 老師：在「外觀配置」頁畫好、綁好的配置，到搖桿精靈沒有帶過去。
   外觀配置頁存在 localStorage 'nd.layoutDraft:<搖桿 id>'，這裡轉成精靈的 look 格式（功能用 suggestFn 先填，精靈第 8 步可改） */
export const DRAFT_KEY='nd.layoutDraft';
export function draftFor(gpId){
  try{ const d=JSON.parse(localStorage.getItem(DRAFT_KEY+':'+gpId)); if(!d||!Array.isArray(d.parts)||!d.parts.length)return null;
    const look={shape:d.shape||'rc',scale:d.scale||1,tpl:'draft',parts:d.parts.map((p,i)=>{ const q={id:i+1,type:p.type,x:p.x,y:p.y,name:p.name||'',label:p.label||null,bind:p.bind||null};
      if(p.type==='stick')q.side=p.x>450?'R':'L'; if(p.dup)q.dup=p.dup; if(p.inv)q.inv=true; if(p.type==='sw'){ q.swPos=(p.swInfo&&p.swInfo.pos)||p.swPos||[]; q.spring=!!((p.swInfo&&p.swInfo.spring)||p.swSpring); } return q; })};
    for(const q of look.parts) if(q.type!=='stick'&&q.bind&&!q.fn) q.fn=suggestFn(q,look)||undefined;
    return look; }catch{ return null; }
}
