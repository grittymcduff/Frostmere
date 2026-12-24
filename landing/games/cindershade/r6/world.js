// The land: heightfield, craters, sky, water, grass, trees.
import { THREE, G, U, GLSL, use, clamp, lerp, smooth, rng, noise, fbm, ridged, rr, R } from './core.js';
import { P } from './fx.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const HN = 1024, CS = 2;
const H = new Float32Array(HN * HN * 2), H0 = new Float32Array(HN * HN), M = new Uint8Array(HN * HN * 4), rub = new Float32Array(HN * HN);
export const PL = { start: [0, 700], village: [60, 240], citadel: [90, -600], beacons: [[340, 420], [-500, 330], [440, -130], [-400, -330]], mill: [235, 555], abbey: [-240, 525], fort: [295, 200], light: [-225, 85], king: [-80, -120], hamlet: [-570, -30], aqueduct: [[165, -225], [345, -215]] };
const pads = [[...PL.village, 78, 9], [...PL.citadel, 118, 62], [...PL.start, 14, 66], ...PL.beacons.map((b, i) => [b[0], b[1], 26, [30, 26, 40, 36][i]]), [...PL.mill, 30, 34], [...PL.abbey, 34, 30], [...PL.fort, 36, 24], [...PL.light, 13, 3.2], [...PL.king, 24, 9], [...PL.hamlet, 42, 20]];
const roads = [[[0, 700], [30, 600], [-20, 480], [30, 360], [60, 240], [140, 120], [90, -40], [30, -200], [70, -380], [90, -480], [90, -600]], [[30, 360], [180, 400], [340, 420]], [[140, 120], [320, 20], [440, -130]], [[30, -200], [-180, -260], [-400, -330]], [[-20, 480], [-200, 440], [-360, 400], [-500, 330]], [[140, 120], [220, 170], [295, 200]], [[-20, 480], [-130, 510], [-240, 525]], [[180, 400], [212, 480], [235, 555]], [[-500, 330], [-590, 200], [-575, 60], [-570, -30]], [[30, -200], [-20, -160], [-80, -120]]];

export function hAt(x, z) {
  x = clamp(x / CS + HN / 2, 0, HN - 1.001); z = clamp(z / CS + HN / 2, 0, HN - 1.001);
  const i = x | 0, j = z | 0, u = x - i, v = z - j, k = (j * HN + i) * 2;
  return lerp(lerp(H[k], H[k + 2], u), lerp(H[k + HN * 2], H[k + HN * 2 + 2], u), v);
}
const idx = (x, z) => clamp(Math.round(z / CS + HN / 2), 0, HN - 1) * HN + clamp(Math.round(x / CS + HN / 2), 0, HN - 1);
export const rubble = (x, z) => rub[idx(x, z)];
export const addRubble = (x, z, v) => { const i = idx(x, z); rub[i] = Math.min(rub[i] + v, 5); };
export const pathAt = (x, z) => M[idx(x, z) * 4 + 3] / 255;
export const scorchAt = (x, z) => M[idx(x, z) * 4 + 2] / 255;
const nrm = new THREE.Vector3();
export function nAt(x, z) { return nrm.set(hAt(x - 2, z) - hAt(x + 2, z), 4, hAt(x, z - 2) - hAt(x, z + 2)).normalize(); }

let dirty = null;
function normals(x0, z0, x1, z1) {
  x0 = Math.max(x0, 0); z0 = Math.max(z0, 0); x1 = Math.min(x1, HN - 1); z1 = Math.min(z1, HN - 1);
  for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
    const a = H[(j * HN + Math.max(i - 1, 0)) * 2], b = H[(j * HN + Math.min(i + 1, HN - 1)) * 2], c = H[(Math.max(j - 1, 0) * HN + i) * 2], d = H[(Math.min(j + 1, HN - 1) * HN + i) * 2];
    const nx = (a - b) / 4, nz = (c - d) / 4, l = 1 / Math.sqrt(1 + nx * nx + nz * nz), k = (j * HN + i) * 4;
    M[k] = (nx * l * .5 + .5) * 255; M[k + 1] = (nz * l * .5 + .5) * 255;
  }
  if (!dirty) dirty = [x0, z0, x1, z1]; else dirty = [Math.min(dirty[0], x0), Math.min(dirty[1], z0), Math.max(dirty[2], x1), Math.max(dirty[3], z1)];
}
// Blow a hole in the ground. heat = seconds it keeps glowing.
export function crater(x, z, r, depth, heat = 8, scorch = 1) {
  const e = r * 1.9, x0 = Math.floor((x - e) / CS + HN / 2), x1 = Math.ceil((x + e) / CS + HN / 2), z0 = Math.floor((z - e) / CS + HN / 2), z1 = Math.ceil((z + e) / CS + HN / 2);
  for (let j = Math.max(z0, 1); j <= Math.min(z1, HN - 2); j++) for (let i = Math.max(x0, 1); i <= Math.min(x1, HN - 2); i++) {
    const wx = (i - HN / 2) * CS, wz = (j - HN / 2) * CS, d = Math.hypot(wx - x, wz - z) / r * (1 + noise(wx * .21, wz * .21) * .35), k = j * HN + i;
    if (d < 1.9 && depth) { const dh = d < 1 ? -depth * (1 - d * d) + depth * .22 * d * d : depth * .22 * Math.pow(clamp((1.9 - d) / .9), 2); H[k * 2] = Math.max(H[k * 2] + dh, H0[k] - 13); H[k * 2] = Math.min(H[k * 2], H0[k] + 5); }
    const s = clamp((1.75 - d) / .75) * scorch; M[k * 4 + 2] = Math.max(M[k * 4 + 2], s * 255);
    if (d < 1.25) H[k * 2 + 1] = Math.max(H[k * 2 + 1], G.time + heat * (1.25 - d) - 4);
  }
  normals(x0 - 1, z0 - 1, x1 + 1, z1 + 1);
}
export function flush(renderer) { // upload only the changed rectangle
  if (!dirty) return; const [x0, z0, x1, z1] = dirty, gl = renderer.getContext(), w = x1 - x0 + 1, h = z1 - z0 + 1; dirty = null; if (w < 1 || h < 1) return;
  gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  gl.pixelStorei(gl.UNPACK_ROW_LENGTH, HN); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, z0);
  const up = (t, f, ty, d) => { const wt = renderer.properties.get(t).__webglTexture; if (!wt) return; renderer.state.bindTexture(gl.TEXTURE_2D, wt); gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, z0, w, h, f, ty, d); };
  up(U.tH.value, gl.RG, gl.FLOAT, H); up(U.tNrm.value, gl.RGBA, gl.UNSIGNED_BYTE, M);
  renderer.state.unbindTexture();
  gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
}

function genHeights() {
  for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) {
    const x = (i - 512) * CS, z = (j - 512) * CS, wx = x + noise(x / 170, z / 170) * 70, wz = z + noise(x / 170 + 9, z / 170) * 70;
    let h = 21 + fbm(wx / 430, wz / 430, 6) * 88 + (ridged(wx / 330 + 4, wz / 330, 5) - .45) * 34 * smooth(-.15, .3, noise(x / 500 + 3, z / 500 + 8));
    const e = Math.max(Math.abs(x), Math.abs(z)) / 1024 + noise(x / 220, z / 220) * .12, rim = smooth(.72, 1.02, e);
    h += rim * (70 + ridged(wx / 260, wz / 260, 6) * 270);
    h -= 58 * Math.exp(-((x + 230) ** 2 / 34000 + (z - 90) ** 2 / 52000));       // the lake
    h += 46 * Math.exp(-((x) ** 2 + (z - 740) ** 2) / 20000);                      // the overlook you wake on
    h += 34 * Math.exp(-((x - 90) ** 2 + (z + 610) ** 2) / 46000);                 // citadel hill
    for (const p of pads) { const d = Math.hypot(x - p[0], z - p[1]); if (d < p[2] * 2.1) h = lerp(p[3] + noise(x / 14, z / 14) * .5, h, smooth(p[2], p[2] * 2.1, d)); }
    H[(j * HN + i) * 2] = h; H[(j * HN + i) * 2 + 1] = -60;
  }
  const best = new Float32Array(HN * HN).fill(99), bh = new Float32Array(HN * HN);
  for (const rd of roads) {
    const c = new THREE.CatmullRomCurve3(rd.map(p => new THREE.Vector3(p[0], 0, p[1]))), pts = c.getSpacedPoints(c.getLength() / 2 | 0); let hs = pts.map(p => Math.max(hAt(p.x, p.z), 2.2));
    for (let k = 0; k < 30; k++) hs = hs.map((h, i) => i && i < hs.length - 1 ? (hs[i - 1] + h * 2 + hs[i + 1]) / 4 : h);
    pts.forEach((p, n) => { const ci = Math.round(p.x / CS + 512), cj = Math.round(p.z / CS + 512); for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) { const k = (cj + j) * HN + ci + i, d = Math.hypot((ci + i - 512) * CS - p.x, (cj + j - 512) * CS - p.z); if (d < best[k]) { best[k] = d; bh[k] = hs[n]; } } });
  }
  for (let k = 0; k < HN * HN; k++) { if (best[k] < 16) { H[k * 2] = lerp(bh[k], H[k * 2], smooth(4, 16, best[k])); M[k * 4 + 3] = clamp(1.25 - best[k] / 4.2) * 255; } H0[k] = H[k * 2]; }
  normals(0, 0, HN - 1, HN - 1); dirty = null;
}

const chunks = [], geos = [];
function terrain(scene) {
  const t = U.tH.value = new THREE.DataTexture(H, HN, HN, THREE.RGFormat, THREE.FloatType); t.needsUpdate = true;
  const n = U.tNrm.value = new THREE.DataTexture(M, HN, HN); n.magFilter = n.minFilter = THREE.LinearFilter; n.needsUpdate = true;
  for (const st of [1, 2, 4, 8]) { // four levels of detail, with skirts to hide the seams
    const c = 64 / st, pos = [], ix = [], w = c + 3;
    for (let j = -1; j <= c + 1; j++) for (let i = -1; i <= c + 1; i++) { const s = i < 0 || j < 0 || i > c || j > c; pos.push(clamp(i, 0, c) * st * CS, s ? -1 : 0, clamp(j, 0, c) * st * CS); }
    for (let j = 0; j < w - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; ix.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => i % 3 == 1 ? 1 : 0), 3)); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(64, 60, 64), 190); geos.push(g);
  }
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.onBeforeCompile = s => {
    use(s, ['uEa', 'uEb', 'uEm', 'uWet', 'tH', 'tNrm', 'tA', 'tN', 'tNoise', 'uT', 'uWave', 'uMark', 'uRage']);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${GLSL.height}\n${GLSL.wave}\nvarying vec3 vW;`)
      .replace('#include <begin_vertex>', `vec3 transformed=position;vec2 wp=(modelMatrix*vec4(position,1.)).xz;float hh=hq(wp).r+waveH(wp);transformed.y=hh+position.y*14.;vW=vec3(wp.x,hh,wp.y);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${GLSL.em}uniform float uWet;${GLSL.height}
uniform sampler2D tNrm,tNoise;uniform highp sampler2DArray tA,tN;uniform float uT,uRage;uniform vec4 uMark;varying vec3 vW;vec3 gN,gE;float gR;
vec4 A(vec2 u,float l){vec4 c=texture(tA,vec3(u,l));c.rgb*=c.rgb;return c;}vec3 Nn(vec2 u,float l){return texture(tN,vec3(u,l)).xyz*2.-1.;}`)
      .replace('#include <map_fragment>', `{
 vec4 q=texture(tNrm,vW.xz/2048.+.50048828);vec3 N=vec3(q.x*2.-1.,0.,q.y*2.-1.);N.y=sqrt(max(1.-dot(N.xz,N.xz),.02));N=normalize(N);
 float dist=length(cameraPosition-vW),nearK=smoothstep(140.,10.,dist);
 vec4 mac=texture(tNoise,vW.xz*.0021),mid=texture(tNoise,vW.xz*.019);
 vec2 u1=vW.xz*.27,u2=vW.xz*.047;
 vec4 tu=mix(A(u2,0.),A(u1,0.),.35+.4*nearK),di=mix(A(u2,1.),A(u1,1.),.3+.5*nearK);
 vec3 bw=pow(abs(N),vec3(4.));bw/=bw.x+bw.y+bw.z;
 vec4 ro=A(vW.zy*.055,2.)*bw.x+A(vW.xz*.055,2.)*bw.y+A(vW.xy*.055,2.)*bw.z;vec4 r2=A(vW.zy*.27,2.)*bw.x+A(vW.xz*.27,2.)*bw.y+A(vW.xy*.27,2.)*bw.z;ro=mix(ro,r2,.45*nearK);
 float sl=1.-N.y,sc=q.z,pa=smoothstep(.25,.7,q.w+(mid.g-.5)*.7);
 float rk=smoothstep(.13,.27,sl+(mid.r-.5)*.16+(ro.a-.4)*.1);
 float dt=clamp(max(max(pa,smoothstep(3.2,1.2,vW.y+mid.r*1.4)),max(smoothstep(.15,.55,sc),smoothstep(.56,.72,mac.g+(mid.g-.5)*.5)*.75)),0.,1.);
 dt=smoothstep(.25,.75,dt+(di.a-tu.a)*.5);
 vec3 c=mix(tu.rgb*mix(vec3(.75,.8,.7),vec3(1.35,1.12,.8),mac.r),di.rgb*.9,dt);c=mix(c,ro.rgb*mix(vec3(.85,.9,1.),vec3(1.1,1.,.9),mac.b),rk);
 float sn=smoothstep(120.,165.,vW.y+mid.r*46.)*smoothstep(.5,.3,sl+(ro.a-.4)*.35);c=mix(c,vec3(.36,.39,.44)*(.6+.6*ro.a),sn);
 float wet=smoothstep(1.6,.2,vW.y);c*=1.-.55*wet;c*=mix(1.,.16+.12*mid.b,sc);
 {float rn=uWet*(1.-rk*.4),pd=rn*smoothstep(.56,.7,mid.g*.6+(1.-di.a)*.4)*smoothstep(.06,.01,sl);c*=1.-.42*rn;gR=mix(.96,.5,max(wet,rn*.8));gR=mix(gR,.07,pd);}
 vec3 dn=mix(Nn(u1,0.),Nn(u1,1.),dt);vec3 rn=Nn(vW.xz*.27,2.);dn=mix(dn,rn,rk);dn.xy*=nearK*1.1;dn.xy+=Nn(vW.xz*.012,2.).xy*rk*.9;
 vec3 rx=(Nn(vW.zy*.055,2.)*bw.x+Nn(vW.xy*.055,2.)*bw.z)*rk*1.2;
 gN=normalize(N+vec3(dn.x+rx.y*.3,0.,dn.y)+vec3(rx.x*bw.z,rx.y,rx.x*bw.x)*.8);
 gE=vec3(0.);
 if(sc>.03){float st=hq(vW.xz).y;float ht=clamp(exp(-(uT-st)*.16),0.,1.6)*sc;
  float ck=smoothstep(.42,.08,ro.a+ (mid.b-.5)*.25)*.9+.12*smoothstep(.8,1.5,ht);
  gE=(vec3(5.,.85,.08)*ck*ht+vec3(1.6,.13,.01)*ht*ht*.35)*(.8+.2*sin(uT*3.+mid.r*30.));}
 if(uMark.w>0.){vec2 p=vW.xz-uMark.xy;float d=length(p)/uMark.z,a=atan(p.y,p.x);
  float g=smoothstep(.035,.0,abs(d-1.))+smoothstep(.02,.0,abs(d-.86))+smoothstep(.02,.0,abs(d-.45));
  g+=step(.88,d)*step(d,.98)*step(.45,fract((a+uT*.7)*9./6.2832*3.))*step(.3,texture(tNoise,vec2(a*2.,d*3.)).a);
  float k=6.2832/5.;for(int i=0;i<5;i++){float b=float(i)*k-uT*.5;vec2 n=vec2(cos(b),sin(b));g+=smoothstep(.02,.0,abs(dot(p/uMark.z,n)-.27))*step(d,.86);}
  gE+=vec3(3.4,.55,.06)*g*uMark.w;}
 diffuseColor.rgb=c;}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=em(gE);');
  };
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const c = new THREE.Mesh(geos[3], m); c.position.set((i - 8) * 128, 0, (j - 8) * 128); c.receiveShadow = true; c.matrixAutoUpdate = false; c.updateMatrix(); scene.add(c); chunks.push(c); }
}

function sky(scene) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { ...U },
    vertexShader: `varying vec3 vD;void main(){vD=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;}`,
    fragmentShader: `${GLSL.env}uniform sampler2D tNoise;varying vec3 vD;
float cl(vec2 p){return texture(tNoise,p).r*.62+texture(tNoise,p*2.7+uT*.0006).g*.27+texture(tNoise,p*7.1).r*.11;}
void main(){vec3 d=normalize(vD);vec3 c=skyCol(d);float s=max(dot(d,uSunD),0.);
 c+=uSunC*(smoothstep(.99955,.9998,s)*9.*(1.-uNight)+smoothstep(.99982,.99993,s)*2.4*uNight);
 vec3 q=floor(d*240.);float st=fract(sin(dot(q,vec3(12.98,78.23,37.7)))*43758.5);c+=step(.9975,st)*uNight*smoothstep(.02,.3,d.y)*(.25+.5*fract(st*999.))*vec3(.8,.9,1.);
 float h=max(d.y,0.)+.055;vec2 p=d.xz/h*.045+vec2(uT*.0011,uT*.0004);
 float n=cl(p),cov=smoothstep(.36,.62,n+uRage*.12+uWet*.26);float lit=clamp((n-cl(p+uSunD.xz*.012))*6.+.42,0.,1.);
 vec3 dk=uHor*.34+uZen*.2,br=uHor*.75+uSunC*(.06+.16*pow(s,4.));
 dk*=1.-.35*uWet;br=mix(br,uHor*.6,uWet*.7);vec3 cc=mix(dk,br,lit*(1.-cov*.45));cc+=vec3(.5,.62,.85)*uZap*(.25+lit)*smoothstep(.3,.7,n+.1);cc+=uSunC*pow(s,22.)*(1.-cov)*.4;cc+=vec3(1.1,.09,.02)*uRage*(.25+lit*.9)*smoothstep(.35,.75,n);
 c=mix(c,cc,cov*smoothstep(-.01,.13,d.y)*.93);
 c=mix(uHor+uSunC*pow(s,6.)*.07,c,smoothstep(-.02,.16,d.y));
 gl_FragColor=vec4(c,1.);}`
  });
  const o = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), m); o.frustumCulled = false; o.renderOrder = -10; scene.add(o);
  return m;
}

function water(scene) {
  const m = new THREE.ShaderMaterial({
    transparent: true, uniforms: { ...U },
    vertexShader: `varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `${GLSL.env}${GLSL.height}${GLSL.wave}uniform sampler2D tNoise;varying vec3 vW;
void main(){float dep=-hq(vW.xz).r;if(dep<-.6)discard;vec3 V=normalize(cameraPosition-vW);float dist=length(cameraPosition-vW);
 vec2 a=vW.xz*.035+uT*vec2(.011,.007),b=vW.xz*.11-uT*vec2(.017,.012);float e=.012;
 vec2 g=vec2(texture(tNoise,a+vec2(e,0)).r-texture(tNoise,a-vec2(e,0)).r,texture(tNoise,a+vec2(0,e)).r-texture(tNoise,a-vec2(0,e)).r)*.9
 +vec2(texture(tNoise,b+vec2(e,0)).g-texture(tNoise,b-vec2(e,0)).g,texture(tNoise,b+vec2(0,e)).g-texture(tNoise,b-vec2(0,e)).g)*.6;
 g*=1./(1.+dist*.006);g+=waveH(vW.xz)*.3;
 vec3 N=normalize(vec3(-g.x,1.,-g.y));vec3 rf=reflect(-V,N);rf.y=abs(rf.y);float fr=.03+.97*pow(1.-max(dot(N,V),0.),5.);
 vec3 deep=(uAmb*.12+uSunC*.006)*vec3(.35,.75,.8);vec3 c=mix(deep,skyCol(rf)*.9,fr);
 c+=uSunC*pow(max(dot(rf,uSunD),0.),260.)*3.;
 float fo=smoothstep(.75,.05,dep+.25*sin(uT*.9+texture(tNoise,vW.xz*.02).r*18.))*smoothstep(.45,.7,texture(tNoise,vW.xz*.2+uT*.01).g);
 c=mix(c,(uAmb+uSunC*.15)*.55,fo*.6);
 gl_FragColor=vec4(fogIt(c,vW),clamp(dep*.7+.25,0.,.97)*smoothstep(-.6,.15,dep));}`
  });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(2048, 2048), m); o.rotation.x = -Math.PI / 2; o.position.y = 0; scene.add(o);
}

let grassMesh;
function grass(scene) {
  const r = rng(5), pos = [], ix = [], nn = [];
  for (let b = 0; b < 9; b++) { const a = r() * 6.28, x = (r() - .5) * .8, z = (r() - .5) * .8, h = .4 + r() * .5, w = .009 + r() * .009, l = .12 + r() * .34, c = Math.cos(a), s = Math.sin(a), k = pos.length / 3; [[-w, 0, 0], [w, 0, 0], [-w * .75, h * .5, l * .3], [w * .75, h * .5, l * .3], [0, h, l]].forEach(v => { pos.push(x + v[0] * c - v[2] * s, v[1], z + v[0] * s + v[2] * c); nn.push(0, 1, 0); }); ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3, k + 2, k + 3, k + 4); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setIndex(ix);
  const n = { low: 9000, medium: 20000, high: 36000 }[G.quality], o = new Float32Array(n * 4); for (let i = 0; i < n; i++) { o[i * 4] = r() * 120; o[i * 4 + 1] = r() * 120; o[i * 4 + 2] = r() * 6.28; o[i * 4 + 3] = r(); }
  g.setAttribute('aO', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = n;
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    use(s, ['tH', 'tNrm', 'tNoise', 'uT', 'uWave']);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${GLSL.height}${GLSL.wave}uniform sampler2D tNrm,tNoise;uniform float uT;attribute vec4 aO;varying vec3 vC;`)
      .replace('#include <begin_vertex>', `vec2 cc=cameraPosition.xz;vec2 b=mod(aO.xy-cc,120.)-60.+cc;vec4 q=texture(tNrm,b/2048.+.50048828);float hy=hq(b).r;
 float sl=1.-sqrt(max(1.-dot(q.xy*2.-1.,q.xy*2.-1.),0.));vec4 mac=texture(tNoise,b*.0021),mid=texture(tNoise,b*.019);
 float d=distance(b,cc);float k=smoothstep(1.4,3.2,distance(vec3(b.x,hy,b.y),cameraPosition))*smoothstep(60.,34.,d)*smoothstep(.15,.07,sl)*smoothstep(.35,.1,q.w)*smoothstep(.25,.08,q.z)*smoothstep(1.2,2.8,hy)*(1.-smoothstep(100.,130.,hy));
 k*=smoothstep(.24,.5,mid.g*.6+mid.r*.6-smoothstep(.56,.72,mac.g)*.4+aO.w*.2);
 float sz=(.55+.75*aO.w)*k*(.7+mid.r);float ca=cos(aO.z),sa=sin(aO.z);vec3 transformed=vec3(position.x*ca-position.z*sa,position.y*sz,position.x*sa+position.z*ca);
 float wn=texture(tNoise,b*.006+uT*vec2(.05,.03)).r-.35;float bend=transformed.y*transformed.y;transformed.xz+=vec2(.9,.5)*wn*bend+.05*sin(uT*3.+aO.w*40.)*bend;
 float wv=waveH(b);transformed.xz+=normalize(b-uWave.xy+.001)*wv*bend*2.;
 transformed+=vec3(b.x,hy+wv-.03,b.y);if(k<.04)transformed=vec3(0.,-999.,0.);
 vC=mix(vec3(.012,.013,.007),mix(vec3(.055,.062,.022),vec3(.13,.095,.042),clamp(mac.r*1.5-.35+aO.w*.35,0.,1.)),position.y*position.y+.15*position.y);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC;').replace('#include <map_fragment>', 'diffuseColor.rgb=vC;').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);vec3 nonPerturbedNormal=normal;');
  };
  grassMesh = new THREE.Mesh(g, m); grassMesh.frustumCulled = false; grassMesh.receiveShadow = true; scene.add(grassMesh);
}

// ---------- Trees ----------
export const trees = []; const tgrid = new Map(), TC = 16; const key = (x, z) => ((x / TC + 128) | 0) * 1024 + ((z / TC + 128) | 0);
let tM, tC, sets;
export function treesNear(x, z, r, fn) { for (let i = Math.floor((x - r) / TC); i <= (x + r) / TC; i++) for (let j = Math.floor((z - r) / TC); j <= (z + r) / TC; j++) { const c = tgrid.get((i + 128) * 1024 + j + 128); if (c) for (const t of c) { const d = Math.hypot(t.p.x - x, t.p.z - z); if (d < r) fn(t, d); } } }
function branchTex() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), r = rng(3);
  x.fillStyle = '#1c2119'; x.fillRect(0, 0, 512, 512); x.clearRect(0, 0, 440, 512);
  const twig = (x0, y0, a, l, w) => { const x1 = x0 + Math.cos(a) * l, y1 = y0 + Math.sin(a) * l; x.strokeStyle = '#2a2018'; x.lineWidth = w; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); for (let i = 0; i < l * 1.5; i++) { const t = r(), px = lerp(x0, x1, t), py = lerp(y0, y1, t), s = r() < .5 ? -1 : 1, aa = a + s * (.45 + r() * .6), ll = (9 + r() * 12) * (1.05 - t * .4), v = 34 + r() * 50; x.strokeStyle = `rgb(${v * .74 | 0},${v * .84 | 0},${v * .6 | 0})`; x.lineWidth = 1.6 + r() * 1.4; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(aa) * ll, py + Math.sin(aa) * ll); x.stroke(); } };
  for (let i = 0; i < 17; i++) { const t = i / 17, y = 500 - t * 460, l = (1 - t) * 165 + 26; twig(220, y, -Math.PI / 2 - 1.05 + r() * .2, l, 4); twig(220, y, -Math.PI / 2 + 1.05 - r() * .2, l, 4); } twig(220, 510, -Math.PI / 2, 495, 7);
  for (let i = 0; i < 1500; i++) { const v = 18 + r() * 52; x.fillStyle = `rgb(${v * 1.06 | 0},${v * .92 | 0},${v * .8 | 0})`; x.fillRect(448 + r() * 64, r() * 512, 1 + r() * 3, 8 + r() * 40); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const barkUV = g => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, .9 + u.getX(i) * .09); return g; };
function conifer(tiers, per, size) {
  const r = rng(9), a = []; const tr = new THREE.CylinderGeometry(.04, .34, 13, tiers > 9 ? 7 : 4, 1, true); tr.translate(0, 6.3, 0); a.push(barkUV(tr));
  for (let i = 0; i < tiers; i++) { const t = i / (tiers - 1), y = 1.7 + t * 10.6, L = (lerp(4.1, .75, Math.pow(t, .85))) * size, off = r() * 6; for (let k = 0; k < per; k++) { const g = new THREE.PlaneGeometry(L * .95, L, 1, tiers > 6 ? 2 : 1), p = g.attributes.position, uv = g.attributes.uv; for (let q = 0; q < p.count; q++) { const v = p.getY(q) / L + .5; p.setXYZ(q, p.getX(q), -v * v * L * .3 - Math.abs(p.getX(q)) * .42, v * L); uv.setX(q, uv.getX(q) * .855); } g.rotateX(.3 - t * .5 + (r() - .5) * .35); g.rotateZ((r() - .5) * .7); g.rotateY(off + k / per * 6.283 + r() * .5); g.translate(0, y + r() * .4, 0); const n = g.attributes.normal; for (let q = 0; q < n.count; q++) { const v = new THREE.Vector3(p.getX(q), 1.3, p.getZ(q)).normalize(); n.setXYZ(q, v.x, v.y, v.z); } a.push(g); } }
  return mergeGeometries(a);
}
function deadTree(depth, sides) {
  const r = rng(21), a = [], up = new THREE.Vector3(0, 1, 0);
  const br = (p, d, l, w, k) => { const e = p.clone().addScaledVector(d, l), g = new THREE.CylinderGeometry(w * .62, w, l * 1.04, k > depth - 2 ? sides : 3, 1, true); g.translate(0, l / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d)); g.translate(p.x, p.y, p.z); a.push(barkUV(g)); if (k <= 0) return; const n = k > 2 ? 3 : 2; for (let i = 0; i < n; i++) { const nd = d.clone().add(new THREE.Vector3(r() - .5, r() * .5 - .1, r() - .5).multiplyScalar(i ? 1.7 : .75)).normalize(); br(e, nd, l * (.62 + r() * .22), w * (i ? .5 : .66), k - 1); } };
  br(new THREE.Vector3(0, -.4, 0), up.clone(), 3.4, .36, depth); return mergeGeometries(a);
}
function plantTrees(scene) {
  const r = rng(42), q = new THREE.Quaternion(), E = new THREE.Euler(), m4 = new THREE.Matrix4(), max = { low: 2600, medium: 4200, high: 5600 }[G.quality];
  for (let tr = 0; tr < 60000 && trees.length < max; tr++) {
    const x = (r() - .5) * 1840, z = (r() - .5) * 1840, h = hAt(x, z); if (h < 3 || h > 128 || pathAt(x, z) > .02 || nAt(x, z).y < .84) continue;
    if (pads.some(p => Math.hypot(x - p[0], z - p[1]) < p[2] + 5)) continue; const f = fbm(x / 210 + 5, z / 210, 3); if (f + (r() - .5) * .22 < -.02) continue;
    const near = tgrid.get(key(x, z)); if (near && near.some(t => Math.hypot(t.p.x - x, t.p.z - z) < 3.2)) continue;
    const dead = r() < (z < -330 ? .75 : .16), s = (dead ? .9 : .75) + r() * r() * 1.0; q.setFromEuler(E.set((r() - .5) * .1, r() * 6.28, (r() - .5) * .1));
    const t = { i: trees.length, p: new THREE.Vector3(x, h - .15, z), q: q.clone(), s, dead, st: 0, ch: 0, burn: 0 }; trees.push(t); const k = key(x, z); (tgrid.get(k) || tgrid.set(k, []).get(k)).push(t);
  }
  tM = new Float32Array(trees.length * 16); tC = new Float32Array(trees.length); trees.forEach(writeTree);
  const tex = branchTex(), mk = (far) => { const m = new THREE.MeshLambertMaterial({ map: tex, alphaTest: far ? .22 : .38, side: THREE.DoubleSide }); m.onBeforeCompile = s => { use(s, ['uT']); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>\n{vec3 o=instanceMatrix[3].xyz;float k=position.y*position.y*.0022;transformed.x+=sin(uT*.9+o.x*.05+o.z*.03)*k+sin(uT*2.7+position.z*2.+o.x)*k*.25;transformed.z+=cos(uT*.7+o.z*.05)*k*.7;}`); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;').replace('#include <color_fragment>', 'float ch=vColor.r;diffuseColor.rgb*=mix(1.,.1,min(ch,1.));').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vec3(3.2,.5,.04)*vColor.g*smoothstep(.12,.02,dot(sampledDiffuseColor.rgb,vec3(.33)))*.6;'); }; return m; };
  const near = mk(0), far = mk(1), im = (g, m, n) => { const o = new THREE.InstancedMesh(g, m, n); o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.count = 0; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(o); return o; };
  const dn = G.quality === 'low' ? 6 : 7; sets = [[im(conifer(19, 7, 1), near, 900), im(conifer(8, 4, 1.2), far, trees.length)], [im(deadTree(5, 6), near, 700), im(deadTree(3, 3), far, trees.length)]]; sets[0][1].castShadow = sets[1][1].castShadow = false;
}
const _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _o = new THREE.Vector3();
export function writeTree(t) { _m.compose(t.p, t.q, _s.setScalar(t.s)); _m.toArray(tM, t.i * 16); tC[t.i] = t.ch; }
const near0 = { low: 60, medium: 95, high: 130 };
export function sortTrees(cam) { // choose near or far model for each tree
  const n = [[0, 0], [0, 0]], R0 = near0[G.quality], d = new THREE.Vector3(); cam.getWorldDirection(d); const cx = cam.position.x, cz = cam.position.z;
  for (const t of trees) {
    if (t.st === 9) continue; const dx = t.p.x - cx, dz = t.p.z - cz, ds = Math.hypot(dx, dz); if (ds > 45 && (dx * d.x + dz * d.z) < ds * .15) continue;
    const a = t.dead ? 1 : 0, l = ds < R0 && n[a][0] < (a ? 700 : 900) ? 0 : 1, o = sets[a][l], k = n[a][l]++; o.instanceMatrix.array.set(tM.subarray(t.i * 16, t.i * 16 + 16), k * 16); o.instanceColor.array[k * 3] = t.ch; o.instanceColor.array[k * 3 + 1] = t.burn > 0 ? 1 : 0;
  }
  for (let a = 0; a < 2; a++) for (let l = 0; l < 2; l++) { const o = sets[a][l]; o.count = n[a][l]; for (const b of [o.instanceMatrix, o.instanceColor]) { b.clearUpdateRanges(); b.addUpdateRange(0, o.count * b.itemSize); b.needsUpdate = true; } }
}
const active = new Set(), ax = new THREE.Vector3(), dq = new THREE.Quaternion();
export let burning = 0;
export function ignite(t) { if (t.burn > 0 || t.ch >= 1 || burning > 70 || t.p.y < 0) return; t.burn = 9 + R() * 9; burning++; active.add(t); }
export function topple(t, dx, dz, k = 1) { if (t.st) return; t.st = 1; t.fall = [dx, dz]; t.a = 0; t.av = .25 * k; t.q0 = t.q.clone(); G.stats.trees++; active.add(t); }
export function uproot(t, v) { if (t.st === 0) G.stats.trees++; t.st = 2; t.v = v.clone(); t.w = new THREE.Vector3(rr(-1, 1), rr(-.6, .6), rr(-1, 1)).multiplyScalar(2.2); t.rest = 0; active.add(t); }
export function stepTrees(dt) {
  for (const t of active) {
    let busy = false;
    if (t.burn > 0) {
      busy = true; t.burn -= dt; t.ch = Math.min(1, t.ch + dt * .22); const h = R() * 11 * t.s, n = _o.set(rr(-1.6, 1.6) * (1 - h / 15), h, rr(-1.6, 1.6) * (1 - h / 15)).applyQuaternion(t.q).add(t.p);
      if (R() < dt * 16) P.fire(n, 1.6 * t.s, 2.6); if (R() < dt * 4) P.smoke(n, 2.4, 3, 5); if (R() < dt * 9) P.ember(n, 3, 2);
      if (R() < dt * .12) treesNear(t.p.x, t.p.z, 8, o => { if (R() < .35) ignite(o); }); if (t.burn <= 0) burning--;
    }
    if (t.st === 1) { busy = true; t.av += Math.sin(t.a + .06) * 1.7 * dt; t.a += t.av * dt; const sl = Math.atan2(hAt(t.p.x + t.fall[0] * 7, t.p.z + t.fall[1] * 7) - t.p.y, 7), lim = 1.53 - sl; if (t.a > lim) { t.a = lim; t.st = 3; for (let i = 1; i < 6; i++) P.dust(_o.set(t.p.x + t.fall[0] * i * 2 * t.s, 0, t.p.z + t.fall[1] * i * 2 * t.s).setY(hAt(_o.x, _o.z)), 2, 2); G.audio?.thud(t.p, .5); } t.q.setFromAxisAngle(ax.set(t.fall[1], 0, -t.fall[0]), t.a).multiply(t.q0); }
    if (t.st === 2) { // flung: spin around the middle of the trunk
      busy = true; const mid = _o.set(0, 6 * t.s, 0).applyQuaternion(t.q).add(t.p); t.v.y -= 20 * dt; mid.addScaledVector(t.v, dt); const wl = t.w.length(); if (wl > .01) t.q.premultiply(dq.setFromAxisAngle(ax.copy(t.w).divideScalar(wl), wl * dt)).normalize();
      ax.set(0, 1, 0).applyQuaternion(t.q); const e = Math.abs(ax.y) * 6 * t.s + .4, g = hAt(mid.x, mid.z);
      if (mid.y - e < g) { mid.y = g + e; if (t.v.y < -7) { P.dust(mid.clone().setY(g), 4, 5); G.audio?.thud(mid, .6); } t.v.y = Math.abs(t.v.y) * .18; t.v.x *= .7; t.v.z *= .7; t.w.multiplyScalar(.55); const f = ax.clone().setY(0).normalize(); if (Math.abs(ax.y) > .06) t.q.premultiply(dq.setFromUnitVectors(ax, ax.clone().lerp(f, Math.min(1, dt * 5)).normalize())); t.rest += dt; if (t.rest > 1.4 && t.v.lengthSq() < 3) t.st = 3; }
      t.p.copy(mid).sub(_o.set(0, 6 * t.s, 0).applyQuaternion(t.q));
    }
    writeTree(t); if (!busy) active.delete(t);
  }
}

// ---------- Time of day ----------
let day = Math.PI - .3; const C1 = new THREE.Color(), mix = (o, a, b, t) => o.setRGB(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t));
let sun, hemi, pm, envS, envRT, envT = 0;
export function setDay(a) { day = a; envT = 0; }
export const getDay = () => day % (Math.PI * 2);
export function lightWorld(dt, focus, renderer, scene) {
  day += dt * Math.PI * 2 / 900; const s = Math.sin(day), c = Math.cos(day), nt = smooth(.02, -.12, s), d = U.uSunD.value.set(c * .55, s, c * .8).normalize(); if (s < -.04) d.negate(); d.y = Math.max(d.y, .06); d.normalize();
  const up = smooth(.05, .55, s), g = U.uRage.value; U.uNight.value = nt;
  if (s < -.04) mix(U.uSunC.value, [0, 0, 0], [1.15, 1.6, 2.5], smooth(-.04, -.2, s)); else { mix(U.uSunC.value, [5., 1.85, .62], [4.2, 3.5, 2.7], up); U.uSunC.value.multiplyScalar(smooth(-.04, .06, s)); }
  mix(U.uHor.value, [.155, .118, .108], [.19, .215, .24], up); mix(C1, [.155, .118, .108], [.022, .033, .055], nt); U.uHor.value.lerp(C1, nt);
  mix(U.uZen.value, [.028, .04, .068], [.05, .08, .13], up); mix(C1, [0, 0, 0], [.008, .013, .032], 1); U.uZen.value.lerp(C1, nt);
  U.uHor.value.lerp(C1.setRGB(.34, .06, .03), g * .75); U.uZen.value.lerp(C1.setRGB(.05, .008, .008), g * .8); { const k = U.uWet.value; U.uSunC.value.multiplyScalar(1 - .6 * k); U.uHor.value.lerp(C1.setRGB(.125, .14, .165).multiplyScalar(lerp(1, .34, nt)), k * .75); U.uZen.value.multiplyScalar(1 - .35 * k); if (U.uZap.value > 0) { const z = U.uZap.value * .09; U.uHor.value.r += z * .7; U.uHor.value.g += z * .85; U.uHor.value.b += z; } U.uFogD.value = .0015 * (1 + 1.1 * k); }
  U.uAmb.value.copy(U.uHor.value).lerp(U.uZen.value, .4).multiplyScalar(2.6);
  sun.color.copy(U.uSunC.value); sun.intensity = 1; hemi.color.copy(U.uAmb.value); hemi.groundColor.copy(U.uHor.value).multiplyScalar(.35); scene.fog.color.copy(U.uHor.value); scene.fog.density = U.uFogD.value;
  const tx = 150 / 2048 * 2; const fx = Math.round(focus.x / tx) * tx, fz = Math.round(focus.z / tx) * tx; sun.target.position.set(fx, hAt(fx, fz), fz); sun.position.copy(sun.target.position).addScaledVector(d, 180); sun.target.updateMatrixWorld();
  envT -= dt; if (envT <= 0) { envT = 25; const old = envRT; envRT = pm.fromScene(envS, 0, .1, 100); scene.environment = envRT.texture; old?.dispose(); }
}
export function lodTerrain(cam) { for (const c of chunks) { const d = Math.hypot(cam.position.x - c.position.x - 64, cam.position.z - c.position.z - 64); c.geometry = geos[d < 170 ? 0 : d < 380 ? 1 : d < 760 ? 2 : 3]; } }

export function initWorld(scene, renderer) {
  genHeights(); terrain(scene); sky(scene); water(scene); grass(scene); plantTrees(scene);
  sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; const ms = { low: 1024, medium: 2048, high: 3072 }[G.quality]; sun.shadow.mapSize.set(ms, ms); const sc = sun.shadow.camera; sc.left = sc.bottom = -75; sc.right = sc.top = 75; sc.near = 1; sc.far = 420; sun.shadow.bias = -.0006; sun.shadow.normalBias = .08; scene.add(sun, sun.target);
  hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 1.15); scene.add(hemi); scene.environmentIntensity = .55;
  envS = new THREE.Scene(); sky(envS); pm = new THREE.PMREMGenerator(renderer);
}

// ---------- Putting the valley back together, for trials ----------
let M0 = null, T0 = null, cold = -99;
export function saveWorld() { M0 = M.slice(); cold = H[1]; T0 = trees.map(t => [t.p.clone(), t.q.clone()]); }
export function resetWorld() {
  if (!M0) return; M.set(M0); rub.fill(0); for (let k = 0; k < HN * HN; k++) { H[k * 2] = H0[k]; H[k * 2 + 1] = cold; } dirty = [0, 0, HN - 1, HN - 1]; active.clear(); burning = 0;
  trees.forEach((t, i) => { if (!t.st && !t.ch && !(t.burn > 0)) return; t.p.copy(T0[i][0]); t.q.copy(T0[i][1]); t.st = t.ch = t.burn = 0; writeTree(t); });
}
