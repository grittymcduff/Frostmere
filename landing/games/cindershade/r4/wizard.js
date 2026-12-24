// Rebulock. A sculpted model (rebulock.js) posed by code, with a cloak that is a real cloth simulation.
import { THREE, G, U, GLSL, emit, use, clamp, lerp, damp, rr, R, smooth, noise, fbm, ridged, worley } from './core.js';
import { hAt } from './world.js';
import { P } from './fx.js';
import { MODEL, DATA } from './rebulock.js';

const TWO = import.meta.url.includes('p=2') ? 1 : 0, EM = TWO ? { uEa: U.uFa, uEb: U.uFb, uEm: U.uFm } : U; // a second copy of this file is the other player
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), dis = { value: 0 }, lag = { value: V() }, stride = { value: 0 }, power = { value: 0 };
export const tDet = { value: null };

// ---------- Close-up surface detail: wool, leather, iron, ashen skin ----------
export function detail() {
  if (tDet.value) return;
  const S = 256, d = new Uint8Array(S * S * 4 * 4), f = (u, v, p, o) => fbm(u * p, v * p, o, p) + .5;
  const L = [
    (u, v) => { const n = 32, x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), over = (i + j) % 2, a = Math.sin((x - i) * Math.PI), b = Math.sin((y - j) * Math.PI), fz = f(u, v, 24, 4); return [(over ? a * .75 + b * .25 : b * .75 + a * .25) * (.7 + fz * .5) + (f(u, v, 6, 4) - .5) * .5, .9]; },
    (u, v) => { const w = worley(u * 26 + f(u, v, 8, 3) * .8, v * 26, 26), c = smooth(0, .16, w[1] - w[0]), cr = smooth(.0, .05, Math.abs(fbm(u * 5, v * 5, 4, 5))); return [c * .55 + f(u, v, 9, 5) * .5 + cr * .3, .45 + (1 - c) * .3]; },
    (u, v) => { const n = f(u, v, 6, 6), s = Math.pow(clamp(ridged(u * 3, v * 40, 3, 0)), 6) * .3, p = smooth(.62, .8, f(u, v, 16, 4)); return [n * .5 - s - p * .5 + .5, .32 + p * .4 + n * .25]; },
    (u, v) => { const w = worley(u * 11 + f(u, v, 5, 3) * 1.4, v * 11 + f(v, u, 5, 3) * 1.4, 11), c = smooth(0, .07, w[1] - w[0]), q = worley(u * 40, v * 40, 40); return [c * .6 + q[0] * .3 + f(u, v, 12, 4) * .3, .7]; }];
  L.forEach((fn, l) => { const h = new Float32Array(S * S), r = new Float32Array(S * S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const q = fn(x / S, y / S); h[y * S + x] = q[0]; r[y * S + x] = q[1]; } for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, w = S - 1, k = (l * S * S + i) * 4; d[k] = clamp((h[y * S + (x - 1 & w)] - h[y * S + (x + 1 & w)]) * 1.1 + .5) * 255; d[k + 1] = clamp((h[(y - 1 & w) * S + x] - h[(y + 1 & w) * S + x]) * 1.1 + .5) * 255; d[k + 2] = clamp(h[i]) * 255; d[k + 3] = clamp(r[i]) * 255; } });
  const t = new THREE.DataArrayTexture(d, S, S, 4); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; tDet.value = t;
}
function runes() { // embroidery for the long panels: a column of invented letters
  const c = document.createElement('canvas'); c.width = 128; c.height = 1024; const x = c.getContext('2d'); let s = 71; const r = () => (s = s * 16807 % 2147483647) / 2147483647; x.fillStyle = '#000'; x.fillRect(0, 0, 128, 1024); x.strokeStyle = '#fff'; x.lineCap = 'round'; x.lineJoin = 'round';
  for (let i = 0; i < 11; i++) { const y = 74 + i * 82, P = [[40, y - 26], [64, y - 30], [88, y - 26], [40, y], [64, y], [88, y], [40, y + 26], [64, y + 30], [88, y + 26]]; x.lineWidth = 5; x.beginPath(); x.moveTo(64, y - 30); x.lineTo(64, y + 30); x.stroke(); for (let k = 0; k < 3; k++) { let a = r() * 9 | 0, b = r() * 9 | 0; if (a === b) b = (b + 4) % 9; x.beginPath(); x.moveTo(...P[a]); if (r() < .4) x.quadraticCurveTo(...P[r() * 9 | 0], ...P[b]); else x.lineTo(...P[b]); x.stroke(); } if (r() < .5) { x.beginPath(); x.arc(64, y + (r() < .5 ? -14 : 14), 9, 0, 7); x.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 4; return { value: t };
}

// ---------- One material for the whole figure; aX = sway, shading, edge wear, surface type ----------
let tRune; const tw = { value: V() }, hd = { value: V() };
const BEND = `uniform vec3 uTw,uHd;vec3 rt(vec3 p,vec3 a){float c=cos(a.z),s=sin(a.z);p.xy=vec2(p.x*c-p.y*s,p.x*s+p.y*c);c=cos(a.x);s=sin(a.x);p.yz=vec2(p.y*c-p.z*s,p.y*s+p.z*c);c=cos(a.y);s=sin(a.y);p.xz=vec2(p.x*c+p.z*s,-p.x*s+p.z*c);return p;}
vec3 bendP(vec3 p,float y){p=rt(p-vec3(0.,1.56,0.),uHd*smoothstep(1.50,1.66,y))+vec3(0.,1.56,0.);return rt(p-vec3(0.,1.,0.),uTw*smoothstep(.92,1.38,y))+vec3(0.,1.,0.);}
vec3 bendN(vec3 n,float y){return rt(rt(n,uHd*smoothstep(1.50,1.66,y)),uTw*smoothstep(.92,1.38,y));}`;
const COMMON = `attribute vec4 aX;varying vec3 vO,vNO;varying vec2 vC;varying vec4 vX;uniform float uT,uSt;uniform vec3 uLag;uniform sampler2D tNoise;`;
const SK = { // how each moving piece bends
  sleeve: ['uniform mat4 uB[2];uniform vec3 uCf;', 'float w=smoothstep(.235,.365,position.z);mat4 M=uB[0]*(1.-w)+uB[1]*w;'], cape: ['uniform mat4 uB[2];', 'float w=smoothstep(.10,.33,abs(position.x))*smoothstep(1.535,1.40,position.y);mat4 M=mat4(1.)*(1.-w)+uB[position.x>0.?0:1]*w;'],
  hand: ['uniform mat4 uB[16];attribute vec3 aF;', 'mat4 M=uB[int(aF.x+.5)]*(1.-aF.z)+uB[int(aF.y+.5)]*aF.z;']
};
const SWAY = `{float k=aX.x*1.2;transformed.xz+=uLag.xz*k;transformed.y+=length(uLag.xz)*k*.2;float a=atan(position.x,position.z);transformed.xz+=normalize(position.xz+.001)*k*(.018*sin(a*3.+uT*1.9)+.05*uSt*sin(uT*9.+a*2.));}`;
function vert(s, kind) {
  const k = SK[kind], bd = kind === 'body' || kind === 'cape'; if (bd) { s.uniforms.uTw = tw; s.uniforms.uHd = hd; } s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + COMMON + (bd ? BEND : '') + (k ? k[0] : '')).replace('#include <begin_vertex>', `vec3 transformed=position;${k && kind !== 'cape' ? '' : SWAY}${kind === 'sleeve' ? 'float cw=clamp((position.z-.36)/.26,0.,1.);transformed+=uCf*cw*sqrt(cw);' : ''}${k ? k[1] + 'transformed=(M*vec4(transformed,1.)).xyz;' : ''}${bd ? 'transformed=bendP(transformed,position.y);' : ''}\n#ifndef DEPTH_ONLY\nvC=uv;vX=aX;vO=position;vNO=normal;\n#endif\n`);
  if (k || bd) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', `vec3 objectNormal=normal;{${k ? k[1] + 'objectNormal=normalize(mat3(M)*normal);' : ''}${bd ? 'objectNormal=bendN(objectNormal,position.y);' : ''}}`);
}
function material(kind, o = {}) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, envMapIntensity: 1.5 }); m.uB = o.uB;
  m.onBeforeCompile = s => {
    use(s, ['tNoise', 'uT', 'uAmb', 'uSunC', 'uSunD']); Object.assign(s.uniforms, { uDis: dis, uLag: lag, uSt: stride, uPw: power, tDet, tRune }); if (o.uB) s.uniforms.uB = o.uB; if (o.uCf) s.uniforms.uCf = o.uCf; vert(s, kind);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vO,vNO;varying vec2 vC;varying vec4 vX;uniform highp sampler2DArray tDet;uniform sampler2D tNoise,tRune;uniform float uDis,uPw,uT;uniform vec3 uAmb,uSunC,uSunD;float gF,gR,gM,gA,gK;vec3 gNo,gGl;
vec4 D3(vec3 p,vec3 w,float l,out vec3 g){vec4 a=texture(tDet,vec3(p.zy,l)),b=texture(tDet,vec3(p.xz,l)),c=texture(tDet,vec3(p.xy,l));vec2 x=a.xy-.5,y=b.xy-.5,z=c.xy-.5;g=vec3(0.,x.y,x.x)*w.x+vec3(y.x,0.,y.y)*w.y+vec3(z.x,z.y,0.)*w.z;return a*w.x+b*w.y+c*w.z;}`)
      .replace('#include <map_fragment>', `{float mt=floor(vX.w*255./32.+.5);gA=mix(.16,1.,pow(clamp(vX.y,0.,1.),.75));gK=vX.z;gGl=vec3(0.);gM=0.;gF=3.;vec3 n=normalize(vNO+vec3(1e-5)),w=pow(abs(n)+1e-4,vec3(6.));w/=w.x+w.y+w.z;vec3 g,c;vec4 d;
 float big=texture(tNoise,vO.xy*1.3+vO.z*.9).r,mid=texture(tNoise,vO.zy*4.1+vO.x*2.7).g;
 if(mt<.5||mt>5.5){ // wool
${kind === 'cloak' ? 'vec2 q=vC*vec2(34.,26.);d=texture(tDet,vec3(q,0.));g=vec3(0.);vec2 e=(d.xy-.5);g=normalize(cross(n,vec3(0.,1.,.01)))*e.x+vec3(0.,1.,0.)*e.y;big=texture(tNoise,vC*vec2(1.6,1.1)).r;mid=texture(tNoise,vC*vec2(5.,4.)).g;' : 'd=D3(vO*17.,w,0.,g);'}
  c=mix(vec3(.0125,.0115,.0135),vec3(.040,.033,.031),smoothstep(.25,.75,big*.6+mid*.5));c*=.72+.5*d.z;c+=vec3(.030,.025,.022)*smoothstep(.62,.95,gK)*(.4+mid);gR=.94;
  ${o.tatter ? `float v=vC.y;if(v>.001${kind === 'body' ? '&&vX.x>.0005' : ''}){float a=texture(tNoise,vec2(vC.x*${(o.rep || 2).toFixed(1)},v*.22+.1)).g,b=texture(tNoise,vC*vec2(${((o.rep || 2) * 1.7).toFixed(1)},1.3)).a;gF=(1.-v)*${(o.solid || 4).toFixed(1)}+a*1.5-.72-0.*b;c=mix(c,vec3(.055,.038,.024)*(.5+mid),smoothstep(.55,1.05,v+mid*.3-.1)*${o.dirt ?? .6});c*=mix(1.,.25,smoothstep(.55,.12,gF));}` : ''}
  if(mt>5.5){float ex=abs(vC.x*2.-1.),tr=smoothstep(.80,.83,ex)*smoothstep(.95,.93,ex);c=vec3(.050,.008,.007)*(.6+big)*(.7+.5*d.z);c=mix(c,vec3(.17,.10,.035)*(.5+d.z),tr);float ru=texture(tRune,vec2(vC.x,vC.y*1.08-.02)).r*step(vC.y,.94);c=mix(c,vec3(.2,.07,.02),ru);float fl=texture(tNoise,vec2(vC.x*.3,vC.y*2.-uT*.09)).r;gGl+=vec3(4.2,.55,.045)*ru*(smoothstep(.38,.7,fl)*.75+.10+uPw*1.5);gF=min((1.-vC.y)*9.+texture(tNoise,vec2(vC.x*1.3,.3)).g*1.2-.45,gF+3.);}
  g*=1.05;
 }else if(mt<1.5){d=D3(vO*9.,w,1.,g);c=mix(vec3(.030,.017,.010),vec3(.085,.046,.024),big*.7+d.z*.4);c=mix(c,vec3(.16,.10,.06),smoothstep(.60,.95,gK)*.55);gR=clamp(d.w+.08-smoothstep(.6,.95,gK)*.12,.3,1.);g*=1.3;}
 else if(mt<2.5){d=D3(vO*7.,w,2.,g);float ed=smoothstep(.58,.92,gK),so=1.-smoothstep(.2,.7,vX.y);c=mix(vec3(.20,.185,.17),vec3(.12,.085,.06),smoothstep(.35,.75,mid));c=mix(c,vec3(.62,.56,.48),ed*.85);c*=1.-so*.6;gM=mix(.95,.55,smoothstep(.5,.8,mid)*(1.-ed));gR=clamp(d.w+.10-ed*.22+so*.2,.2,.9);g*=.9;}
 else if(mt<3.5){d=D3(vO*11.,w,3.,g);float cv=smoothstep(.42,.12,gK),pl=smoothstep(.55,.9,gK);c=mix(vec3(.060,.052,.050),vec3(.155,.135,.122),big*.45+pl*.6);c*=.6+.6*d.z;float vn=smoothstep(.30,.08,d.z)*smoothstep(.35,.7,mid+uPw*.25);gGl+=vec3(5.,.62,.045)*(vn*(${kind === 'hand' ? '.18+uPw*1.7' : '.06+uPw*.7'})+cv*${kind === 'hand' ? '(.05+uPw*.55)' : '(uPw*.05)'})*(.8+.2*sin(uT*6.+vO.y*20.));${kind === 'hand' ? 'float tp=smoothstep(.135,.215,vO.z);c*=1.-.75*tp;gGl+=vec3(5.,.75,.06)*tp*tp*(.5+uPw*1.5);' : ''}gR=.72;g*=1.2;}
 else if(mt<4.5){d=vec4(.5);g=vec3(0.);c=vec3(.08,.01,.0);gR=.12;float fr=pow(abs(dot(normal0(),normalize(vViewPosition))),1.5);gGl+=mix(vec3(1.3,.09,.01),vec3(6.5,1.35,.14),fr)*(.75+.25*sin(uT*2.3)+uPw*1.2);}
 else{d=D3(vO*6.,w,1.,g);c=vec3(.22,.17,.105)*(.5+.6*mid);gR=.9;}
 gF-=uDis*(3.6+mid*2.2);if(gF<0.)discard;gNo=normalize(n+g+vec3(1e-5));diffuseColor.rgb=c*mix(1.,gA,.55);}`)
      .replace('void main() {', 'vec3 normal0(){return normalize(vNormal);}\nvoid main() {')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gM;')
      .replace('#include <normal_fragment_maps>', `{vec3 dl=gNo-normalize(vNO+vec3(1e-5));normal=normalize(vec3(1e-5)+normal+${kind === 'cloak' ? '(viewMatrix*vec4(dl,0.)).xyz' : 'normalize(vNormal)*0.+mat3(viewMatrix)*uTurn*dl'}*faceDirection);}`)
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse*=gA;reflectedLight.indirectSpecular*=gA*gA;float gD=${kind === 'body' ? 'mix(.35,1.,smoothstep(1.52,1.60,vO.y))' : '.35'};float gI=${kind === 'body' ? 'mix(1.,smoothstep(.08,.55,vX.y),smoothstep(1.56,1.62,vO.y))' : '1.'};reflectedLight.directDiffuse*=mix(1.,gA,gD)*gI;reflectedLight.directSpecular*=gA*gI;`)
      .replace('#include <emissivemap_fragment>', `{float r=pow(clamp(1.-abs(dot(normal,normalize(vViewPosition))),0.,1.),3.);totalEmissiveRadiance+=(uAmb*.045+uSunC*.010)*r*gA;totalEmissiveRadiance+=em(gGl);float e=smoothstep(.12,.0,gF),fl=texture(tNoise,vC*3.+uT*.07).r;totalEmissiveRadiance+=em(vec3(3.4,.5,.045))*e*smoothstep(.38-.2*uPw-uDis,.75,fl)*(.45+uPw+uDis*2.);}`).replace('uniform highp sampler2DArray tDet;', 'uniform highp sampler2DArray tDet;uniform mat3 uTurn;' + GLSL.em); s.uniforms.uEa = EM.uEa; s.uniforms.uEb = EM.uEb; s.uniforms.uEm = EM.uEm;
    s.uniforms.uTurn = turn;
  }; m.customProgramCacheKey = () => kind + JSON.stringify([o.tatter, o.rep, o.solid, o.dirt]);
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); d.onBeforeCompile = s => { use(s, ['tNoise', 'uT']); s.uniforms.uLag = lag; s.uniforms.uSt = stride; if (o.uB) s.uniforms.uB = o.uB; if (o.uCf) s.uniforms.uCf = o.uCf; vert(s, kind); s.vertexShader = '#define DEPTH_ONLY\n' + s.vertexShader; }; d.customProgramCacheKey = () => 'd' + kind; m.shadow = d; return m;
}
const turn = { value: new THREE.Matrix3() };

// ---------- Unpack the model ----------
export function geometry(raw, k, mirror, from = MODEL) {
  const m = from[k], n = m.n, g = new THREE.BufferGeometry(), q = new Uint16Array(raw, m.o[0], n * 4), nn = new Int8Array(raw, m.o[1], n * 4), p = new Float32Array(n * 3), no = new Float32Array(n * 3), sx = mirror ? -1 : 1; for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { p[i * 3 + c] = (q[i * 4 + c] / 65535 * m.sz + m.lo[c]) * (c ? 1 : sx); no[i * 3 + c] = nn[i * 4 + c] / 127 * (c ? 1 : sx); }
  const ix = (m.w === 2 ? new Uint16Array(raw, m.o[4], m.i) : new Uint32Array(raw, m.o[4], m.i)).slice(); if (mirror) for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(no, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(raw, m.o[2], n * 2), 2, true)); g.setAttribute('aX', new THREE.BufferAttribute(new Uint8Array(raw, m.o[3], n * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(ix, 1)); return g;
}
const dV = V(), dA = V(), dB = V();
function fingers(g, J) { // tie every point of the hand to the finger bone it belongs to
  const p = g.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) {
    dV.fromBufferAttribute(p, i); let best = 1e9, F = 0, S = 0, st = null; J.forEach((j, f) => { let s0 = 0; const dir = dA.copy(j[1]).sub(j[0]), before = dB.copy(dV).sub(j[0]).dot(dir) < 0; for (let k = 0; k < 3; k++) { const l = j[k].distanceTo(j[k + 1]), t = clamp(dB.copy(dV).sub(j[k]).dot(dA.copy(j[k + 1]).sub(j[k])) / (l * l), 0, 1), d = dB.copy(j[k]).lerp(j[k + 1], t).distanceTo(dV); if (d < best) { best = d; F = f; S = before && k === 0 ? dB.copy(dV).sub(j[0]).dot(dA.copy(j[1]).sub(j[0]).normalize()) : s0 + t * l; } s0 += l; } });
    const j = J[F], L = [0, j[0].distanceTo(j[1]), j[0].distanceTo(j[1]) + j[1].distanceTo(j[2])], id = k => k < 0 ? 0 : 1 + F * 3 + k; if (best > .034 || dV.z < -.005) { a.set([0, 0, 0], i * 3); continue; } let k = -1; for (let q = 0; q < 3; q++) if (S > L[q] - .010) k = q; const w = k < 0 ? 0 : smooth(L[k] - .010, L[k] + .010, S); a.set([id(k - 1), id(k), w], i * 3);
  } g.setAttribute('aF', new THREE.BufferAttribute(a, 3));
}

const NU = 25, NV = 19, N = NU * NV, X = new Float32Array(N * 3), O = new Float32Array(N * 3), rest = [], RU = 77, RV = 55; let cgeo;
export const wiz = { root: new THREE.Group(), hands: [V(), V()], pose: 'idle', poseT: 0, side: 0, yaw: Math.PI, ghost: 0, lean: new THREE.Vector2() };
let embM, eyeM = [], crown = [], arms = [], boots = [], legs = [], step = 0, eyes, figure = [], capeB, grab = [];
export function initWizard(scene) {
  detail(); tRune = runes(); const bin = atob(DATA), raw = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) raw[i] = bin.charCodeAt(i); const b = raw.buffer, g = wiz.root; scene.add(g);
  const add = (geo, mat, to = g) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; if (mat.shadow) m.customDepthMaterial = mat.shadow; to.add(m); figure.push(m); return m; }, mats = n => ({ value: Array.from({ length: n }, () => new THREE.Matrix4()) });
  add(geometry(b, 'body'), material('body', { tatter: 1, rep: 3, solid: 6, dirt: .75 })); capeB = mats(2); add(geometry(b, 'cape'), material('cape', { tatter: 1, rep: 3, solid: 4.6, dirt: .2, uB: capeB }));
  eyes = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.0074, 10, 8), eyes); e.scale.set(1.25, .62, .55); e.position.set(s * .0275, 1.7115, .1395); e.rotation.z = s * .16; g.add(e); figure.push(e); eyeM.push([e, e.position.clone()]); }
  const legM = new THREE.MeshStandardMaterial({ color: 0x0c0a0b, roughness: .95 });
  for (const s of [1, -1]) {
    const cf = { value: V() }, mi = s < 0, sB = mats(2), hB = mats(16), J = MODEL.joints.map(j => j.map(p => V(p[0] * s, p[1], p[2]))), hg = geometry(b, 'hand', mi); fingers(hg, J);
    const sl = add(geometry(b, 'sleeve', mi), material('sleeve', { tatter: 1, rep: 2, solid: 4, dirt: .35, uB: sB, uCf: cf })), h = add(hg, material('hand', { uB: hB })), br = add(geometry(b, 'bracer', mi), material('rigid')), pa = add(geometry(b, 'pauldron', mi), material('rigid')), bt = add(geometry(b, 'boot', mi), material('rigid')); bt.position.set(s * .1, 0, .03); boots.push(bt); const lg = add(new THREE.CylinderGeometry(.085, .062, 1, 12, 1, true), legM); legs.push(lg);
    arms.push({ s, sl, h, br, pa, sB: sB.value, hB: hB.value, J, cf: cf.value, cv: V(), t: V(s * .33, .9, .16), v: V(), po: V(s * .6, -.7, -.5), pv: V(), roll: 0, rv: 0, fl: 0, e: V(s * .3, 1.2, 0), wq: new THREE.Quaternion(), wrist: 0, curl: .3, spread: 0 });
  }
  const emb = embM = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, .9, .09), fog: false }); for (let i = 0; i < 9; i++) { const c = new THREE.Mesh(new THREE.OctahedronGeometry(.016 + (i % 3) * .005), emb); c.scale.set(.6, 2.6, .6); c.visible = false; g.add(c); crown.push(c); } // earned: a crown of embers
  const gp = new Float32Array(RU * RV * 3), uv = new Float32Array(RU * RV * 2), ax = new Uint8Array(RU * RV * 4), ix = []; for (let j = 0; j < RV; j++) for (let i = 0; i < RU; i++) { const k = j * RU + i; uv[k * 2] = i / (RU - 1); uv[k * 2 + 1] = j / (RV - 1); ax.set([0, 255 - 70 * (1 - j / RV), 128, 0], k * 4); if (i < RU - 1 && j < RV - 1) ix.push(k, k + RU, k + 1, k + 1, k + RU, k + RU + 1); }
  cgeo = new THREE.BufferGeometry(); cgeo.setAttribute('position', new THREE.BufferAttribute(gp, 3).setUsage(THREE.DynamicDrawUsage)); cgeo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(RU * RV * 3), 3).setUsage(THREE.DynamicDrawUsage)); cgeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); cgeo.setAttribute('aX', new THREE.BufferAttribute(ax, 4, true)); cgeo.setIndex(ix); const cl = add(cgeo, material('cloak', { tatter: 1, rep: 2, solid: 4, dirt: .7 }), scene); figure.pop(); cl.customDepthMaterial = undefined;
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const t = j / (NV - 1), a = (i / (NU - 1) - .5) * 4.1, rx = lerp(.265, .72, Math.pow(t, .85)), rz = lerp(.185, .74, Math.pow(t, .85)); rest.push([Math.sin(a) * rx, 1.535 - t * 1.47 - Math.abs(Math.sin(a)) * .05 * (1 - t), -Math.cos(a) * rz - .015]); }
}

// ---------- The cloak ----------
const pin = V(), v = V(), im = new THREE.Matrix4(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4();
export function resetCloth() { wiz.root.updateMatrixWorld(); for (let k = 0; k < N; k++) { v.set(...rest[k]).applyMatrix4(wiz.root.matrixWorld); X.set([v.x, v.y, v.z], k * 3); O.set([v.x, v.y, v.z], k * 3); } }
const pairs = []; { const d = (a, b) => pairs.push([a, b, 0]); for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const k = j * NU + i; if (i < NU - 1) d(k, k + 1); if (j < NV - 1) d(k, k + NU); if (i < NU - 1 && j < NV - 1) { d(k, k + NU + 1); d(k + 1, k + NU); } if (j < NV - 2) d(k, k + 2 * NU); } }
function rt(p, a, w) { let c = Math.cos(a.z * w), s = Math.sin(a.z * w), x = p.x * c - p.y * s, y = p.x * s + p.y * c, z = p.z; c = Math.cos(a.x * w); s = Math.sin(a.x * w); const y2 = y * c - z * s; z = y * s + z * c; c = Math.cos(a.y * w); s = Math.sin(a.y * w); return p.set(x * c + z * s, y2, -x * s + z * c); }
function bend(p, y = p.y) { p.y -= 1.56; rt(p, hd.value, smooth(1.5, 1.66, y)); p.y += .56; rt(p, tw.value, smooth(.92, 1.38, y)); p.y += 1; return p; } // the same turn the shader makes
let acc = 0; const T3 = new Float32Array(NV * RU * 3);
function simCloth(dt, vel) {
  if (!pairs[0][2]) for (const p of pairs) { const a = rest[p[0]], b = rest[p[1]]; p[2] = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
  const M = wiz.root.matrixWorld; if (Math.hypot(X[0] - M.elements[12], X[2] - M.elements[14]) > 4) resetCloth(); im.copy(M).invert(); acc = Math.min(acc + dt, .05); const h = 1 / 60;
  while (acc >= h) {
    acc -= h; const T = G.time, gust = 1.1 + .9 * Math.sin(T * .8) + .7 * Math.sin(T * 2.3), up = power.value * 5;
    for (let k = NU; k < N; k++) { const o = k * 3, n = Math.sin(T * 3.1 + X[o] * 3 + X[o + 1] * 4) * .9; const ax = 1.7 * gust + n - vel.x * .55, ay = -10 + up + n * .5, az = .9 * gust + n * .7 - vel.z * .55; for (let c = 0; c < 3; c++) { const x = X[o + c], q = (x - O[o + c]) * .972; O[o + c] = x; X[o + c] = x + clamp(q, -.4, .4) + (c === 0 ? ax : c === 1 ? ay : az) * h * h; } }
    for (let i = 0; i < NU; i++) { bend(pin.set(...rest[i]), 1.42).applyMatrix4(M); X[i * 3] = O[i * 3] = pin.x; X[i * 3 + 1] = O[i * 3 + 1] = pin.y; X[i * 3 + 2] = O[i * 3 + 2] = pin.z; }
    const e = im.elements, m = M.elements, gy = hAt(wiz.root.position.x, wiz.root.position.z) + .02;
    for (let it = 0; it < 4; it++) {
      for (const [a, b, l] of pairs) { const p = a * 3, q = b * 3, dx = X[q] - X[p], dy = X[q + 1] - X[p + 1], dz = X[q + 2] - X[p + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-5, f = (d - l) / d * (a < NU ? 1 : .5) * .96; if (b >= NU) { X[q] -= dx * f; X[q + 1] -= dy * f; X[q + 2] -= dz * f; } if (a >= NU) { X[p] += dx * f; X[p + 1] += dy * f; X[p + 2] += dz * f; } }
      for (let k = NU; k < N; k++) {
        const o = k * 3, x = X[o], y = X[o + 1], z = X[o + 2]; let lx = e[0] * x + e[4] * y + e[8] * z + e[12], ly = e[1] * x + e[5] * y + e[9] * z + e[13], lz = e[2] * x + e[6] * y + e[10] * z + e[14], ch = false; const cap = 1.525 - (k / NU | 0) * .022; if (ly > cap) { ly = cap; ch = true; } // never up over his head
        const w = clamp(ly / 1.0), rx = ly > 1.0 ? lerp(.395, .285, clamp((ly - 1.0) / .5)) : lerp(.50, .30, w), rz = ly > 1.0 ? lerp(.27, .20, clamp((ly - 1.0) / .5)) : lerp(.48, .27, w), r = Math.hypot(lx / rx, lz / rz); if (r < 1) { const s = 1 / (r || .01); lx *= s; lz *= s; ch = true; }
        for (const A of arms) { const dx = lx - A.e.x, dy = ly - A.e.y, dz = lz - A.e.z, d = Math.hypot(dx, dy, dz); if (d < .15 && d > 0) { const s = .15 / d; lx = A.e.x + dx * s; ly = A.e.y + dy * s; lz = A.e.z + dz * s; ch = true; } }
        if (ch) { X[o] = m[0] * lx + m[4] * ly + m[8] * lz + m[12]; X[o + 1] = m[1] * lx + m[5] * ly + m[9] * lz + m[13]; X[o + 2] = m[2] * lx + m[6] * ly + m[10] * lz + m[14]; } if (X[o + 1] < gy) X[o + 1] = gy;
      }
    }
  }
  // Smooth the simulated grid into a finer one, then press pleats into it
  const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t), P0 = cgeo.attributes.position, A = P0.array;
  for (let j = 0; j < NV; j++) for (let i = 0; i < RU; i++) { const u = i / (RU - 1) * (NU - 1), q = Math.min(NU - 2, u | 0), t = u - q, r = j * NU; for (let c = 0; c < 3; c++) T3[(j * RU + i) * 3 + c] = cr(X[(r + Math.max(q - 1, 0)) * 3 + c], X[(r + q) * 3 + c], X[(r + q + 1) * 3 + c], X[(r + Math.min(q + 2, NU - 1)) * 3 + c], t); }
  for (let j = 0; j < RV; j++) { const w = j / (RV - 1) * (NV - 1), q = Math.min(NV - 2, w | 0), t = w - q; for (let i = 0; i < RU; i++) for (let c = 0; c < 3; c++) A[(j * RU + i) * 3 + c] = cr(T3[(Math.max(q - 1, 0) * RU + i) * 3 + c], T3[(q * RU + i) * 3 + c], T3[((q + 1) * RU + i) * 3 + c], T3[(Math.min(q + 2, NV - 1) * RU + i) * 3 + c], t); }
  cgeo.computeVertexNormals(); const No = cgeo.attributes.normal.array; for (let j = 0; j < RV; j++) { const t = j / (RV - 1), am = .012 + .036 * Math.min(1, t * 1.6); for (let i = 0; i < RU; i++) { const k = (j * RU + i) * 3, u = i / (RU - 1); const f = (1 - Math.pow(Math.abs(Math.sin(u * 27 + .8 * Math.sin(t * 3.1 + u * 9) + 1)), .7) + .45 * (1 - Math.pow(Math.abs(Math.sin(u * 47 + 1.3 * Math.sin(t * 4 + u * 13))), .7)) - .45) * am; A[k] -= No[k] * f; A[k + 1] -= No[k + 1] * f; A[k + 2] -= No[k + 2] * f; } }
  P0.needsUpdate = true; cgeo.computeVertexNormals();
}

// ---------- Poses: where each hand goes [left, right], wrist bend, finger curl, finger spread ----------
const POSE = {
  boltL: [[.09, 1.47, .60], [-.27, 1.24, .02], [1.2, .2], [.06, 1.0], 1, [0, .5], 1, [0, -.34, 0]], boltR: [[.27, 1.24, .02], [-.09, 1.47, .60], [.2, 1.2], [1.0, .06], 1, [.5, 0], 1, [0, .34, 0]], beam: [[.12, 1.43, .54], [-.12, 1.40, .54], [1.25, 1.25], [.16, .16], 1, [.35, .35], 1, [-.05, 0, 0]],
  raise: [[.36, 1.10, .22], [-.27, 2.0, .02], [.3, .3], [.6, .5], .9, [.4, .2], 0, [-.16, -.22, .10]], strike: [[.36, 1.02, -.16], [-.06, 1.12, .58], [.1, .4], [.4, .02], 1, [.2, 0], 1, [.26, .30, -.06]], both: [[.30, 1.98, .02], [-.30, 1.98, .02], [.5, .5], [.4, .4], 1, [.3, .3], 0, [-.20, 0, 0]], slam: [[.24, .80, .44], [-.24, .80, .44], [1.0, 1.0], [0, 0], 1, [0, 0], 0, [.42, 0, 0]],
  grip: [[.21, 1.22, .50], [-.21, 1.50, .50], [.3, .5], [.75, .75], 1, [1.7, -.3], 1, [.04, .10, 0]], spread: [[.57, 1.60, .10], [-.57, 1.60, .10], [-.3, -.3], [.2, .2], 1, [1.5, 1.5], 0, [-.18, 0, 0]]
};
export function setPose(p, t) { // every new cast kicks the arms: the throwing hand snaps out, the other is hauled back
  if (p !== wiz.pose || wiz.poseT <= 0 || p[0] === 'b' && p.length === 5) { const k = { boltL: [0, 9], boltR: [1, 9], strike: [1, 11], slam: [2, 12] }[p]; if (k) arms.forEach((a, i) => { if (k[0] === 2) a.v.y -= k[1]; else if (k[0] === i) a.v.z += k[1]; else a.v.z -= k[1] * .45; }); } wiz.pose = p; wiz.poseT = t; }
export function jolt(x, y, z, k = 1) { const c = Math.cos(wiz.yaw), s = Math.sin(wiz.yaw), lx = x * c - z * s, lz = x * s + z * c; arms.forEach(a => a.v.add(V(lx * k * rr(.6, 1.2), y * k, lz * k * rr(.6, 1.2)))); twV.x += lz * k * .5; twV.z -= lx * k * .5; } // a shove, in world directions
const S = V(), dir = V(), E = V(), tmp = V(), pole = V(), upv = V(), bx = V(), Ax = V(1, 0, 0), ONE = V(1, 1, 1), ZERO = V(), restArm = V();
const basis = (o, p, f, u) => { bx.crossVectors(u, f).normalize(); upv.crossVectors(f, bx); return o.makeBasis(bx, upv, f).setPosition(p); };
function hand(a, i, cast) { // bend the finger bones
  const B = a.hB; B[0].identity(); a.J.forEach((j, f) => { const th = f === 4, wig = Math.sin(G.time * (1.1 + f * .17) + i * 2 + f * 1.9) * .07, c = a.curl * (th ? .5 : 1) * (1 + (f - 1.5) * .10) + wig + .06; M1.identity(); for (let k = 0; k < 3; k++) { if (th) Q1.setFromAxisAngle(tmp.set(.35, .9 * a.s, 0).normalize(), c * .8); else { Q1.setFromAxisAngle(Ax, c * [.85, 1.15, .8][k]); if (!k) Q1.premultiply(Q2.setFromAxisAngle(tmp.set(0, 1, 0), (f - 1.4) * -.13 * a.spread * -a.s)); } M2.compose(j[k], Q1, ONE).multiply(im.makeTranslation(-j[k].x, -j[k].y, -j[k].z)); M1.multiply(M2); B[1 + f * 3 + k].copy(M1); } });
}
// ---------- Arms with weight ----------
// Each hand is a mass on a spring: loose while he walks, stiff while he casts. Speeding up, turning, landing and being hit all throw it about.
const twV = V(), oldV = V(), acc3 = V(), want = V(), shd = V(), tq = new THREE.Quaternion(), EU = new THREE.Euler(), eul = (a, w) => EU.set(a.x * w, a.y * w, a.z * w, 'YXZ'); let oldYaw = 0, yawR = 0, air = 0, wasG = true, oldVy = 0, gest = null, gT = 4, idleT = 0;
const GEST = { // small things he does when left alone: [seconds, left, right, wrist, curl, roll, twist]
  conjure: [3.4, null, [-.16, 1.27, .40], [0, .1], [.4, .45], [0, 2.5], [.03, .10, 0]], clench: [2.0, [.30, 1.02, .30], [-.30, 1.02, .30], [.1, .1], [1.25, 1.25], [1.4, 1.4], [.07, 0, 0]], reach: [2.8, [.42, 1.18, .40], null, [.7, 0], [.05, .4], [.2, 0], [.02, -.16, .03]], study: [3.2, [.12, 1.34, .36], [-.10, 1.20, .38], [.2, .5], [.5, .15], [2.0, .4], [.10, .05, 0]] };
function spring(x, v, to, k, z, dt) { v += ((to - x) * k - v * 2 * z * Math.sqrt(k)) * dt; return [x + v * dt, v]; }
function armPhysics(dt, vel, grounded, sp, fw, sd) {
  const h = Math.min(dt, .033); if (h <= 0) return; const cy = Math.cos(wiz.yaw), sy = Math.sin(wiz.yaw); let yr = (wiz.yaw - oldYaw) % (Math.PI * 2); if (yr > Math.PI) yr -= Math.PI * 2; if (yr < -Math.PI) yr += Math.PI * 2; yawR = damp(yawR, clamp(yr / h, -9, 9), 14, h); oldYaw = wiz.yaw;
  acc3.copy(vel).sub(oldV).divideScalar(h).clampLength(0, 70); oldV.copy(vel); const ax = acc3.x * cy - acc3.z * sy, az = acc3.x * sy + acc3.z * cy; air = grounded ? 0 : air + h; if (grounded && !wasG && oldVy < -5) { const q = Math.min(3.4, -oldVy * .17); arms.forEach(a => { a.v.y -= q; a.v.z += q * .3; }); twV.x += q * .55; } wasG = grounded; oldVy = vel.y;
  if (wiz.poseT > 0) wiz.poseT -= dt; const act = wiz.poseT > 0, P0 = act ? POSE[wiz.pose] : null, run = clamp(sp / 7.6), walk = smooth(.3, 2.5, sp), still = !act && sp < .4 && grounded; idleT = still ? idleT + h : 0; if (!still) gest = null; gT -= h; if (still && !gest && idleT > 1.6 && gT < 0) { const n = Object.keys(GEST); gest = { d: GEST[n[R() * n.length | 0]], t: 0 }; } if (gest && (gest.t += h) > gest.d[0]) { gest = null; gT = rr(.9, 3); } const gk = gest ? smooth(0, .5, gest.t) * smooth(gest.d[0], gest.d[0] - .6, gest.t) : 0;
  // shoulders follow the stride and the blow; the head follows his eyes
  const lk = clamp(wiz.lookPitch || 0, -.9, .9), lyw = clamp(wiz.lookYaw || 0, -1.1, 1.1), T = P0 ? P0[7] : [run * .07 + clamp(az * .003, -.1, .1), Math.sin(step) * .17 * walk, Math.sin(step * 2) * .012 * walk]; const G0 = gest ? gest.d[6] : null, aim = P0 && P0[6] ? 1 : 0;
  const tx = T[0] - lk * .28 * aim + (G0 ? G0[0] * gk : 0) + Math.sin(G.time * 1.6) * .012 + (!grounded && !act ? -.10 : 0), ty = T[1] + lyw * (act ? .18 : .30) - yawR * .03 + (G0 ? G0[1] * gk : 0), tz = T[2] + clamp(-ax * .004, -.12, .12) + (G0 ? G0[2] * gk : 0), ks = act ? 230 : 90;
  for (const [c, q] of [['x', tx], ['y', ty], ['z', tz]]) { const o = spring(tw.value[c], twV[c], q, ks, .55, h); tw.value[c] = clamp(o[0], -.7, .7); twV[c] = o[1]; }
  hd.value.x = damp(hd.value.x, clamp(-lk * .62 - tw.value.x * .7, -.42, .42) + Math.sin(G.time * .7) * .015, 8, h); hd.value.y = damp(hd.value.y, clamp(lyw - tw.value.y, -.62, .62), 8, h); hd.value.z = damp(hd.value.z, clamp(-tw.value.z * .8 - yawR * .025, -.2, .2), 6, h);
  for (const [e, p] of eyeM) bend(e.position.copy(p)); tq.setFromEuler(eul(tw.value, 1)); turn.value.setFromMatrix4(wiz.root.matrixWorld);
  arms.forEach((a, i) => {
    const s = a.s, ph = step + i * Math.PI, sw = -Math.sin(ph); bend(shd.set(s * .195, 1.425, -.01));   // the arm opposite the leading foot comes forward
    let k = 62, z = .42, wr = .08, cu = .32 + .05 * Math.sin(G.time * .9 + i), sprd = .3, ro = .25; want.set(s * (.325 + .02 * run), .915 + Math.sin(G.time * 1.6 + i * .6) * .010, .13 + Math.sin(G.time * .8 + i * 1.7) * .018);
    if (walk > 0) { const f = Math.max(0, sw); want.x = lerp(want.x, s * (.31 - .07 * f * run), walk); want.y = lerp(want.y, .95 + run * (.05 + .20 * f) + .02 * Math.cos(ph * 2), walk); want.z = lerp(want.z, .10 + sw * (.18 + .24 * run), walk); k = lerp(62, 105, run); z = .5; cu = lerp(cu, .75, run); wr = lerp(wr, -sw * .25, walk); if (fw < -1) want.z -= .05; }
    if (!grounded && !act) { const q = smooth(.05, .35, air), up = vel.y > 1 ? 1 : 0; want.lerp(dV.set(s * (up ? .44 : .56), up ? 1.12 : 1.44 + Math.sin(G.time * 7 + i) * .03, up ? .10 : -.04), q); cu = .15; sprd = 1; wr = -.25; ro = lerp(ro, .9, q); k = 70; z = .4; }
    if (wiz.ghost > .5) { want.set(s * .26, 1.02, -.40); k = 60; }
    if (gest) { const q = gest.d[i + 1]; if (q) { want.lerp(dV.set(...q), gk); wr = lerp(wr, gest.d[3][i], gk); cu = lerp(cu, gest.d[4][i] + .12 * Math.sin(gest.t * 5), gk); ro = lerp(ro, gest.d[5][i], gk); k = 48; z = .7; sprd = lerp(sprd, .9, gk); a.fl = Math.max(a.fl, gk * .5); } }
    if (P0) {
      want.set(...P0[i]); wr = P0[2][i]; cu = P0[3][i]; sprd = P0[4]; ro = P0[5][i]; k = 420; z = .52; if (aim) { dV.copy(want).sub(shd); const c = Math.cos(lk), q = Math.sin(lk), y = dV.y, zz = dV.z; if (want.z > .3) want.set(shd.x + dV.x, shd.y + y * c + zz * q, shd.z + zz * c - y * q); }
      if (wiz.pose === 'beam') { const w = G.time * 9 + i * Math.PI; want.x += Math.cos(w) * .022; want.y += Math.sin(w) * .022; a.v.x += rr(-1, 1) * 24 * h; a.v.y += rr(-1, 1) * 24 * h; a.v.z -= 7 * h; } else if (wiz.pose === 'grip') { const w = G.time * 3.2; want.y += Math.sin(w + i * Math.PI) * .06; want.x += Math.cos(w + i * Math.PI) * .04; } else if (wiz.pose === 'spread') { want.y += Math.sin(G.time * 2.3 + i) * .05; want.z += Math.cos(G.time * 1.9 + i) * .05; }
    }
    // forces: the spring, the body moving out from under the arm, the swing of a turn, a tremor from nearby blasts
    const loose = act ? .25 : 1, n = h > .017 ? 2 : 1, d = h / n; for (let q = 0; q < n; q++) { const c = 2 * z * Math.sqrt(k); a.v.x += ((want.x - a.t.x) * k - a.v.x * c - ax * .42 * loose - yawR * a.t.z * 5 * loose) * d; a.v.y += ((want.y - a.t.y) * k - a.v.y * c - (act ? 0 : clamp(acc3.y, -30, 30) * .25)) * d; a.v.z += ((want.z - a.t.z) * k - a.v.z * c - az * .42 * loose + yawR * a.t.x * 5 * loose) * d; a.t.addScaledVector(a.v, d); }
    if (G.shake > .25) a.v.add(dV.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).multiplyScalar(G.shake * 14 * h)); a.v.clampLength(0, 16);
    if (a.t.y < 1.42) { const y = a.t.y, ex = lerp(.27, .225, clamp((y - .85) / .5)), ez = lerp(.235, .175, clamp((y - .85) / .5)), q = Math.hypot(a.t.x / ex, a.t.z / ez); if (q < 1) { const m = 1 / (q || .01); a.t.x *= m; a.t.z *= m; const nx = a.t.x / ex, nz = a.t.z / ez, l = Math.hypot(nx, nz) || 1, vn = (a.v.x * nx + a.v.z * nz) / l; if (vn < 0) { a.v.x -= vn * nx / l * 1.2; a.v.z -= vn * nz / l * 1.2; } } } // hands slide round the body, never through it
    S.copy(shd); dir.copy(a.t).sub(S); let L = dir.length(); dir.divideScalar(L || 1); if (L > .588) { const vn = a.v.dot(dir); if (vn > 0) a.v.addScaledVector(dir, -vn * 1.25); L = .588; a.t.copy(S).addScaledVector(dir, L); } if (L < .16) L = .16;
    // the elbow hangs from the line of the arm and lags behind it
    dV.set(s * (act ? .75 : .55), -.75, act ? -.25 : -.62 + .25 * run); for (const c of 'xyz') { const o = spring(a.po[c], a.pv[c], dV[c] - a.v[c] * .05, 110, .45, h); a.po[c] = o[0]; a.pv[c] = o[1]; } const bh = Math.sqrt(Math.max(.0001, .09 - L * L / 4)); pole.copy(a.po); pole.addScaledVector(dir, -pole.dot(dir)); if (pole.lengthSq() < 1e-4) pole.set(s, 0, 0); pole.normalize(); E.copy(S).addScaledVector(dir, L / 2).addScaledVector(pole, bh); a.e.copy(E);
    const ud = E.clone().sub(S).normalize(), wp = S.clone().addScaledVector(dir, L), fd = wp.clone().sub(E).normalize(), U1 = tmp.set(s * .25, .75, .7).normalize().clone(); basis(a.sB[0], S, ud, U1); basis(a.sB[1], E, fd, U1);
    // the open cuff hangs toward the ground and drags behind the hand
    im.copy(a.sB[1]).setPosition(0, 0, 0).transpose(); dV.set(0, -1, 0).applyMatrix4(im); dA.copy(a.v).multiplyScalar(-.034).applyMatrix4(im); const cx = clamp(dV.x * .10 + dA.x, -.16, .16), cyy = clamp((dV.y + 1) * .085 + dA.y, -.16, .16); for (const [c, q] of [['x', cx], ['y', cyy], ['z', clamp(dA.z, -.05, .05)]]) { const o = spring(a.cf[c], a.cv[c], q, 85, .34, h); a.cf[c] = o[0]; a.cv[c] = o[1]; }
    M1.makeTranslation(0, 0, -.3); a.sB[1].multiply(M1); basis(a.br.matrix, tmp.copy(wp).addScaledVector(fd, -.185).clone(), fd, U1); a.br.matrixAutoUpdate = a.h.matrixAutoUpdate = false; a.br.matrixWorldNeedsUpdate = true;
    // loose wrist: it flops against the way the hand is moving
    im.copy(a.br.matrix).setPosition(0, 0, 0).transpose(); dA.copy(a.v).applyMatrix4(im); a.wrist = damp(a.wrist, wr + clamp(-dA.y * (act ? .03 : .13), -.55, .55), act ? 22 : 11, h); a.sway = damp(a.sway || 0, clamp(dA.x * (act ? .02 : .09), -.4, .4), 11, h); [a.roll, a.rv] = spring(a.roll, a.rv, ro, act ? 260 : 70, .6, h); a.curl = damp(a.curl, cu + clamp(a.v.length() * .03, 0, .25) * (act ? 0 : 1), 11, h); a.spread = damp(a.spread, sprd, 11, h); a.fl = damp(a.fl, 0, 3, h);
    basis(a.h.matrix, wp, fd, U1).multiply(M1.makeRotationZ(-s * a.roll)).multiply(M1.makeRotationX(-a.wrist)).multiply(M1.makeRotationY(a.sway)); hand(a, i, act);
    restArm.set(s * .24, -1, .1).normalize(); Q1.setFromUnitVectors(restArm, dV.copy(dir).applyQuaternion(Q2.copy(tq).invert())); v.set(s * .195, 1.425, -.01); Q2.identity().slerp(Q1, .60); capeB.value[i].compose(v, Q2, ONE).multiply(im.makeTranslation(-v.x, -v.y, -v.z)); Q2.identity().slerp(Q1, .30); a.pa.position.set(s * .225, 1.478, -.005).sub(v).applyQuaternion(Q2).add(v); bend(a.pa.position, 1.478); a.pa.quaternion.copy(tq).multiply(Q2).multiply(Q1.setFromAxisAngle(tmp.set(0, 0, 1), -s * .16));
    a.h.matrixWorldNeedsUpdate = true; wiz.hands[i].set(0, act ? -.02 : 0, .11).applyMatrix4(a.h.matrix).applyMatrix4(wiz.root.matrixWorld);
  });
}
export function stepWizard(dt, p, vel, grounded, pw) {
  const g = wiz.root, sp = Math.hypot(vel.x, vel.z); g.position.copy(p); g.rotation.y = wiz.yaw; const fw = vel.x * Math.sin(wiz.yaw) + vel.z * Math.cos(wiz.yaw), sd = vel.x * Math.cos(wiz.yaw) - vel.z * Math.sin(wiz.yaw); wiz.lean.x = damp(wiz.lean.x, clamp(fw * .017, -.10, .22), 6, dt); wiz.lean.y = damp(wiz.lean.y, clamp(-sd * .018, -.16, .16), 6, dt); g.rotation.x = wiz.lean.x; g.rotation.z = wiz.lean.y; g.rotation.order = 'YXZ';
  step += sp * dt * 1.7; g.position.y += Math.abs(Math.sin(step)) * .035 * Math.min(1, sp / 6) + Math.sin(G.time * 1.6) * .004; lag.value.set(-sd * .018, 0, -fw * .019).clampLength(0, .19); stride.value = damp(stride.value, Math.min(1, sp / 7), 8, dt); const tier = wiz.tier || 0; pw = Math.min(1.35, pw + tier * .09); power.value = damp(power.value, pw, 9, dt);
  dis.value = damp(dis.value, wiz.ghost, 11, dt); const hid = dis.value > .85; figure.forEach(b => b.visible = !hid);
  boots.forEach((b, i) => { const a = step + i * Math.PI, w = Math.min(1, sp / 6); b.position.z = .03 + Math.sin(a) * .25 * w; b.position.y = Math.max(0, Math.cos(a)) * .13 * w + (grounded ? 0 : .04); b.rotation.x = grounded ? (Math.cos(a) > 0 ? .35 * Math.cos(a) - .2 * Math.sin(a) : -.1 * Math.sin(a)) * w : .45; const l = legs[i], s = i ? -1 : 1; S.set(s * .085, .92, 0); tmp.set(0, .40, -.03).applyEuler(b.rotation).add(b.position); dir.copy(S).sub(tmp); const ln = dir.length(); l.position.copy(tmp).addScaledVector(dir, .5); l.scale.set(1, ln, 1); l.quaternion.setFromUnitVectors(pole.set(0, 1, 0), dir.divideScalar(ln)); });
  armPhysics(dt, vel, grounded, sp, fw, sd); g.updateMatrixWorld();
  crown.forEach((c, i) => { c.visible = tier >= 2 && !hid; if (!c.visible) return; const a = (i / 8 - .5) * 3.5 + Math.sin(G.time * .5) * .12, r = .33 + .02 * Math.sin(G.time * 1.7 + i * 2); bend(c.position.set(Math.sin(a) * r, 1.76 + Math.cos(a) * r, -.17 + .02 * Math.sin(G.time * 2 + i)), 1.76); c.rotation.set(0, G.time + i, -a); }); if (tier >= 3 && !hid) for (const s of [-1, 1]) if (R() < dt * 20) { v.set(s * rr(.17, .33), 1.54, rr(-.08, .06)).applyMatrix4(g.matrixWorld); P.fire(v, .065, .7); }
  emit(eyes.color, 7 + pw * 10, 1.35 + pw * 2.2, .14, TWO); emit(embM.color, 5, .9, .09, TWO); simCloth(dt, vel);
  if (!hid) for (let i = 0; i < 2; i++) { const a = arms[i], n = 26 + pw * 90 + a.fl * 90; for (let c = dt * n; c > 0; c--) if (R() < c) { const f = R() * 5 | 0; v.copy(a.J[f][3]).addScalar(0); v.x += rr(-.006, .006); v.applyMatrix4(a.hB[3 + f * 3]).applyMatrix4(a.h.matrix).applyMatrix4(g.matrixWorld); P.fall(v, vel.x * .5, vel.z * .5); } }
  else for (let i = 0; i < dt * 130; i++) { v.set(rr(-.4, .4), rr(.1, 1.8), rr(-.4, .4)).add(p); if (R() < .3) P.put(2, v, vel.x * .25, rr(0, 1), vel.z * .25, rr(.5, 1.2), .3, 1.1, 1, .2, 1); else P.ember(v, 1.6, .6, 1, .035); }
}
