/* newdrone © 2026 何政學（新北市立中正國民中學）｜本檔學生角色「中正學生」換裝線稿不在 CC 授權範圍內，請勿另外取用；程式架構見 LICENSE.md */
/* 中正學生（男生、女生）：線稿資料＋組合＋動作，介面跟小正的 XZ 一樣
   ST.svg(狀態) 取線稿；ST.live(元素,()=>要不要動) 放一個會動的；ST.shot(狀態,寬) 畫成圖 */
window.ST=(()=>{
const INK='#140E12',O=11,FONT='"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
const C={skin:'#FFDDBB',skin2:'#F2BE94',hair:'#2D2F3A',hair2:'#4B4F60',shirt:'#7DB6DC',shirt2:'#5B97C4',collar:'#A6D0EC',pants:'#22346B',pants2:'#182650',sock:'#FFFFFF',shoe:'#2B2E38'};
const sign={B:'#1F6CAB',O:'#F0932B',G:'#41C463',Y:'#F4D94E'};
const base={pose:'wave',eye:'happy',word:'科技',col:'B',face:'round',blush:'soft',hair:'tuft',hc:'K',bot:'shorts'};
const hairs={K:['#2D2F3A','#4B4F60'],D:['#4A2F27','#6E4A3E'],L:['#8A5637','#AE7650']};
const vb=q=>q.pose==='bubble'?[-330,-10,1330,1030]:[0,-10,1000,1030];
/* 這些動作可以寫字 */
const says=['sign','side','book','laptop','bubble'];
const P=(d,f,w=O)=>`<path d="${d}" fill="${f||'none'}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
const F=(d,f)=>`<path d="${d}" fill="${f}"/>`;
/* 一段圓頭粗線：先畫黑色外框，再畫顏色。同一組的線會連成一塊 */
const limb=a=>[INK,0].map(k=>a.map(([d,w,c])=>`<path d="${d}" fill="none" stroke="${k||c}" stroke-width="${k?w+O*2:w}" stroke-linecap="round" stroke-linejoin="round"/>`).join('')).join('');
const S=C.skin;
/* 彎起來的手指：一根一根疊上去，數得出來 */
const curl=(a,w)=>a.map(d=>`<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w+14}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${S}" stroke-width="${w}" stroke-linecap="round"/>`).join('');
/* 只有手臂會動，袖子是衣服的一部分。手臂畫在衣服後面，從袖口伸出來；畫的是畫面左邊，右邊用鏡射 */
const mv=(d,a,x,y)=>{const c=Math.cos(a*Math.PI/180),n=Math.sin(a*Math.PI/180);return d.replace(/(-?[\d.]+) (-?[\d.]+)/g,(_,u,v)=>`${(x+u*c-v*n).toFixed(1)} ${(y+u*n+v*c).toFixed(1)}`)};
const pointHand=(a,x,y,r)=>{const m=d=>mv(d,r,x,y);return limb([[a,46,S],[m('M-26 0L-40 0'),84,S],[m('M-58 -23L-112 -25'),27,S]])+curl([m('M-76 0L-50 0'),m('M-77 19L-50 19'),m('M-72 37L-48 37')],18)+curl([m('M-6 -16L-40 -2')],22)+`<path d="${m('M2 -14L-8 -14')}" fill="none" stroke="${S}" stroke-width="30" stroke-linecap="round"/>`};
const arm={
 down:()=>limb([['M345 650Q318 690 316 738',46,S],['M314 762L314 770',54,S],['M334 762L340 780',20,S]]),
 wave:()=>`<g class="wv">`+limb([['M350 654L262 652Q232 646 220 606L212 580',46,S],['M206 552L204 546',70,S],['M182 536L138 502',21,S],['M188 524L164 462',21,S],['M206 518L204 446',21,S],['M224 524L243 460',21,S],['M232 556L280 526',23,S]])+'</g>',
 point:()=>pointHand('M350 654Q300 672 256 666',250,666,0),
 thumb:()=>limb([['M350 654Q300 694 268 694Q244 688 236 654',46,S],['M228 622L226 616',72,S],['M232 594L228 536',28,S]])+curl(['M204 654H236','M198 635H238','M196 616H238','M198 597H238'],14),
 hold:()=>limb([['M345 652Q290 690 284 744',46,S],['M296 772L298 780',58,S]])};
Object.assign(arm,{
 ok:()=>limb([['M350 654L262 652Q232 646 220 606L212 586',46,S],['M202 566L200 562',58,S],['M180 554L138 502',21,S],['M190 544L166 472',21,S],['M206 540L206 460',21,S],['M216 550Q212 498 246 490Q286 492 276 532Q260 566 216 568',18,S]]),
 up:()=>limb([['M345 650Q312 690 312 738',46,S]]),
 side:()=>limb([['M350 648Q310 676 288 706',46,S]]),
 bubble:()=>pointHand('M350 654Q276 676 240 632L222 606',220,602,54)});
/* 前臂畫在衣服前面，手肘的接縫用膚色蓋掉 */
const fore=a=>limb(a)+`<path d="M319 703Q312 720 312 738" fill="none" stroke="${S}" stroke-width="46" stroke-linecap="round"/>`;
const both=g=>g+flip(g);
const grip=(x,y,n=4)=>curl([0,1,2,3].slice(0,n).map(i=>`M${x-18} ${y+i*20}H${x+18}`),15);
const front={
 sign:q=>board(q)+both(limb([['M284 760L292 790',44,S]])+grip(308,744)),
 /* 比愛心：食指在上面彎下來碰到，拇指在下面碰到；後面露出一點中指 */
 heart:()=>{const mir=d=>d.replace(/(-?[\d.]+) (-?[\d.]+)/g,(_,x,y)=>(1000-x)+' '+y),two=a=>limb([...a,...a.map(([d,w,c])=>[mir(d),w,c])]);
  const skin='<path d="M319 703Q312 720 312 738" fill="none" stroke="'+S+'" stroke-width="46" stroke-linecap="round"/>';
  return F('M500 778L410 724Q402 650 440 642H560Q598 650 590 724Z','#E8453C')
  +two([['M312 738L396 720',44,S],['M400 722Q392 668 420 646Q446 626 474 640Q490 650 494 666',27,S],['M404 722Q440 752 493 776',25,S]])+both(skin)+P('M500 655V676M500 768V788','',9)},
 book:q=>P('M500 692Q400 640 306 668V720H694V668Q600 640 500 692Z','#fff')+`<g class="pg">${P('M500 694Q590 618 690 652V676Q590 648 500 700Z','#fff',8)}</g>`
  +P('M500 706Q400 672 294 696V866Q400 842 500 878Q600 842 706 866V696Q600 672 500 706Z',sign[q.col])+P('M500 706V878','',8)+both(grip(302,742)),
 /* 筆電斜放：看得到上蓋、鍵盤和打字的手 */
 laptop:q=>{const at=(u,v)=>`${(232+274*u+200*v).toFixed(1)} ${(852+20*u-70*v).toFixed(1)}`,cell=(u,v,a,b,f)=>F(`M${at(u,v)}L${at(u+a,v)}L${at(u+a,v+b)}L${at(u,v+b)}Z`,f);
  const keys=[.1,.24,.38,.52].map(v=>[...Array(10)].map((_,c)=>cell(.06+c*.09,v,.07,.1,'#3A4150')).join('')).join('')+cell(.32,.7,.36,.22,'#8593A0');
  return P('M236 890V966M764 890V966','',36)+'<path d="M236 890V966M764 890V966" stroke="#B97A3E" stroke-width="15" stroke-linecap="round"/>'
  +fore([['M312 738L400 800',46,S]])+P('M216 772H784L836 888H164Z','#E7BC82')+P('M164 888H836V914H164Z','#C98F50')
  +P('M232 852L432 782L706 802L506 872V886L232 866Z','#C3CDD5')+P('M506 872L706 802V815L506 886Z','#8593A0',8)+keys
  +flip(fore([['M312 738L372 776',44,S],['M376 782L384 785',42,S],['M388 774L416 763',15,S],['M390 783L444 788',14,S],['M390 787L439 807',14,S],['M386 790L425 823',14,S],['M380 791L405 830',14,S]]))   /* 手張開按在鍵盤上，指尖朝螢幕 */
  +P('M210 690Q208 674 224 675L466 692Q480 693 482 708L506 872L232 850Z','#DCE3E8')+P('M482 700L496 700L520 866L506 872Z','#3A4150',8)},
 side:q=>flip(fore([['M312 738L540 806',46,S]]))+P('M34 706H432V966H34Z','#fff')+`<path d="M54 726H412V946H54Z" fill="none" stroke="${sign[q.col]}" stroke-width="14"/>`+curl([0,1,2,3].map(i=>`M${250+i*20} 694V728`),15)+flip(curl([0,1,2,3].map(i=>`M546 ${784+i*20}H584`),15)),
 rc:()=>{const st=x=>P(`M${x} 712V690`,'',20)+`<path d="M${x} 710V690" stroke="#9AA6B0" stroke-width="7" stroke-linecap="round"/>`+`<circle cx="${x}" cy="684" r="11" fill="#9AA6B0" stroke="${INK}" stroke-width="7"/>`;
  return P('M500 712V628','',26)+'<path d="M500 712V628" stroke="#5B6675" stroke-width="9" stroke-linecap="round"/>'+st(452)+st(548)
  +both(fore([['M312 738L378 758',46,S],['M394 762L398 758',54,S],['M416 736L446 700',22,S]]))
  +P('M420 706H580Q604 706 608 730L616 782Q618 808 592 808H566L548 794H452L434 808H408Q382 808 384 782L392 730Q396 706 420 706Z','#3A4150')+P('M462 734H538V772H462Z','#4B5566',7)+P('M478 706V692H522V706','#5B6675',7)
  +both(grip(404,742,3))},
 bubble:q=>P('M-304 104Q-304 56 -256 56H132Q180 56 180 104V262L232 306L180 316V332Q180 380 132 380H-256Q-304 380 -304 332Z',sign[q.col])};
const flip=g=>`<g transform="translate(1000 0) scale(-1 1)">${g}</g>`;
const legs=()=>{const L=limb([['M432 850V930',56,S]])+P('M399 914H465V950H399Z',C.sock)+P('M388 984Q372 984 374 964Q380 936 412 936H462Q474 938 474 954V984Z',C.shoe)+P('M376 976H474','',7);return L+flip(L)};
const bottom={
 shorts:()=>P('M368 770H632L652 884H514L500 842L486 884H348Z',C.pants)+F('M560 776H628L645 878H590Z',C.pants2),
 skirt:()=>P('M368 770H632L672 874Q500 902 328 874Z',C.pants)+F('M586 776H628L664 868Q640 876 612 880Z',C.pants2)+P('M418 792L398 878M472 794L466 886M528 794L534 886M582 792L602 878',"",7),
 long:()=>P('M368 770H632L624 948H518L500 852L482 948H376Z',C.pants)+F('M568 776H627L619 942H574Z',C.pants2)};
const torso=q=>(bottom[q.bot]||bottom.shorts)()
 +P('M440 532C400 538 362 554 334 580Q306 606 290 634L346 692Q362 676 377 664L364 784Q500 808 636 784L623 664Q638 676 654 692L710 634Q694 606 666 580C638 554 600 538 560 532Z',C.shirt)
 +F('M618 640L630 780Q606 787 580 790C598 736 604 690 596 630Z',C.shirt2)+F('M700 634L655 680Q642 668 628 657Q668 646 690 618Z',C.shirt2)
 +P('M377 664Q380 636 388 616M623 664Q620 636 612 616','',8)
 +P('M500 590V796','',7)+[640,694,748].map(y=>`<circle cx="516" cy="${y}" r="6" fill="${INK}"/>`).join('')
 +P('M412 652H462V696Q437 712 412 696Z','',7);
/* 裁判（role:'ref'，規則教室用）：直條紋上衣、黑長褲、哨子；pose:'flag' 舉黃旗、'flagdown' 旗子放下 */
const SH='M440 532C400 538 362 554 334 580Q306 606 290 634L346 692Q362 676 377 664L364 784Q500 808 636 784L623 664Q638 676 654 692L710 634Q694 606 666 580C638 554 600 538 560 532Z';
const refTorso=()=>{const id='rf'+uid++,k=C.pants,k2=C.pants2;C.pants='#2B2E38';C.pants2='#1A1C23';const b=bottom.long();C.pants=k;C.pants2=k2;
 return b+`<clipPath id="${id}"><path d="${SH}"/></clipPath>`+F(SH,'#fff')+`<g clip-path="url(#${id})">${[300,356,412,468,524,580,636,692].map(x=>`<rect x="${x-4}" y="520" width="27" height="290" fill="#23262D"/>`).join('')}</g>`+P(SH,'')+P('M377 664Q380 636 388 616M623 664Q620 636 612 616','',8)}
 ;
const refCollar=()=>P('M462 520H538L500 582Z',C.skin2)+P('M452 516L500 582L456 606L414 554Z','#23262D')+P('M548 516L500 582L544 606L586 554Z','#23262D')+P('M446 560L500 676L554 560','',7)+P('M478 676H530Q548 676 548 694Q548 716 524 716Q502 716 500 698H478Z','#F4D94E',8);
const flagPole=(x,y0,y1)=>P(`M${x} ${y0}V${y1}`,'',30)+`<path d="M${x} ${y0}V${y1}" stroke="#BE8248" stroke-width="11" stroke-linecap="round"/>`;
arm.flag=()=>P('M206 250Q150 222 104 250T14 250V392Q58 366 104 392T206 392Z','#F4D94E')+flagPole(206,236,650)+limb([['M350 654L262 652Q232 646 220 606L212 590',46,S],['M206 562L206 556',66,S]])+curl(['M188 536H226','M186 555H226','M188 574H226','M192 593H224'],15);
arm.flagdown=()=>P('M306 900Q270 884 240 900T186 900V982Q214 966 244 982T306 982Z','#F4D94E')+flagPole(306,752,990)+arm.down();
const collar=()=>P('M462 520H538L500 596Z',C.skin2)+P('M452 516L500 594L452 622L412 556Z',C.collar)+P('M548 516L500 594L548 622L588 556Z',C.collar);
const eyes={
 happy:`<g class="blink"><ellipse cx="412" cy="378" rx="21" ry="30" fill="${INK}"/><ellipse cx="588" cy="378" rx="21" ry="30" fill="${INK}"/><circle cx="419" cy="366" r="7" fill="#fff"/><circle cx="595" cy="366" r="7" fill="#fff"/></g>`+P('M384 320Q410 304 436 316M564 316Q590 304 616 320','',11)+P('M450 430Q500 442 550 430Q546 486 500 486Q454 486 450 430Z','#8E2A32',9)+F('M470 472Q500 452 530 472Q516 482 500 482Q484 482 470 472Z','#F08A8A'),
 wow:`<g class="blink"><ellipse cx="412" cy="376" rx="30" ry="36" fill="#fff" stroke="${INK}" stroke-width="9"/><ellipse cx="588" cy="376" rx="30" ry="36" fill="#fff" stroke="${INK}" stroke-width="9"/><circle cx="414" cy="378" r="14" fill="${INK}"/><circle cx="586" cy="378" r="14" fill="${INK}"/></g>`+P('M380 306Q408 286 438 304M562 304Q592 286 620 306','',11)+P('M500 434Q526 434 526 462Q526 492 500 492Q474 492 474 462Q474 434 500 434Z','#8E2A32',9),
 work:`<g class="blink"><ellipse cx="412" cy="384" rx="20" ry="26" fill="${INK}"/><ellipse cx="588" cy="384" rx="20" ry="26" fill="${INK}"/><circle cx="419" cy="374" r="6" fill="#fff"/><circle cx="595" cy="374" r="6" fill="#fff"/></g>`+P('M380 326L440 332M560 332L620 326','',13)+P('M464 454Q500 464 536 454','',10)};
const eye2=(g,rest)=>`<g class="blink">${g}</g>`+rest, both2=(f)=>f(412)+f(588), brow=(a,b,w=12)=>P(a+b,'',w);
const dot=(x,y=378,rx=20,ry=28)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${INK}"/><circle cx="${x+7}" cy="${y-11}" r="7" fill="#fff"/>`;
const arc=(x,up=1)=>P(`M${x-30} ${378+12*up}Q${x} ${378-32*up} ${x+30} ${378+12*up}`,'',13);
const grin=P('M436 424Q500 440 564 424Q560 498 500 498Q440 498 436 424Z','#8E2A32',9)+F('M462 478Q500 452 538 478Q520 493 500 493Q480 493 462 478Z','#F08A8A'), smile=P('M462 442Q500 474 538 442','',11);
const starEye=x=>`<path d="${[...Array(10)].map((_,i)=>{const r=i%2?15:35,a=-Math.PI/2+i*Math.PI/5;return(i?'L':'M')+(x+Math.cos(a)*r).toFixed(1)+' '+(378+Math.sin(a)*r).toFixed(1)}).join('')}Z" fill="#F4D94E" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>`;
Object.assign(eyes,{
 laugh:eye2('',both2(x=>arc(x))+brow('M382 316Q410 298 438 312','M562 312Q590 298 618 316',11)+grin),
 wink:eye2(dot(412),arc(588)+brow('M384 320Q410 304 436 316','M562 318Q590 302 618 318',11)+P('M456 436Q502 462 544 428Q536 480 500 480Q466 480 456 436Z','#8E2A32',9)),
 star:eye2('',both2(starEye)+brow('M380 310Q410 292 438 306','M562 306Q590 292 620 310',11)+grin),
 shy:eye2('',both2(x=>arc(x,-1))+brow('M382 330Q408 322 434 334','M566 334Q592 322 618 330',10)+P('M476 448Q488 460 500 448Q512 460 524 448','',10)+[334,358,642,666].map(x=>P(`M${x+7} 420L${x-7} 446`,'',7).replaceAll(INK,'#E8735F')).join('')),
 think:eye2(dot(420,374)+dot(596,374),brow('M382 328Q410 318 438 330','M562 296Q592 282 620 302',12)+P('M470 456Q488 442 504 454T538 450','',11)),
 sad:eye2(dot(412,386,20,25)+dot(588,386,20,25),brow('M380 334Q408 318 434 306','M566 306Q592 318 620 334',12)+P('M462 468Q500 432 538 468','',11)+P('M640 408Q664 442 640 452Q616 442 640 408Z','#98E6F9',7)),
 angry:eye2(dot(412,388,20,24)+dot(588,388,20,24),brow('M376 314L444 344','M556 344L624 314',15)+P('M458 466Q500 436 542 466','',12)),
 sleepy:eye2('',both2(x=>P(`M${x-30} 382Q${x} 396 ${x+30} 382`,'',12))+brow('M384 338Q410 330 436 338','M564 338Q590 330 616 338',10)+P('M500 438Q520 438 520 458Q520 480 500 480Q480 480 480 458Q480 438 500 438Z','#8E2A32',9)+P('M800 210H838L800 250H838M862 136H912L862 190H912','',12))});
const jaw={round:'C718 470 624 536 500 536C376 536 282 470 282 330Z',oval:'C718 436 612 550 500 550C388 550 282 436 282 330Z',square:'C718 380 716 430 700 466C680 516 630 536 570 536H430C370 536 320 516 300 466C284 430 282 380 282 330Z',chubby:'C724 380 746 420 728 462C702 520 600 540 500 540C400 540 298 520 272 462C254 420 276 380 282 330Z'};
const cap='C236 190 346 80 504 82C668 84 766 194 730 356';
/* 髮型：[頭髮, 上面的線] */
const hair={
 tuft:h=>P('M484 96C462 52 492 20 544 26C522 44 520 66 540 98Z',h)+P(`M270 356${cap}C712 352 702 330 694 288C688 262 676 246 660 232C626 262 566 266 516 236C478 270 420 282 366 262C330 284 306 316 294 352Z`,h),
 buzz:h=>P('M276 318C258 184 350 98 500 98C650 98 742 184 724 318C712 300 704 284 698 262C640 232 560 222 500 222C440 222 360 232 302 262C296 284 288 300 276 318Z',h),
 side:h=>P(`M270 356${cap}C712 352 704 324 698 284C616 288 480 250 404 184C388 232 344 272 302 284C298 316 296 336 292 354Z`,h)+P('M404 184Q408 150 428 126','',8),
 middle:h=>P(`M270 356${cap}C712 352 702 330 698 296C616 296 540 252 500 178C460 252 384 296 302 296C298 330 288 352 270 356Z`,h)+P('M500 178V124','',8),
 curly:h=>{const c=[[292,306,40],[284,236,48],[326,170,54],[394,124,56],[474,102,56],[554,104,56],[630,136,54],[688,190,50],[716,256,46],[710,312,38],[350,226,46],[424,206,48],[500,212,48],[576,206,48],[650,226,46]];
  return c.map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r+O/2}" fill="${INK}"/>`).join('')+c.map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r-O/2}" fill="${h}"/>`).join('')+F('M300 200L400 110H600L700 200L680 226H320Z',h)+P('M392 150Q420 128 446 146M540 142Q570 126 594 150M330 226Q346 200 372 210','',7)}};
const bangs='C690 284 676 272 662 262C640 284 600 290 566 270C540 292 470 294 440 268C410 290 360 286 338 262C318 276 304 300 294 354Z';
const locks=h=>P('M302 508C262 502 244 470 246 400C236 200 346 80 504 82C664 80 764 200 754 400C756 470 738 502 698 508C716 440 712 360 698 296C660 268 620 262 584 260C560 286 524 290 500 268C470 290 420 288 396 260C360 264 330 276 302 296C288 360 284 440 302 508Z',h);
hair.pony=h=>P(`M270 356${cap}C712 352 704 326 698 300${bangs}`,h);
/* 馬尾：頭髮往後梳，瀏海旁分；雙馬尾：平瀏海 */
hair.high=h=>P(`M270 356${cap}C712 352 706 322 694 288C640 300 520 270 436 196C414 246 356 282 306 292C298 320 290 344 270 356Z`,h)+P('M436 196Q440 164 458 140','',8);
hair.twin=h=>P(`M270 356${cap}C712 352 704 326 698 300${bangs}`,h)+P('M500 96V178','',8);
hair.buns=h=>hair.middle(h);hair.bob=locks;hair.wavy=locks;
/* 畫在身體後面的頭髮 */
const back={
 pony:([h,k])=>P('M676 150C770 96 880 176 872 318C866 420 806 470 782 540C756 470 742 400 704 330Z',h)+`<path d="M800 214Q836 262 826 330" fill="none" stroke="${k}" stroke-width="18" stroke-linecap="round"/>`+limb([['M712 138L752 196',26,sign.O]]),
 high:([h,k])=>P('M480 104C470 18 566 -4 650 26C782 72 866 190 850 330C842 410 796 446 778 508C742 446 744 372 736 300C724 214 640 132 540 112Z',h)+`<path d="M690 74Q790 134 806 262" fill="none" stroke="${k}" stroke-width="18" stroke-linecap="round"/>`+limb([['M482 74L548 60',26,sign.O]]),
 twin:([h,k])=>{const t=P('M272 176C176 108 84 170 82 300C80 410 134 460 150 540C190 482 214 402 240 356Q262 300 300 250Z',h)+`<path d="M150 208Q112 262 122 334" fill="none" stroke="${k}" stroke-width="18" stroke-linecap="round"/>`+limb([['M262 170L232 232',26,sign.O]]);return t+flip(t)},
 buns:([h,k])=>[[312,118],[688,118]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="66" fill="${h}" stroke="${INK}" stroke-width="${O}"/><path d="M${x-30} ${y-10}Q${x-16} ${y-36} ${x+12} ${y-34}" fill="none" stroke="${k}" stroke-width="16" stroke-linecap="round"/>`).join('')+limb([['M330 178L376 140',22,sign.O]])+limb([['M670 178L624 140',22,sign.O]]),
 bob:([h])=>P('M262 300C238 420 250 500 304 540H696C750 500 762 420 738 300Z',h),
 wavy:([h])=>P('M254 330C224 480 232 640 258 752Q300 784 344 758Q390 786 432 760H568Q610 786 656 758Q700 784 742 752C768 640 776 480 746 330Z',h)};
const shine=c=>`<path d="M340 208C356 170 392 142 432 132" fill="none" stroke="${c}" stroke-width="20" stroke-linecap="round"/><circle cx="466" cy="124" r="10" fill="${c}"/>`;
let uid=0;
const face=q=>{const ear=P('M296 338C262 318 240 340 244 374C248 410 276 424 304 408Z',S)+P('M282 358Q264 362 270 388','',7),id='st'+uid++,d='M282 330C282 190 370 120 500 120C630 120 718 190 718 330'+(jaw[q.face]||jaw.round),[h,h2]=hairs[q.hc]||hairs.K;
 const b={soft:['#F9BDA0',36,22],strong:['#F4917F',42,27]}[q.blush];
 return(q.hair==='bob'||q.hair==='wavy'?'':ear+flip(ear))+`<clipPath id="${id}"><path d="${d}"/></clipPath>`+F(d,S)+`<g clip-path="url(#${id})">`+F('M722 270C708 420 622 512 490 536V600H790V270Z',C.skin2)
  +(b?[348,652].map(x=>`<ellipse cx="${x}" cy="438" rx="${b[1]}" ry="${b[2]}" fill="${b[0]}"/>`).join(''):'')+'</g>'+P(d,'')
  +(hair[q.hair]||hair.tuft)(h)+(q.hair==='curly'?'':q.hair==='side'?`<g transform="translate(1010 14) scale(-1 1)">${shine(h2)}</g>`:shine(h2))+(eyes[q.eye]||eyes.happy)};
const mc=document.createElement('canvas').getContext('2d'),esc=t=>t.replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
const lines=t=>{t=t.trim();if(!t)return[];const p=t.split(/\s+/);if(p.length>1)return[p[0],p.slice(1).join('')];const w=[...t];if(w.length<=4)return[t];const h=Math.ceil(w.length/2);return[w.slice(0,h).join(''),w.slice(h).join('')]};
const words=q=>{const a=lines(q.word),dark=q.col==='B'?'#fff':'#14181F',box={sign:[500,796,300,118,66,INK],side:[233,836,320,150,92,INK],laptop:[356,774,214,92,52,INK,4],bubble:[-62,218,420,176,120,dark]}[q.pose];
 const fit=(ts,w,z)=>{const W=()=>{mc.font=`900 ${z}px ${FONT}`;return Math.max(0,...ts.map(t=>mc.measureText(t).width))};while(z>20&&W()>w)z-=2;return z};
 if(q.pose==='book'){const w=[...q.word.replace(/\s/g,'')],h=Math.ceil(w.length/2),p=[w.slice(0,h).join(''),w.slice(h).join('')],z=fit(p,140,112);return{z,f:dark,it:[[p[0],412,776],[p[1],588,776]]}}
 if(!box)return{it:[]};const[x,y,w,one,two,f,r=0]=box,z=fit(a,w,a.length>1?two:one);return{z,f,r,it:a.map((t,i)=>[t,x,y+(i-(a.length-1)/2)*z*1.14])}};
const text=q=>{const w=words(q);return w.it.map(([t,x,y])=>`<text x="${x}" y="${y}" font-size="${w.z}" font-weight="900" font-family='${FONT}' text-anchor="middle" dominant-baseline="central" fill="${w.f}"${w.r?` transform="rotate(${w.r} ${x} ${y})"`:''}>${esc(t)}</text>`).join('')};
const board=q=>P('M300 692H700V898H300Z','#fff')+`<path d="M318 710H682V880H318Z" fill="none" stroke="${sign[q.col]}" stroke-width="13"/>`;
function inner(q){
 const p=q.pose,L={sign:'hold',book:'hold',stand:'down',heart:'up',laptop:'up',rc:'up'}[p]||p,l=arm[L](),r=arm[{sign:'hold',book:'hold',heart:'up',laptop:'up',rc:'up',side:'up'}[p]||'down']();
 return `<g class="hb">${back[q.hair]?back[q.hair](hairs[q.hc]||hairs.K):''}</g>`+l+flip(r)+legs()+(q.role==='ref'?refTorso()+refCollar():torso(q)+collar())+(front[p]?front[p](q):'')+text(q)+`<g class="hd">${face(q)}</g>`}
const svg=(q,w)=>{q={...base,...q};return`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb(q).join(' ')}"${w?` width="${w}" height="${Math.round(w*1030/vb(q)[2])}"`:''} role="img" aria-label="${q.role==='ref'?'裁判':'穿中正制服的學生'}"><g class="bob">${inner(q)}</g></svg>`};
async function shot(q,w){q={...base,...q};const v=vb(q),k=w/v[2],o=document.createElement('canvas');o.width=w;o.height=Math.round(v[3]*k);
 const g=o.getContext('2d'),i=new Image();i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg(q,w).replace(/<text[^]*?<\/text>/g,''));await i.decode();g.drawImage(i,0,0,o.width,o.height);
 const t=words(q);g.setTransform(k,0,0,k,-v[0]*k,-v[1]*k);g.font=`900 ${t.z}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillStyle=t.f;t.it.forEach(([a,x,y])=>{g.save();g.translate(x,y);g.rotate((t.r||0)*Math.PI/180);g.fillText(a,0,0);g.restore()});
 return o}
/* 呼吸、眨眼、揮手，點一下會跳 */
function live(box,on){let t=0,last=0,bl=2,j=0,vy=0,E={};
 function pose(){const m=on(),b=m?Math.sin(t*2.2):0,q=j<0?-j/420:0;
  E.bob.setAttribute('transform',`translate(500 ${984-Math.max(0,j)}) scale(${(1-b*.004+q*.6).toFixed(4)} ${(1+b*.006-q).toFixed(4)}) translate(-500 -984)`);
  const hr=m?`rotate(${(Math.sin(t*1.3)*1.6).toFixed(2)} 500 520)`:'';E.hd.setAttribute('transform',hr);E.hb.setAttribute('transform',hr);
  if(E.wv)E.wv.setAttribute('transform',m?`rotate(${(Math.sin(t*6)*(Math.sin(t*.9)>-.2?6:1.5)).toFixed(2)} 340 654)`:'');
  /* 翻書：一頁從右翻到左 */
  if(E.pg){const p=m?Math.min(1,(t%2.8)/.9):0,c=Math.cos(p*Math.PI);E.pg.setAttribute('transform',`translate(500 ${(-Math.sin(p*Math.PI)*26).toFixed(1)}) scale(${(Math.abs(c)<.04?.04:c).toFixed(3)} 1) translate(-500 0)`)}
  E.blink.setAttribute('transform',m&&bl<0?'translate(0 378) scale(1 .1) translate(0 -378)':'')}
 function frame(n){const d=Math.min(.05,(n-(last||n))/1000);last=n;if(!document.hidden&&E.bob){if(on())t+=d;
  if(vy||j){vy-=(j>0?2600:0)*d;j+=vy*d;if(j<=0&&vy<0){if(vy<-300){j=-26;vy=170}else j=vy=0}else if(j<0&&vy>0&&j+vy*d>=0)j=vy=0}
  bl-=d;if(bl<-.13)bl=2+Math.random()*2.6;pose()}requestAnimationFrame(frame)}
 box.addEventListener('click',()=>{if(on()&&j<=0)vy=560});requestAnimationFrame(frame);
 return{set(q){box.innerHTML=svg(q);for(const k of['bob','hd','hb','wv','pg','blink'])E[k]=box.querySelector('.'+k);pose()}}}
return{base,sign,hairs,says,vb,svg,shot,live}})();
