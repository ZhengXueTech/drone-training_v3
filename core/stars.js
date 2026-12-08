/* newdrone 無人機飛行模擬器 © 2026 何政學（新北市立中正國民中學）｜授權 CC BY-NC-SA 4.0（姓名標示─非商業性─相同方式分享），見 LICENSE.md；請保留本聲明 */
/* ============================================================
   stars.js — v3.2（2026-12-06）星等：每關三個目標
   ------------------------------------------------------------
   老師定的原則：★＝過關；★★＝飛得好不好（分數、秒數、碰撞）；★★★＝獎勵那一關要教的好習慣，不單純比快。
   三個目標在開始畫面就列出來（已達成過的打勾）；結算畫面標出這次達成哪些、目前最佳幾顆星。
   · 每顆星各自判斷：拿幾顆＝過關 1 顆＋★★ 目標＋★★★ 目標（例：第四關沒撞到但電量不夠＝★★）。
   · 評分在 data/progress.js 的 record() 寫入成績時一起算（evalStars），關卡不用另外呼叫；
     結算畫面由 core/ui.js 在「剛寫完成績後的第一個非暫停視窗」自動把星等區塊放在最上面。
   · 第七關保留原本自己的星等（老師定），這裡不列。目標數字要改就改 RULES。
   · 存在這台電腦 nd3.stars：{關卡:{best:最多幾顆, got:[過關,★★,★★★] 曾經達成過}}。
   ============================================================ */
const KEY='nd3.stars';
const num=v=>typeof v==='number'&&isFinite(v);

/* g2／g3：(這次的 result, 這次之前的紀錄 old) → true／false。拿不到數據回 false。 */
function raceRule(sec){ return {goals:['跑完 3 圈',`3 圈 ${sec} 秒內`,'一次都沒撞到'],
  g2:r=>num(r.metrics?.time)&&r.metrics.time<=sec, g3:r=>r.metrics?.hits===0}; }
export const RULES={
  t01:{goals:['過關（答對 4 題以上）','5 題全對','第一次測驗就全對（沒重考）'],
    g2:r=>r.metrics&&r.metrics.correctCount===r.metrics.totalQuestions,
    g3:(r,old)=>r.metrics&&r.metrics.correctCount===r.metrics.totalQuestions&&!(old&&old.attempts>0)},
  t02:{goals:['過關','總時間 150 秒以內','全程沒碰撞（沒撞地、沒撞邊界）'],
    g2:r=>num(r.metrics?.flightTime)&&r.metrics.flightTime<=150, g3:r=>r.metrics?.bumps===0},
  t03:{goals:['過關','總時間 120 秒以內','緊急停止一次就成功'],
    g2:r=>num(r.metrics?.flightTime)&&r.metrics.flightTime<=120, g3:r=>r.metrics?.killAttempts===0},
  t04:{goals:['過關','障礙碰撞 0 次','充電段結束時電量 30% 以上'],
    g2:r=>r.metrics?.obstacleHits===0, g3:r=>num(r.metrics?.finalBattery)&&r.metrics.finalBattery>=30},
  t05:{goals:['過關','分數 70 以上','障礙和巡邏機都沒撞到'],
    g2:r=>num(r.score)&&r.score>=70, g3:r=>r.metrics?.obstacleHits===0&&r.metrics?.aiHits===0},
  t06:{goals:['過關','分數 70 以上','分數 90 以上'],
    g2:r=>num(r.score)&&r.score>=70, g3:r=>num(r.score)&&r.score>=90},
  t08:{goals:['過關','沒有失敗重來','最多用 1 個充電站'],
    g2:r=>r.metrics?.failCount===0, g3:r=>num(r.metrics?.chargersUsed)&&r.metrics.chargersUsed<=1},
  t09:{goals:['過關','碰撞 2 次以內','零碰撞'],
    g2:r=>num(r.metrics?.obstacleHits)&&r.metrics.obstacleHits<=2, g3:r=>r.metrics?.obstacleHits===0},
  t10:{goals:['過關','撞建築 2 次以內','零碰撞'],
    g2:r=>num(r.metrics?.buildingHits)&&r.metrics.buildingHits<=2, g3:r=>r.metrics?.buildingHits===0},
  t11:{goals:['過關（找到全部倖存者回到出發點）','總飛行距離 240 m 以內','總飛行距離 160 m 以內'],
    g2:r=>num(r.metrics?.totalDist)&&r.metrics.totalDist<=240, g3:r=>num(r.metrics?.totalDist)&&r.metrics.totalDist<=160},
  // 改裝賽道（老師 12/6 定）：★★ 沿用小任務的秒數（3 圈），夜間霓虹原本沒有時間任務，120 秒暫定；★★★ 一次都沒撞到
  'race-playground':raceRule(60), 'race-forest':raceRule(90), 'race-city':raceRule(100), 'race-gym':raceRule(70), 'race-neon':raceRule(120),
  // v3.4c（老師 12/7 定）情境體驗 9 關：★★ 大多對到原本的 A 級，★★★ 獎勵「完整又安全」
  'x-agri':{goals:['完成任務','A 級以上（75 分）','覆蓋 90% 以上，而且零碰撞'],
    g2:r=>num(r.score)&&r.score>=75, g3:r=>{const m=r.metrics||{}; return m.collisionCount===0&&num(m.sprayedCount)&&m.totalCells>0&&m.sprayedCount/m.totalCells>=0.9;}},
  'x-bridge':{goals:['完成任務','A 級以上（75 分）','全部區段都掃到，而且零碰撞'],
    g2:r=>num(r.score)&&r.score>=75, g3:r=>{const m=r.metrics||{}; return m.collisionCount===0&&m.totalSections>0&&m.scannedCount>=m.totalSections;}},
  'x-inspection':{goals:['完成任務','A 級以上（75 分）','異常全部找到，而且零碰撞'],
    g2:r=>num(r.score)&&r.score>=75, g3:r=>{const m=r.metrics||{}; return m.collisionCount===0&&(m.anomalyTotal>0?m.anomalyConfirmed>=m.anomalyTotal:m.totalPanels>0&&m.scannedCount>=m.totalPanels);}},
  'x-rescue':{goals:['完成任務','A 級以上（75 分）','倖存者全部找到，而且零碰撞'],
    g2:r=>num(r.score)&&r.score>=75, g3:r=>{const m=r.metrics||{}; return m.collisionCount===0&&m.totalTargets>0&&m.foundCount>=m.totalTargets;}},
  'x-cargo':{goals:['完成任務','送完 3 趟（A 級）','送 3 趟以上，一次都沒掉貨'],
    g2:r=>num(r.metrics?.runsCompleted)&&r.metrics.runsCompleted>=3, g3:r=>r.metrics?.runsCompleted>=3&&r.metrics?.cargoDrops===0},
  'x-chase':{goals:['完成挑戰','A 級（初級 3／中級 4／高級 5 次）','S 級（初級 5／中級 6／高級 8 次）'],
    g2:r=>{const m=r.metrics||{}; return num(m.tagCount)&&m.tagCount>=({hard:5,med:4}[m.diff]||3);},
    g3:r=>{const m=r.metrics||{}; return num(m.tagCount)&&m.tagCount>=({hard:8,med:6}[m.diff]||5);}},
  'x-goalkeeper':{goals:['完成挑戰','擋下率 50% 以上','擋下率 80% 以上'],
    g2:r=>{const m=r.metrics||{}, t=(m.blockedCount||0)+(m.goalsConceded||0); return t>0&&m.blockedCount/t>=0.5;},
    g3:r=>{const m=r.metrics||{}, t=(m.blockedCount||0)+(m.goalsConceded||0); return t>0&&m.blockedCount/t>=0.8;}},
  'x-hover':{goals:['完成挑戰','穩定度 75 以上（A 級）','穩定度 90 以上（S 級）'],
    g2:r=>num(r.metrics?.stabilityScore)&&r.metrics.stabilityScore>=75, g3:r=>num(r.metrics?.stabilityScore)&&r.metrics.stabilityScore>=90},
  'x-infinite':{goals:['完成挑戰','闖完 3 圈','零碰撞（障礙和 AI 都沒撞到）'],
    g2:r=>r.metrics?.cleared===true, g3:r=>r.metrics?.obstacleHits===0&&r.metrics?.aiHits===0},
  // 射門練習：各階段合併記最佳（老師 12/7 定）；★★／★★★＝原本那一階段的 2 星／3 星標準
  'soccer-aim':{goals:['過關（達到這一階段的及格球數）','達到這一階段的 2 星標準','達到這一階段的 3 星標準'],
    g2:r=>num(r.stars)&&r.stars>=2, g3:r=>num(r.stars)&&r.stars>=3},
  // 物流配送：每一天分開記（老師 12/7 定）
  'career-delivery':{goals:['送達','A 級以上','零碰撞，而且沒有重落地'], sub:r=>'d'+(r.metrics?.day||1),
    g2:r=>['S','A'].includes(r.metrics?.grade), g3:r=>r.metrics?.hits===0&&r.metrics?.hardLands===0},
  soccer:{goals:['打完一場','贏球','贏 3 球以上'],
    g2:r=>r.metrics?.result==='win', g3:r=>num(r.metrics?.goalsA)&&num(r.metrics?.goalsB)&&r.metrics.goalsA-r.metrics.goalsB>=3},
};
export const hasStars=id=>!!RULES[id];

function load(){ try{ const v=JSON.parse(localStorage.getItem(KEY)||'{}'); return v&&typeof v==='object'?v:{}; }catch{ return {}; } }
export function starState(id,sub){ const s=load()[sub?id+'#'+sub:id]; return s?{best:s.best||0,got:[!!s.got?.[0],!!s.got?.[1],!!s.got?.[2]]}:{best:0,got:[false,false,false]}; }

/* data/progress.js record() 呼叫：算這次的星等、更新最佳，留給結算畫面用 */
export function evalStars(id,result,old){
  const R=RULES[id]; if(!R||!result)return null;
  const pass=!!result.completed;
  let g2=false,g3=false; try{ g2=pass&&!!R.g2(result,old); }catch{} try{ g3=pass&&!!R.g3(result,old); }catch{}
  const got=[pass,g2,g3], n=got.filter(Boolean).length;
  const sub=R.sub?String(R.sub(result)):'', key=sub?id+'#'+sub:id;   // v3.4c 物流配送每一天分開記
  const all=load(), prev=starState(id,sub);
  const best=Math.max(prev.best,n), union=prev.got.map((x,i)=>x||got[i]);
  all[key]={best,got:union}; try{ localStorage.setItem(KEY,JSON.stringify(all)); }catch{}
  const out={id,n,got,best,newBest:n>prev.best,at:Date.now(),cond:String(result.challenge||'標準')};   // v3.3（12/7）星等不分條件，只在結算用文字標示
  globalThis.__ndStarResult=out;          // core/ui.js：下一個非暫停的視窗（結算）會拿去用
  return out;
}

const STAR='★', NO='☆';
const css=`<style id="nd-stars-css">.nd-stars{text-align:center;margin:2px 0 8px}.nd-stars .big{font-size:34px;letter-spacing:6px;color:#FFC85C;line-height:1.2}
.nd-stars .big i{font-style:normal;color:rgba(255,255,255,.25)}.nd-stars ul{list-style:none;padding:0;margin:6px auto 0;display:inline-block;text-align:left;font-size:15px}
.nd-stars li{margin:2px 0}.nd-stars .ok{color:#34D3A6}.nd-stars .no{color:rgba(255,255,255,.45)}.nd-stars .best{font-size:13px;opacity:.85;margin-top:4px}
.nd-goals{margin:6px 0 4px;font-size:14px}.nd-goals b{color:#FFC85C}.nd-goals span{display:inline-block;margin-right:12px}.nd-goals .ok{color:#34D3A6}</style>`;
const bigStars=n=>STAR.repeat(n)+`<i>${NO.repeat(3-n)}</i>`;
const esc=s=>String(s??'').replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));

/* 結算畫面最上面的星等區塊 */
export function starResultHtml(r){
  const R=RULES[r.id]; if(!R)return '';
  return css+`<div class="nd-stars"><div class="big" aria-label="${r.n} 顆星">${bigStars(r.n)}</div>`
    +`<ul>${R.goals.map((g,i)=>`<li class="${r.got[i]?'ok':'no'}">${r.got[i]?'✓':'✗'} ${'★'.repeat(i+1)} ${esc(g)}</li>`).join('')}</ul>`
    +`<div class="best">${r.newBest?'🎉 新紀錄！':''}這一關最佳：${STAR.repeat(r.best)||'還沒有'}</div>`
    +(r.cond&&r.cond!=='標準'?`<div class="best">這次條件：${esc(r.cond)}</div>`:'')+`</div>`;
}
/* 開始畫面的「⭐ 目標」一行（曾經達成過的打勾） */
export function starGoalsHtml(id,sub){
  const R=RULES[id]; if(!R)return '';
  const s=R.sub&&!sub?{got:[false,false,false]}:starState(id,sub);   // 分開記的關卡沒指定哪一天＝只列目標
  return css+`<div class="nd-goals"><b>⭐ 目標</b>　${R.goals.map((g,i)=>`<span class="${s.got[i]?'ok':''}">${s.got[i]?'✓':'○'} ${'★'.repeat(i+1)} ${esc(g)}</span>`).join('')}</div>`;
}
