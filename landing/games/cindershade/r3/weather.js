// Storms: rain, wind, wet stone and lightning. While one is overhead, Stormcall hits harder, and something else may come with it.
import { THREE, G, U, GLSL, use, clamp, damp, rr, R } from './core.js';
import { hAt } from './world.js';
import { P, flash, lightning } from './fx.js';
import { audio } from './audio.js';
const a = new THREE.Vector3(), b = new THREE.Vector3(); let rain, splash, next = 240, left = 0, zapT = 6, said = 0; G.storm = null; G.wet = 0;
export function initWeather(scene) {
  const N = { low: 2600, medium: 5200, high: 8000 }[G.quality], g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const s = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) s[i] = R(); g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = N;
  rain = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...U },
    vertexShader: `uniform float uT,uWet;attribute vec4 aS;varying float vA;varying vec2 vU;void main(){if(aS.w>uWet){gl_Position=vec4(2.);return;}vec3 B=vec3(46.,26.,46.);float sp=21.+aS.w*8.;vec3 w=aS.xyz*B+vec3(uT*5.,-uT*sp,uT*2.);vec3 o=cameraPosition-B*.5;w=o+mod(w-o,B);vec3 d=normalize(vec3(5.,-sp,2.));vec3 v=normalize(cross(d,normalize(w-cameraPosition)));float ds=length(w-cameraPosition);w+=d*(position.y-.5)*(.55+aS.w*.5)+v*position.x*(.0045+ds*.0005);vU=position.xy;vA=smoothstep(23.,9.,ds)*smoothstep(.6,2.5,ds);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `uniform vec3 uAmb,uSunC;varying float vA;varying vec2 vU;void main(){gl_FragColor=vec4((uAmb*.36+uSunC*.05+.012)*vA*(1.-abs(vU.x))*smoothstep(0.,.3,vU.y)*smoothstep(1.,.7,vU.y),1.);}` })); rain.frustumCulled = false; rain.renderOrder = 23; rain.visible = false; scene.add(rain);
  const n2 = N / 3 | 0, h = new THREE.InstancedBufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); h.setIndex([0, 1, 2, 0, 2, 3]); h.setAttribute('aS', new THREE.InstancedBufferAttribute(s.slice(0, n2 * 4), 4)); h.instanceCount = n2;
  splash = new THREE.Mesh(h, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...U }, vertexShader: `${GLSL.height}\nuniform float uT,uWet;attribute vec4 aS;varying vec2 vU;varying float vA,vK;void main(){float k=uT*(1.6+aS.w)+aS.z*9.,n=floor(k);k=fract(k);vec2 r=fract(sin(vec2(aS.x+n*.137,aS.y+n*.219)*vec2(91.7,57.3))*4375.5);vec2 p=(r-.5)*26.,c=floor(cameraPosition.xz);p=c+p;float y=max(hq(p).r,-.02)+.05;vec3 w=vec3(p.x,y,p.y)+position*(.025+k*.10);vU=position.xz;vK=k;vA=(1.-k)*uWet*smoothstep(13.,5.,distance(p,cameraPosition.xz));gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`, fragmentShader: `uniform vec3 uAmb,uSunC;varying vec2 vU;varying float vA,vK;void main(){float d=length(vU),r=smoothstep(.22,.0,abs(d-.75));gl_FragColor=vec4((uAmb*.32+uSunC*.04+.004)*r*vA,1.);}` })); splash.frustumCulled = false; splash.renderOrder = 12; splash.visible = false; scene.add(splash);
}
export const callStorm = t => { left = Math.max(left, t); };
export const stormy = () => G.wet > .55;
export function stepWeather(dt, play) {
  if (play && G.storm == null) { if (left > 0) left -= dt; else if ((next -= dt) < 0) { left = rr(110, 160); next = rr(260, 420); } }
  const to = G.storm != null ? G.storm : left > 0 ? 1 : 0, was = G.wet; G.wet = damp(G.wet, to, G.storm != null ? .8 : .22, dt); if (to === 0 && G.wet < .01) G.wet = 0; U.uWet.value = G.wet; rain.visible = splash.visible = G.wet > .02;
  if (was <= .55 && G.wet > .55 && G.storm == null && play && G.time > said) { said = G.time + 60; G.say?.('A storm breaks over the valley'); audio.speak('storm', 1); }
  if (G.wet > .5 && (zapT -= dt) < 0) { zapT = rr(3.5, 11); const p = G.player.p, an = R() * 6.28, d = rr(160, 420); a.set(p.x + Math.cos(an) * d, 0, p.z + Math.sin(an) * d); a.y = Math.max(hAt(a.x, a.z), 0); b.set(a.x + rr(-60, 60), a.y + 260, a.z + rr(-60, 60)); lightning(b, a, 1.1, .5); U.uZap.value = 1; audio.thunder(a); if (d < 260) { flash(a.setY(a.y + 20), 0xbfd8ff, 9000, 260, .4); G.shake = Math.max(G.shake, .15); } }
  U.uZap.value = Math.max(0, U.uZap.value - dt * (3 + R() * 6));
}
