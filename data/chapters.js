/* newdrone 無人機飛行模擬器 © 2026 何政學（新北市立中正國民中學）｜授權 CC BY-NC-SA 4.0（姓名標示─非商業性─相同方式分享），見 LICENSE.md；請保留本聲明 */
/* ============================================================
   chapters.js — 首頁「章節」設定（2026-11-28，老師決定：像 DLC 一樣分大章節、由左往右排）
   ------------------------------------------------------------
   · 章節＝「學什麼」（PVE 內容）；對戰（PVP）不算章節，首頁另外有「對戰入口」。
   · 新增一章：在 CHAPTERS 加一筆（levels 填 data/levels-manifest.js 的 id）；
     拿掉一章：刪掉那筆，或 enabled:false（首頁就不顯示）；soon:true＝顯示「即將推出」。
   · links：章節裡的額外入口（例：機庫）。
   ============================================================ */
export const CHAPTERS=[
  { id:'basic', n:1, emoji:'🛫', title:'飛行入門', enabled:true,
    desc:'從地面安全、搖桿對應到搜救任務的 13 關；玩 3 關就能拿體驗證書。',
    levels:['sandbox','acro-freeflight','t01','t02','t03','t04','t05','t06','t07','t08','t09','t10','t11'] },
  { id:'mission', n:2, emoji:'🌾', title:'任務情境', enabled:true,
    desc:'劇情主線：跟著故事接案、送完會回顧；單項練習場：懸停、追蹤、投遞、農噴、巡檢、橋梁、搜救、變形穿環，一次練一種。',
    /* 2026-11-30 老師同意：分成「劇情主線」＋「單項練習場」兩區；守門移到第 3 章（足球）。levels＝全部（進度、下一關用），groups＝首頁怎麼分區顯示 */
    groups:[{title:'📖 劇情主線',sub:'有故事、有客戶，一站一站完成任務',levels:['career-delivery']},
            {title:'🎯 單項練習場',sub:'一次練一種技巧，可以重複挑戰、刷星星',levels:['x-hover','x-chase','x-cargo','x-agri','x-inspection','x-bridge','x-rescue','x-infinite']}],
    levels:['career-delivery','x-hover','x-chase','x-cargo','x-agri','x-inspection','x-bridge','x-rescue','x-infinite'] },
  { id:'soccer', n:3, emoji:'⚽', title:'無人機足球', enabled:true,
    desc:'先到規則小學堂學五條規則，再練穿環、守門，最後上 3v3；擬真賽規照 FAI 正式比賽判罰。',
    /* 2026-12-30 intro＝這一章最前面的教學卡片：不算關卡、不記成績，不影響進度、證書和成績代碼 */
    intro:[{href:'levels/rule-class.html',title:'🏫 規則小學堂',desc:'五條一定要會的規則：先看示範，再換你飛。做錯了，小正會告訴你為什麼。',tags:['👀 先看再飛','🔰 第一次比賽先玩這個']}],
    levels:['soccer-aim','x-goalkeeper','soccer','soccer-real'],
    links:[{href:'pages/my-ball.html',label:'⚽ 選我的球機'}] },
  { id:'race', n:4, emoji:'🏁', title:'競速與改機', enabled:true,
    desc:'改裝賽道從操場跑到夜間霓虹；去機庫換零件，回賽道看差多少。',
    levels:['race-playground','race-forest','race-city','race-gym','race-neon'],
    links:[{href:'pages/garage.html',label:'🔧 機庫（換零件）'}] },
  { id:'more', n:5, emoji:'📦', title:'更多章節', enabled:true, soon:true,
    desc:'戰術討論板、VR 親子活動……之後會一章一章加進來。', levels:[],
    /* 12/10 彩蛋：卡片 2 秒內連點 5 下 → 換成下面這組（戰術板＋戰術對戰）。見 levels-manifest.js eggOn() */
    egg:{ desc:'🎯 戰術板：兩隊選戰術給 AI 打、看多場統計。🎮 戰術對戰：PVP 手感，AI 照戰術配合，可以一人訓練或多人組隊。VR 親子活動……之後陸續加入。',
      links:[{href:'pages/tactics/index.html',label:'🎯 戰術板'},{href:'pages/pairing.html?activity=soccer-pvp-tactics',label:'🎮 戰術對戰'}] } },
];

/* 有對戰版的關卡（關卡卡片標「⚔ 可對戰」，點標籤直接進配對大廳） */
export const PVP_OF={
  soccer:'soccer-pvp','soccer-real':'soccer-pvp',
  'x-hover':'x-hover-pk','x-goalkeeper':'goalkeeper-pk','x-chase':'chase-pk','x-cargo':'cargo-pk','x-agri':'agri-pk',
  'x-rescue':'rescue-pk','x-infinite':'infinite-pk','x-bridge':'bridge-pk','x-inspection':'inspection-pk',
  'race-playground':'race-pk','race-forest':'race-pk','race-city':'race-pk','race-gym':'race-pk','race-neon':'race-pk',
};
