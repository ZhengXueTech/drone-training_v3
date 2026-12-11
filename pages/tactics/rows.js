/* newdrone 無人機飛行模擬器 © 2026 何政學（新北市立中正國民中學）｜授權 CC BY-NC-SA 4.0（姓名標示─非商業性─相同方式分享），見 LICENSE.md；請保留本聲明 */
/* pages/tactics/rows.js — 兩隊對照表的列（戰術板 app.js 與 戰術對戰 levels/pvp-tactics.html 共用）
   role：team＝整隊、pair＝兩機配合、striker／support／defender＝那個位置的個人設定（戰術對戰：玩家坐的位置不能設定） */
import * as P from './plan.js';
export const CMP_ROWS=[
  {h:'比賽目標・戰術'},
  {k:'goal',role:'team',lab:'比賽目標',opts:()=>Object.entries(P.GOALS).map(([k,v])=>[k,v.name])},
  {k:'tactic',role:'team',lab:'戰術檔位',opts:()=>P.LADDER.map(o=>[o.k,o.step+' '+P.TACTICS[o.k].name.replace(/（.*）/,'')])},
  {k:'rob',role:'team',lab:'劫匪',opts:()=>Object.entries(P.ROBS).map(([k,v])=>[k,v.name])},
  {k:'gear',role:'team',lab:'速度檔',num:true,opts:()=>[[1,'一檔'],[2,'二檔'],[3,'三檔'],[4,'四檔（全速）']]},
  {h:'兩機配合（協同）'},
  {k:'stance',role:'pair',lab:'站位',opts:()=>Object.entries(P.STANCES)},
  {k:'delay',role:'pair',lab:'時間差',num:true,opts:()=>P.DELAYS.map(d=>[d,d+' 秒']),on:T=>P.TACTICS[T.tactic].pairOn!=='defense'},
  {h:'個人設定・🎯 前鋒'},
  {k:'entry',role:'striker',lab:'進門方向',opts:()=>Object.entries(P.ENTRIES)},
  {k:'regroup',role:'striker',lab:'被擋後',opts:()=>Object.entries(P.REGROUPS),on:T=>T.tactic!=='turtle'},
  {k:'ram',role:'striker',lab:'硬衝',opts:()=>Object.entries(P.RAMS).map(([k,v])=>[k,v.replace(/（.*）/,'')]),on:T=>T.tactic!=='turtle'},
  {h:'個人設定・🤝 自由機'},
  {k:'flexBack',role:'support',lab:'回守時機',opts:()=>Object.entries(P.FLEX_BACKS),on:T=>T.tactic==='balance'},
  {k:'flexOpen',role:'support',lab:'擋拆時機',opts:()=>Object.entries(P.FLEX_OPENS),on:T=>T.tactic==='balance'},
  {k:'openStyle',role:'support',lab:'開路撞法',opts:()=>Object.entries(P.OPEN_STYLES),on:T=>T.tactic==='dblAtk'||T.tactic==='balance'},
  {k:'grap',role:'support',lab:'纏鬥',opts:()=>Object.entries(P.GRAPS)},
  {k:'grapStyle',role:'support',lab:'纏法',opts:()=>Object.entries(P.GRAP_STYLES).map(([k,v])=>[k,v.replace(/（.*）/,'')]),on:T=>T.grap!=='none'},
  {k:'exitSup',role:'support',lab:'繞出邊',opts:()=>Object.entries(P.EXITS),on:T=>T.tactic==='dblDef'||T.tactic==='balance'},
  {h:'個人設定・🛡️ 防守機'},
  {k:'gkDist',role:'defender',lab:'撲擋距離',opts:()=>Object.entries(P.GK_DISTS),on:T=>T.tactic!=='allIn'},
  {k:'cover',role:'defender',lab:'隊友被撞開',opts:()=>Object.entries(P.COVERS),on:T=>['dblDef','balance','turtle'].includes(T.tactic)},
  {k:'exitDef',role:'defender',lab:'繞出邊',opts:()=>Object.entries(P.EXITS),on:T=>T.tactic!=='allIn'},
];
