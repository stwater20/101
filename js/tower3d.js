// 台北 101 的 3D 模型。單位大約是公尺；原點在塔尖，往下是負的 y。
import * as THREE from 'three';
import { bake, G, paint, NOISE } from './kit.js';
import { SEGMENTS } from './rules.js';

export const T = { spire: 58, crown: 42, seg: 34, base: 108 };
export const TOP = T.spire + T.crown;
export const FULL = TOP + SEGMENTS * T.seg + T.base;
export const bottomOf = (left) => TOP + left * T.seg;

/** 101 的平面是切了兩階角的正方形。 */
const N = 0.66, M = 0.83;
const PLAN = (() => { const q = [[1, -N], [1, N], [M, N], [M, M], [N, M]], out = []; for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a); for (const [x, z] of q) out.push([x * c - z * s, x * s + z * c]); } return out; })();

/** 沿著平面往上拉，下寬 b 上寬 a。uv 用公尺，窗戶才不會變形。 */
function shell(b, a, h, capped = true) {
  const P = [], U = [], E = [], n = PLAN.length; let run = 0;
  for (let i = 0; i < n; i++) {
    const [x0, z0] = PLAN[i], [x1, z1] = PLAN[(i + 1) % n], len = Math.hypot(x1 - x0, z1 - z0) * (a + b) / 2, main = len > a * 0.8 ? 1 : 0;
    const v = [[x0 * b, 0, z0 * b], [x1 * b, 0, z1 * b], [x1 * a, h, z1 * a], [x0 * a, h, z0 * a]], u = [[-len / 2, 0], [len / 2, 0], [len / 2, 1], [-len / 2, 1]];
    for (const k of [0, 2, 1, 0, 3, 2]) { P.push(...v[k]); U.push(...u[k]); E.push(main, run); } run += 1;
  }
  if (capped) for (const [y, w, flip] of [[h, a, false], [0, b, true]]) for (let i = 1; i < n - 1; i++) { const t = [PLAN[0], PLAN[i], PLAN[i + 1]]; if (!flip) t.reverse(); for (const [x, z] of t) { P.push(x * w, y, z * w); U.push(0, 0); E.push(-1, 0); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('face', new THREE.Float32BufferAttribute(E, 2)); g.computeVertexNormals(); return g;
}
const prism = (b, a, h) => { const g = shell(b, a, h); g.deleteAttribute('uv'); g.deleteAttribute('face'); return g; };

/* 帷幕玻璃：窗戶、樓板線、每節底部往上打的燈，還有油量 */
const glassUniforms = { uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0, 0.3, 1) }, uSunCol: { value: new THREE.Color() }, uTopCol: { value: new THREE.Color() }, uHorCol: { value: new THREE.Color() }, uFire: { value: 0 }, uWash: { value: new THREE.Color('#5fe0b8') }, uNight: { value: 1 }, uFireY: { value: -1e4 } };
export const glassLight = glassUniforms;
function glass(floors, seed) {
  return new THREE.ShaderMaterial({
    uniforms: { ...glassUniforms, uFloors: { value: floors }, uSeed: { value: seed }, uFuel: { value: 1 }, uHot: { value: 0 }, uDim: { value: 0 } },
    vertexShader: `attribute vec2 face; varying vec2 vUv; varying vec2 vF; varying vec3 vN; varying vec3 vW;
      void main(){ vUv=uv; vF=face; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float uTime,uFloors,uSeed,uFuel,uHot,uFire,uFireY,uDim,uNight; uniform vec3 uSun,uSunCol,uTopCol,uHorCol,uWash; varying vec2 vUv; varying vec2 vF; varying vec3 vN; varying vec3 vW; ${NOISE}
      void main(){
        vec3 n=normalize(vN), v=normalize(cameraPosition-vW), r=reflect(-v,n);
        float fres=pow(1.-max(dot(n,v),0.),4.);
        vec3 sky=mix(uHorCol,uTopCol,smoothstep(-.05,.55,r.y))*mix(1.,.35,smoothstep(0.,-.5,r.y));
        vec3 glassC=vec3(.018,.085,.075);
        vec3 col=glassC*(.35+uTopCol*2.+uHorCol*.8)+sky*(.16+.75*fres);
        col+=glassC*7.*uSunCol*max(dot(n,uSun),0.)+uSunCol*pow(max(dot(r,uSun),0.),60.)*1.2;
        if(vF.x>-.5){
          vec2 q=vec2(vUv.x/2.7+30.,vUv.y*uFloors), id=floor(q), f=fract(q), w=max(fwidth(q),vec2(1e-4));
          vec2 m=smoothstep(vec2(.07,.2)-w,vec2(.07,.2)+w,f)*(1.-smoothstep(vec2(.93,.84)-w,vec2(.93,.84)+w,f));
          float mask=mix(m.x*m.y,.52,smoothstep(.35,.9,max(w.x,w.y)));
          float a=h21(id+vF.y*17.3+uSeed*31.7), b=h21(id*1.7+vF.y*5.1+uSeed*3.3);
          float on=step(.36,a)*(.55+.9*b); on*=.9+.1*sin(uTime*(.4+b)+a*40.);
          vec3 warm=mix(vec3(1.,.56,.2),vec3(1.,.82,.5),b); warm=mix(warm,vec3(.55,1.,.86),step(.86,b));
          float full=step(vUv.y,uFuel); float lv=(floor(vUv.y*uFloors)+.5)/uFloors; full=step(lv,uFuel+.001);
          float power=mix(.03,1.,full)*(1.-uDim);
          col+=warm*on*mask*.62*power*mix(.35,1.,uNight);
          float slab=1.-smoothstep(.04-w.y,.12+w.y,abs(f.y-.02)); col+=vec3(.5,.62,.58)*slab*.05*(1.+uTopCol.b*4.);
          vec3 wash=mix(uWash,vec3(1.,.13,.04),uHot); float up=exp(-vUv.y*3.1);
          col+=wash*(up*.42+.02)*mix(.1,1.,power)*mix(.25,1.,uNight)*(1.+uHot*(1.2+1.2*sin(uTime*30.)));
          float edge=abs(vUv.y-uFuel); if(uFuel<.995&&uFuel>.001) col+=mix(vec3(.5,1.,.8),vec3(1.,.25,.1),uHot)*exp(-edge*48.)*2.2;
        }
        col+=vec3(1.,.42,.12)*uFire*exp(-max(vW.y-uFireY,0.)*.022)*(.35+.65*max(-n.y+.4,0.));
        gl_FragColor=vec4(col,1.); }`,
  });
}

const STEEL = { c: '#93a8a4', m: 0.8, r: 0.42 }, GOLD = { c: '#ffc65a', m: 0.9, r: 0.28 }, DARK = { c: '#26343a', m: 0.7, r: 0.5 };
const around = (fn) => [0, 1, 2, 3].flatMap((k) => fn((k * Math.PI) / 2));
const at = (a, x, y, z) => [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)];

/** 一節樓身的飾條：外挑的檐口、如意、四角的龍頭 */
const segTrim = () => bake([
  { g: prism(27.2, 28.4, 2.4), p: [0, T.seg - 2.2, 0], ...STEEL }, { g: prism(26.4, 26.4, 0.9), p: [0, T.seg - 3.2, 0], c: '#ffcf8a', e: 1.5 }, { g: prism(19.4, 19.8, 1.4), p: [0, -0.2, 0], ...DARK },
  ...around((a) => [
    { g: G.torus(2.5, 0.75, 6, 18), p: at(a, -2.7, T.seg - 5, 26.6), rot: [0, a, 0], ...GOLD, e: 0.35 }, { g: G.torus(2.5, 0.75, 6, 18), p: at(a, 2.7, T.seg - 5, 26.6), rot: [0, a, 0], ...GOLD, e: 0.35 }, { g: G.box(3.2, 5.5, 1), p: at(a, 0, T.seg - 8.6, 25.9), rot: [0, a, 0], ...GOLD, e: 0.25 },
    { g: G.box(3.4, 4.2, 5.4), p: at(a + Math.PI / 4, 0, T.seg + 0.6, 32.6), rot: [-0.35, a + Math.PI / 4, 0], ...STEEL }, { g: G.cone(1.5, 5, 6), p: at(a + Math.PI / 4, 0, T.seg + 3.6, 35), rot: [0.5, a + Math.PI / 4, 0], ...STEEL },
  ]),
]);
const crownTrim = () => bake([
  // 觀景台與阻尼器艙：四根角柱，中間挑空
  { g: prism(23, 23, 2.4), p: [0, -TOP, 0], ...STEEL }, ...around((a) => [{ g: G.box(8, 20, 8), p: at(a, 15.5, -TOP + 12, 15.5), rot: [0, a, 0], ...DARK }, { g: G.box(3, 20, 0.6), p: at(a, 15.5, -TOP + 12, 19.8), rot: [0, a, 0], c: '#5fe0c0', e: 0.5 }]),
  { g: prism(20.5, 22, 3), p: [0, -TOP + 22, 0], ...STEEL }, { g: prism(20.6, 20.6, 0.8), p: [0, -TOP + 21.2, 0], c: '#ffcf8a', e: 1.7 },
  { g: prism(16, 15, 2), p: [0, -T.spire - 9.6, 0], ...STEEL }, { g: prism(11.5, 10.5, 1.8), p: [0, -T.spire - 0.4, 0], ...STEEL }, { g: prism(11.6, 11.6, 0.6), p: [0, -T.spire - 1, 0], c: '#ffcf8a', e: 1.7 },
  // 塔尖
  { g: G.cyl(4.6, 6.4, 9, 16), p: [0, -53, 0], ...STEEL }, { g: G.cyl(3.2, 4.2, 12, 14), p: [0, -43, 0], ...STEEL }, { g: G.cyl(1.7, 2.8, 16, 12), p: [0, -29, 0], ...STEEL }, { g: G.cyl(0.45, 1.5, 21, 10), p: [0, -10.5, 0], ...STEEL },
  ...[-48.5, -37, -21].map((y, i) => ({ g: G.torus(5.4 - i * 1.3, 0.7, 6, 22), p: [0, y, 0], rot: [Math.PI / 2, 0, 0], ...GOLD, e: 0.5 })), { g: G.cyl(1.9, 1.9, 9, 12), p: [0, -38, 0], c: '#7fffd8', e: 1.6 }, { g: G.ball(1.5, 12, 8), p: [0, -0.4, 0], c: '#ff3b22', e: 7 },
]);
const nozzles = () => bake([{ g: G.cyl(17, 15.5, 4, 24), p: [0, -2, 0], ...DARK }, ...[[0, 0, 7], [9.4, 9.4, 4.6], [-9.4, 9.4, 4.6], [9.4, -9.4, 4.6], [-9.4, -9.4, 4.6]].flatMap(([x, z, r]) => [{ g: G.cyl(r * 0.55, r, r * 1.7, 20, true), p: [x, -4 - r * 0.8, z], c: '#8a7a70', m: 0.95, r: 0.35 }, { g: G.cyl(r * 0.9, r * 0.9, 0.4, 20), p: [x, -4 - r * 1.2, z], c: '#ffb060', e: 9 }])]);

export class Tower {
  constructor() {
    this.group = new THREE.Group(); this.body = new THREE.Group(); this.group.add(this.body);
    this.paint = paint({ side: THREE.DoubleSide });
    const shellGeo = shell(18.5, 26, T.seg), trimGeo = segTrim(); this.shellGeo = shellGeo; this.trimGeo = trimGeo;
    this.segs = Array.from({ length: SEGMENTS }, (_, i) => { const g = new THREE.Group(), m = new THREE.Mesh(shellGeo, glass(8, i + 1)); g.add(m, new THREE.Mesh(trimGeo, this.paint)); g.position.y = -(TOP + (i + 1) * T.seg); g.userData.u = m.material.uniforms; this.body.add(g); return g; });
    const c = new THREE.Group(), g1 = new THREE.Mesh(shell(15, 14, 9), glass(2, 11)), g2 = new THREE.Mesh(shell(10.5, 9.5, 8), glass(2, 12)); g1.position.y = -TOP + 25; g2.position.y = -T.spire - 8;
    c.add(new THREE.Mesh(crownTrim(), this.paint), g1, g2); this.body.add(c); this.crownGlass = [g1.material.uniforms, g2.material.uniforms];
    this.damper = new THREE.Group(); this.damper.position.y = -TOP + 23;
    const ball = new THREE.Mesh(bake([...[-1, 0, 1].map((k) => ({ g: G.cyl(k ? 5.8 : 7.6, k ? 5.8 : 7.6, 3.3, 26), p: [0, -13 + k * 3.4, 0], c: '#ffb93d', m: 0.95, r: 0.22, e: 0.35 })), ...[[4, 4], [-4, 4], [4, -4], [-4, -4]].map(([x, z]) => ({ g: G.cyl(0.35, 0.35, 11, 6), p: [x, -5.4, z], c: '#e8efe9', m: 0.6, r: 0.4 }))]), this.paint);
    this.damper.add(ball); this.body.add(this.damper);
    this.nozzle = new THREE.Mesh(nozzles(), this.paint); this.body.add(this.nozzle);
    this.shadeCore = new THREE.Mesh(G.box(14, 21, 14), new THREE.MeshBasicMaterial({ color: '#0b1c1c' })); this.shadeCore.visible = false; this.body.add(this.shadeCore);
  }
  set({ left, fuel = 1, hot = false, flying = false, swing = 0 }) {
    this.segs.forEach((g, i) => { g.visible = i < left; const u = g.userData.u, low = i === left - 1 && flying; u.uFuel.value = low ? fuel : 1; u.uHot.value = low && hot ? 1 : 0; });
    this.nozzle.visible = flying && left > 0; this.nozzle.position.y = -bottomOf(left); this.damper.rotation.z = swing; this.damper.rotation.x = Math.sin(swing * 1.7) * 0.3;
  }
  /** 丟掉的那一節，複製一份去飄。 */
  shed() { const g = new THREE.Group(), m = new THREE.Mesh(this.shellGeo, glass(8, 5)); m.material.uniforms.uDim.value = 0.93; g.add(m, new THREE.Mesh(this.trimGeo, this.paint)); m.position.y = g.children[1].position.y = -T.seg / 2; return g; }
}

/** 留在地面的底座與裙樓，原點在地面中心。 */
export function makeBase() {
  const g = new THREE.Group(), p = paint(), body = new THREE.Mesh(shell(43, 23.5, T.base), glass(24, 21)), mall = new THREE.Mesh(shell(1, 1, 34), glass(6, 23)); mall.scale.set(46, 1, 34); mall.position.set(86, 0, 6);
  g.add(body, mall, new THREE.Mesh(bake([
    { g: prism(25, 26, 2.6), p: [0, T.base - 2, 0], ...STEEL }, { g: prism(24.4, 24.4, 0.8), p: [0, T.base - 3, 0], c: '#ffcf8a', e: 1.7 }, { g: prism(47.5, 47.5, 2), p: [0, 33.6, 0], s: [1, 1, 0.75], ...STEEL }, { g: G.box(94, 2, 70), p: [86, 35, 6], ...STEEL }, { g: G.box(94.4, 0.8, 70.4), p: [86, 33.4, 6], c: '#ffd08a', e: 2.6 },
    ...around((a) => [{ g: G.torus(6.4, 1.5, 8, 30), p: at(a, 0, T.base - 15, 27.4), rot: [-0.18, a, 0], ...GOLD, e: 1.1 }, { g: G.box(3.6, 3.6, 1), p: at(a, 0, T.base - 15, 27.2), rot: [-0.18, a, 0], ...GOLD, e: 1.1 }]),
  ]), p));
  return g;
}
