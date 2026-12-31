// 會動的東西：煙、火花、煙火、光暈、火焰。每一種都是一次畫完的 instancing。
import * as THREE from 'three';
import { canvasTex, clamp, hash, lerp, smooth } from './kit.js';

/** 可以無縫拼接的雜訊貼圖，煙和火共用。 */
const noiseTex = (() => {
  const N = 128, d = new Uint8Array(N * N * 4), v = (x, y, n, s) => hash(((x % n) + n) % n + (((y % n) + n) % n) * 57.3 + s * 911);
  const oct = (x, y, n, s) => { const fx = (x / N) * n, fy = (y / N) * n, i = Math.floor(fx), j = Math.floor(fy), a = smooth(0, 1, fx - i), b = smooth(0, 1, fy - j); return lerp(lerp(v(i, j, n, s), v(i + 1, j, n, s), a), lerp(v(i, j + 1, n, s), v(i + 1, j + 1, n, s), a), b); };
  const f = (x, y, s) => (oct(x, y, 4, s) * 8 + oct(x, y, 8, s + 1) * 4 + oct(x, y, 16, s + 2) * 2 + oct(x, y, 32, s + 3)) / 15;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let k = 0; k < 4; k++) d[(y * N + x) * 4 + k] = clamp((f(x, y, k * 9) - 0.5) * 1.7 + 0.5, 0, 1) * 255;
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
})();

class Sprites {
  constructor(max, layout, vs, fs, blending, uniforms = {}) {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    this.max = max; this.n = 0; this.buf = layout.map(([name, size]) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; });
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, blending, uniforms: { uNoise: { value: noiseTex }, ...uniforms } })); this.mesh.frustumCulled = false; this.u = this.mesh.material.uniforms;
  }
  begin() { this.n = 0; }
  end() { this.mesh.geometry.instanceCount = this.n; this.mesh.visible = this.n > 0; for (const a of this.buf) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true; } }
}

/** 煙：帶一點體積感，下方會被火光照亮。 */
export class Puffs extends Sprites {
  constructor(max = 520) {
    super(max, [['a', 4], ['b', 4], ['col', 3]],
      'attribute vec4 a; attribute vec4 b; attribute vec3 col; varying vec2 vQ; varying vec4 vB; varying vec3 vC; varying vec2 vR; void main(){ vQ=position.xy*2.; vB=b; vC=col; float c=cos(b.x),s=sin(b.x); vR=vec2(c,s); vec2 p=mat2(c,s,-s,c)*position.xy*a.w*2.; gl_Position=projectionMatrix*viewMatrix*vec4(a.xyz+vec3(p,0.),1.); }',
      `varying vec2 vQ; varying vec4 vB; varying vec3 vC; varying vec2 vR; uniform sampler2D uNoise; uniform vec3 uKey,uAmb,uDir;
      void main(){ vec2 u=vQ*.32+vB.w*vec2(3.7,9.1); vec4 t=texture2D(uNoise,u); float t2=texture2D(uNoise,u*2.7+.3).g; float r=length(vQ); float d=1.-r+(t.r-.5)*.75+(t2-.5)*.3; float al=smoothstep(.02,.5,d)*smoothstep(1.,.86,r)*vB.y; if(al<.004) discard;
        vec3 n=vec3(vQ+vec2(t.g-.5,t.b-.5)*1.5,sqrt(max(0.,1.-r*r))*.9+.1); n.xy=mat2(vR.x,vR.y,-vR.y,vR.x)*n.xy; n=normalize(n);
        vec3 c=vC*(uAmb*(.6+.4*n.y)+uKey*pow(max(dot(n,uDir)*.6+.4,0.),1.5)); float h=vB.z; c+=mix(vec3(1.,.2,.03),vec3(1.,.62,.24),h)*h*(.35+1.6*max(-n.y*.7+.3,0.))*(1.+t2)*.95; gl_FragColor=vec4(c,al); }`,
      THREE.NormalBlending, { uKey: { value: new THREE.Color(1, 1, 1) }, uAmb: { value: new THREE.Color(0.2, 0.2, 0.3) }, uDir: { value: new THREE.Vector3(0, 1, 0) } });
  }
  push(x, y, z, size, rot, alpha, heat, seed, c) { if (this.n >= this.max || alpha <= 0) return; const i = this.n++, [a, b, k] = this.buf; a.setXYZW(i, x, y, z, size); b.setXYZW(i, rot, alpha, heat, seed); k.setXYZ(i, c.r, c.g, c.b); }
}
/** 光條：火花、煙火的尾巴。 */
export class Streaks extends Sprites {
  constructor(max = 3200) {
    super(max, [['p0', 3], ['p1', 3], ['col', 4]],
      'attribute vec3 p0; attribute vec3 p1; attribute vec4 col; varying vec2 vQ; varying vec3 vC; void main(){ vQ=vec2(position.x*2.,position.y+.5); vC=col.rgb; vec2 d=p0.xy-p1.xy; float l=length(d); d=l>1e-3?d/l:vec2(0.,1.); vec3 p=mix(p1,p0,position.y+.5); p.xy+=d*(position.y)*col.a*1.6+vec2(d.y,-d.x)*position.x*col.a*2.; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
      'varying vec2 vQ; varying vec3 vC; void main(){ float a=exp(-vQ.x*vQ.x*5.)*smoothstep(0.,1.,vQ.y)*smoothstep(1.,.93,vQ.y); gl_FragColor=vec4(vC*a,1.); }', THREE.AdditiveBlending);
  }
  push(x, y, z, tx, ty, tz, w, r, g, b) { if (this.n >= this.max) return; const i = this.n++, [p, q, k] = this.buf; p.setXYZ(i, x, y, z); q.setXYZ(i, tx, ty, tz); k.setXYZW(i, r, g, b, w); }
}
export class Halos extends Sprites {
  constructor(max = 160) {
    super(max, [['a', 4], ['col', 4]],
      'attribute vec4 a; attribute vec4 col; varying vec2 vQ; varying vec4 vC; void main(){ vQ=position.xy*2.; vC=col; gl_Position=projectionMatrix*viewMatrix*vec4(a.xyz+vec3(position.xy*a.w*2.,0.),1.); }',
      'varying vec2 vQ; varying vec4 vC; void main(){ float r=length(vQ); float g=pow(max(1.-r,0.),2.4); float ring=exp(-pow((r-.72)*22.,2.)); gl_FragColor=vec4(vC.rgb*mix(g,ring+g*.35,vC.a),1.); }', THREE.AdditiveBlending);
  }
  push(x, y, z, size, c, k = 1, ring = 0) { if (this.n >= this.max) return; const i = this.n++, [a, b] = this.buf; a.setXYZW(i, x, y, z, size); b.setXYZW(i, c.r * k, c.g * k, c.b * k, ring); }
}

/* ---------- 煙火 ---------- */
const DIRS = Array.from({ length: 150 }, (_, i) => { const y = 1 - (2 * i + 1) / 150, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r, 0.86 + hash(i) * 0.2, hash(i + 500)]; });
export const LIFE = 2.3;
/** b: { x, y, z, r, t, a 轉角, kind, c, c2 }，座標已經是 3D 的。 */
export function firework(b, streaks, halos) {
  const { t } = b, q = t / LIFE, willow = b.kind === 'willow', drag = willow ? 1.7 : 2.7, go = (s) => (1 - Math.exp(-drag * Math.max(0, s))) / (1 - Math.exp(-drag * LIFE)), g = willow ? 62 : 30, tail = willow ? 0.34 : 0.15;
  const d1 = go(t) * b.r, s = Math.max(0, t - tail), d0 = go(s) * b.r, y1 = -g * t * t * 0.5, y0 = -g * s * s * 0.5, ca = Math.cos(b.a), sa = Math.sin(b.a), hot = Math.exp(-t * 5), dim = (1 - q) ** 1.6, w = b.r * (willow ? 0.016 : 0.02);
  if (t < 0.5) halos.push(b.x, b.y, b.z, b.r * 1.5, b.c, 0.7 * Math.exp(-t * 9));
  const n = b.kind === 'ring' ? 54 : DIRS.length;
  for (let i = 0; i < n; i++) {
    let dx, dy, dz, k = 1, tw = 0;
    if (b.kind === 'ring') { const a = (i / n) * 6.2832; dx = Math.cos(a); dy = Math.sin(a) * 0.42; dz = Math.sin(a) * 0.9; const u = dx * ca - dy * sa; dy = dx * sa + dy * ca; dx = u; } else { const v = DIRS[i]; dx = v[0] * ca - v[2] * sa; dz = v[0] * sa + v[2] * ca; dy = v[1]; k = v[3]; tw = v[4]; }
    const inner = b.kind === 'peony' && i % 3 === 0; if (inner) k *= 0.5;
    const fl = q > 0.45 ? 0.35 + 1.3 * Math.abs(Math.sin(t * 26 + tw * 40)) : 1, e = dim * fl * (willow ? 4.6 : 6) * lerp(0.07, 1, smooth(0.02, 0.42, t)), c = inner ? b.c2 : b.c;
    streaks.push(b.x + dx * d1 * k, b.y + dy * d1 * k + y1, b.z + dz * d1 * k, b.x + dx * d0 * k, b.y + dy * d0 * k + y0, b.z + dz * d0 * k, w, (c.r + hot * 2) * e, (c.g + hot * 1.7) * e, (c.b + hot * 1.3) * e);
  }
}

/* ---------- 引擎火焰 ---------- */
export function makeFlame() {
  const g = new THREE.PlaneGeometry(1, 1); g.translate(0, -0.5, 0);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uNoise: { value: noiseTex }, uTime: { value: 0 }, uVac: { value: 0 }, uPow: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vUv; uniform sampler2D uNoise; uniform float uTime,uVac,uPow;
      void main(){ float v=clamp(1.-vUv.y,.0005,1.), x=(vUv.x-.5)*2.; float t=uTime;
        float n=texture2D(uNoise,vec2(x*.42+.1,v*.85-t*1.9)).r, m=texture2D(uNoise,vec2(x*.9+.37,v*1.9-t*3.4)).g, f=texture2D(uNoise,vec2(x*2.1,v*3.6-t*5.2)).b;
        float w=mix(.19+.2*v-.12*v*v,.2+.78*pow(v,.62),uVac); float e=abs(x+(n-.5)*.42*v)/w;
        float body=(1.-smoothstep(.1,1.08,e+(m-.42)*1.25*v+(f-.5)*.35)); float len=1.-smoothstep(mix(.3,.02,uVac)+.42*n,mix(1.,.94,uVac),v); float a=body*len;
        float core=exp(-e*e*7.)*exp(-v*mix(5.2,6.,uVac)); float dia=pow(.5+.5*cos(v*58.-.6),3.)*exp(-e*e*13.)*exp(-v*4.6)*(1.-uVac);
        vec3 c=mix(vec3(.9,.09,.015),vec3(1.,.36,.06),smoothstep(.2,.95,a+m*.3-v*.35)); c=mix(c,mix(vec3(.2,.3,.95),vec3(.95,.55,.35),exp(-v*5.)),uVac*.85);
        c*=a*mix(1.25,.5,uVac)*(.65+.7*f); c+=vec3(1.,.62,.26)*core*mix(2.3,1.8,uVac)+vec3(.8,.85,1.)*dia*1.7; c*=smoothstep(0.,.015,v)*(.75+.35*uPow); gl_FragColor=vec4(c,1.); }` }));
  m.frustumCulled = false; m.renderOrder = 6; return m;
}
/** 沖天炮的保護罩 */
export function makeShield() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uNoise: { value: noiseTex }, uTime: { value: 0 }, uA: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vP=position; vN=normalize(normalMatrix*normal); vec4 v=modelViewMatrix*vec4(position,1.); vV=normalize(-v.xyz); gl_Position=projectionMatrix*v; }',
    fragmentShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vP; uniform sampler2D uNoise; uniform float uTime,uA; void main(){ float f=pow(1.-abs(dot(vN,vV)),2.6); float n=texture2D(uNoise,vec2(atan(vP.x,vP.z)*.32,vP.y*.35+uTime*1.3)).r; float top=smoothstep(-.9,.8,vP.y); gl_FragColor=vec4(mix(vec3(1.,.35,.06),vec3(1.,.8,.35),n)*(f*2.6+pow(n,4.)*1.1)*top*uA,1.); }' }));
  m.renderOrder = 7; m.visible = false; return m;
}
export { canvasTex, noiseTex };
