/* newdrone 無人機飛行模擬器 © 2026 何政學（新北市立中正國民中學）｜授權 CC BY-NC-SA 4.0（姓名標示─非商業性─相同方式分享），見 LICENSE.md；請保留本聲明 */
/* ============================================================
   controller-diagram.js — 搖桿示意圖（Phase 7，2026-10-05）
   ------------------------------------------------------------
   不認外型，用「位置」標準化：瀏覽器只給搖桿名字和按鈕編號，不知道它長怎樣；
   同樣叫 Xbox 的手把外型就有好幾種。所以畫的是通用示意圖，不是實物圖：
     pad-asym：標準手把，左桿在上、十字鍵在下（Xbox 系排列）
     pad-sym ：標準手把，十字鍵在上、兩支桿並排在下（PS 系排列）
     rc      ：遙控器型，兩支桿＋上方一排撥桿開關＋下方一排按鈕（位置對不到實體，靠即時亮燈辨認）
   標準手把的按鈕編號是照位置排的（右手菱形最下面永遠是 0 號），所以圖上位置是準的。
   功能標籤照設定檔；按鈕按下、撥桿撥動、桿子推動都會即時顯示。
   不依賴 three.js。
   ============================================================ */
import { DEF_BTN, handSwapFor, camLocked } from './input.js';
import { lookSvg, liveLook, FN_TEXT } from './layout-kit.js';   // 2026-11-30 設定檔有外觀（look）就照它畫

export const SHAPES=[['pad-asym','手把（左桿在上）'],['pad-sym','手把（雙桿在下）'],['rc','遙控器']];
export const FN_LABEL={arm:'🔓起槳',confirm:'確認',back:'返回／暫停',gear:'檔位',mode:'模式',camCycle:'視角',pilotCycle:'站位',
  action:'動作',selfLevel:'自穩',crouch:'蹲下'};
const AX_LABEL={throttle:'油門',yaw:'轉向',pitch:'前後',roll:'左右'};

/* 自動猜外型：設定檔有寫就用設定檔；不回中或非標準映射＝遙控器；名字像 PS 系＝雙桿在下 */
export function shapeFor(gp,cfg){
  if(cfg&&cfg.shape)return cfg.shape;
  if(!gp)return 'pad-asym';
  if((cfg&&cfg.throttleType==='bottom')||gp.mapping!=='standard'&&!/xinput|xbox|standard gamepad/i.test(gp.id))return 'rc';
  if(/dualsense|dualshock|wireless controller|054c|playstation/i.test(gp.id)&&!/xbox|045e/i.test(gp.id))return 'pad-sym';   // 藍牙 Xbox 叫「Xbox Wireless Controller」，不是 PS
  return 'pad-asym';
}
/* 各功能在這支搖桿上是哪顆鈕／哪個撥桿 → {btn:{編號:[功能…]}, ax:{軸:[功能…]}} */
export function fnMap(cfg){
  const btn={}, ax={};
  for(const fn of [...Object.keys(DEF_BTN),'arm']){   // arm：2026-11-29 起槳撥桿／按鈕（core/arming.js）
    const ab=cfg?.axBtns?.find(b=>b.fn===fn);
    if(fn==='arm'&&!ab&&!(cfg?.buttons?.arm>=0))continue;
    if(ab){ (ax[ab.ax]=ax[ab.ax]||[]).push(fn); continue; }
    const bi=cfg?.profileName?cfg.buttons?.[fn]:(cfg?.buttons?.[fn]??DEF_BTN[fn]);
    if(bi>=0)(btn[bi]=btn[bi]||[]).push(fn);
  }
  // 標準手把的 Y／△（3 號）沒被其他功能占用＝起槳鍵（core/arming.js）
  if(!btn[3]&&!Object.values(ax).flat().includes('arm')&&!(cfg?.buttons?.arm>=0)&&!cfg?.profileName)btn[3]=['arm'];
  return {btn,ax};
}
let _camLk=false, _uid=0;
const uniq=h=>h.replace(/\b(cd(?:Body|Well|Knob|Grip)|lk(?:Stick|Body|Well|Knob|Grip))\b/g,'$1_'+_uid);
const lab=fns=>fns.map(f=>FN_LABEL[f]+(f==='camCycle'&&_camLk?'🔒':'')).join('／');

/* 2026-11-29 換成老師確認的新風格（跟 S8／Xbox／PS 示意圖同一套：深色機身漸層、搖桿座＋立體搖桿頭、彩色按鍵）。位置座標不變。 */
const BODY='M96,58 Q120,44 160,44 L230,47 Q260,52 290,47 L360,44 Q400,44 424,58 L462,128 Q492,178 494,226 Q496,272 460,284 Q430,292 410,264 L374,222 Q260,208 146,222 L110,264 Q90,292 60,284 Q24,272 26,226 Q28,178 58,128 Z';
const DEFS=`<defs><linearGradient id="cdBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a3446"/><stop offset="1" stop-color="#161c27"/></linearGradient>
<radialGradient id="cdWell" cx="0.5" cy="0.45" r="0.6"><stop offset="0" stop-color="#3a4558"/><stop offset="1" stop-color="#202836"/></radialGradient>
<radialGradient id="cdKnob" cx="0.4" cy="0.35" r="0.7"><stop offset="0" stop-color="#ffffff"/><stop offset="0.6" stop-color="#cfd6e2"/><stop offset="1" stop-color="#8b95a8"/></radialGradient>
<linearGradient id="cdGrip" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c222d"/><stop offset="1" stop-color="#0f131a"/></linearGradient></defs>`;
const GRIPS='<path d="M58,130 Q30,180 28,226 Q26,270 60,282 Q88,290 108,262 L120,246 Q110,200 92,166 Q78,142 58,130 Z" fill="url(#cdGrip)"/><path d="M462,130 Q490,180 492,226 Q494,270 460,282 Q432,290 412,262 L400,246 Q410,200 428,166 Q442,142 462,130 Z" fill="url(#cdGrip)"/>';
/* 按鍵顏色：Xbox 系 A 綠 B 紅 X 藍 Y 黃；PS 系 ✕○□△ 深底彩色符號 */
const FACE_X={0:['A','#34D3A6','#0B1B33'],1:['B','#ff7a7a','#0B1B33'],2:['X','#6aa8ff','#0B1B33'],3:['Y','#FFC85C','#0B1B33']};
const FACE_P={0:['✕','#2b3344','#6aa8ff'],1:['○','#2b3344','#ff7a7a'],2:['□','#2b3344','#e59cff'],3:['△','#2b3344','#7fe3c4']};
/* 標準手把各按鈕編號的位置（[x,y]）；兩種排列只差左桿和十字鍵互換 */
function padPos(shape){
  const sym=shape==='pad-sym';
  return { stickL:sym?[200,188]:[150,112], dpad:sym?[142,112]:[200,188], stickR:[320,188], face:[384,112],
    b8:[234,104], b9:[286,104] };
}

const LOCK_P=()=>_camLk?`<p class="sub" style="text-align:center;margin:4px 0 0;color:#fde68a">🔒 視角鍵目前鎖住（防止誤按）。要用：到「搖桿設定」頁按「🎥 視角鍵」開啟；現在可用暫停選單「🎥 切換視角」或鍵盤 C</p>`:'';
/* 2026-12-04 老師（Turtle Beach 的 B＝暫停＋檔位）：同一顆鈕指定了兩個功能 → 黃字提醒，按一下會同時觸發 */
const _SN=['A','B','X','Y','LB','RB','LT','RT','⧉','≡','壓左桿','壓右桿','十字↑','十字↓','十字←','十字→'];
function DUP_P(cfg,gp){
  if(!cfg||!cfg.buttons)return '';
  const by={}; for(const [f,i] of Object.entries(cfg.buttons)){ if(i==null||i<0||!FN_TEXT[f])continue; if(cfg.dualLabel?.['b'+i])continue; (by[i]=by[i]||[]).push(f); }
  const std=gp&&gp.mapping==='standard';
  const L=Object.entries(by).filter(([,fs])=>fs.length>1).map(([i,fs])=>`${cfg.labels?.['b'+i]||(std?_SN[i]:'')||'鈕 '+i}：${fs.map(f=>FN_TEXT[f]).join('＋')}`);
  return L.length?`<p class="sub" style="text-align:center;margin:4px 0 0;color:#fde68a">⚠ 同一顆鈕指定了兩個功能，按一下會同時觸發：${L.join('；')}。到「搖桿設定」把其中一個換到別顆。</p>`:'';
}
export function buildDiagram(host,{shape,gp,cfg,edit}){
  _camLk=gp?camLocked(gp):false;   // 視角鎖住：圖上的「視角」加 🔒
  if(cfg&&cfg.look&&!edit){   // 搖桿精靈第 8 步畫的外觀：照實體位置、零件旁直接寫功能
    const look=cfg.look, have=new Set(look.parts.flatMap(p=>[p.fn,p.flyFn]).filter(Boolean)), miss=Object.keys(DEF_BTN).filter(f=>!have.has(f));
    _uid++;
    host.innerHTML=uniq(`<svg viewBox="0 0 900 600" style="width:100%;max-width:620px;display:block;margin:0 auto;font-family:inherit">${lookSvg(look,{tags:false,lockCam:_camLk})}</svg>
      ${miss.length?`<p class="sub" style="text-align:center;margin:2px 0 0">這支搖桿沒有指派：${miss.map(f=>FN_TEXT[f]).join('、')} → 用鍵盤按</p>`:''}${DUP_P(cfg,gp)}${LOCK_P()}`);
    return { update(gp2){ if(gp2)liveLook(host,look,gp2); } };
  }
  const map=fnMap(cfg), std=gp&&gp.mapping==='standard';
  const S=[]; const T=(x,y,t,a='middle',c='#FFC85C',s=11)=>`<text x="${x}" y="${y}" text-anchor="${a}" fill="${c}" font-size="${s}">${t}</text>`;
  const BTN=(i,x,y,r=13)=>`<circle data-b="${i}" data-off="#2b3344" cx="${x}" cy="${y}" r="${r}" fill="#2b3344" stroke="#56627a" stroke-width="1.5"/>`;
  const isPS=gp&&/dualsense|dualshock|wireless controller|054c|playstation/i.test(gp.id)&&!/xbox|045e/i.test(gp.id);
  const FACE=(i,x,y,r=14)=>{ const f=(isPS||shape==='pad-sym'?FACE_P:FACE_X)[i];
    return `<circle data-b="${i}" data-off="${f[1]}" cx="${x}" cy="${y}" r="${r}" fill="${f[1]}" stroke="#0d1118" stroke-width="1.5"/><text x="${x}" y="${y+5}" text-anchor="middle" font-size="14" font-weight="800" fill="${f[2]}" pointer-events="none">${f[0]}</text>`; };
  const STICK=(id,x,y,R)=>`<circle cx="${x}" cy="${y}" r="${R+5}" fill="#11161f"/><circle cx="${x}" cy="${y}" r="${R}" fill="url(#cdWell)" stroke="#4a566b" stroke-width="2" data-stick="${id}"/>
    <line x1="${x-R+6}" y1="${y}" x2="${x+R-6}" y2="${y}" stroke="#56627a" opacity=".5"/><line x1="${x}" y1="${y-R+6}" x2="${x}" y2="${y+R-6}" stroke="#56627a" opacity=".5"/>
    <circle id="dot${id}" data-cx="${x}" data-cy="${y}" data-r="${R-12}" cx="${x}" cy="${y}" r="${Math.max(10,R*0.36)}" fill="url(#cdKnob)" stroke="#0d1118" stroke-width="1.5"/>`;
  let capL='上下＝油門　左右＝轉向', capR='上下＝前後　左右＝左右', fnBased=true;
  /* 遙控器外型：每一支桿、每個撥桿、每顆按鈕各包成一組（data-mv），照設定檔 layout（{鍵:[dx,dy]}）平移。
     程式看不到實體長相，所以讓老師在精靈最後一步用拖的把圖排成跟手上那支一樣（2026-10-07）。標準手把編號＝位置，不用排。 */
  const LAY=(cfg&&cfg.layout)||{};
  /* hide＝從圖上藏起來的鍵（有些遙控器同一個開關會同時回報成「撥桿」和「按鈕」，圖上就多一顆）。編輯模式（edit）才畫出來、半透明，可以點回來。 */
  const HID=new Set((cfg&&cfg.hide)||[]);
  const G=(key,bx,by,inner)=>{ const o=LAY[key]||[0,0], h=HID.has(key); if(h&&!edit)return '';
    return `<g data-mv="${key}" data-bx="${bx}" data-by="${by}"${h?' data-hidden="1" opacity="0.28"':''} transform="translate(${+o[0]||0},${+o[1]||0})">${inner}</g>`; };
  if(shape==='rc'){
    S.push(DEFS,`<path d="${BODY}" fill="url(#cdBody)" stroke="#3b475c" stroke-width="2"/>`,GRIPS);
    S.push(G('L',150,150,STICK('L',150,150,44)+T(150,222,'油門／轉向','middle','#B4C3D8',10)),G('R',370,150,STICK('R',370,150,44)+T(370,222,'前後／左右','middle','#B4C3D8',10)));
    // 撥桿開關：四支主軸以外的軸，一軸一格
    const used=new Set(cfg?.axes?Object.values(cfg.axes).map(a=>a.i):[0,1,2,3]);
    const extra=(gp?[...gp.axes.keys()]:[]).filter(i=>!used.has(i)).slice(0,8);
    // STARTRC S8：照實體位置畫（正面看：左外＝軸 5、左內＝軸 6、右內＝軸 4、右外＝軸 7；2026-11-29 老師用外觀配置頁實機量到），其他遙控器照軸號排一排
    const S8X=gp&&/startrc/i.test(gp.id)?{5:120,6:180,4:340,7:400}:null;
    extra.forEach((ai,k)=>{ const x=(S8X&&S8X[ai])||260+(k-(extra.length-1)/2)*52;
      S.push(G('a'+ai,x,40,`<rect x="${x-9}" y="20" width="18" height="40" rx="9" fill="#11161f" stroke="#56627a" stroke-width="1.5" data-sw="${ai}"/>
        <circle id="sw${ai}" data-y="40" cx="${x}" cy="40" r="7" fill="#dfe4ec"/>`+
        T(x,13,cfg?.dualLabel?.['a'+ai]||((!S8X&&cfg?.labels?.['a'+ai]?cfg.labels['a'+ai]+'：':'')+(map.ax[ai]?lab(map.ax[ai]):(cfg?.labels?.['a'+ai]?'':'撥桿'+ai))),'middle',map.ax[ai]?'#facc15':'#8a97ad',10))); });
    // 按鈕：一顆一個圓，照編號排
    const nb=Math.min(gp?gp.buttons.length:0,16);
    for(let i=0;i<nb;i++){ const x=260+(i-(nb-1)/2)*27;
      const big=S8X&&i===0;   // S8 中央圓鍵畫大一點
      S.push(G('b'+i,x,262,BTN(i,x,262,big?17:9)+(big?T(x,267,'中央','middle','#B4C3D8',10):T(x,266,i,'middle','#B4C3D8',9))+
        (map.btn[i]?T(x,big?298:288+(i%2)*11,cfg?.dualLabel?.['b'+i]||((cfg?.labels?.['b'+i]?cfg.labels['b'+i]+'：':'')+lab(map.btn[i])),'middle','#facc15',10):''))); }
  }else{
    const P=padPos(shape);
    S.push(DEFS);
    // 肩鍵（上緣）：4/5＝上排，6/7＝下排扳機
    [[6,120,6],[4,112,30],[7,322,6],[5,330,30]].forEach(([i,x,y])=>S.push(
      `<rect data-b="${i}" data-off="#3a4558" x="${x}" y="${y}" width="78" height="18" rx="8" fill="#3a4558" stroke="#56627a" stroke-width="1.5"/>`,
      T(x+39,y+13,map.btn[i]?lab(map.btn[i]):'','middle','#facc15',10)));
    S.push(`<path d="${BODY}" fill="url(#cdBody)" stroke="#3b475c" stroke-width="2"/>`,GRIPS);
    S.push(STICK('L',P.stickL[0],P.stickL[1],30),STICK('R',P.stickR[0],P.stickR[1],30));
    // 十字鍵 12 上 13 下 14 左 15 右
    const [dx,dy]=P.dpad;
    [[12,0,-17],[13,0,17],[14,-17,0],[15,17,0]].forEach(([i,ox,oy])=>S.push(
      `<rect data-b="${i}" data-off="#3a4558" x="${dx+ox-8}" y="${dy+oy-8}" width="16" height="16" rx="3" fill="#3a4558" stroke="#56627a" stroke-width="1.5"/>`));
    const dl=[12,13,14,15].filter(i=>map.btn[i]).map(i=>'↑↓←→'[i-12]+lab(map.btn[i])).join('　');
    if(dl)S.push(T(dx,dy+40,dl,'middle','#facc15',10));
    // 右手菱形：0 下、1 右、2 左、3 上
    const [fx,fy]=P.face;
    S.push(FACE(0,fx,fy+28),FACE(1,fx+28,fy),FACE(2,fx-28,fy),FACE(3,fx,fy-28));
    if(map.btn[3])S.push(T(fx,fy-46,lab(map.btn[3])));
    if(map.btn[0])S.push(T(fx,fy+56,lab(map.btn[0])));
    if(map.btn[1])S.push(T(fx+46,fy+4,lab(map.btn[1]),'start'));
    if(map.btn[2])S.push(T(fx-46,fy+22,lab(map.btn[2]),'end'));
    // 中間兩顆 8／9
    S.push(BTN(8,P.b8[0],P.b8[1],8),BTN(9,P.b9[0],P.b9[1],8));
    if(map.btn[8])S.push(T(P.b8[0],P.b8[1]-14,lab(map.btn[8]),'middle','#facc15',10));
    if(map.btn[9])S.push(T(P.b9[0],P.b9[1]-14,lab(map.btn[9]),'middle','#facc15',10));
    // 壓桿 10／11：標在桿子旁
    if(map.btn[10])S.push(T(P.stickL[0],P.stickL[1]+46,'壓下＝'+lab(map.btn[10]),'middle','#facc15',10));
    if(map.btn[11])S.push(T(P.stickR[0],P.stickR[1]+46,'壓下＝'+lab(map.btn[11]),'middle','#facc15',10));
    // 標準映射：桿子照實體位置畫（軸 0/1＝左桿、2/3＝右桿），說明照設定寫
    if(std&&cfg?.axes){ fnBased=false;
      const cap=(ix,iy)=>{ const f=i=>{ const n=Object.keys(cfg.axes).find(k=>cfg.axes[k].i===i); return n?AX_LABEL[n]:'—'; };
        return `上下＝${f(iy)}　左右＝${f(ix)}`; };
      capL=cap(0,1); capR=cap(2,3);
      if(handSwapFor(cfg)){ const sw=t=>t.replace(/油門|前後/g,m=>m==='油門'?'前後':'油門'); capL=sw(capL)+'（日本手）'; capR=sw(capR); } }
  }
  // 沒指派到搖桿上的功能 → 提醒用鍵盤
  const have=new Set([...Object.values(map.btn),...Object.values(map.ax)].flat());
  if(cfg?.dualLabel){ have.add('action'); have.add('confirm'); }   // S8：左內撥桿飛行中＝動作
  const miss=Object.keys(DEF_BTN).filter(f=>!have.has(f));
  // 2026-12-01 漸層 id 每張圖不同：同一頁有兩張圖（例：起槳提示裡的圖被藏起來）時，Chrome 會去找被藏起來那張的漸層 → 機身變透明
  _uid++;
  host.innerHTML=uniq(`<svg viewBox="0 0 520 300" style="width:100%;max-width:560px;display:block;margin:0 auto;font-family:inherit">${S.join('')}</svg>
    <p class="sub" style="text-align:center;margin:4px 0 0">左桿：${capL}　｜　右桿：${capR}${fnBased&&shape!=='rc'?'':''}${shape==='rc'?'（以美國手顯示）':''}</p>
    ${miss.length?`<p class="sub" style="text-align:center;margin:2px 0 0">這支搖桿沒有指派：${miss.map(f=>FN_LABEL[f]).join('、')} → 用鍵盤按</p>`:''}${DUP_P(cfg,gp)}${LOCK_P()}`);
  const q=s=>host.querySelector(s);
  const dot=(id,x,y)=>{ const d=q('#dot'+id); if(!d)return; const r=+d.dataset.r;
    d.setAttribute('cx',+d.dataset.cx+Math.max(-1,Math.min(1,x))*r); d.setAttribute('cy',+d.dataset.cy-Math.max(-1,Math.min(1,y))*r); };
  return {
    /* 每幀呼叫：input＝InputManager（取正規化後的四軸）、gp＝目前的搖桿 */
    update(gp,input,cfg){
      if(!gp)return;
      host.querySelectorAll('[data-b]').forEach(el=>{ const on=!!gp.buttons[+el.dataset.b]?.pressed;
        el.setAttribute('fill',on?'#F2F6FB':(el.dataset.off||'#2b3344')); el.setAttribute('stroke',on?'#34D3A6':(el.tagName==='rect'?'#56627a':'#0d1118')); });
      host.querySelectorAll('[data-sw]').forEach(el=>{ const i=+el.dataset.sw, k=q('#sw'+i), v=gp.axes[i]??0;
        // swUp：撥上是 +1 還是 −1（S8＝−1）；按住型（起槳、檔位）只有「開」那一邊亮綠
        const up=cfg?.swUp||1, ab=cfg?.axBtns?.find(x=>x.ax===i), lit=ab&&ab.type==='hold'?(v-(ab.mid??0))*(ab.on||1)>0.3:Math.abs(v)>0.3;
        if(k){ k.setAttribute('cy',40-Math.max(-1,Math.min(1,v*up))*11); k.setAttribute('fill',lit?'#34D3A6':'#dfe4ec'); } });
      const ax=n=>input.gpAxis(gp,n,cfg);
      if(fnBased){ dot('L',ax('yaw'),ax('throttle')); dot('R',ax('roll'),ax('pitch')); }
      else{ // 實體位置：找出軸 0～3 各是哪個功能，用正規化後的值（方向已校正：上／右為正）
        const by=i=>{ const n=Object.keys(cfg.axes).find(k=>cfg.axes[k].i===i); return n?ax(n):0; };
        dot('L',by(0),by(1)); dot('R',by(2),by(3)); }
    }
  };
}

/* ── 小圖示（2026-10-04）：按鍵提示列用。只有標準手把有——編號就是位置，所以畫得出「哪一顆」。
   回傳一小段 SVG（行內、跟文字同高）；不是標準手把的編號回傳空字串，提示就只寫名字。 */
export function glyph(idx){
  const on='#4ade80', off='#3b6a8a', W=(c,w=18)=>`<svg viewBox="0 0 ${w} 14" width="${w}" height="14" style="vertical-align:-2px;margin-right:2px">${c}</svg>`;
  const dot=(x,y,f)=>`<circle cx="${x}" cy="${y}" r="2.6" fill="${f?on:'none'}" stroke="${f?on:off}" stroke-width="1"/>`;
  if(idx>=0&&idx<=3){ const p=[[9,11],[13.5,7],[4.5,7],[9,3]];            // 菱形四顆：0 下、1 右、2 左、3 上
    return W(p.map((q,i)=>dot(q[0],q[1],i===idx)).join('')); }
  if(idx>=4&&idx<=7){ const left=idx===4||idx===6, trig=idx>=6, x=left?1:9;     // 肩鍵：上排＝扳機、下排＝肩鍵；左或右
    const bar=(y,f,xx)=>`<rect x="${xx}" y="${y}" width="8" height="4.5" rx="2" fill="${f?on:'none'}" stroke="${f?on:off}" stroke-width="1"/>`;
    return W(bar(1.5,trig&&left,1)+bar(1.5,trig&&!left,9)+bar(8,!trig&&left,1)+bar(8,!trig&&!left,9)); }
  if(idx===8||idx===9) return W(dot(5,7,idx===8)+dot(13,7,idx===9));                 // 中間兩顆：⧉ 左、≡ 右
  if(idx===10||idx===11) return W(`<circle cx="9" cy="7" r="5.5" fill="none" stroke="${off}"/><circle cx="9" cy="7" r="2.6" fill="${on}"/>`);
  if(idx>=12&&idx<=15){ const a=(x,y,f)=>`<rect x="${x}" y="${y}" width="4" height="4" fill="${f?on:'none'}" stroke="${f?on:off}" stroke-width="1"/>`;
    return W(a(7,1,idx===12)+a(7,9,idx===13)+a(3,5,idx===14)+a(11,5,idx===15)); }  // 十字：上下左右
  return '';
}
