// Particles, light flashes, lightning, the beam, and the final screen pass.
import { THREE, G, U, GLSL, clamp, lerp, rr, R } from './core.js';
import { tint } from './meta.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// Each particle is written once; the graphics card then works out its whole flight.
const MAX = 14000, ST = 16, D = new Float32Array(MAX * ST).fill(-99); let head = 0, from = 0, count = 0, buf;
const K = { ember: 0, fire: 1, smoke: 2, dust: 3, pale: 4, void: 5, glow: 6 };
function put(kind, p, vx, vy, vz, life, s0, s1, drag, grav, bright = 1, delay = 0) {
  const o = head * ST; D[o] = p.x; D[o + 1] = p.y; D[o + 2] = p.z; D[o + 3] = G.time + delay; D[o + 4] = vx; D[o + 5] = vy; D[o + 6] = vz; D[o + 7] = life;
  D[o + 8] = s0; D[o + 9] = s1; D[o + 10] = kind; D[o + 11] = R(); D[o + 12] = drag; D[o + 13] = grav; D[o + 14] = bright; D[o + 15] = G.who; head = (head + 1) % MAX; count++;
}
const sph = () => { const a = R() * 6.283, y = rr(-1, 1), r = Math.sqrt(1 - y * y); return [Math.cos(a) * r, y, Math.sin(a) * r]; };
export const P = {
  put, K,
  ember(p, spread = 2, up = 1, n = 1, size = .05) { for (let i = 0; i < n; i++) { const d = sph(), s = R() * spread; put(0, p, d[0] * s, d[1] * s + up, d[2] * s, rr(.7, 2.4), size * rr(.6, 1.6), 0, .8, -1.5, rr(2, 6)); } },
  fall(p, vx, vz) { put(0, p, vx + rr(-.35, .35), rr(-.2, .5), vz + rr(-.35, .35), rr(.6, 1.7), rr(.005, .013), 0, 1.2, -3.4, rr(5, 14)); }, // sparks dropping from his fingers
  fire(p, size = 1, up = 2) { put(1, p, rr(-.5, .5), up * rr(.6, 1.3), rr(-.5, .5), rr(.5, 1.1), size * .5, size * 1.4, .8, .5, 1); },
  smoke(p, size = 2, life = 4, rise = 2) { put(2, p, rr(-.6, .6) + .8, rise * rr(.5, 1), rr(-.6, .6) + .4, life * rr(.7, 1.3), size * .5, size * 2.4, .35, .1, 1); },
  dust(p, spread = 3, n = 4, size = 2.2) { for (let i = 0; i < n; i++) { const a = R() * 6.283, s = R() * spread; put(3, p, Math.cos(a) * s, R() * spread * .5, Math.sin(a) * s, rr(1.4, 3.6), size * .4, size * rr(1.2, 2.2), 1.6, 0, 1); } },
  pale(p, spread = 2, n = 4, size = .06) { for (let i = 0; i < n; i++) { const d = sph(), s = R() * spread; put(4, p, d[0] * s, d[1] * s + 1, d[2] * s, rr(.5, 1.6), size * rr(.6, 1.5), 0, 1.6, .6, rr(2, 5)); } },
  glow(p, size, life, br = 3, kind = 6) { put(kind, p, 0, 0, 0, life, size, size * 1.2, 0, 0, br); },
  blast(p, r, gy) { // r = radius of the explosion in metres
    const q = clamp(r / 16, .15, 1.4), n = v => Math.ceil(v * q * (G.quality === 'low' ? .5 : 1));
    this.glow(p, r * 2.2, .14 + q * .1, 4.5);
    for (let i = 0; i < n(46); i++) { const d = sph(), s = r * rr(1, 3.4); put(1, p, d[0] * s, Math.abs(d[1]) * s * .9, d[2] * s, rr(.35, .8) + q * .5, r * .22, r * rr(.35, .7), 4.2, 1.5, 1.6); }
    for (let i = 0; i < n(30); i++) { const d = sph(), s = r * rr(.8, 2.4); put(2, p, d[0] * s, Math.abs(d[1]) * s + 2, d[2] * s, rr(2, 4) + q * 4, r * .25, r * rr(.7, 1.3), 2.4, .5, 1, rr(.05, .25)); }
    for (let i = 0; i < n(130); i++) { const d = sph(), s = r * rr(.6, 3.2) + 3; put(0, p, d[0] * s, Math.abs(d[1]) * s, d[2] * s, rr(.8, 3) + q, rr(.04, .11) + q * .05, 0, .7, -9, rr(3, 9)); }
    for (let i = 0; i < n(34); i++) { const a = R() * 6.283, s = r * rr(1.4, 3.2); put(3, { x: p.x, y: gy + .5, z: p.z }, Math.cos(a) * s, rr(.2, 2), Math.sin(a) * s, rr(1.6, 3.4) + q * 2, r * .15, r * rr(.4, .8), 2.1, .1, 1); }
  },
};
function particles(scene) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  buf = new THREE.InstancedInterleavedBuffer(D, ST); buf.setUsage(THREE.DynamicDrawUsage);['aP', 'aV', 'aS', 'aC'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(buf, 4, i * 4))); g.instanceCount = MAX;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...U },
    vertexShader: `uniform float uT;attribute vec4 aP,aV,aS,aC;varying vec2 vU;varying vec4 vI;varying vec3 vW;varying float vB,vQ;
void main(){vQ=aC.w;float t=uT-aP.w,a=t/aV.w;if(t<0.||a>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
 float k=max(aC.x,.001);vec3 w=aP.xyz+aV.xyz*(1.-exp(-k*t))/k+vec3(0.,.5*aC.y*t*t,0.);vec3 vel=aV.xyz*exp(-k*t)+vec3(0.,aC.y*t,0.);
 if(aS.z<.5||aS.z==4.||aS.z==5.)w+=.22*vec3(sin(t*4.+aS.w*40.),sin(t*3.+aS.w*70.),cos(t*3.5+aS.w*50.))*min(t,1.);
 float s=mix(aS.x,aS.y,pow(a,.45));vec4 mv=viewMatrix*vec4(w,1.);vec2 q=position.xy;
 if(aS.z<.5){s=aS.x*(1.-a*.6);vec2 vv=(viewMatrix*vec4(vel,0.)).xy;float l=length(vv);vec2 dn=l>.01?vv/l:vec2(0.,1.);s=max(s,-mv.z*.0011);q=(dn*q.y*(1.+min(l*.35,6.))+vec2(dn.y,-dn.x)*q.x)*s;}
 else{float r=aS.w*6.28+(aS.z==2.?t*.25*(aS.w-.5):0.);if(aS.z==6.)r=0.;q=mat2(cos(r),sin(r),-sin(r),cos(r))*q*s;}
 mv.xy+=q;vU=position.xy;vI=vec4(a,aS.z,aS.w,aC.z);vW=w;vB=smoothstep(.5,2.6,-mv.z/max(1.,s*.75));if(aS.z<.5)vB=1.;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `${GLSL.env}${GLSL.em}${GLSL.em2}uniform sampler2D tNoise;varying vec2 vU;varying vec4 vI;varying vec3 vW;varying float vB,vQ;
void main(){float d=length(vU);if(d>1.)discard;float a=vI.x,k=vI.y,s=vI.z;vec4 o=vec4(0.);bool cold=k>6.5;if(cold)k=1.;
 if(k<.5){float g=pow(1.-d,1.5);o.rgb=mix(vec3(1.,.42,.08),vec3(.9,.06,.01),a)*vI.w*g*(1.-a)*(1.-a*.3)*(.7+.3*sin(uT*30.+s*90.));}
 else if(k<1.5){vec2 u=vU*.17+vec2(s*7.,s*3.-a*.12);float n=texture(tNoise,u).g*.6+texture(tNoise,u*2.7+.3).r*.4;float f=(1.-d)*1.5+n*1.3-.62-a*1.45;float v=clamp(f*1.6,0.,1.);
  float h=v*(1.-a*.75);vec3 c=mix(vec3(.55,.02,.0),vec3(1.5,.24,.015),smoothstep(.05,.45,h));c=mix(c,vec3(2.7,.98,.2),smoothstep(.45,.95,h));o.rgb=c*v*vI.w;o.a=v*(.4*a+.35);}
 else if(k<3.5){vec2 u=vU*.21+vec2(s*7.,s*5.+a*.06);float n=texture(tNoise,u).r*.65+texture(tNoise,u*2.3+.2).g*.35;float f=smoothstep(.0,.55,(1.-d)*1.1+n*.95-.72);
  float al=f*(k<2.5?.62:.4)*smoothstep(0.,.08,a)*pow(1.-a,1.3);float n2=texture(tNoise,u+uSunD.xy*vec2(.05,.06)).r;float lit=clamp((n-n2)*3.5+.5,0.,1.);
  vec3 b=k<2.5?vec3(.055,.05,.05):vec3(.24,.2,.16);vec3 c=b*(uAmb*.8+uSunC*lit*.42);if(k<2.5)c+=em(vec3(1.7,.25,.02))*pow(max(1.-a*5.,0.),2.)*n;c=fogIt(c,vW);o=vec4(c*al,al);}
 else if(k<4.5){o.rgb=vec3(.3,.85,1.)*vI.w*pow(1.-d,1.6)*(1.-a);}
 else if(k<5.5){o.rgb=vec3(.75,.05,.02)*vI.w*pow(1.-d,1.6)*(1.-a);}
 else{o.rgb=vec3(1.,.5,.17)*vI.w*pow(1.-d,2.4)*(1.-a)*(1.-a);}
 if(cold)o.rgb=vec3(o.b*.9+o.g*.25,o.g*1.35+o.r*.1,o.r*1.25);else if(k<1.5||k>5.5)o.rgb=vQ>.5?em2(o.rgb):em(o.rgb);gl_FragColor=o*vB;}`
  });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 20; scene.add(o);
}
function flushParticles() {
  if (!count) return; buf.clearUpdateRanges(); if (count >= MAX) buf.addUpdateRange(0, MAX * ST); else if (from + count <= MAX) buf.addUpdateRange(from * ST, count * ST); else { buf.addUpdateRange(from * ST, (MAX - from) * ST); buf.addUpdateRange(0, (from + count - MAX) * ST); }
  buf.needsUpdate = true; from = head; count = 0;
}

// A fixed pool of lights, so flashes never cause a stutter
const lights = [];
export function flash(p, color, power, range, life) { color = tint(color); power *= lerp(.75, .4, U.uNight.value); let l = lights[0]; for (const q of lights) if (q.k < l.k) l = q; l.o.position.copy(p); l.o.color.set(color); l.pw = power; l.o.distance = range; l.life = life; l.k = 1; }

// Lightning
const bolts = []; const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3();
export function lightning(a, b, width = .5, life = .4) {
  const o = bolts.find(q => q.t <= 0) || bolts[0]; o.t = o.life = life; const pts = [], n = 26, L = a.distanceTo(b), sub = (p, q, w, n, j) => { let ox = 0, oy = 0, oz = 0; const r = []; for (let i = 0; i <= n; i++) { const t = i / n, e = Math.min(t * 6, (1 - t) * 6, 1); ox += rr(-1, 1) * j; oy += rr(-.3, .3) * j; oz += rr(-1, 1) * j; r.push([lerp(p.x, q.x, t) + ox * e, lerp(p.y, q.y, t) + oy * e, lerp(p.z, q.z, t) + oz * e, w * (.5 + .5 * (1 - t))]); } pts.push(r); return r; };
  const m = sub(a, b, width, n, L * .022); for (let i = 0; i < 4; i++) { const s = m[4 + (R() * 16 | 0)], c = { x: s[0], y: s[1], z: s[2] }; sub(c, { x: c.x + rr(-.2, .2) * L, y: c.y - L * rr(.08, .22), z: c.z + rr(-.2, .2) * L }, width * .35, 9, L * .014); }
  o.pts = pts;
}
function drawBolt(o, cam) {
  const p = o.mesh.geometry.attributes.position, uv = o.mesh.geometry.attributes.uv; let k = 0; const add = (v, s, u) => { p.setXYZ(k, v.x, v.y, v.z); uv.setXY(k++, u, s); };
  for (const r of o.pts) for (let i = 0; i < r.length - 1 && k < 400; i++) { const a = r[i], b = r[i + 1]; v1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); v2.set(cam.position.x - a[0], cam.position.y - a[1], cam.position.z - a[2]); v1.cross(v2).normalize(); const q = [[a, -1], [a, 1], [b, 1], [a, -1], [b, 1], [b, -1]]; for (const [e, s] of q) add(v3.set(e[0], e[1], e[2]).addScaledVector(v1, s * e[3] * 2.4), s, 0); }
  o.mesh.geometry.setDrawRange(0, k); p.needsUpdate = uv.needsUpdate = true;
}

export const beam = { on: 0, a: new THREE.Vector3(), b: new THREE.Vector3() }, beam2 = { on: 0, a: new THREE.Vector3(), b: new THREE.Vector3() }; let beamMesh;
export const hole = { p: new THREE.Vector3(), k: 0 }; let holeMesh, discMesh;
const shocks = []; export function shock(p, str = 1, speed = 1) { shocks.push({ p: p.clone(), t: 0, str, speed }); if (shocks.length > 3) shocks.shift(); }

export function initFx(scene) {
  particles(scene);
  for (let i = 0; i < 4; i++) { const o = new THREE.PointLight(0xff7722, 0, 40, 1.6); scene.add(o); lights.push({ o, k: 0, life: 1, pw: 0 }); }
  const bm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 1 } }, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: GLSL.em + 'varying vec2 vU;uniform float uK;void main(){float d=abs(vU.y);float c=smoothstep(.24,.05,d);gl_FragColor=vec4((em(vec3(1.,.28,.05))*pow(max(1.-d,0.),2.6)*3.+vec3(5.,3.6,2.4)*c)*uK,1.);}' });
  for (let i = 0; i < 10; i++) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(1302), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(868), 2)); const mesh = new THREE.Mesh(g, bm.clone()); for (const k of ['uEa', 'uEb', 'uEm']) mesh.material.uniforms[k] = U[k]; mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 22; scene.add(mesh); bolts.push({ mesh, t: 0, life: 1, pts: [] }); }
  const cg = new THREE.CylinderGeometry(1, 1, 1, 20, 40, true); cg.rotateX(Math.PI / 2); cg.translate(0, 0, .5);
  beamMesh = new THREE.Mesh(cg, new THREE.ShaderMaterial({ // black core wrapped in fire
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...U, uL: { value: 1 }, uK: { value: 0 } },
    vertexShader: 'uniform float uT,uL,uK;uniform sampler2D tNoise;varying vec2 vU;varying float vF,vZ;void main(){float z=position.z*uL;float n=texture(tNoise,vec2(z*.05-uT*2.2,uv.x)).r;float r=(.13+.22*n+z*.009+.2*smoothstep(uL-3.,uL,z))*uK*min(1.,.25+z*.6);vec4 w=modelMatrix*vec4(position.xy*r,position.z*uL,1.);vec3 N=normalize(mat3(modelMatrix)*vec3(normal.xy,0.));vF=abs(dot(N,normalize(cameraPosition-w.xyz)));vU=vec2(uv.x,z);vZ=z;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: GLSL.em + 'uniform float uT,uK;uniform sampler2D tNoise;varying vec2 vU;varying float vF,vZ;void main(){float n=texture(tNoise,vec2(vU.x*2.,vU.y*.09-uT*3.)).g;float core=smoothstep(.72,1.05,vF+n*.25);vec3 c=mix(vec3(8.,2.1,.25),vec3(3.,.25,.02),n)*(1.-core*.95)*smoothstep(.0,.3,vF);gl_FragColor=vec4(em(c)*uK,core*.92*uK);}'
  })); beamMesh.frustumCulled = false; beamMesh.renderOrder = 21; beamMesh.visible = false; scene.add(beamMesh); beam.m = beamMesh; beam2.m = beamMesh.clone(); { const q = beamMesh.material.clone(); for (const k in U) q.uniforms[k] = U[k]; q.uniforms.uEa = U.uFa; q.uniforms.uEb = U.uFb; q.uniforms.uEm = U.uFm; beam2.m.material = q; } scene.add(beam2.m);
  holeMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 30), new THREE.ShaderMaterial({ transparent: true, uniforms: { uEa: U.uEa, uEb: U.uEb, uEm: U.uEm }, vertexShader: 'varying vec3 vN,vV;void main(){vec4 w=modelMatrix*vec4(position,1.);vN=normalize(mat3(modelMatrix)*normal);vV=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: GLSL.em + 'varying vec3 vN,vV;void main(){float f=clamp(1.-abs(dot(normalize(vN),normalize(vV))),0.,1.);gl_FragColor=vec4(em(vec3(6.,1.1,.15))*pow(f,5.),1.);}' })); holeMesh.visible = false; scene.add(holeMesh);
  discMesh = new THREE.Mesh(new THREE.RingGeometry(1.15, 4.2, 90, 6), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...U, uK: { value: 0 } }, vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: GLSL.em + 'uniform float uT,uK;uniform sampler2D tNoise;varying vec3 vP;void main(){float r=length(vP.xy),a=atan(vP.y,vP.x)/6.2832;float n=texture(tNoise,vec2(a*3.+uT*.9/r+r*.35,r*.22)).g*texture(tNoise,vec2(a*2.+uT*.5,r*.6)).r*2.;float e=smoothstep(1.15,1.35,r)*smoothstep(4.2,1.7,r);gl_FragColor=vec4(em(mix(vec3(1.4,.08,.01),vec3(5.,1.9,.5),e*n))*e*n*2.*uK,1.);}' })); discMesh.visible = false; discMesh.renderOrder = 21; scene.add(discMesh);
}
export function stepFx(dt, cam, handLight) {
  for (const l of lights) { l.k = Math.max(0, l.k - dt / l.life); l.o.intensity = l.pw * l.k * l.k; }
  if (handLight && lights.every(l => l.k > 0) === false) { const l = lights.find(l => l.k <= 0); l.o.position.copy(handLight.p); l.o.color.set(G.light || 0xff6a1c); l.o.distance = 9 + handLight.k * 14; l.o.intensity = (1.3 + handLight.k * 26) * (.8 + .2 * Math.sin(G.time * 17) * Math.sin(G.time * 7.3)); }
  for (const b of bolts) { b.t -= dt; b.mesh.visible = b.t > 0; if (b.t > 0) { b.mesh.material.uniforms.uK.value = Math.pow(b.t / b.life, 1.2) * (R() < .25 ? .35 : 1) * 1.6; drawBolt(b, cam); } }
  for (const b of [beam, beam2]) { const m = b.m; m.visible = b.on > .02; if (m.visible) { m.position.copy(b.a); m.lookAt(b.b); m.material.uniforms.uL.value = b.a.distanceTo(b.b); m.material.uniforms.uK.value = b.on; } }
  holeMesh.visible = discMesh.visible = hole.k > .01; holeMesh.position.copy(hole.p); discMesh.position.copy(hole.p); holeMesh.scale.setScalar(hole.k * 1.7); discMesh.scale.setScalar(hole.k * 1.9); discMesh.rotation.set(-1.25 + Math.sin(G.time) * .08, .22, 0); discMesh.material.uniforms.uK.value = hole.k;
  for (let i = shocks.length; i--;) { shocks[i].t += dt * shocks[i].speed; if (shocks[i].t > .75) shocks.splice(i, 1); }
}

// ---------- Final image ----------
let comp, bloom, fin;
export function initPost(renderer, scene, cam) {
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: G.quality === 'low' ? 0 : 4 });
  comp = new EffectComposer(renderer, rt); comp.addPass(new RenderPass(scene, cam)); comp.addPass(new ShaderPass(new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform sampler2D tDiffuse;varying vec2 vU;void main(){vec3 c=texture2D(tDiffuse,vU).rgb;if(c.r!=c.r||c.g!=c.g||c.b!=c.b)c=vec3(0.);gl_FragColor=vec4(clamp(c,0.,60.),1.);}' }))); /* one bad pixel would otherwise spread through the glow */ bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .32, .6, 1.2); comp.addPass(bloom);
  fin = new ShaderPass(new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, tNoise: U.tNoise, uT: U.uT, uEa: U.uEa, uEb: U.uEb, uEm: U.uEm, uS: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uH: { value: new THREE.Vector4() }, uSun: { value: new THREE.Vector4() }, uAsp: { value: 1 }, uHurt: { value: 0 }, uFlash: { value: 0 }, uRush: { value: 0 }, uExp: { value: 1 }, uSat: { value: 1 } }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `${GLSL.em}uniform sampler2D tDiffuse,tNoise;uniform float uT,uAsp,uHurt,uFlash,uRush,uExp,uSat;uniform vec4 uS[3],uH,uSun;varying vec2 vU;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 u=vU,as=vec2(uAsp,1.);
 for(int i=0;i<3;i++){vec2 d=(u-uS[i].xy)*as;float l=length(d);float w=l-uS[i].z;u-=normalize(d+1e-5)/as*uS[i].w*exp(-w*w*380.);}
 if(uH.w>0.){vec2 d=(u-uH.xy)*as;float l=length(d);float k=uH.z*uH.z/(l*l+uH.z*uH.z*.3)*uH.w;float a=k*.55;d=mat2(cos(a),sin(a),-sin(a),cos(a))*d*(1.-k*.16);u=uH.xy+d/as;}
 vec2 c=vU-.5;float ca=(.0012+uRush*.006+uFlash*.004)*dot(c,c)*4.;u-=c*uRush*.03*dot(c,c)*4.;
 vec3 o=vec3(texture2D(tDiffuse,u+c*ca).r,texture2D(tDiffuse,u).g,texture2D(tDiffuse,u-c*ca).b);
 if(uSun.w>0.){vec2 st=(uSun.xy-u)/18.*.85,p=u+st*fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.2)))*43758.5);float w=1.;vec3 s=vec3(0.);for(int i=0;i<18;i++){float t=min(texture2D(tDiffuse,p).b,3.);s+=max(t-.75,0.)*vec3(1.25,1.,.8)*w;w*=.92;p+=st;}o+=s/18.*uSun.w;}
 o*=uExp;o+=uFlash*em(vec3(1.,.5,.25))*.5;
 float vg=1.-dot(c,c)*1.05;o*=vg;
 float lum=dot(o,vec3(.25,.6,.15));o=mix(vec3(lum),o,.86*uSat);o=mix(o*vec3(.9,.98,1.1),o*vec3(1.06,1.,.92),smoothstep(.0,.6,lum));
 o=aces(o);o=mix(o,vec3(.35,.01,.0)*(.3+lum),uHurt*smoothstep(.12,.6,dot(c,c)*1.6));
 o=pow(o,vec3(1./2.2));o+=(fract(sin(dot(gl_FragCoord.xy+fract(uT)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.022;
 gl_FragColor=vec4(o,1.);}`
  })); comp.addPass(fin); return comp;
}
export function resizePost(w, h, pr) { comp.setPixelRatio(pr); comp.setSize(w, h); bloom.setSize(w * pr, h * pr); fin.uniforms.uAsp.value = w / h; }
export const post = { hurt: 0, flash: 0, rush: 0, sat: 1 };
export const dbg = () => ({ D, head, G });
export function renderPost(cam, dt) {
  flushParticles();
  const u = fin.uniforms, pr = (p, o) => { v1.copy(p).applyMatrix4(cam.matrixWorldInverse); const z = -v1.z; v1.applyMatrix4(cam.projectionMatrix); o.x = v1.x * .5 + .5; o.y = v1.y * .5 + .5; return z; };
  for (let i = 0; i < 3; i++) { const s = shocks[i], o = u.uS.value[i]; if (!s) { o.w = 0; continue; } const z = pr(s.p, o); o.z = s.t * Math.min(1.8, 46 / Math.max(z, 8)); o.w = z > 0 ? s.str * .014 * (1 - s.t / .75) : 0; }
  if (hole.k > .01) { const z = pr(hole.p, u.uH.value); u.uH.value.z = clamp(hole.k * 4.2 / Math.max(z, 1), 0, .6); u.uH.value.w = z > 0 ? hole.k : 0; } else u.uH.value.w = 0;
  v2.copy(cam.position).addScaledVector(U.uSunD.value, 900); const z = pr(v2, u.uSun.value), e = Math.max(Math.abs(u.uSun.value.x - .5), Math.abs(u.uSun.value.y - .5)); u.uSun.value.w = z > 0 && G.quality !== 'low' ? clamp(1.5 - e * 1.4) * (U.uNight.value > .5 ? .2 : .32) : 0;
  post.flash = Math.max(0, post.flash - dt * 3.5); u.uHurt.value = post.hurt; u.uFlash.value = post.flash; u.uRush.value = post.rush; u.uSat.value = post.sat; u.uExp.value = lerp(1.0 + .5 * U.uWet.value, 1.75 + .25 * U.uWet.value, U.uNight.value); comp.render(dt);
}
