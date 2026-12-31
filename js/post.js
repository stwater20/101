// 後製：泛光、景深、色調映射。自己寫，省掉整包 addons。
import * as THREE from 'three';
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const pass = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: `varying vec2 vUv; ${fs}`, uniforms: u, depthTest: false, depthWrite: false });

export class Post {
  constructor(renderer) {
    this.r = renderer; this.levels = []; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new THREE.Scene(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); this.quad.frustumCulled = false; this.scene.add(this.quad);
    this.down = pass(`uniform sampler2D t; uniform vec2 px; uniform float k; void main(){ vec3 c=texture2D(t,vUv).rgb*4.; c+=texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+vec2(px.x,-px.y)).rgb+texture2D(t,vUv+vec2(-px.x,px.y)).rgb; c/=8.; c=min(c,vec3(24.)); if(k>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(k*.45,k*1.7,l); } gl_FragColor=vec4(c,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 0 } });
    this.up = pass(`uniform sampler2D t; uniform vec2 px; uniform float a; void main(){ vec3 c=(texture2D(t,vUv+px*vec2(-1,-1)).rgb+texture2D(t,vUv+px*vec2(1,-1)).rgb+texture2D(t,vUv+px*vec2(-1,1)).rgb+texture2D(t,vUv+px).rgb)*2.+texture2D(t,vUv+px*vec2(-2,0)).rgb+texture2D(t,vUv+px*vec2(2,0)).rgb+texture2D(t,vUv+px*vec2(0,2)).rgb+texture2D(t,vUv+px*vec2(0,-2)).rgb; gl_FragColor=vec4(c/12.*a,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, a: { value: 1 } });
    this.up.blending = THREE.AdditiveBlending; this.up.transparent = true;
    this.mix = pass(`uniform sampler2D t,b,s; uniform float grain,bloom,time,tilt,flash,expo; uniform vec2 focus;
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){ vec3 c=texture2D(t,vUv).rgb; float d=smoothstep(focus.x,focus.y,abs(vUv.y-.56))*tilt; c=mix(c,texture2D(s,vUv).rgb,d);
        c+=texture2D(b,vUv).rgb*bloom; vec2 q=vUv-.5; c*=1.-dot(q,q)*.62; c+=flash*vec3(1.,.8,.55); c=aces(c*expo); c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
        c+=(fract(sin(dot(gl_FragCoord.xy+time*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*grain; gl_FragColor=vec4(c,1.); }`, { t: { value: null }, b: { value: null }, s: { value: null }, grain: { value: 0.016 }, bloom: { value: 0.9 }, time: { value: 0 }, tilt: { value: 0 }, flash: { value: 0 }, expo: { value: 1 }, focus: { value: new THREE.Vector2(0.22, 0.6) } });
  }
  size(w, h, samples) {
    this.main?.dispose(); this.soft?.dispose(); this.levels.forEach((l) => l.dispose()); const o = { type: THREE.HalfFloatType, depthBuffer: false };
    this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples }); this.levels = []; this.soft = new THREE.WebGLRenderTarget(w >> 2, h >> 2, o);
    for (let i = 1; i <= 6 && Math.min(w, h) >> i > 6; i++) this.levels.push(new THREE.WebGLRenderTarget(Math.max(2, w >> i), Math.max(2, h >> i), o));
  }
  go(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  finish(target, time) {
    const { down, up, mix, levels, main } = this, r = this.r, was = r.autoClear; r.autoClear = false;
    const D = (src, dst, k) => { down.uniforms.t.value = src.texture; down.uniforms.px.value.set(0.75 / src.width * 2, 0.75 / src.height * 2); down.uniforms.k.value = k; this.go(down, dst); };
    D(main, levels[0], 1.05); for (let i = 1; i < levels.length; i++) D(levels[i - 1], levels[i], 0);
    if (mix.uniforms.tilt.value > 0.01) { D(main, this.soft, 0); }
    for (let i = levels.length - 1; i > 0; i--) { up.uniforms.t.value = levels[i].texture; up.uniforms.px.value.set(1 / levels[i].width, 1 / levels[i].height); up.uniforms.a.value = 0.82; this.go(up, levels[i - 1]); }
    mix.uniforms.t.value = main.texture; mix.uniforms.b.value = levels[0].texture; mix.uniforms.s.value = this.soft.texture; mix.uniforms.time.value = time % 10; this.go(mix, target); r.autoClear = was;
  }
}
