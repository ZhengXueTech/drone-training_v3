/* newdrone 無人機飛行模擬器 © 2026 何政學（新北市立中正國民中學）｜授權 CC BY-NC-SA 4.0（姓名標示─非商業性─相同方式分享），見 LICENSE.md；請保留本聲明 */
/* ============================================================
   pages/tactics/plan.js — 戰術板（戰術 AI 版）設定與名稱
   名詞：比賽目標（戰略）→ 戰術 → 兩機配合（協同）→ 個人動作（基本動作）
   2026-12-03 第 4 步：比賽目標（自動換戰術＝轉折）、劫匪 A／B
   2026-12-03 第 2 步：雙防守＝兩台都守門；全攻＝三台搞爛對面防守（倒地也繼續打）；
                       兩機配合（站位、時間差、補位）、個人動作（進門方向、繞出邊）
   ============================================================ */
import { FIELD, SOCCER_SEATS, TA, TB } from '../../core/systems/soccer.js';

export const F=FIELD;
export { TA, TB, SOCCER_SEATS };
export const ROLE_NAME={striker:'前鋒',defender:'防守',support:'自由'};
export const TEAM_NAME=['藍','紅'];
export const LINE_COLORS=[0x35c8ff,0x2f6bff,0x9a8cff, 0xff5a3c,0xff2a6a,0xffa040];
export const css=i=>'#'+LINE_COLORS[i].toString(16).padStart(6,'0');
export const droneLabel=i=>{ const c=SOCCER_SEATS[i]; return TEAM_NAME[c.team]+ROLE_NAME[c.role]; };

/* 戰術：每台機（依角色）分到的任務 */
export const TACTICS={
  dblAtk:{name:'雙攻擊',desc:'自由機先衝去撞開對方守門機（開路），前鋒照「時間差」跟上穿門；防守機守門。',
          jobs:{striker:'attack',support:'opener',defender:'keeper'},pairOn:'attack'},
  dblDef:{name:'雙防守（雙守門）',desc:'自由機和防守機兩台都守在球門前，一台被撞開另一台馬上補位；前鋒自己進攻。很難被進球。',
          jobs:{striker:'attack',support:'guard2',defender:'keeper'},pairOn:'defense'},
  balance:{name:'均衡',desc:'自由機在中場看情況：對方前鋒過中線就回來當第二個守門，我方前鋒進攻就去開路。',
          jobs:{striker:'attack',support:'flex',defender:'keeper'},pairOn:'both'},
  allIn:{name:'全攻（三台搞爛防守）',desc:'自由機和防守機一起去撞對方守門機，撞下地也繼續打（規則允許），前鋒趁空刷分。自家球門沒人守，很賭，用在對手弱很多時。',
          jobs:{striker:'attack',support:'raid',defender:'raid'},pairOn:'attack'},
  turtle:{name:'全隊守門（前鋒卡門）',desc:'前鋒回來卡在自家球門環裡（規則只禁止非前鋒進自家環），兩台守門機在前面守。大幅領先、不想傷球機、保留選手體力時用。',
          jobs:{striker:'plug',support:'guard2',defender:'keeper'},pairOn:'defense'},
};
/* 2026-12-08 老師定：戰術改成「壓上／壓下」五格檔位（PVP 用搖桿 ↑↓ 換檔，戰術板同一套） */
export const LADDER=[
  {k:'allIn', step:'壓上 2', who:'自由機＋守門機都去協助攻擊'},
  {k:'dblAtk',step:'壓上 1', who:'自由機協助攻擊（擋拆）'},
  {k:'balance',step:'中間',  who:'自由機看情況（均衡）'},
  {k:'dblDef',step:'壓下 1', who:'自由機協助防守'},
  {k:'turtle',step:'壓下 2', who:'前鋒也回來卡門'},
];
export const PICK=LADDER.map(o=>o.k);
export const stepOf=k=>(LADDER.find(o=>o.k===k)||{}).step||'';
/* 纏鬥（只有自由機；PVP 用 ←→）：纏對方守門機或前鋒；纏法交給統計比較 */
export const GRAPS={none:'不用',keeper:'纏對方守門機',striker:'纏對方前鋒'};
export const GRAP_STYLES={ram:'貼身撞（倒地也撞）',block:'擋路'};
export const TKEYS=Object.keys(TACTICS);
/* 比賽目標（戰略）：決定比賽中途什麼時候自動換戰術（轉折） */
export const LEAD=3, STALL_T=30;
export const GOALS={
  none:{name:'照戰術打',desc:'整節都用選的戰術，不自動換。'},
  score:{name:'搶分',desc:`落後 ${LEAD} 分以上 → 自動換到「壓上 2」（全攻）；追到只差 1 分以內才換回來。`},
  hold:{name:'守分',desc:`領先 ${LEAD} 分以上 → 自動換到「壓下 1」（雙防守）；被追到只差 1 分以內才換回來。`},
  stall:{name:'拖時間',desc:`剩 ${STALL_T} 秒以內而且領先 → 自動換到「壓下 2」（前鋒卡門）。`},
};
/* 劫匪：對方得分後要全隊回半場，回程不能擋，但過中線後可以撞 */
export const ROBS={
  none:{name:'不用',desc:''},
  ambush:{name:'A 埋伏夾殺',desc:'對方得分後，自由機先到中線另一邊埋伏；對方前鋒一過中線就去撞他（撞到＝成功）。我方前鋒照常攻門。'},
  sneak:{name:'B 趁空攻門',desc:'對方得分後，自由機在中線另一邊等；對方回防的機一過中線就去撞它，不讓它回去守門，前鋒照常攻門（撞到＝成功）。'},
};
export const STANCES={fb:'前後',lr:'左右'};
export const DELAYS=[0.3,0.5,1];
/* 進門方向（以自己隊飛手看過去：左＝飛手的左手邊） */
export const ENTRIES={front:'正面',top:'上方',bottom:'下方',lowL:'左下',lowR:'右下'};
export const EXITS={L:'左邊',R:'右邊'};

/* 任務代號 → 畫面上顯示的字 */
export const JOBS=['','進攻','衝門','開路','守門','撲擋','攔截','待命','突擊','回防','讓路','脫困','繞出','補位','跟隨','等時機','倒地','重整','埋伏','夾殺','攔路','後守','卡門','纏鬥','擋路','玩家'];
export const J=Object.fromEntries(JOBS.map((n,i)=>[n,i]));

export const defaultTeam=tactic=>({tactic,gear:3,stance:'fb',delay:0.5,entry:'front',exitSup:'L',exitDef:'R',goal:'none',rob:'none',grap:'none',grapStyle:'ram',
  regroup:'both',ram:'auto',openStyle:'keep',flexBack:'half',flexOpen:'always',gkDist:'auto',cover:'center'});
export function newState(){
  return {v:4,seed:1,dur:60,machine:{feel:'std',hitFx:true},teams:[defaultTeam('dblAtk'),defaultTeam('dblDef')]};
}
/* 舊存檔補欄位 */
export function migrate(s){
  if(!s||!s.teams)return null;
  s.teams=s.teams.map(t=>{ const o={...defaultTeam(t.tactic||'dblAtk'),...t};
    if(o.goal==='wear'){ o.goal='none'; o.grap='striker'; o.grapStyle='ram'; }   // 12/08：「消耗」併進纏鬥
    return o; });
  if(s.v<4){ s.machine.hitFx=true; s.v=4; }
  return s;
}

/* 12/10 個人設定（老師同意先照我提的選項做；預設值＝原本的做法） */
export const REGROUPS={both:'換邊＋換高度',side:'只換邊',height:'只換高度',back:'先退遠再衝'};
export const RAMS={auto:'自動（自己一台攻才硬衝）',r3:'每 3 次硬衝',r6:'每 6 次硬衝',never:'不硬衝'};
export const OPEN_STYLES={keep:'一直撞',tap:'撞一下就走',pin:'纏住推開',sink:'撞進它的球門'};
export const FLEX_BACKS={half:'對方前鋒過中線',near:'對方前鋒離我門 2 m'};
export const FLEX_OPENS={always:'沒事就去擋拆',stuck:'前鋒被擋 2 次或 10 秒沒進才去'};
export const GK_DISTS={auto:'自動',near:'貼門守',mid:'中間',far:'遠迎'};
export const COVERS={center:'補到正中',spot:'守自己原位'};

/* 12/10 設定組合提醒：老師「這等於無效的戰術，但想嘗試的人還是可以嘗試」→ 只提醒、不擋 */
export function warnings(T){
  const w=[], tac=T.tactic, defend=tac==='dblDef'||tac==='turtle';
  if(T.goal==='score'&&tac==='allIn') w.push('比賽目標「搶分」要換的就是全攻，已經是全攻＝沒有作用。');
  if(T.goal==='hold'&&tac==='dblDef') w.push('比賽目標「守分」要換的就是雙防守，已經是雙防守＝沒有作用。');
  if(T.goal==='stall'&&tac==='turtle') w.push('比賽目標「拖時間」要換的就是卡門，已經是卡門＝沒有作用。');
  if(T.goal==='score'&&defend) w.push('「搶分」落後 3 分就會自動換成全攻：選了防守檔位，實際上落後時會變全攻（統計表看得到實際時間比例）。');
  if(T.goal==='hold'&&(tac==='allIn'||tac==='dblAtk')) w.push('「守分」領先 3 分會換成雙防守：前半場攻、領先後守，屬正常用法。');
  if(T.grap!=='none'&&(tac==='dblDef'||tac==='turtle')) w.push('自由機去纏鬥就不會留在門口協防：雙防守／卡門會變成只剩防守機一台守門。');
  if(T.grap!=='none'&&tac==='dblAtk') w.push('自由機去纏鬥就不會幫前鋒開路（擋拆）。');
  if(T.grap!=='none'&&tac==='balance') w.push('自由機去纏鬥時，「看情況」的回守／擋拆時機不會用到。');
  if(T.grap!=='none'&&tac==='allIn') w.push('全攻時自由機本來就去撞守門機；纏鬥會讓它改去纏指定目標。');
  if(T.grap!=='none'&&T.rob!=='none') w.push('劫匪和纏鬥都用自由機：對方得分後先當劫匪，其餘時間纏鬥。');
  return w;
}
