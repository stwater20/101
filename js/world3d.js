// 背景世界：天空、信義區夜景、雲海、高山、地球、月球、火星。
import * as THREE from 'three';
import { bake, clamp, G, hash, lerp, NOISE, paint, smooth, track } from './kit.js';
import { altitude } from './rules.js';
import { makeBase } from './tower3d.js';

const D2R = Math.PI / 180, V3 = THREE.Vector3;
const haze = { uHaze: { value: new THREE.Color() }, uFar: { value: new THREE.Color() }, uHazeK: { value: 1 }, uTime: { value: 0 }, uSun: { value: new V3(0, 0, -1) }, uSunCol: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() } };

/* p, 俯仰, 視角, 天頂, 中段, 地平線, 太陽仰角, 太陽方位, 主光色, 主光強度, 環境光, 星星 */
const MOOD = track([
  [0, -15, 58, '#030716', '#0c1740', '#55364e', -14, 24, '#8fa8ff', 0.7, '#28345f', 0.6],
  [7, -21, 60, '#040920', '#131d52', '#6a4058', -12, 24, '#8fa8ff', 0.7, '#28345f', 0.6],
  [12.5, -14, 58, '#0a1444', '#43408c', '#d8704e', -1.5, 16, '#ff9a6a', 1.3, '#3a4488', 0.3],
  [19, -12, 56, '#10286c', '#5268b4', '#f09a5c', 3.5, 13, '#ffbe88', 2, '#46589c', 0.05],
  [27, -11, 56, '#082468', '#2f6cba', '#d9b490', 7, 17, '#ffe2bc', 2.4, '#4c6aa2', 0],
  [35, -9, 56, '#020824', '#0a2c70', '#5a8ec8', 1, 22, '#fff0dc', 2.4, '#2e4672', 0.3],
  [43, -8, 56, '#010208', '#020a24', '#143a78', -5, 24, '#fff2e2', 2.4, '#22335a', 0.8],
  [52, -7, 56, '#000105', '#01030c', '#06122e', -10.5, 24, '#fff6ec', 2.4, '#1a2646', 1],
  [62, -5, 56, '#000104', '#01030b', '#040a1c', -4, 40, '#ffffff', 2.5, '#1a2540', 1],
  [75, -4, 56, '#000104', '#01030b', '#050b1e', 20, 62, '#ffffff', 2.6, '#1a2338', 1],
  [100, -3, 56, '#010104', '#050308', '#12080a', 22, 60, '#fff0e4', 2.5, '#2a1f24', 1],
]);

function skyDome() {
  return new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: { ...haze, uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uEarth: { value: new V3(0, -1, 0) }, uAng: { value: 0 }, uAir: { value: 0 }, uAirW: { value: 0.05 }, uStar: { value: 0 }, uGlow: { value: 1 }, uWide: { value: 1 } },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 q=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.); gl_Position=q.xyww; }',
    fragmentShader: `varying vec3 vD; uniform vec3 uTop,uMid,uHor,uSun,uSunCol,uEarth; uniform float uAng,uAir,uAirW,uStar,uGlow,uWide,uTime; ${NOISE}
      void main(){ vec3 d=normalize(vD); float e=d.y; float s=max(dot(d,uSun),0.);
        vec3 c=mix(uHor,uMid,smoothstep(0.,.2,e)); c=mix(c,uTop,smoothstep(.12,.62,e)); c=mix(c,uHor,smoothstep(0.,-.05,e)*.6);
        c+=uSunCol*(pow(s,mix(5200.,1800.,uWide))*mix(3.4,7.,uWide)+(pow(s,90.)*.32+pow(s,9.)*.1)*uWide)*uGlow;
        if(uStar>.02){ float band=dot(d,normalize(vec3(.55,.62,.42))); float mw=exp(-band*band*24.); vec3 q=d*3.4; float dust=fbm3(q*1.6+3.); c+=uStar*mw*(vec3(.16,.18,.3)*smoothstep(.25,.8,fbm3(q))*(1.-smoothstep(.42,.68,dust)*.85)+vec3(.12,.07,.08)*smoothstep(.45,.8,dust))*.32; }
        if(uAir>0.){ float a=acos(clamp(dot(d,uEarth),-1.,1.))-uAng; float x=max(a,0.)/uAirW; float side=pow(max(dot(normalize(d-uEarth*dot(d,uEarth)),normalize(uSun-uEarth*dot(uSun,uEarth)+1e-4)),0.),2.);
          c+=uAir*(vec3(.1,.36,1.05)*exp(-x*1.9)*(.3+side*.7)+vec3(1.3,.5,.14)*exp(-x*5.)*side*side*1.3+vec3(.02,.07,.26)*exp(-x*.6)*(.15+side*.7)); }
        gl_FragColor=vec4(c,1.); }`,
  }));
}
function starField() {
  const n = 2200, P = new Float32Array(n * 3), S = new Float32Array(n * 2), g = new THREE.BufferGeometry();
  for (let i = 0; i < n; i++) { const u = hash(i) * 2 - 1, a = hash(i + 3000) * 6.283, r = Math.sqrt(1 - u * u); P.set([r * Math.cos(a) * 100, u * 100, r * Math.sin(a) * 100], i * 3); S.set([0.8 + hash(i + 7000) ** 6 * 3.4, hash(i + 9000)], i * 2); }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('s', new THREE.BufferAttribute(S, 2));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { uA: { value: 0 }, uTime: haze.uTime, uPx: { value: 1 } },
    vertexShader: 'attribute vec2 s; varying float vB; varying float vC; uniform float uPx,uTime; void main(){ vB=s.x*(.8+.2*sin(uTime*(1.+s.y*3.)+s.y*50.)); vC=s.y; vec4 q=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=q.xyww; gl_PointSize=(1.3+s.x*.9)*uPx; }',
    fragmentShader: 'varying float vB; varying float vC; uniform float uA; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.1,d); gl_FragColor=vec4(mix(vec3(.7,.82,1.),vec3(1.,.82,.62),step(.72,vC))*vB*uA*a*.9,1.); }' }));
  m.frustumCulled = false; return m;
}

/* ---------- 台北 ---------- */
const HAZE_FN = 'uniform vec3 uHaze,uFar; uniform float uHazeK; vec3 air(vec3 c,float d){ return mix(mix(uHaze,uFar,smoothstep(3500.,17000.,d)),c,exp(-d*.00015*uHazeK)*(1.-smoothstep(11000.,20000.,d))); }';
function taipei() {
  const g = new THREE.Group(), list = [], S = 118;
  const add = (x, z, w, d, h, s) => list.push([x, z, w, d, h, s]);
  for (const b of [[-262, -170, 64, 58, 272], [232, -300, 60, 60, 158], [-470, -120, 54, 54, 142], [420, -180, 58, 48, 128], [560, -460, 70, 60, 182], [-190, -470, 62, 62, 150], [-640, -420, 70, 60, 168], [120, -620, 58, 58, 138], [760, -260, 60, 60, 118]]) add(...b, hash(b[0]) + 2);
  const river = (z) => -3300 + Math.sin(z * 0.0007) * 800;
  for (let i = -32; i <= 32; i++) for (let j = -34; j <= 10; j++) {
    const cx = i * S + S / 2, cz = j * S + S / 2, r = Math.hypot(cx, cz), k = i * 71 + j * 13; if (r > 3700 || (Math.abs(cx) < 170 && Math.abs(cz) < 120) || Math.abs(cx - river(cz)) < 260 || hash(k) < 0.06) continue;
    const n = r < 1500 ? 1 + Math.floor(hash(k + 1) * 3) : 1 + Math.floor(hash(k + 1) * 2), near = Math.exp(-r / 900);
    for (let q = 0; q < n; q++) {
      const ox = n > 1 ? (q % 2 ? 25 : -25) : 0, oz = n > 2 ? (q > 1 ? 24 : -24) : (hash(k + q + 8) - 0.5) * 24;
      let h = 16 + hash(k + q * 5 + 2) ** 2.2 * (46 + near * 120) + near * 18; if (cz > 70) h = Math.min(h, 40 - Math.max(0, cz - 500) * 0.022); if (h < 7) continue;
      const w = (n > 1 ? 34 : 58) * (0.72 + hash(k + q + 21) * 0.34); add(cx + ox, cz + oz, w, w * (0.8 + hash(k + q + 31) * 0.5), h, hash(k + q * 3 + 41));
    }
  }
  const geo = new THREE.InstancedBufferGeometry(), box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0); geo.index = box.index; geo.setAttribute('position', box.attributes.position); geo.setAttribute('normal', box.attributes.normal);
  const A = new Float32Array(list.length * 4), B = new Float32Array(list.length * 2); list.forEach(([x, z, w, d, h, s], i) => { A.set([x, z, w, d], i * 4); B.set([h, s], i * 2); });
  geo.setAttribute('a', new THREE.InstancedBufferAttribute(A, 4)); geo.setAttribute('b', new THREE.InstancedBufferAttribute(B, 2)); geo.instanceCount = list.length;
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: haze,
    vertexShader: 'attribute vec4 a; attribute vec2 b; varying vec3 vL; varying vec3 vN; varying vec2 vB; varying float vDist; varying vec2 vWd; void main(){ vec3 p=position*vec3(a.z,b.x,a.w); vL=p; vN=normal; vB=b; vWd=a.zw; vec4 w=modelMatrix*vec4(p+vec3(a.x,0.,a.y),1.); vec4 v=viewMatrix*w; vDist=length(v.xyz); gl_Position=projectionMatrix*v; }',
    fragmentShader: `varying vec3 vL; varying vec3 vN; varying vec2 vB; varying float vDist; varying vec2 vWd; uniform float uTime; uniform vec3 uAmb; ${HAZE_FN} ${NOISE}
      void main(){ float seed=fract(vB.y)*91.7; vec3 base=mix(vec3(.02,.028,.05),vec3(.05,.05,.06),fract(seed)); vec3 c=base*(uAmb*3.+.15)*(1.+vN.x*.3);
        c+=vec3(.5,.24,.09)*exp(-vL.y*.05)*.5;
        if(vN.y<.5){ vec2 q=vec2((abs(vN.x)>.5?vL.z:vL.x)/3.4+40.,vL.y/3.5),id=floor(q),f=fract(q),w=max(fwidth(q),vec2(1e-4)); vec2 m=smoothstep(vec2(.14,.25)-w,vec2(.14,.25)+w,f)*(1.-smoothstep(vec2(.86,.8)-w,vec2(.86,.8)+w,f)); float far=smoothstep(.4,1.1,max(w.x,w.y)); float r=h21(id+seed+vN.x*7.),r2=h21(id*2.3+seed); float dens=.14+.34*fract(seed*3.7);
          float on=mix(step(1.-dens,r)*m.x*m.y,dens*.4,far); vec3 lc=mix(vec3(1.,.6,.26),vec3(.85,.93,1.),step(.7,fract(seed*1.9+r2*.35))); c+=lc*on*(.3+r2*r2*1.5); if(vB.y>2.) c+=vec3(.45,.75,1.)*exp(-abs(vL.y-vB.x+5.)*.4)*.9; else if(fract(seed*5.3)>.86) c+=mix(vec3(1.,.3,.25),vec3(.3,.7,1.),fract(seed*8.1))*exp(-abs(vL.y-vB.x+3.)*.5)*1.6; }
        else { vec2 e=abs(vL.xz)/vWd*2.; c+=vec3(.03,.035,.05); if(vB.x>95.) c+=vec3(1.,.08,.05)*step(length(vL.xz),2.2)*(.5+.5*sin(uTime*2.4+seed))*7.; }
        gl_FragColor=vec4(air(c,vDist),1.); }` }));
  mesh.frustumCulled = false; g.add(mesh);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(44000, 44000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: haze,
    vertexShader: 'varying vec3 vP; varying vec3 vV; void main(){ vP=position; vec4 v=modelViewMatrix*vec4(position,1.); vV=v.xyz; gl_Position=projectionMatrix*v; }',
    fragmentShader: `varying vec3 vP; varying vec3 vV; uniform float uTime; ${HAZE_FN} ${NOISE}
      float road(float x,float w,float aa){ return 1.-smoothstep(w-aa,w+aa,abs(x)); }
      void main(){ vec2 p=vP.xz; vec2 aa=max(fwidth(p),vec2(.05)); float r=length(p); vec3 c=vec3(.012,.016,.028);
        vec2 g=(fract(p/118.+.5)-.5)*118.; vec2 big=(fract(p/590.+.5)-.5)*590.; float wx=abs(big.x)<20.?13.:6.5, wz=abs(big.y)<20.?13.:6.5; float town=smoothstep(9800.,5200.,r);
        float rx=road(g.x,wx,aa.x), rz=road(g.y,wz,aa.y); float rd=max(rx,rz); float fade=smoothstep(14.,60.,max(aa.x,aa.y));
        vec3 lamp=vec3(1.,.5,.16); vec3 st=lamp*rd*.5; st+=lamp*(exp(-abs(g.x)*.055)+exp(-abs(g.y)*.055))*.1;
        float cz=fract(p.y/46.+uTime*.55*sign(g.x)+h21(vec2(floor(p.x/118.+.5),2.))), cx=fract(p.x/46.+uTime*.5*sign(g.y)+h21(vec2(floor(p.y/118.+.5),5.)));
        float carz=rx*(1.-smoothstep(.02,.13,abs(cz-.5)))*step(1.5,abs(g.x)), carx=rz*(1.-smoothstep(.02,.13,abs(cx-.5)))*step(1.5,abs(g.y)); st+=(mix(vec3(1.,.08,.03),vec3(1.,.92,.8),step(0.,g.x))*carz+mix(vec3(1.,.08,.03),vec3(1.,.92,.8),step(0.,g.y))*carx)*1.7;
        vec2 cell=floor(p/34.); float spark=step(.72,h21(cell))*(1.-smoothstep(2.,8.+aa.x,length((fract(p/34.)-.5)*34.)))*smoothstep(3300.,4200.,r); st+=mix(lamp,vec3(1.,.85,.65),h21(cell+3.))*spark*1.8;
        float mass=fbm(p*.0011+4.); st=mix(st,lamp*(.16+.3*mass)*mix(.55,1.,step(r,4200.)),fade*.85); st*=mix(.45,1.35,smoothstep(.25,.7,mass));
        float rv=abs(p.x+3300.-sin(p.y*.0007)*800.); float water=1.-smoothstep(120.,150.,rv); st*=1.-water*(1.-road((fract(p.y/1900.)-.5)*1900.,14.,aa.y));
        c+=st*town; gl_FragColor=vec4(air(c,length(vV)),1.); }` }));
  ground.position.y = -1; g.add(ground);
  // 盆地四周的山
  const ring = new THREE.PlaneGeometry(1, 1, 220, 14), rp = ring.attributes.position; for (let i = 0; i < rp.count; i++) { const a = (rp.getX(i) + 0.5) * Math.PI * 2, v = rp.getY(i) + 0.5, r = 6400 + v * 6200; const h = Math.sin(v * Math.PI) * (420 + 330 * Math.sin(a * 3 + 1) + 240 * Math.sin(a * 7 + 2) + 150 * Math.sin(a * 17 + v * 9) + 90 * Math.sin(a * 41 - v * 14)); rp.setXYZ(i, Math.cos(a) * r, Math.max(-20, h), Math.sin(a) * r); }
  g.add(new THREE.Mesh(ring, new THREE.ShaderMaterial({ uniforms: haze, side: THREE.DoubleSide, vertexShader: 'varying float vDist; varying float vY; void main(){ vY=position.y; vec4 v=modelViewMatrix*vec4(position,1.); vDist=length(v.xyz); gl_Position=projectionMatrix*v; }', fragmentShader: `varying float vDist; varying float vY; ${HAZE_FN} void main(){ gl_FragColor=vec4(air(vec3(.012,.018,.034)+vec3(.3,.15,.07)*exp(-max(vY,0.)*.012)*.25,vDist*.75),1.); }` })));
  // 摩天輪
  const cols = ['#ff5a8a', '#ffd166', '#5ad1ff', '#8affc1'];
  const wheel = new THREE.Mesh(bake([{ g: G.torus(58, 1.6, 6, 60), c: '#ff6fa0', e: 2.4 }, { g: G.torus(50, 0.8, 6, 60), c: '#7fd4ff', e: 1.8 }, ...Array.from({ length: 18 }, (_, i) => ({ g: G.box(0.9, 116, 0.9), rot: [0, 0, (i * Math.PI) / 18], c: cols[i % 4], e: 0.9 })), ...Array.from({ length: 18 }, (_, i) => ({ g: G.ball(3.2, 8, 6), p: [Math.cos((i * Math.PI) / 9) * 58, Math.sin((i * Math.PI) / 9) * 58, 0], c: cols[i % 4], e: 3 }))]), paint());
  wheel.position.set(-610, 128, -900); wheel.rotation.y = 0.3; g.add(wheel); g.userData.wheel = wheel; return g;
}

/** 廣場上的人群：一片手機燈 */
function plaza() {
  const n = 900, P = new Float32Array(n * 3), S = new Float32Array(n), g = new THREE.BufferGeometry();
  for (let i = 0; i < n; i++) { const a = hash(i) * 6.283, r = 70 + hash(i + 2000) ** 0.7 * 330; P.set([Math.cos(a) * r * 1.4, 3, Math.abs(Math.sin(a)) * r + 40], i * 3); S[i] = hash(i + 4000); }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('s', new THREE.BufferAttribute(S, 1));
  return new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: haze,
    vertexShader: 'attribute float s; varying float vB; varying float vS; uniform float uTime; void main(){ vS=s; vB=.25+.75*pow(.5+.5*sin(uTime*(1.+s*3.)+s*60.),3.); vec4 v=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; gl_PointSize=clamp(3600./-v.z,1.,5.); }',
    fragmentShader: 'varying float vB; varying float vS; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(mix(vec3(.75,.88,1.),vec3(1.,.8,.5),step(.6,vS))*vB*smoothstep(1.,.1,d)*1.6,1.); }' }));
}

/* ---------- 雲海與高山 ---------- */
const SEA_H = `float seaH(vec2 p){ vec2 q=p*.00052; float w=fbm(q*.7+2.); float b=1.-abs(fbm(q*2.3+w*1.6)*2.-1.); return (fbm(q+w*.9)*1.1+b*b*.42+fbm(q*7.)*.16-.85)*760.; }`;
function cloudSea() {
  const g = new THREE.PlaneGeometry(2, 2, 170, 170), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const f = (v) => Math.sign(v) * Math.abs(v) ** 2.3 * 32000; p.setXYZ(i, f(p.getX(i)), 0, -f(p.getY(i))); }
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: true, uniforms: { ...haze, uA: { value: 0 }, uLit: { value: new THREE.Color() }, uShade: { value: new THREE.Color() }, uCity: { value: 0 }, uShift: { value: new THREE.Vector2() } },
    vertexShader: `uniform vec2 uShift; varying vec3 vW; varying float vH; varying vec3 vN; ${NOISE} ${SEA_H} void main(){ vec3 q=position; vec2 s=q.xz+uShift; float h=seaH(s); float e=90.+length(q.xz)*.03; vN=normalize(vec3(h-seaH(s+vec2(e,0.)),e,h-seaH(s+vec2(0.,e)))); vH=h; q.y+=h; vec4 w=modelMatrix*vec4(q,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform vec3 uSun,uLit,uShade; uniform float uA,uCity,uTime; uniform vec2 uShift; varying vec3 vW; varying float vH; varying vec3 vN; ${HAZE_FN} ${NOISE}
      void main(){ vec2 s=vW.xz+uShift; float d=length(vW-cameraPosition); float n1=fbm(s*.0046),n2=fbm(s*.0046+vec2(.13,.07)); vec3 n=normalize(vN+vec3((n1-n2)*4.2,0.,(n1-n2)*3.)*exp(-d*.00012)); vec3 v=normalize(cameraPosition-vW);
        float l=max(dot(n,normalize(uSun+vec3(0.,.22,0.)))*.62+.38,0.); l*=l; float back=pow(max(dot(-v,uSun),0.),6.); float ao=smoothstep(-330.,260.,vH);
        vec3 c=mix(uShade*(.45+.55*ao),uLit,l*(.35+.65*ao)); c+=uLit*back*.55*ao; c+=vec3(1.,.45,.16)*uCity*(1.-ao)*.16;
        c=mix(uFar,c,exp(-d*.00006*max(1.,uHazeK*4.-3.))); float a=uA*smoothstep(20.,420.,d); gl_FragColor=vec4(c,a); }` }));
  m.frustumCulled = false; m.renderOrder = 5; return m;
}
function peak(seed, H, R, snow) {
  const n = 150, g = new THREE.PlaneGeometry(2, 2, n, n), p = g.attributes.position, C = new Float32Array(p.count * 3), rid = (x, y) => { let a = 0.5, s = 0, f = 1; for (let o = 0; o < 6; o++) { const q = Math.sin(x * f * 2.1 + seed * 3 + Math.sin(y * f * 1.7 + o) * 1.4) * Math.cos(y * f * 2.3 - seed + Math.sin(x * f * 1.3 + o * 2) * 1.2); s += a * (1 - Math.abs(q)) ** 1.6; a *= 0.5; f *= 1.95; } return s; };
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), r = Math.hypot(x, y), k = Math.max(0, 1 - r), h = k ** 1.55 * (0.62 + 0.55 * rid(x * 1.5, y * 1.5)) + Math.max(0, 1 - r * 5) * 0.12; p.setXYZ(i, x * R, h * H, -y * R); }
  g.computeVertexNormals(); const N = g.attributes.normal; let top = 0; for (let i = 0; i < p.count; i++) top = Math.max(top, p.getY(i));
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / top, s = smooth(snow, snow + 0.16, y + N.getY(i) * 0.34 + hash(i) * 0.05 - 0.2) , c = [0.075, 0.085, 0.12].map((v, j) => lerp(v * (0.8 + hash(i) * 0.4), [0.86, 0.9, 1][j], s)); C.set(c, i * 3); }
  g.setAttribute('col', new THREE.BufferAttribute(C, 3)); g.translate(0, -top, 0);
  return new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, uniforms: { ...haze, uShow: { value: 1 } }, vertexShader: 'attribute vec3 col; varying vec3 vC; varying vec3 vN; varying float vDist; varying vec3 vP; void main(){ vC=col; vP=position; vN=normalize(mat3(modelMatrix)*normal); vec4 v=modelViewMatrix*vec4(position,1.); vDist=length(v.xyz); gl_Position=projectionMatrix*v; }',
    fragmentShader: `varying vec3 vC; varying vec3 vN; varying float vDist; varying vec3 vP; uniform vec3 uSun,uSunCol,uAmb; uniform vec3 uFar; uniform float uShow; ${NOISE} void main(){ vec3 n=normalize(vN+(vn3(vP*.03)-.5)*.5); float l=max(dot(n,normalize(uSun+vec3(.5,.35,.55))),0.); vec3 c=vC*(uAmb*1.5+uSunCol*l*1.35)*(.8+.4*vn3(vP*.011)); gl_FragColor=vec4(mix(uFar,c,exp(-vDist*.00004)),uShow); }` }));
}

/* ---------- 天體 ---------- */
const manager = new THREE.LoadingManager(), loader = new THREE.TextureLoader(manager);
const tex = (n, srgb = true) => { const t = loader.load(new URL(`../assets/tex/${n}.webp`, import.meta.url).href); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
const LL = `vec2 ll(vec3 n){ return vec2(atan(-n.z,n.x)/6.2831853+.5,asin(clamp(n.y,-1.,1.))/3.1415927+.5); } vec2 safe(vec2 u){ float b=fract(u.x+.5)-.5; if(fwidth(u.x)>fwidth(b)+1e-5) u.x=b; return u; }`;
const local = (lon, lat) => new V3(Math.cos(lat * D2R) * Math.cos(lon * D2R), Math.sin(lat * D2R), -Math.cos(lat * D2R) * Math.sin(lon * D2R));
function earthMesh() {
  return new THREE.Mesh(new THREE.SphereGeometry(100, 320, 200), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { ...haze, uDay: { value: tex('earth-day') }, uNight: { value: tex('earth-night') }, uADay: { value: tex('asia-day') }, uANight: { value: tex('asia-night') }, uA: { value: 0 }, uFine: { value: 1 }, uRimK: { value: 1 }, uCityK: { value: 9 } },
    vertexShader: 'varying vec3 vL; varying vec3 vN; varying vec3 vW; void main(){ vL=normalize(position); vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 vL; varying vec3 vN; varying vec3 vW; uniform sampler2D uDay,uNight,uADay,uANight; uniform vec3 uSun; uniform float uA,uTime,uFine,uRimK,uCityK; ${NOISE} ${LL}
      void main(){ vec3 n=normalize(vN),L=normalize(vL),v=normalize(cameraPosition-vW); vec2 u=safe(ll(L)); vec3 dc=texture2D(uDay,u).rgb, nc=texture2D(uNight,u).rgb;
        vec2 a=vec2((u.x*360.-270.)/70.,(u.y*180.-85.)/60.); vec2 e=min(a,1.-a); float k=smoothstep(0.,.08,min(e.x,e.y)); if(k>0.){ dc=mix(dc,texture2D(uADay,a).rgb,k); nc=mix(nc,texture2D(uANight,a).rgb,k); }
        float nl=dot(n,uSun), day=smoothstep(-.12,.22,nl), dusk=exp(-pow((nl-.07)*15.,2.)); float sea=smoothstep(.02,.1,dc.b-dc.r*1.05);
        float cl=smoothstep(.5,.78,fbm3(L*7.+vec3(uTime*.004,0.,3.))+(fbm3(L*46.)-.5)*.5*uFine); vec3 cc=vec3(1.)*(max(nl,0.)*1.15+.02)+vec3(1.2,.42,.14)*dusk*.3;
        vec3 c=dc*(max(nl,0.)*1.5+.015)*day; c+=vec3(1.,.8,.55)*pow(max(dot(reflect(-uSun,n),v),0.),50.)*sea*day*1.2; c+=(dc*.8+.02)*vec3(.1,.22,.6)*.34*(1.-day);
        vec3 city=pow(nc,vec3(1.7))*vec3(1.6,1.,.55)*uCityK*(.12+4.5*pow(vn(u*vec2(9400.,4700.)),4.)); c+=city*(1.-day)*(1.-cl*.8); c=mix(c,cc*mix(.9,1.,day)+vec3(.012,.018,.035),cl*.78*mix(.35,1.,day));
        float rim=pow(1.-max(dot(n,v),0.),3.2); c+=(vec3(.12,.4,1.1)*rim*(day*1.1+.16)+vec3(1.3,.45,.14)*rim*dusk*.8)*uRimK; gl_FragColor=vec4(c,uA); }` }));
}
function rocky(name, k, rimCol) {
  return new THREE.Mesh(new THREE.SphereGeometry(100, 128, 80), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { ...haze, uMap: { value: tex(name) }, uNor: { value: tex(`${name}-n`, false) }, uL: { value: new V3() }, uRim: { value: new THREE.Color(rimCol) }, uK: { value: k } },
    vertexShader: 'varying vec3 vL; varying vec3 vN; varying vec3 vW; varying vec3 vE; varying vec3 vU; void main(){ vL=normalize(position); mat3 m=mat3(modelMatrix); vN=normalize(m*vL); vec3 e=normalize(vec3(vL.z,1e-5,-vL.x)); vE=normalize(m*e); vU=normalize(m*cross(vL,e)); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 vL; varying vec3 vN; varying vec3 vW; varying vec3 vE; varying vec3 vU; uniform sampler2D uMap,uNor; uniform vec3 uL,uRim; uniform float uK; ${NOISE} ${LL}
      void main(){ vec2 u=safe(ll(normalize(vL))); vec3 t=texture2D(uNor,u).xyz*2.-1.; float g=vn(u*vec2(900.,450.))-.5; vec3 n=normalize(normalize(vN)*max(t.z,.2)+vE*(t.x*uK+g*.12)+vU*(t.y*uK+g*.12)); vec3 v=normalize(cameraPosition-vW); float l=max(dot(n,uL),0.)*smoothstep(-.12,.12,dot(normalize(vN),uL)); vec3 a=texture2D(uMap,u).rgb*(.93+g*.2); float rim=pow(1.-max(dot(normalize(vN),v),0.),3.); gl_FragColor=vec4(a*(l*1.9+.02)+uRim*rim*(l*.9+.08),1.); }` }));
}
export function stationModel() {
  const parts = [{ g: G.box(150, 4, 4), c: '#cfd6dc', m: 0.7, r: 0.4 }, { g: G.cyl(6, 6, 64, 16), rot: [Math.PI / 2, 0, 0], c: '#eef1f3', m: 0.3, r: 0.45 }, { g: G.cyl(6.5, 6.5, 40, 16), p: [0, -6, 10], rot: [0, 0, Math.PI / 2], c: '#e4e8ec', m: 0.3, r: 0.45 }, { g: G.cyl(5, 5, 26, 14), p: [0, -14, -12], c: '#f3efe4', m: 0.4, r: 0.4 }, { g: G.ball(1.5, 8, 6), p: [0, 6, 33], c: '#ff4a30', e: 8 }];
  for (const x of [-68, -46, 46, 68]) for (const s of [-1, 1]) { parts.push({ g: G.box(15, 0.7, 52), p: [x, 0, s * 31], c: '#8a5a1c', m: 0.75, r: 0.32, e: 0.12 }); for (let i = 0; i < 6; i++) parts.push({ g: G.box(15.2, 0.9, 0.6), p: [x, 0, s * (9 + i * 9)], c: '#e8c27a', m: 0.8, r: 0.3 }); }
  for (const x of [-22, 22]) parts.push({ g: G.box(10, 0.6, 34), p: [x, -4, -24], rot: [0.5, 0, 0], c: '#f4f6f8', m: 0.2, r: 0.6 }); for (const x of [-10, -4, 4, 10]) parts.push({ g: G.box(2.4, 1.2, 0.6), p: [x, -6, 16.7], c: '#ffd58a', e: 5 });
  return new THREE.Mesh(bake(parts), paint());
}

export class World {
  constructor() {
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 1, 4, 90000); const s = this.scene;
    this.sky = skyDome(); this.sky.renderOrder = -10; this.sky.frustumCulled = false; this.stars = starField(); this.stars.renderOrder = -9;
    this.city = taipei(); this.sea = cloudSea(); this.yushan = peak(1.3, 2300, 3300, 0.86); this.everest = peak(4.1, 3400, 3900, 0.5);
    this.earth = earthMesh(); this.earth.renderOrder = 2; this.earth.frustumCulled = false; this.moon = rocky('moon', 0.5, '#000000'); this.mars = rocky('mars', 0.55, '#ff9a5a'); this.moon.renderOrder = this.mars.renderOrder = 1;
    s.add(this.sky, this.stars, this.city, this.sea, this.yushan, this.everest, this.earth, this.moon, this.mars, new THREE.HemisphereLight('#8fa4d8', '#40302a', 0.8)); this.base = makeBase(); s.add(this.base, plaza());
    this.ready = false; manager.onLoad = () => { this.ready = true; }; this.mood = {}; this._fog = new THREE.Color(); this._b = [new THREE.Matrix4(), new THREE.Matrix4()];
  }
  /** cam：{ aspect, dist, fov, eyeY, panX }，起飛前跟前景鏡頭完全重合，城市和 101 才會對齊。 */
  update({ p, lift, climbed, t, px }, fg) {
    const m = MOOD(p), [pitch, fov, top, mid, hor, sunE, sunA, key, keyI, amb, starA] = m, c = this.cam, k = smooth(0.12, 1, lift);
    c.aspect = fg.aspect; const wide = clamp((fg.aspect - 0.6) / 1.1, 0, 1); c.fov = lerp(fg.fov, fov - wide * 10, k); c.updateProjectionMatrix();
    const alt = fg.groundEye + climbed; c.position.set(fg.panX, alt, fg.dist); c.rotation.set(lerp(0, pitch * D2R, k), fg.yaw * k, 0, 'YXZ');
    haze.uTime.value = t; haze.uSun.value.set(Math.sin(sunA * D2R) * Math.cos(sunE * D2R), Math.sin(sunE * D2R), -Math.cos(sunA * D2R) * Math.cos(sunE * D2R)).normalize(); haze.uSunCol.value.copy(key).multiplyScalar(keyI * 0.5); haze.uAmb.value.copy(amb); haze.uFar.value.copy(hor); haze.uHaze.value.copy(hor).lerp(mid, 0.5).multiplyScalar(lerp(0.42, 1, smooth(9, 18, p))); const inCloud = Math.exp(-(((p - 8.7) / 0.95) ** 2)); haze.uHazeK.value = lerp(1, 0.55, smooth(0, 6, p)) + inCloud * 9; if (inCloud > 0.01) { this._fog.copy(amb).lerp(hor, 0.4).lerp(key, 0.12); haze.uHaze.value.lerp(this._fog, inCloud); haze.uFar.value.lerp(this._fog, inCloud); hor.lerp(this._fog, inCloud * 0.9); mid.lerp(this._fog, inCloud * 0.6); }
    const S = this.sky.material.uniforms; S.uTop.value.copy(top); S.uMid.value.copy(mid); S.uHor.value.copy(hor); S.uStar.value = starA; S.uWide.value = lerp(1, 0.22, smooth(28, 44, p)); S.uGlow.value = p > 30 ? 1 : smooth(-9, 0, sunE); this.stars.material.uniforms.uA.value = starA; this.stars.material.uniforms.uPx.value = px;
    this.sky.position.copy(c.position); this.stars.position.copy(c.position);
    this.mood = { top, mid, hor, key, keyI, amb, sun: haze.uSun.value };

    this.city.visible = this.base.visible = p < 13.5; this.city.userData.wheel.rotation.z = t * 0.05;
    // 雲海：從上方接近，穿過去，再留在腳下
    const rel = (9.4 - Math.min(p, 13)) * 330 - Math.max(0, p - 13) * 95 - Math.max(0, p - 20) * 120, U = this.sea.material.uniforms; this.sea.visible = p > 4.5 && p < 35; this.sea.position.set(c.position.x, alt + rel, c.position.z); U.uA.value = smooth(5, 8.5, p) * (1 - smooth(29, 34.5, p)); U.uShift.value.set(t * 14, -t * 26 - climbed * 0.12); U.uCity.value = 1 - smooth(9.5, 15, p);
    U.uLit.value.copy(key).multiplyScalar(0.3 + keyI * 0.3).lerp(hor, 0.25); U.uShade.value.copy(amb).lerp(mid, 0.5).multiplyScalar(0.62);
    for (const [mesh, at, x, z, sc] of [[this.yushan, 12, -1150, -4300, 0.8], [this.everest, 19, 1500, -5600, 1]]) { const show = smooth(Math.max(at - 4, 9.6), Math.max(at - 4, 9.6) + 1.2, p); mesh.material.uniforms.uShow.value = show; mesh.visible = show > 0 && p < at + 9; // 還在雲層底下時不畫，不然會看到山的底座
      mesh.scale.setScalar(sc); mesh.position.set(c.position.x + x * (0.55 + wide * 0.75), alt + (at - p) * 210 + 40, c.position.z + z); }

    // 地球：用真實比例算地平線的俯角
    const h = Math.max(20, altitude(p) / 1000), R = 6371, ang = Math.asin(R / (R + h)), eA = smooth(26.5, 33, p); this.earth.visible = eA > 0 && p < 82;
    if (this.earth.visible) {
      const limb = lerp(ang - Math.PI / 2, -0.2 - 0.16 * smooth(56, 66, p), smooth(38, 58, p)), el = limb - ang, az = 0.34 * smooth(58, 70, p) * (0.4 + wide * 0.6), dir = new V3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)), k2 = h < 2000 ? 100 : 1, d = 100 * k2 * (R + h) / R; this.earth.scale.setScalar(k2); this.earth.position.copy(c.position).addScaledVector(dir, d);
      const nrm = dir.clone().negate(), fwd = new V3(0, 0, -1).addScaledVector(nrm, nrm.z).normalize(), ahead = Math.min(0.42, Math.acos(R / (R + h)) * 0.42), nW = nrm.clone().multiplyScalar(Math.cos(ahead)).addScaledVector(fwd, Math.sin(ahead)), north = fwd.clone().multiplyScalar(Math.cos(ahead)).addScaledVector(nrm, -Math.sin(ahead)), east = north.clone().cross(nW);
      const l = local(121.2, 24), ln = local(121.2, 114), le = ln.clone().cross(l); this._b[0].makeBasis(east, north, nW); this._b[1].makeBasis(le, ln, l); this.earth.quaternion.setFromRotationMatrix(this._b[0].multiply(this._b[1].transpose())); this.earth.material.uniforms.uA.value = eA; this.earth.material.uniforms.uCityK.value = lerp(2.2, 9, smooth(38, 58, p)); this.earth.material.uniforms.uRimK.value = lerp(0.22, 1, smooth(48, 64, p)); this.earth.material.uniforms.uFine.value = 1 - smooth(54, 62, p);
      S.uEarth.value.copy(dir); S.uAng.value = ang; S.uAirW.value = Math.max(0.006, 0.075 * smooth(0, 1.2, ang)); S.uAir.value = eA * smooth(31, 45, p);
    } else S.uAir.value = 0;
    this.sea.renderOrder = p > 26 ? 5 : 1;

    const ball = (mesh, on, az, el, a, spin) => { mesh.visible = on; if (!on) return; const d = 100 / Math.sin(a), ce = Math.cos(el); mesh.position.set(c.position.x + Math.sin(az) * ce * d, c.position.y + Math.sin(el) * d, c.position.z - Math.cos(az) * ce * d); mesh.rotation.set(0.12, spin - az, 0.1); mesh.material.uniforms.uL.value.set(0.62, 0.38, 0.62).normalize(); };
    const q = smooth(55, 75, p), past = Math.max(0, p - 75); ball(this.moon, p > 50 && p < 84, -lerp(0.1, 0.2, q) * (1 + wide * 1.5), lerp(0.24, 0.13, q) - past * 0.075, lerp(0.012, 0.235, q ** 2.2) + past * 0.006, -Math.PI / 2 + 0.25);
    const w = smooth(77, 93, p); ball(this.mars, p > 76, lerp(0.05, 0.17, w) * (1 + wide * 1.4), lerp(0.28, 0.14, w), lerp(0.008, 0.25, w ** 1.8), t * 0.012 + 1);
  }
}
