// 小零與阿Z：立體角色＋可換配件。換裝台、之後的元宇宙空間都用這一份。
//   makeChar('a' 小零 | 'c' 阿Z, 裝扮) 回傳 {root, armL, armR, legL, legR, body, flame, buddy, setFace}
//   角色的左手是畫面右邊（L，+x），右手是畫面左邊（R，-x）。
import * as T from 'three';

export const V = (x, y, z) => new T.Vector3(x, y, z);
const memo = {};
const once = (k, f) => memo[k] || (memo[k] = f());

/* ---------- 材質 ---------- */
export const mat = (c, o = {}) => new T.MeshPhysicalMaterial({ color: c, roughness: .42, clearcoat: .35, clearcoatRoughness: .35, ...o });
export const SUITS = { warm: '#F4F1EA', white: '#FFFFFF', gray: '#8E949D', ink: '#343A43' };
export const COHORT = { orange: '#E8662A', green: '#8CC83C', blue: '#4FB3E8' };
const LIGHTS = { orange: ['#FFC36B', '#FF9A2E', '#FFA23A'], white: ['#FFFFFF', '#DCE6F2', '#F4F7FB'] };
const D = mat('#2B3037', { roughness: .5 }), G = mat('#7A808A'), O = mat('#E8922E'), W0 = mat('#F4F1EA'), PW = mat('#FFFFFF');
const SC = mat('#0c0e12', { roughness: .32, clearcoat: .5, clearcoatRoughness: .3 }), OFF = mat('#4A5058', { roughness: .3 });
const DD = mat('#2B3037', { roughness: .7, side: T.DoubleSide }), OD = mat('#E8922E', { roughness: .7, side: T.DoubleSide });
const suitMat = k => once('suit' + k, () => mat(SUITS[k]));
const cohMat = k => once('coh' + k, () => mat(COHORT[k]));
const light = k => once('light' + k, () => {
  const [core, halo, px] = LIGHTS[k];
  return { px, core: new T.MeshBasicMaterial({ color: core, toneMapped: false }),
    halo: [[1.7, .32], [2.6, .14], [3.7, .07]].map(([s, op]) => [s, new T.MeshBasicMaterial({ color: halo, transparent: true, opacity: op, depthWrite: false, toneMapped: false })]) };
});

/* ---------- 基本形狀 ---------- */
let C = new T.Group(); // 目前正在組的群組
const add = (g, m) => { const x = new T.Mesh(g, m); x.castShadow = x.receiveShadow = true; C.add(x); return x; };
const inG = (name, f) => { const k = C, g = new T.Group(); g.name = name; C = g; f(g); C = k; return g; };
// 超橢圓旋轉體；參數留在 userData，貼片就能直接算出表面位置
function se(rx, ry, rz, n = 2.4, cy = 0, def = null) {
  return once('se' + [rx, ry, rz, n, cy, def], () => {
    const pts = [];
    for (let i = 0; i <= 64; i++) { const a = -Math.PI / 2 + Math.PI * i / 64, c = Math.max(0, Math.cos(a)), s = Math.sin(a); pts.push(new T.Vector2(Math.max(1e-4, rx * c ** (2 / n)), ry * Math.sign(s) * Math.abs(s) ** (2 / n))); }
    const g = new T.LatheGeometry(pts, 72); g.scale(1, 1, rz / rx);
    if (def) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const k = def(p.getY(i) / ry); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
      g.computeVertexNormals();
      const N = g.attributes.normal, m = pts.length;
      for (let j = 0; j < m; j++) { const b = 72 * m + j, v = V(N.getX(j) + N.getX(b), N.getY(j) + N.getY(b), N.getZ(j) + N.getZ(b)).normalize(); N.setXYZ(j, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); }
    }
    g.translate(0, cy, 0); g.userData.se = { rx, ry, rz, n, cy, def, key: [rx, ry, rz, n, cy].join() };
    return g;
  });
}
const rho = (q, y) => { const t = (y - q.cy) / q.ry; return Math.abs(t) >= 1 ? 0 : (1 - Math.abs(t) ** q.n) ** (1 / q.n) * (q.def ? q.def(t) : 1); };
const hit = (q, x, y, dir = 1) => V(x, y, dir * q.rz * Math.sqrt(Math.max(0, rho(q, y) ** 2 - (x / q.rx) ** 2)));
const around = (q, th, y) => { const s = Math.sin(th), c = Math.cos(th), r = rho(q, y) / Math.hypot(s / q.rx, c / q.rz) + .02; return V(r * s, y, r * c); };
// 貼在身體表面的超橢圓貼片
function patch(q, cx, cy, w, h, n, off, m, bulge = 0, dir = 1) {
  const g = once('p' + [q.key, cx, cy, w, h, n, off, bulge, dir], () => {
    const N = 44, pos = [], uv = [], id = [];
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const a = 2 * i / N - 1, b = 2 * j / N - 1, mx = Math.max(Math.abs(a), Math.abs(b)), ln = (Math.abs(a) ** n + Math.abs(b) ** n) ** (1 / n) || 1, x = a * mx / ln, y = b * mx / ln;
      const p = hit(q, cx + x * w * dir, cy + y * h, dir);
      pos.push(p.x, p.y, p.z + dir * (off + bulge * (1 - mx * mx))); uv.push((x + 1) / 2, (y + 1) / 2);
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; id.push(a, a + 1, a + N + 2, a, a + N + 2, a + N + 1); }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(id); g.computeVertexNormals(); return g;
  });
  return add(g, m);
}
function ring(q, cx, cy, w, h, n, r, m, off = 0) {
  return add(once('r' + [q.key, cx, cy, w, h, n, r, off], () => {
    const p = [];
    for (let i = 0; i < 100; i++) { const a = i / 100 * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), v = hit(q, cx + w * Math.sign(c) * Math.abs(c) ** (2 / n), cy + h * Math.sign(s) * Math.abs(s) ** (2 / n)); v.z += off; p.push(v); }
    return new T.TubeGeometry(new T.CatmullRomCurve3(p, true), 160, r, 12, true);
  }), m);
}
const flat = m => { m.castShadow = m.receiveShadow = false; return m; };
function limb(a, b, r1, r2, m) {
  const d = b.clone().sub(a), L = d.length();
  const g = once('l' + [r1, r2, L.toFixed(4)], () => {
    const p = [];
    for (let i = 0; i <= 14; i++) { const t = -Math.PI / 2 + i / 14 * Math.PI / 2; p.push(new T.Vector2(Math.max(1e-4, r1 * Math.cos(t)), r1 * Math.sin(t))); }
    for (let i = 0; i <= 14; i++) { const t = i / 14 * Math.PI / 2; p.push(new T.Vector2(Math.max(1e-4, r2 * Math.cos(t)), L + r2 * Math.sin(t))); }
    return new T.LatheGeometry(p, 32);
  });
  const x = add(g, m); x.position.copy(a); x.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return x;
}
const ball = (p, r, m, s = [1, 1, 1]) => { const x = add(once('b' + r, () => new T.SphereGeometry(r, 32, 24)), m); x.position.copy(p); x.scale.set(...s); return x; };
const cyl = (r1, r2, h, m, x = 0, y = 0, z = 0, seg = 32) => { const c = add(once('c' + [r1, r2, h, seg], () => new T.CylinderGeometry(r1, r2, h, seg)), m); c.position.set(x, y, z); return c; };
const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const c = add(once('x' + [w, h, d], () => new T.BoxGeometry(w, h, d)), m); c.position.set(x, y, z); return c; };
const tor = (r, t, m, x = 0, y = 0, z = 0, arc = Math.PI * 2) => { const c = add(once('t' + [r, t, arc], () => new T.TorusGeometry(r, t, 14, 56, arc)), m); c.position.set(x, y, z); return c; };
const tube = (key, pts, r, m, closed = false) => add(once('u' + key, () => new T.TubeGeometry(new T.CatmullRomCurve3(pts(), closed), 90, r, 12, closed)), m);
const rr = (w, h, r) => { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s; };
const slab = (w, h, r, d, m, z = 0) => add(once('s' + [w, h, r, d, z], () => { const g = new T.ExtrudeGeometry(rr(w, h, r), { depth: d, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 2, curveSegments: 14 }); g.translate(0, 0, z); return g; }), m);

/* ---------- 圖樣 ---------- */
const ST = '"Big Shoulders Stencil Display","Arial Narrow",sans-serif', TC = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
function tex(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
const decal = (key, w, h, f) => once('d' + key, () => mat('#ffffff', { map: tex(w, h, f), transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }));
export const Zp = [[68, 78], [132, 78], [132, 96], [90, 164], [132, 164], [132, 182], [68, 182], [68, 164], [110, 96], [68, 96]];
const poly = (g, P, d = 0) => { g.beginPath(); P.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x + d, y + d)); g.fill(); };
const solidZ = (g, n) => { g.fillStyle = '#8A4F12'; for (let d = n; d > 0; d--) poly(g, Zp, d); g.fillStyle = '#E8922E'; poly(g, Zp); };
const logoMat = () => decal('logo', 400, 520, g => { g.scale(2, 2); g.fillStyle = '#24282E'; g.beginPath(); g.roundRect(22, 8, 156, 244, 78); g.fill(); g.lineWidth = 24; g.strokeStyle = '#fff'; g.beginPath(); g.roundRect(34, 20, 132, 220, 66); g.stroke(); solidZ(g, 12); });
const badge = (q, cx, cy, h, dir = 1) => flat(patch(q, cx, cy, h * 200 / 260, h, 40, .012, logoMat(), 0, dir));
const face2 = (w, h, z, m) => { const x = add(once('f2' + [w, h], () => new T.PlaneGeometry(w, h)), m); x.position.z = z; x.castShadow = false; return x; };

export const FACES = {
  normal: ['##....##', '##....##', '##....##', '........', '..#..#..', '...##...'],
  blink: ['........', '........', '##....##', '........', '..#..#..', '...##...'],
  happy: ['.##....##.', '#..#..#..#', '..........', '..#....#..', '...####...'],
  focus: ['###..###', '.##..##.', '........', '........', '..####..'],
  wow: ['##....##', '##....##', '##....##', '........', '...##...', '...##...'],
  wink: ['##......', '##...###', '##......', '........', '..#..#..', '...##...'],
  fail: ['#.#..#.#', '.#....#.', '#.#..#.#', '........', '..####..', '.#....#.'],
  sleep: ['###..###', '........', '..####..', '....#...', '...#....', '..####..'],
  zero: ['..####..', '.##..##.', '.##..##.', '.##..##.', '.##..##.', '..####..'],
  one: ['...##...', '..###...', '...##...', '...##...', '...##...', '..####..'],
  two: ['..####..', '.....##.', '....##..', '...##...', '..##....', '..#####.'],
  three: ['..####..', '.....##.', '...###..', '.....##.', '.....##.', '..####..']
};
const faceMat = (k, col) => once('face' + k + col, () => { const rows = FACES[k], s = 48;
  return new T.MeshBasicMaterial({ transparent: true, toneMapped: false, map: tex(rows[0].length * s, rows.length * s, g => { g.fillStyle = col; rows.forEach((R, j) => [...R].forEach((c, i) => { if (c == '#') { g.beginPath(); g.roundRect(i * s + 2, j * s + 2, s - 4, s - 4, 7); g.fill(); } })); }) }); });

/* ---------- 飾品 ---------- */
const NAME = { a: '小零', c: '阿Z' }, GR = ['', '七年級', '八年級', '九年級'];
const cardMat = (who, o) => decal('card' + [who, o.no, o.grade, o.patch], 680, 1080, (g, w, h) => {
  g.beginPath(); g.roundRect(0, 0, w, h, 56); g.clip(); g.fillStyle = '#24282E'; g.fillRect(0, 0, w, h); g.fillStyle = COHORT[o.patch] || '#7A808A'; g.fillRect(0, 0, w, 64);
  g.font = '900 62px ' + ST; g.fillStyle = '#E8922E'; g.textAlign = 'center'; g.fillText('ZERO CREW', w / 2, 150);
  g.save(); g.translate(w / 2 - 125, 165); g.scale(1.25, 1.25); g.fillStyle = '#7A808A'; poly(g, [[36, 170], [8, 236], [40, 220]]); poly(g, [[164, 170], [192, 236], [160, 220]]);
  g.lineWidth = 24; g.strokeStyle = '#fff'; g.beginPath(); g.roundRect(34, 20, 132, 220, 66); g.stroke(); solidZ(g, 8);
  g.fillStyle = '#E8922E'; g.beginPath(); g.moveTo(76, 256); g.quadraticCurveTo(100, 316, 124, 256); g.quadraticCurveTo(100, 276, 76, 256); g.fill(); g.restore();
  g.fillStyle = '#fff'; g.font = '900 104px ' + TC; g.fillText(NAME[who], w / 2, 680); g.font = '900 200px ' + ST; g.fillText(o.no, w / 2, 890);
  for (let i = 0; i < 3; i++) { g.beginPath(); g.roundRect(92 + i * 172, 930, 152, 34, 6); if (i < o.grade) { g.fillStyle = '#E8922E'; g.fill(); } else { g.strokeStyle = '#7A808A'; g.lineWidth = 6; g.stroke(); } }
  g.fillStyle = '#B4BAC3'; g.font = '700 46px ' + TC; g.fillText('中正創客社・' + GR[o.grade], w / 2, 1034);
});
const card = (who, o) => inG('id_card', () => { slab(.34, .54, .028, .018, D, -.009); face2(.34, .54, .0165, cardMat(who, o)); box(.09, .06, .035, G, 0, .3, 0); });
const tag = o => inG('layer_tag', () => {
  [W0, G, W0].slice(0, o.grade).forEach((m, i) => slab(.2, .33, .092, .026, m).position.z = i * .04);
  const z = o.grade * .04 - .006;
  if (o.grade == 3) add(once('tagZ', () => new T.ExtrudeGeometry(new T.Shape(Zp.map(([x, y]) => new T.Vector2((x - 100) * .0016, -(y - 130) * .0016))), { depth: .02, bevelEnabled: false })), O).position.set(0, -.02, z);
  else face2(.15, .09, z, decal('tag' + o.no, 300, 180, g => { g.font = '900 120px ' + ST; g.fillStyle = '#24282E'; g.textAlign = 'center'; g.fillText(o.no, 150, 130); })).position.y = -.02;
  tor(.045, .012, G, 0, .19, .03);
});
const medal = m => inG('medal_' + m, () => { const c = { skill: O, match: PW, help: G }[m]; const a = cyl(.085, .085, .035, c, 0, 0, 0, 6); a.rotation.x = Math.PI / 2; const b = tor(.045, .008, m == 'match' ? G : PW, 0, 0, .02); b.rotation.z = Math.PI / 6; });
const armPatch = o => inG('arm_patch', () => { slab(.32, .19, .03, .02, cohMat(o.patch)); slab(.28, .15, .016, .012, D, .022); face2(.28, .16, .0425, decal('ap' + o.no, 560, 320, (g, w) => { g.font = '900 210px ' + ST; g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(o.no, w / 2, 232); })); });
const fin = (x, y, z, s, rotY) => { const f = add(once('fin', () => { const h = new T.Shape(); h.moveTo(0, .55); h.quadraticCurveTo(.12, .1, .5, -.32); h.quadraticCurveTo(.52, -.42, .42, -.4); h.quadraticCurveTo(.2, -.28, 0, -.26); h.closePath(); const g = new T.ExtrudeGeometry(h, { depth: .05, bevelEnabled: true, bevelSize: .045, bevelThickness: .045, bevelSegments: 5, curveSegments: 16 }); g.translate(0, 0, -.025); return g; }), G); f.position.set(x, y, z); f.scale.setScalar(s); f.rotation.y = rotY; return f; };
export const makeFlame = () => { const g = new T.Group(); g.name = 'flame';
  const f = (r, h, c) => { const m = new T.Mesh(once('fl' + r, () => { const p = []; for (let i = 0; i <= 24; i++) { const t = i / 24; p.push(new T.Vector2(Math.max(1e-4, r * Math.sin(Math.PI * Math.min(1, .28 + t * .72)) ** 1.1), -h * t)); } return new T.LatheGeometry(p, 28); }), once('flm' + c, () => new T.MeshBasicMaterial({ color: c, side: T.DoubleSide, toneMapped: false }))); g.add(m); return m; };
  f(.36, 1, '#E8922E'); f(.2, .62, '#FFD9A8').position.z = .2; return g; };

/* 頭上：sock 是帽子坐的位置（高度、左右半徑、前後半徑） */
const HATS = {
  helmet(k) { const q = se(k.a * 1.09, k.h, k.b * 1.12, 2.5).userData.se; const dome = add(once('dome' + k.id, () => half(se(k.a * 1.09, k.h, k.b * 1.12, 2.5))), O); dome.name = 'helmet';
    [-.16, 0, .16].forEach((x, i) => tube('rib' + k.id + i, () => Array.from({ length: 24 }, (_, j) => { const u = Math.PI * (.08 + .84 * j / 23), y = Math.sin(u) ** .8 * k.h * (i == 1 ? 1 : .97), r = Math.sqrt(Math.max(0, rho(q, y) ** 2 - (x / q.rx) ** 2)) * q.rz; return V(x, y, Math.cos(u) >= 0 ? r : -r); }), .03, O));
    const b = add(once('brim' + k.id, () => { const g = new T.CylinderGeometry(1, 1.04, .05, 64); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setX(i, p.getX(i) * k.a * 1.14); p.setZ(i, z * k.b * (z > 0 ? 1.42 : 1.14)); } g.computeVertexNormals(); return g; }), O); b.position.y = .01;
    badge(q, 0, k.h * .42, k.h * .22); },
  cap(k) { add(once('domec' + k.id, () => half(se(k.a * 1.07, k.h * .92, k.b * 1.09, 2.4))), D); const q = se(k.a * 1.07, k.h * .92, k.b * 1.09, 2.4).userData.se;
    const v = add(once('bill' + k.id, () => { const g = new T.CylinderGeometry(1, 1, .04, 48, 1, false, -Math.PI / 2, Math.PI), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, p.getY(i) - .1 * z * z * 0 - .07 * x * x); p.setX(i, x * k.a * .92); p.setZ(i, k.b * .55 + z * k.b * 1.02); } g.computeVertexNormals(); return g; }), O); v.position.y = .05;
    ball(V(0, k.h * .92, 0), .05, O); flat(patch(q, 0, k.h * .5, k.h * .27, k.h * .27, 40, .014, decal('capz', 256, 256, g => { g.translate(-28, -132); g.scale(1.56, 2); solidZ(g, 9); }))); },
  goggles(k) { tube('gstrap' + k.id, () => Array.from({ length: 40 }, (_, i) => { const a = i / 40 * Math.PI * 2; return V(Math.sin(a) * k.a * 1.03, .08, Math.cos(a) * k.b * 1.03); }), .035, D, true);
    for (const s of [-1, 1]) { const g = inG('lens', () => { tor(.17, .045, D, 0, 0, .05); const c = cyl(.165, .165, .07, once('glass', () => mat('#E8922E', { roughness: .08, clearcoat: 1, transparent: true, opacity: .82 })), 0, 0, .03); c.rotation.x = Math.PI / 2; const e = cyl(.185, .2, .1, G, 0, 0, -.02); e.rotation.x = Math.PI / 2; }); g.position.set(s * .2, .12, k.b * .98); g.rotation.set(-.5, s * .22, 0); C.add(g); }
    box(.1, .05, .05, D, 0, .12, k.b * 1.03); },
  phones(k) { const q = k.q, y0 = k.eye - k.y, up = 1.06, pt = u => { const n = q.n, c = Math.abs(Math.cos(u)), s = Math.sin(u), ty = s ** (2 / n), x = q.rx * up * c ** (2 / n) * (q.def ? q.def(ty) : 1); return V(Math.sign(Math.cos(u)) * x, q.cy - k.y + q.ry * up * ty, 0); };
    const a0 = Math.asin(Math.max(0, (k.eye - q.cy) / q.ry) ** (q.n / 2)) + .02;
    tube('band' + k.id, () => Array.from({ length: 41 }, (_, i) => pt(a0 + (Math.PI - 2 * a0) * i / 40)), .05, D);
    const x = q.rx * rho(q, k.eye); for (const s of [-1, 1]) { const c = cyl(.24, .24, .14, D, s * (x + .05), y0, 0); c.rotation.z = Math.PI / 2; const e = tor(.15, .03, O, s * (x + .13), y0, 0); e.rotation.y = Math.PI / 2; } },
  arrow(k) { const y = k.top - k.y - .03; cyl(.04, .04, .36, G, 0, y + .16, 0); const c = add(once('arw', () => new T.LatheGeometry([[.0001, -.04], [.17, -.04], [.215, -.01], [.22, .04], [.04, .38], [.0001, .4]].map(p => new T.Vector2(...p)), 40)), O); c.position.y = y + .34; },
  grad(k) { const c = cyl(k.a * 1.02, k.a * 1.06, .26, D, 0, .12, 0, 48); c.scale.z = k.b / k.a; const y = k.top - k.y + .06; const b = box(k.a * 2.5, .05, k.a * 2.5, D, 0, y, 0); b.rotation.y = Math.PI / 4; cyl(k.a * .8, k.a, y - .1, D, 0, y / 2 + .05, 0); cyl(.05, .05, .04, O, 0, y + .04, 0); const r = k.a * 1.2;
    tube('tas' + k.id, () => [V(0, y + .05, 0), V(r * .5, y + .05, r * .32), V(r * .92, y + .04, r * .6), V(r * .98, y - .1, r * .64), V(r * .98, y - .24, r * .64)], .016, O); const t = cyl(.02, .055, .18, O, r * .98, y - .33, r * .64); t.castShadow = true; }
};
const half = g0 => { const g = g0.clone(), p = g.attributes.position, ix = g0.index.array, k = []; for (let i = 0; i < ix.length; i += 3) if ([0, 1, 2].every(j => p.getY(ix[i + j]) > -.01)) k.push(ix[i], ix[i + 1], ix[i + 2]); g.setIndex(k); return g; };

/* 手上：原點是握的地方，往上長 */
const zShape = s => new T.Shape(Zp.map(([x, y]) => new T.Vector2((x - 100) / 104 * 1.25 * s, -(y - 130) / 104 * s)));
export const layeredZ = (s = 1) => inG('z_print', () => { for (let i = 0; i < 6; i++) { const m = add(once('zl' + s, () => new T.ExtrudeGeometry(zShape(s), { depth: .055 * s, bevelEnabled: true, bevelSize: .018 * s, bevelThickness: .018 * s, bevelSegments: 2 })), i == 5 ? O : i % 2 ? once('zg', () => mat('#D9DCE1')) : W0); m.position.z = i * .095 * s; } });
export const SIGNS = ['歡迎加入', '報名在這邊', '一起動手做', '倒數到 0', 'ZERO CREW'];
const TOOLS = {
  pencil() { cyl(.09, .09, 1, O, 0, .3, 0, 6); const c = add(once('ptip', () => new T.CylinderGeometry(.012, .09, .22, 6)), once('wood', () => mat('#FFE0B5'))); c.position.y = .91; cyl(.003, .022, .06, D, 0, 1.03, 0); cyl(.095, .095, .12, G, 0, -.24, 0); },
  wrench() { const h = slab(.13, .8, .06, .07, G, -.035); h.position.y = .2; const j = tor(.15, .06, G, 0, .72, 0, Math.PI * 1.5); j.rotation.z = Math.PI * .75; tor(.075, .04, G, 0, -.24, 0); },
  hammer() { cyl(.05, .06, .95, once('wood2', () => mat('#C98A4B')), 0, .2, 0); const a = cyl(.13, .13, .42, D, 0, .72, 0); a.rotation.z = Math.PI / 2; const b = cyl(.15, .15, .1, O, .24, .72, 0); b.rotation.z = Math.PI / 2; const c = cyl(.15, .15, .1, O, -.24, .72, 0); c.rotation.z = Math.PI / 2; },
  flag(o, s) { cyl(.028, .028, 1.55, G, 0, .5, 0); ball(V(0, 1.29, 0), .05, O);
    const m = decal('flag', 600, 380, (g, w, h) => { g.fillStyle = '#24282E'; g.fillRect(0, 0, w, h); g.fillStyle = '#E8922E'; g.fillRect(0, h - 34, w, 34); g.save(); g.translate(-45, -118); g.scale(1.9, 2.1); solidZ(g, 9); g.restore(); g.fillStyle = '#fff'; g.font = '900 128px ' + ST; g.textAlign = 'left'; g.fillText('ZERO', 260, 165); g.fillText('CREW', 260, 285); });
    for (const b of [0, 1]) { const g = once('cloth' + b + s, () => { const g = new T.PlaneGeometry(.95, .6, 24, 6), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + .475; p.setXYZ(i, s * x, p.getY(i) - x * .05, Math.sin(x * 6.5) * .06 * Math.min(1, x * 3)); if ((s < 0) != !!b) u.setX(i, 1 - u.getX(i)); } if ((s < 0) != !!b) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; } g.computeVertexNormals(); return g; }); add(g, m).position.y = .95; } },
  trophy() { cyl(.17, .2, .1, D, 0, -.08, 0); cyl(.05, .1, .2, O, 0, .06, 0); add(once('cup', () => new T.LatheGeometry([[.03, .12], [.14, .16], [.24, .3], [.27, .6], [.24, .6], [.2, .34], [.001, .24]].map(p => new T.Vector2(...p)), 40)), once('gold', () => mat('#E8922E', { side: T.DoubleSide, roughness: .22, clearcoat: 1 }))); for (const s of [-1, 1]) { const h = tor(.12, .028, O, s * .27, .42, 0); h.scale.y = 1.2; } const z = layeredZ(.2); z.position.set(0, .42, .19); z.scale.z = .6; C.add(z); },
  zprint() { const z = layeredZ(.62); z.position.set(0, .55, -.16); C.add(z); slab(.62, .1, .03, .5, D, -.25).position.y = .13; },
  sign(o) { cyl(.03, .03, 1, G, 0, .2, 0); const b = inG('board', () => { slab(1.15, .52, .05, .05, D, -.025); for (const k of [0, 1]) { const f = face2(1.09, .46, k ? -.036 : .036, decal('sign' + o.sign, 1090, 460, (g, w, h) => { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(0, 0, w, h, 36); g.fill(); g.fillStyle = '#E8922E'; g.fillRect(70, h - 74, w - 140, 16); g.fillStyle = '#24282E'; const t = o.sign; let z = 210; do { g.font = `900 ${z}px ${t == 'ZERO CREW' ? ST : TC}`; z -= 8; } while (g.measureText(t).width > w - 130); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, w / 2, h / 2 - 22); })); if (k) f.rotation.y = Math.PI; } }); b.position.y = .92; C.add(b); }
};
/* 背後 */
const BACKS = {
  fins(k) { for (const s of [-1, 1]) fin(s * .72, .72, -.25, .85, s > 0 ? .35 : Math.PI - .35); },
  pack(k, o) { const g = inG('rocket_pack', () => { const p = add(se(.42, .72, .3, 2.6, 1.2), suitMat(o.suit)); cyl(.2, .27, .14, D, 0, .47, 0); badge(p.geometry.userData.se, 0, 1.2, .34, -1); for (const s of [-1, 1]) fin(s * .38, .86, -.03, .95, s > 0 ? .12 : Math.PI - .12); }); g.position.z = -.82; C.add(g); },
  jet() { for (const s of [-1, 1]) { limb(V(s * .27, .85, -.95), V(s * .27, 1.4, -.95), .22, .22, G); const n = add(once('noseO', () => half(se(.225, .26, .225, 2.1))), O); n.position.set(s * .27, 1.4, -.95); cyl(.13, .2, .2, D, s * .27, .58, -.95); tor(.222, .02, O, s * .27, .95, -.95).rotation.x = Math.PI / 2; } box(.5, .16, .2, D, 0, 1.15, -.85); },
  cape(k) { const mk = (key, m, y0, y1, out) => add(once('cape' + key + k.id, () => { const N = 36, M = 18, pos = [], uv = [], id = []; const q = k.bq; for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const t = j / M, y = y0 + (y1 - y0) * t, f = (k.neck - y) / (k.neck - .3), th = Math.PI + (i / N * 2 - 1) * (.85 + .35 * f), p = around(q, th, Math.max(y, .75)), r = Math.hypot(p.x, p.z), R = r + .05 + out + .3 * f ** 1.4 + .035 * f * Math.sin(th * 11); pos.push(p.x / r * R, y, p.z / r * R); uv.push(i / N, t); } for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; id.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(id); g.computeVertexNormals(); return g; }), m);
    mk('a', DD, k.neck, .3, 0); mk('b', OD, .42, .3, .008); for (const s of [-1, 1]) { const p = around(k.bq, Math.PI + s * .85, k.neck); ball(V(p.x * 1.08, k.neck, p.z * 1.08), .07, O); } }
};
/* 跟班 */
const BUDS = {
  rocket() { const b = add(se(.25, .4, .25, 2.3), W0), q = b.geometry.userData.se; const n = add(once('budnose', () => { const g = se(.25, .4, .25, 2.3).clone(), p = g.attributes.position, ix = g.index.array, k = []; for (let i = 0; i < ix.length; i += 3) if ([0, 1, 2].every(j => p.getY(ix[i + j]) > .2)) k.push(ix[i], ix[i + 1], ix[i + 2]); g.setIndex(k); return g; }), O); n.scale.setScalar(1.015);
    patch(q, 0, .03, .17, .14, 2.6, .012, SC, .015); flat(patch(q, 0, .03, .115, .09, 40, .03, faceMat('happy', '#FFA23A'))); for (let i = 0; i < 3; i++) { const g = inG('fin' + i, () => fin(.17, -.14, 0, .42, 0)); g.rotation.y = Math.PI / 6 + i * Math.PI * 2 / 3 + Math.PI / 6 * 2; C.add(g); } cyl(.1, .14, .08, D, 0, -.42, 0); const f = makeFlame(); f.scale.setScalar(.38); f.position.y = -.44; C.add(f); },
  zcube() { const z = layeredZ(.6); z.position.z = -.16; C.add(z); },
  sat() { const b = slab(.3, .3, .04, .28, W0, -.14); badge(se(.2, .2, .15, 9).userData.se, 0, 0, .1); for (const s of [-1, 1]) { box(.14, .03, .03, G, s * .22, 0, 0); const p = slab(.42, .26, .02, .02, D, -.01); p.position.x = s * .5; for (const x of [-.1, .04]) box(.012, .24, .035, G, s * .5 + x + .03, 0, 0); box(.42, .012, .035, G, s * .5, 0, 0); } cyl(.01, .01, .2, G, 0, .25, 0); ball(V(0, .37, 0), .035, O); }
};

/* ---------- 兩隻的尺寸 ---------- */
const defA = t => 1 - .07 * t, defC = t => 1 - .08 * t;
const SPEC = {
  a: { id: 'a', body: [.88, 1.12, .8, 2.85, 1.44, defA], y: 2.42, h: .4, top: 2.56, eye: 1.93, neck: 1.58, A: [.8, 1.42, .08], d: [.32, -.4, .17], up: [.4, .46, .22], hold: [.4, -.06, .36], r: .19 },
  c: { id: 'c', body: [.86, .66, .74, 2.5, .98, defC], head: [.98, .88, .93, 2.25, 2.08], y: 2.72, h: .46, top: 2.96, eye: 2.06, neck: 1.4, A: [.74, 1.26, .02], d: [.46, -.56, .22], up: [.6, .38, .26], hold: [.58, -.2, .42], r: .23 }
};
function kit(who) { const s = SPEC[who], bg = se(...s.body), hg = s.head ? se(...s.head) : bg, q = hg.userData.se, r = rho(q, s.y); return { ...s, bg, hg, q, bq: bg.userData.se, a: q.rx * r, b: q.rz * r }; }

export const DEFAULTS = {
  a: { face: 'normal', pose: 'stand', light: 'orange', grade: 1, suit: 'warm', head: '', rh: '', lh: '', back: 'fins', buddy: '', card: true, tag: true, apron: false, patch: 'orange', skill: false, match: false, help: false, no: 'ZZ-00', sign: SIGNS[0] },
  c: { face: 'normal', pose: 'stand', light: 'orange', grade: 3, suit: 'warm', head: '', rh: '', lh: '', back: 'pack', buddy: '', card: true, tag: true, apron: false, patch: 'green', skill: true, match: true, help: true, no: 'ZZ-01', sign: SIGNS[0] }
};

/* ---------- 組一隻 ---------- */
export function makeChar(who, o) {
  const k = kit(who), W = suitMat(o.suit), L = light(o.light), isA = who == 'a', out = { who, spec: k };
  const root = new T.Group(); root.name = isA ? 'XiaoLing' : 'AZ';
  const faces = {};
  const glow = (cx, cy, w, h, n, off) => { flat(ring(k.q, cx, cy, w, h, n, .024, L.core, off)); L.halo.forEach(([s, m]) => flat(ring(k.q, cx, cy, w, h, n, .024 * s, m, off))); };
  const band = (p, d, r, on) => { const mk = (t, m) => { const x = tor(r, t, m); x.position.copy(p); x.quaternion.setFromUnitVectors(V(0, 0, 1), d.clone().normalize()); return x; }; if (!on) return mk(.022, OFF); flat(mk(.03, L.core)); L.halo.slice(0, 2).forEach(([s, m]) => flat(mk(.03 * s, m))); };
  const body = out.body = inG('body', () => {
    add(k.bg, W);
    if (isA) {
      const cap = add(once('gcap', () => { const g = k.bg.clone(), p = g.attributes.position, ix = k.bg.index.array, a = []; for (let i = 0; i < ix.length; i += 3) if ([0, 1, 2].every(j => p.getY(ix[i + j]) > 2.44)) a.push(ix[i], ix[i + 1], ix[i + 2]); g.setIndex(a); return g; }), O); cap.scale.set(1.012, 1.004, 1.012);
      patch(k.q, 0, 1.93, .6, .43, 2.7, .02, SC, .05); ring(k.q, 0, 1.93, .64, .468, 2.7, .045, W); glow(0, 1.93, .598, .428, 2.7, .028);
    } else {
      add(k.hg, W); patch(k.q, 0, 2.06, .72, .55, 2.5, .02, SC, .06); ring(k.q, 0, 2.06, .768, .598, 2.5, .088, D); glow(0, 2.06, .705, .535, 2.5, .05);
      const c = tor(.62, .1, D, 0, 1.42, 0); c.rotation.x = Math.PI / 2; c.scale.set(1, .92, 1);
    }
    // 表情：同一塊貼片換材質；眨眼另外用一格
    const mkFace = n => { const R = FACES[n], c = R[0].length / 8, r = R.length / 6; return flat(isA ? patch(k.q, 0, 1.92, .36 * c, .24 * r, 40, .075, faceMat(n, L.px)) : patch(k.q, 0, 2.05, .43 * c, .29 * r, 40, .09, faceMat(n, L.px))); };
    const home = C; out.setFace = n => { for (const f in faces) faces[f].visible = f == n; if (!faces[n]) { const s = C; C = home; faces[n] = mkFace(n); faces[n].name = 'face_' + n; C = s; } out.face = n; }; out.setFace(o.face);
    // 背後的字
    if (o.back != 'pack' && o.back != 'cape' && o.back != 'jet') { const dark = o.suit == 'ink'; flat(patch(k.bq, 0, isA ? 1.2 : .98, .5, .3, 40, .012, decal('back' + o.no + dark, 1000, 600, g => { g.textAlign = 'center'; g.fillStyle = dark ? '#fff' : '#24282E'; g.font = '900 330px ' + ST; g.fillText(o.no, 500, 340); g.fillStyle = dark ? '#E8922E' : '#A85A12'; g.font = '700 74px "Space Grotesk",sans-serif'; g.fillText('Sketch in XY. Make it in Z.', 500, 470); }), 0, -1)); }
    if (o.apron) { const y = isA ? .98 : .9; patch(k.bq, 0, y, .56, isA ? .5 : .42, 7, .016, once('apron', () => mat('#3A4049', { roughness: .85, clearcoat: 0 }))); ring(k.bq, 0, y, .56, isA ? .5 : .42, 7, .011, O, .018); patch(k.bq, 0, y - .2, .3, .14, 6, .03, D); ring(k.bq, 0, y - .2, .3, .14, 6, .008, G, .032);
      tube('waist' + who, () => Array.from({ length: 48 }, (_, i) => around(k.bq, i / 48 * Math.PI * 2, y - .02)), .022, D, true); }
    if (o.card) { const [yF, yS, yB] = isA ? [1.27, 1.52, 1.62] : [1.21, 1.42, 1.45]; tube('strap' + who, () => Array.from({ length: 72 }, (_, i) => { const th = -Math.PI + 2 * Math.PI * i / 72, a = Math.abs(th); return around(k.bq, th, a < 1.25 ? yF + (yS - yF) * a / 1.25 : yS + (yB - yS) * (a - 1.25) / (Math.PI - 1.25)); }), .02, D, true); let z = 0; for (let y = yF - .62; y <= yF - .06; y += .07) z = Math.max(z, around(k.bq, 0, y).z); const c = card(who, o); c.position.set(0, yF - .32, z + (o.apron ? .055 : .03)); C.add(c); }
    if (o.tag) { const t = tag(o); t.position.copy(around(k.bq, isA ? -.62 : -.66, isA ? .93 : .84)).add(V(-.01, -.1, .03)); t.rotation.y = -.5; C.add(t); }
    [['skill', .34, 1.12], ['match', .52, 1.1], ['help', .44, .95]].forEach(([m, x, y]) => { if (!o[m]) return; const g = medal(m); g.position.copy(hit(k.bq, x, y)); g.position.z += .035; g.position.x += .012; g.scale.setScalar(.88); g.rotation.y = Math.asin(x / .86); C.add(g); });
    if (o.head) { const h = inG('hat_' + o.head, () => HATS[o.head](k)); h.position.y = k.y; if (o.head == 'helmet' || o.head == 'cap') h.rotation.x = -.07; C.add(h); }
    if (o.back) C.add(inG('back_' + o.back, () => BACKS[o.back](k, o)));
    // 手臂：群組原點在肩膀，轉群組就能擺姿勢
    for (const s of [1, -1]) {
      const d = V(s * k.d[0], k.d[1], k.d[2]), nm = s > 0 ? 'L' : 'R', tool = s > 0 ? o.lh : o.rh;
      const g = inG('arm_' + nm, () => {
        if (isA) limb(V(0, 0, 0), d.clone().multiplyScalar(.78), .15, .14, W); else [0, .31, .62].forEach((t, i) => ball(d.clone().multiplyScalar(t), .25 - .012 * i, W));
        if (s > 0) (isA ? [.3, .46, .62] : [.28, .52, .76]).forEach((t, i) => band(d.clone().multiplyScalar(t), d, isA ? .15 : [.225, .22, .203][i], i >= 3 - o.grade));
        else if (o.patch) { const a = armPatch(o), n = d.clone().normalize(), r = isA ? .15 : .25; a.position.copy(d).multiplyScalar(isA ? .4 : .36).add(V(-r * .42, 0, r * 1.12)); a.scale.setScalar(isA ? .78 : .95); a.rotation.set(0, -.35, Math.atan2(n.y, n.x) + Math.PI); C.add(a); }
        ball(d, k.r, D, [.92, 1.08, 1]); ball(d.clone().add(V(-s * k.r * .55, k.r * .3, k.r * .62)), k.r * .42, D, [.9, 1.25, .9]);
        if (tool) { const t = inG('tool_' + nm, () => TOOLS[tool](o, s)); t.position.copy(d); t.scale.setScalar(isA ? .85 : 1); C.add(t); out['tool' + nm] = t; }
      });
      g.position.set(s * k.A[0], k.A[1], k.A[2]); C.add(g); out['arm' + nm] = g; g.userData = { s, d: d.normalize() };
    }
  });
  root.add(body);
  for (const s of [1, -1]) {
    const nm = s > 0 ? 'L' : 'R', hy = .5;
    const g = inG('leg_' + nm, () => { if (isA) limb(V(0, 0, 0), V(0, -.25, 0), .23, .23, W); else ball(V(0, -.08, 0), .33, W, [1, .75, 1]);
      const [r, h, len] = isA ? [.3, .2, 1.22] : [.36, .21, 1.2]; const b = add(once('boot' + who, () => { const g = se(r, h, r * len, 2.7, h).clone(), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < .05) p.setY(i, .05); g.computeVertexNormals(); return g; }), D); b.position.set(s * .02, -hy, r * .22);
      const e = cyl(r * .97, r * .97, .07, O, s * .02, .045 - hy, r * .22); e.scale.z = len; });
    g.position.set(s * (isA ? .36 : .38), hy, 0); root.add(g); out['leg' + nm] = g;
  }
  const f = out.flame = makeFlame(); f.position.set(0, .22, -.12); f.visible = false; root.add(f);
  if (o.buddy) { const b = out.buddy = inG('buddy_' + o.buddy, BUDS[o.buddy]); root.add(b); b.position.set(isA ? 1.35 : 1.5, 2.3, .1); }
  out.root = root; return out;
}
/* 姿勢 → 手臂方向 */
const q1 = new T.Quaternion(), q2 = new T.Quaternion(), v1 = V(0, 0, 0);
export function armTarget(ch, o, side, kind) {
  const g = ch['arm' + side], s = g.userData.s, k = ch.spec, tool = side == 'L' ? o.lh : o.rh;
  const p = kind == 'up' ? k.up : kind == 'point' ? [.3, .06, .8] : tool ? k.hold : k.d;
  return q1.setFromUnitVectors(g.userData.d, v1.set(s * p[0], p[1], p[2]).normalize()).clone();
}
export function holdTool(ch) { for (const n of ['L', 'R']) { const t = ch['tool' + n]; if (t) t.quaternion.copy(ch['arm' + n].quaternion).invert().multiply(q2.setFromEuler(new T.Euler(.12, 0, (n == 'L' ? -1 : 1) * .16))); } }
export const poseKinds = p => ({ L: p == 'cheer' ? 'up' : 'rest', R: p == 'wave' || p == 'cheer' ? 'up' : p == 'point' ? 'point' : 'rest' });
/* 單件配件（縮圖用） */
export function itemOnly(kind, key) { const k = kit('a'), o = { ...DEFAULTS.a, grade: 3 }; return inG('item', () => { if (kind == 'head') HATS[key](k); else if (kind == 'rh' || kind == 'lh') TOOLS[key](o, 1); else if (kind == 'back') BACKS[key](key == 'cape' ? k : kit('c'), o); else BUDS[key](); }); }
export const mats = { D, G, O, W: W0, PW };
export { add, inG, badge, se, fin, box, cyl, tor };
