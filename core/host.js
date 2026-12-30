/* newdrone 無人機飛行模擬器 © 2026 何政學（新北市立中正國民中學）｜授權 CC BY-NC-SA 4.0，見 LICENSE.md；請保留本聲明 */
/* host.js — 講解員（2026-12-30）。關卡只呼叫 host.say(心情, 台詞, 牌子上的字)，不用知道講解員是誰。
   換講解員：改這一檔的 MOODS 和 draw 就好，關卡和規則台詞（data/rule-lessons.js）都不用動。 */
import './host-xiaozheng.js';
const MOODS={
  hello:()=>({l:'up',eye:'happy'}),
  explain:()=>({l:'hold',tl:'baton',r:'point',eye:'normal',badge:'on'}),
  sign:w=>({both:'sign',word:w||'',big:/\n/.test(w||'')?'M':'S',col:'B',eye:'normal'}),
  foul:()=>({l:'hold',tl:'flag',r:'point',fw:'犯規',col:'Y',eye:'work'}),
  sorry:()=>({both:'sorry',eye:'sorry'}),
  cheer:()=>({l:'up',r:'hold',tr:'cup',eye:'laugh'}),
};
export const HOST_NAME='小正';
export class Host{
  constructor(parent=document.body){
    const s=document.createElement('style');
    s.textContent=`#nd-host{position:fixed;left:14px;bottom:16px;z-index:55;display:flex;align-items:flex-end;gap:6px;pointer-events:none;font-family:"Noto Sans TC","Microsoft JhengHei",sans-serif}
#nd-host .pic{width:230px;flex:none}#nd-host .pic svg{display:block;width:100%;height:auto}
#nd-host .say{background:#fff;color:#14181F;border:3px solid #14181F;border-radius:14px;padding:10px 16px;font-size:20px;line-height:1.5;font-weight:700;max-width:min(430px,48vw);margin-bottom:70px}
#nd-host .say:empty{display:none}
#nd-host.fly{bottom:auto;top:150px;left:10px;flex-direction:column;align-items:flex-start}
#nd-host.fly .pic{width:140px;order:2}#nd-host.fly .say{margin:0;font-size:16px;padding:8px 12px;max-width:210px}
@media(max-width:760px),(max-height:520px){#nd-host .pic{width:120px}#nd-host .say{font-size:15px;padding:7px 11px;margin-bottom:26px}
 #nd-host.fly{top:112px}#nd-host.fly .pic{display:none}#nd-host.fly .say{font-size:14px;max-width:160px}}`;
    document.head.appendChild(s);
    this.el=document.createElement('div'); this.el.id='nd-host'; this.el.innerHTML='<div class="pic"></div><div class="say" role="status"></div>';
    parent.appendChild(this.el);
    const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
    this._pic=window.XZ.live(this.el.querySelector('.pic'),()=>!calm);
    this._key='';
  }
  say(mood,text,word){
    const k=mood+'|'+(word||''); if(k!==this._key){ this._key=k; this._pic.set(MOODS[mood](word)); }
    const t=this.el.querySelector('.say'); if(t.dataset.t!==text){ t.dataset.t=text; t.innerHTML=text.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])).replace(/\*(.+?)\*/g,'<mark>$1</mark>'); }   // *重點* → 畫黃線
  }
  layout(fly){ this.el.classList.toggle('fly',!!fly); }
  show(on){ this.el.style.display=on?'':'none'; }
}
