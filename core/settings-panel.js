/* newdrone 無人機飛行模擬器 © 2026 何政學（新北市立中正國民中學）｜授權 CC BY-NC-SA 4.0（姓名標示─非商業性─相同方式分享），見 LICENSE.md；請保留本聲明 */
/* ============================================================
   settings-panel.js — v3.2（2026-12-06）全站「⚙ 設定」視窗
   ------------------------------------------------------------
   老師定：蓋在畫面上的視窗，首頁「⚙ 設定」＋關卡暫停選單都能開，關掉回原處、不中斷關卡；搖桿可操作。
   · 關卡裡：用 core/ui.js 的面板（同一套搖桿焦點：上下換列、左右換選項、A 確認）；「← 回暫停選單」回到原本的暫停選單。
   · 首頁：自己畫一個視窗（data-gpnav-modal，core/gp-nav.js 的搖桿選取框會在裡面移動）。
   設定都存在這台電腦（localStorage），沿用原本各功能的同一格，舊的開關照常有效。
   關卡背景音樂（老師定：預設不播，這裡可以開）：nd.settings.levelMusic='1'。
   這支不 import three.js、不 import 關卡模組，首頁也能載入。
   ============================================================ */
import { sfx } from './audio.js';
import { getHand, setHand } from './hand.js';

const LV_MUSIC='nd.settings.levelMusic';
const VOLS=[{v:'0',label:'關'},{v:'0.3',label:'小'},{v:'0.6',label:'中'},{v:'1',label:'大'}];
const near=x=>VOLS.reduce((a,b)=>Math.abs(+b.v-x)<Math.abs(+a.v-x)?b:a).v;
const ls={ get:k=>{ try{ return localStorage.getItem(k); }catch{ return null; } }, set:(k,v)=>{ try{ if(v==null)localStorage.removeItem(k); else localStorage.setItem(k,v); }catch{} } };
const isHome=()=>!/\/(levels|pages)\//.test(location.pathname);

export function levelMusicOn(){ return ls.get(LV_MUSIC)==='1'; }

/* 關卡背景音樂：音效開＋設定開才播；瀏覽器規定要先有一次點擊／按鍵才能出聲 */
async function musicSync(){
  const mu=await import('./home-music.js');
  if(sfx.enabled&&(isHome()||levelMusicOn()))mu.musicStart(); else mu.musicStop();   // 首頁：聲音開就播（跟原本一樣）
}
if(!isHome()&&levelMusicOn()){
  const go=()=>{ if(!document.hidden)musicSync(); };
  ['pointerdown','keydown'].forEach(ev=>addEventListener(ev,go,{once:true}));
  document.addEventListener('visibilitychange',()=>{ if(document.hidden)import('./home-music.js').then(m=>m.musicStop()); });
}

/* 設定列（兩種畫面共用）：{id,label,options:[{v,label}],value,onChange,hint} */
function rows(){
  const R=[];
  const vol=(id,label,key,hint)=>R.push({id,label,value:near(sfx.vol[key]),options:VOLS,hint,
    onChange:v=>{ sfx.setVolume(key,+v); if(key==='sfx'&&+v>0){ sfx.play('click'); } }});
  R.push({id:'snd',label:'🔊 聲音',value:sfx.enabled?'1':'0',options:[{v:'1',label:'開'},{v:'0',label:'關'}],
    hint:'全部聲音的總開關（電腦教室可以先關）',onChange:v=>{ sfx.setEnabled(v==='1'); if(v==='1')sfx.play('click'); musicSync(); }});
  vol('vmusic','🎵 音樂','music','背景音樂的音量');
  vol('vsfx','🔔 音效','sfx','穿環、碰撞、進球、倒數');
  vol('vmotor','🚁 馬達聲','motor','起槳後的馬達聲');
  R.push({id:'lvmusic',label:'🎶 關卡背景音樂',value:levelMusicOn()?'1':'0',options:[{v:'0',label:'不播'},{v:'1',label:'播'}],
    hint:'首頁一定會播；這裡決定關卡裡要不要播',onChange:v=>{ ls.set(LV_MUSIC,v==='1'?'1':null); musicSync(); }});
  const gfx=ls.get('nd.settings.gfx')||'auto';
  R.push({id:'gfx',label:'🖥️ 畫質',value:['auto','high','mid','low'].includes(gfx)?gfx:'auto',
    options:[{v:'auto',label:'自動'},{v:'high',label:'高'},{v:'mid',label:'中'},{v:'low',label:'低'}],
    hint:'自動＝卡頓時依序減看台、陰影、解析度',onChange:v=>{ ls.set('nd.settings.gfx',v==='auto'?null:v); ls.set('nd.settings.soccerGfx',v==='auto'?null:v);
      import('./auto-quality.js').then(m=>m.applyGfxSetting()).catch(()=>{}); }});
  const cl=ls.get('nd.settings.camLock');
  R.push({id:'camlock',label:'🎥 搖桿視角鍵',value:cl==='1'?'1':cl==='0'?'0':'auto',
    options:[{v:'auto',label:'依搖桿'},{v:'1',label:'鎖住'},{v:'0',label:'可用'}],
    hint:'鎖住＝搖桿按到也不換視角（防誤按）；要換視角用暫停選單或鍵盤 C',onChange:v=>ls.set('nd.settings.camLock',v==='auto'?null:v)});
  R.push({id:'arm',label:'🔓 起槳',value:ls.get('nd.settings.armMode')==='off'?'off':'on',
    options:[{v:'on',label:'要起槳'},{v:'off',label:'不用起槳'}],hint:'訓練線第 2～11 關一定要起槳',onChange:v=>ls.set('nd.settings.armMode',v)});
  R.push({id:'hand',label:'✋ 搖桿手型',value:getHand()==='1'?'1':'2',options:[{v:'2',label:'美國手'},{v:'1',label:'日本手'}],
    hint:'美國手：左桿油門；日本手：右桿油門',onChange:v=>setHand(v)});
  const hd=(()=>{ try{ return JSON.parse(ls.get('nd.settings.hudDensity')||'"auto"'); }catch{ return 'auto'; } })();
  R.push({id:'hud',label:'📊 畫面資訊',value:['auto','full','lite','min'].includes(hd)?hd:'auto',
    options:[{v:'auto',label:'自動'},{v:'full',label:'完整'},{v:'lite',label:'精簡'},{v:'min',label:'最少'}],
    hint:'飛行時畫面上的資訊框多寡',onChange:v=>{ const h=globalThis.__ndHud; if(h&&h.setDensity)h.setDensity(v); else ls.set('nd.settings.hudDensity',JSON.stringify(v)); }});
  R.push({id:'ribbon',label:'🎀 前鋒緞帶',value:ls.get('nd.settings.strikerRibbon')==='0'?'0':'1',options:[{v:'0',label:'關'},{v:'1',label:'開'}],
    hint:'只在足球場：前鋒機底掛自己隊色的緞帶（FAI 規則，方便辨認前鋒）',onChange:v=>{ ls.set('nd.settings.strikerRibbon',v); for(const r of (globalThis.__ndRibbons||[]))r.visible=v==='1'; }});
  { const GS=[['flat','扁平寬環'],['frame','流線細框'],['tube','圓管環']], GC=[['lit','亮隊色環＋紅數字'],['white','白環＋隊色數字'],['red','淡隊色環＋紅數字'],['team','淡隊色環＋隊色數字']];
    const cur=(k,d,L)=>{ const v=ls.get(k); return L.some(x=>x[0]===v)?v:d; };
    const apply=(o)=>{ const ss=globalThis.__ndGoalSigns; if(ss&&ss.size)import('./goal-sign.js').then(m=>m.setGoalLook(o)).catch(()=>{}); };
    R.push({id:'gstyle',label:'🥅 球門樣式',value:cur('nd.settings.goalStyle','flat',GS),options:GS.map(([v,label])=>({v,label})),
      hint:'足球場與守門員關的球門外觀（只換外觀，碰撞、得分不變）',onChange:v=>{ ls.set('nd.settings.goalStyle',v); apply({style:v}); }});
    R.push({id:'gcolor',label:'🎨 球門配色',value:cur('nd.settings.goalColor','lit',GC),options:GC.map(([v,label])=>({v,label})),
      hint:'球門環和計分數字的顏色',onChange:v=>{ ls.set('nd.settings.goalColor',v); apply({color:v}); }}); }
  R.push({id:'comfort',label:'🌀 防暈模式',value:ls.get('nd.settings.comfort')==='1'?'1':'0',options:[{v:'0',label:'關'},{v:'1',label:'開'}],
    hint:'容易暈的同學打開：第一人稱畫面不跟著機身傾斜、跟機鏡頭更穩',onChange:v=>{ const c=globalThis.__ndComfort; if(c)c.set(v==='1'); else ls.set('nd.settings.comfort',v); }});
  R.push({id:'idle',label:'⏲ 閒置回首頁',value:ls.get('nd.settings.idleHome')==='0'?'0':'1',options:[{v:'1',label:'開'},{v:'0',label:'關'}],
    hint:'展場用：60 秒沒人操作自動回首頁',onChange:v=>ls.set('nd.settings.idleHome',v==='0'?'0':null)});
  const G={"snd": "🔊 聲音", "vmusic": "🔊 聲音", "vsfx": "🔊 聲音", "vmotor": "🔊 聲音", "lvmusic": "🔊 聲音", "gfx": "🖥️ 畫面", "hud": "🖥️ 畫面", "ribbon": "🖥️ 畫面", "comfort": "🖥️ 畫面", "gstyle": "🖥️ 畫面", "gcolor": "🖥️ 畫面", "camlock": "🎮 操作", "arm": "🎮 操作", "hand": "🎮 操作", "idle": "⏲ 其他"};
  // 分組（老師 12/6：逐組點開，一次只開一組）；順序照上面的組
  for(const r of R)r.group=G[r.id]||'⏲ 其他';
  const order=[...new Set(R.map(r=>r.group))];
  return R.sort((a,b)=>order.indexOf(a.group)-order.indexOf(b.group));
}
const extraBtns=()=>[
  {id:'b-set-upd',label:'🔄 手動更新',onClick:()=>import('./version.js').then(m=>m.forceUpdate())},
  {id:'b-set-rep',label:'🐞 回報問題',onClick:()=>import('./report-issue.js').then(m=>m.openReport())}];

/* 關卡裡：ui＝core/ui.js 的 UI；onBack＝關掉時要做的事（回暫停選單） */
export function openSettings({ui,onBack}={}){
  ui=ui||globalThis.__ndUI;
  if(ui&&!isHome()){
    const R=rows();
    return ui.showModal({title:'⚙ 設定',summary:'這台電腦記住的設定，改了馬上生效。',settings:R,
      buttons:[{id:'b-set-back',label:'← 回暫停選單',primary:true,onClick:()=>{ if(onBack)onBack(); else ui.closeModal(); }},...extraBtns()]});
  }
  return openHomeSettings();
}

/* 首頁：自己的視窗（搖桿由 core/gp-nav.js 操作） */
function openHomeSettings(){
  document.getElementById('nd-set')?.remove();
  const bg=document.createElement('div'); bg.id='nd-set'; bg.dataset.gpnavModal='1';
  bg.style.cssText='position:fixed;inset:0;z-index:80;background:rgba(2,6,12,.7);display:flex;align-items:center;justify-content:center;font:15px/1.5 system-ui,"Microsoft JhengHei",sans-serif';
  const R=rows();
  const esc=s=>String(s??'').replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
  bg.innerHTML=`<div style="background:var(--card,#0B1B33);color:var(--ink,#F2F6FB);border:1px solid var(--line,#35507A);border-radius:18px;padding:18px 20px;width:min(640px,94vw);max-height:90vh;overflow:auto;box-sizing:border-box">
    <h2 style="margin:0 0 4px;font-size:21px">⚙ 設定</h2><p style="margin:0 0 10px;color:var(--sub,#B4C3D8);font-size:14px">這台電腦記住的設定，改了馬上生效。🎮 右搖桿或十字鍵移動、A 確認、B 關閉。</p>
    ${[...new Set(R.map(r=>r.group))].map((g,gi)=>`<details class="nd-set-grp"${gi===0?' open':''} style="border:1px solid var(--line,#35507A);border-radius:12px;padding:4px 12px;margin:6px 0"><summary data-gpnav style="cursor:pointer;font-weight:700;padding:6px 0">${esc(g)}（${R.filter(r=>r.group===g).length} 項）</summary>
    ${R.filter(r=>r.group===g).map(r=>`<div style="padding:7px 0;border-top:1px solid var(--line,#35507A)"><div style="display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center">
      <b style="min-width:128px">${esc(r.label)}</b>${r.options.map(o=>`<button type="button" data-r="${r.id}" data-v="${esc(o.v)}" style="font:inherit;padding:5px 12px;border-radius:999px;cursor:pointer;border:2px solid var(--line,#35507A);background:var(--card2,#132A4D);color:var(--ink,#F2F6FB)">${esc(o.label)}</button>`).join('')}</div>
      <div style="font-size:12.5px;color:var(--sub,#B4C3D8);margin-top:2px">${esc(r.hint||'')}</div></div>`).join('')}</details>`).join('')}
    <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;margin-top:12px">${extraBtns().map(b=>`<button type="button" id="${b.id}" style="font:inherit;padding:8px 14px;border-radius:10px;border:1px solid var(--line,#35507A);background:none;color:inherit;cursor:pointer">${esc(b.label)}</button>`).join('')}
      <button type="button" id="b-set-close" style="font:inherit;font-weight:700;padding:8px 18px;border-radius:10px;border:0;background:var(--acc,#34D3A6);color:var(--acc-ink,#06231B);cursor:pointer">完成</button></div></div>`;
  document.body.appendChild(bg);
  const paint=()=>{ for(const r of R)bg.querySelectorAll(`[data-r="${r.id}"]`).forEach(b=>{ const on=b.dataset.v===String(r.value);
    b.style.background=on?'var(--acc,#34D3A6)':'var(--card2,#132A4D)'; b.style.color=on?'var(--acc-ink,#06231B)':'var(--ink,#F2F6FB)'; b.setAttribute('aria-pressed',on); }); };
  bg.addEventListener('click',e=>{ const b=e.target.closest('[data-r]'); if(!b)return; const r=R.find(x=>x.id===b.dataset.r); if(!r)return;
    r.value=b.dataset.v; try{ r.onChange(r.value); }catch{} paint(); try{ dispatchEvent(new CustomEvent('nd-settings')); }catch{} });
  for(const b of extraBtns()){ const el=bg.querySelector('#'+b.id); if(el)el.onclick=b.onClick; }
  const close=()=>{ bg.remove(); try{ dispatchEvent(new CustomEvent('nd-settings')); }catch{} };
  bg.querySelector('#b-set-close').onclick=close;
  bg.addEventListener('keydown',e=>{ if(e.key==='Escape')close(); });
  // 一次只開一組（點開一組，其他自動收起來）
  const gs=[...bg.querySelectorAll('.nd-set-grp')]; gs.forEach(d=>d.addEventListener('toggle',()=>{ if(d.open)gs.forEach(o=>{ if(o!==d)o.open=false; }); }));
  paint(); setTimeout(()=>bg.querySelector('#b-set-close')?.focus(),30);
  return bg;
}
