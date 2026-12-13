"use client";
import { useEffect, useRef } from "react";
import { isLowPower } from "@/lib/perf";

const VERT = "void main(){gl_Position=vec4(position.xy,0.,1.);}";
const FRAG = `
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform vec2 uMouse; uniform int uOct;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){if(i>=uOct)break;v+=a*noise(p);p=p*2.02+vec2(1.7,9.2);a*=.5;}return v;}
float focus(vec2 p){ // where the green light pools: upper right + left shoulder
  return max(exp(-dot(p-vec2(.88,.66),p-vec2(.88,.66))*4.5),.8*exp(-dot(p-vec2(.02,.5),p-vec2(.02,.5))*7.))
       + .35*exp(-dot(p-vec2(.5,.62),p-vec2(.5,.62))*6.);}
float edge(float x){return .26*smoothstep(.5,1.,abs(x-.5)*2.);}
float puffs(float x,float cell,float seed){ // uneven-width rounded puffs
  float u=x*cell+1.7*noise(vec2(x*cell*.5,seed)); float c=floor(u),f=fract(u);
  return (.25+.75*hash(vec2(c,seed)))*sqrt(max(0.,1.-pow(2.*f-1.,2.)));}
float cloud(float x,float cell,float amp,float seed,float t){
  float m=puffs(x,cell,seed)+.6*puffs(x+.13,cell*2.4,seed+3.);
  return amp*m+.06*noise(vec2(x*1.7+seed,t*.03));}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes; float asp=uRes.x/uRes.y; float t=uTime;
  vec2 p=vec2(uv.x*asp,uv.y);
  // night sky
  vec3 col=mix(vec3(.012,.07,.055),vec3(.004,.028,.03),smoothstep(.2,1.,uv.y));
  // aurora smoke
  vec2 q=p*vec2(1.,1.35)+uMouse*.03; q.x+=t*.012;
  float w=fbm(q*1.5+vec2(0.,t*.02)); float w2=fbm(q*2.1+w*2.4+vec2(t*.03,3.));
  float a=smoothstep(.28,.85,w2)*focus(uv);
  vec3 ac=mix(vec3(.01,.32,.19),vec3(.14,1.,.5),pow(a,1.4));
  col+=ac*a*.85;
  col+=vec3(.16,.08,.42)*.18*smoothstep(.55,.95,fbm(q*1.2+9.))*(1.-uv.x)*smoothstep(.45,1.,uv.y);
  // stars
  vec2 sg=uv*vec2(asp,1.)*70.; vec2 sc=floor(sg); float sh=hash(sc);
  float star=step(.988,sh)*smoothstep(.35,.8,uv.y)*(1.-clamp(a*1.6,0.,1.));
  float tw=.55+.45*sin(t*1.7+sh*60.); vec2 sf=fract(sg)-.5;
  col+=vec3(.75,1.,.9)*star*tw*smoothstep(.22,.0,length(sf))*.9;
  // small violet moon
  vec2 mp=(uv-(asp<1.?vec2(.84,.9):vec2(.84,.78)))*vec2(asp,1.); float md=length(mp);
  float disc=smoothstep(.034,.032,md); vec3 mc=mix(vec3(.07,.06,.24),vec3(.32,.26,.7),smoothstep(-.03,.03,mp.x*.7+mp.y*.7));
  col=mix(col,mc,disc)+vec3(.25,.2,.6)*exp(-md*45.)*.12;
  // cloud layers back to front: base, amp, cell, seed, body, rim colour
  float ax=uv.x*clamp(asp/1.6,.45,1.); // keep the cloud puffs round on tall phone screens instead of squeezing them
  for(int i=0;i<4;i++){
    float fi=float(i);
    float x=ax+uMouse.x*.012*(fi+1.)+t*.0018*(fi+1.);
    float base=i==0?.34:i==1?.22:i==2?.12:.03;
    float amp =i==0?.075:i==1?.08:i==2?.065:.05;
    float cell=i==0?3.6:i==1?2.8:i==2?4.2:2.4;
    if(i<2) base+=edge(uv.x)*(i==0?1.:1.25);
    float h=base+cloud(x,cell,amp,fi*7.3+1.,t)+uMouse.y*.006*(fi+1.);
    float d=h-uv.y; float m=smoothstep(0.,.0035,d);
    float lit=.4+.75*focus(vec2(uv.x,clamp(h,0.,1.)))+.15*noise(vec2(x*4.,fi));
    vec3 body=mix(vec3(.012,.13,.09),vec3(.003,.03,.026),fi/3.);
    vec3 rim=vec3(.1,1.,.45)*exp(-max(d,0.)*(26.+fi*14.))*lit*(.45-fi*.08);
    rim+=vec3(.04,.5,.3)*exp(-max(d,0.)*5.)*lit*.25;
    // soft haze glow above the edge
    col+=vec3(.03,.4,.22)*exp(max(-d,0.)*-22.)*(1.-m)*lit*.35;
    col=mix(col,body+rim,m);
  }
  col*=1.-.4*dot(uv-.5,uv-.5)*1.6;
  col+=(hash(gl_FragCoord.xy+fract(t))-.5)/200.;
  gl_FragColor=vec4(col,1.);
}`;

export default function Backdrop() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let stop = false, raf = 0, cleanup = () => {};
    (async () => {
      try {
        const T = await import("three");
        if (stop || !ref.current) return;
        const canvas = ref.current;
        const r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "low-power" });
        const mat = new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false,
          uniforms: { uRes: { value: new T.Vector2(1, 1) }, uTime: { value: 0 }, uMouse: { value: new T.Vector2() }, uOct: { value: 5 } } });
        const scene = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        const geo = new T.PlaneGeometry(2, 2); scene.add(new T.Mesh(geo, mat));
        const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
        // Quality ladder: 0 = full, 1 = phone (low-res, 3 octaves, 30fps), 2 = minimum (very low-res, 2 octaves, 20fps), 3 = frozen frame.
        // Starts at 1 on phones/weak devices and steps down by itself if the measured frame rate is poor.
        const LV = [{ dpr: Math.min(devicePixelRatio || 1, 1.25), oct: 5, fps: 60 }, { dpr: 0.6, oct: 3, fps: 30 }, { dpr: 0.4, oct: 2, fps: 20 }, { dpr: 0.4, oct: 2, fps: 0 }];
        let lv = reduce ? 3 : isLowPower() ? 1 : 0, lastW = innerWidth, lastH = innerHeight;
        const size = () => { const q = LV[lv]; r.setPixelRatio(q.dpr); r.setSize(innerWidth, innerHeight, false);
          mat.uniforms.uRes.value.set(innerWidth * q.dpr, innerHeight * q.dpr); mat.uniforms.uOct.value = q.oct; if (lv === 3) r.render(scene, cam); };
        // Phone browsers fire resize whenever the address bar shows/hides; ignore small height-only changes so the canvas isn't reallocated while scrolling.
        const onResize = () => { if (innerWidth === lastW && Math.abs(innerHeight - lastH) < 160) return; lastW = innerWidth; lastH = innerHeight; size(); };
        size(); addEventListener("resize", onResize);
        const m = { x: 0, y: 0, tx: 0, ty: 0 };
        const mv = (e: PointerEvent) => { m.tx = e.clientX / innerWidth * 2 - 1; m.ty = 1 - e.clientY / innerHeight * 2; };
        if (lv === 0) addEventListener("pointermove", mv);
        const t0 = performance.now();
        let last = 0, n = 0, sum = 0;
        const frame = () => { raf = requestAnimationFrame(frame); if (document.hidden) return;
          const now = performance.now(), iv = 1000 / LV[lv].fps; if (now - last < iv - 3) return;
          // adaptive quality: average the frame gap over 90 frames (after a short warm-up) and step down if it's well over budget
          if (last) { n++; if (n > 20) { sum += now - last; if (n === 110) { if (sum / 90 > iv * 1.45 && lv < 3) { lv++; size(); if (lv === 3) { cancelAnimationFrame(raf); } } n = 0; sum = 0; } } }
          last = now;
          m.x += (m.tx - m.x) * .04; m.y += (m.ty - m.y) * .04;
          mat.uniforms.uMouse.value.set(m.x, m.y); mat.uniforms.uTime.value = (now - t0) / 1000 + 12; r.render(scene, cam); };
        if (lv < 3) frame();
        canvas.classList.add("on");
        cleanup = () => { cancelAnimationFrame(raf); removeEventListener("resize", onResize); removeEventListener("pointermove", mv); geo.dispose(); mat.dispose(); r.dispose(); };
      } catch { /* WebGL unavailable: the CSS gradient on <body> stays */ }
    })();
    return () => { stop = true; cleanup(); };
  }, []);
  return (
    <>
      <canvas ref={ref} className="bg3d" aria-hidden />
      <svg className="leaves l" viewBox="0 0 340 260" aria-hidden><Leaves /></svg>
      <svg className="leaves r" viewBox="0 0 340 260" aria-hidden><Leaves /></svg>
    </>
  );
}

function Leaves() {
  const leaf = "M0 0C34-34 36-104 0-158C-36-104-34-34 0 0Z";
  return (
    <>
      <defs><linearGradient id="lf" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#2f8a1c" /><stop offset=".6" stopColor="#8be02e" /><stop offset="1" stopColor="#d6ff6a" /></linearGradient></defs>
      {[[-62, 30, 1, 0], [-34, 20, .82, -.6], [-8, 14, 1.05, -1.2], [22, 22, .7, -1.8]].map(([r, x, s, d], i) => (
        <g key={i} transform={`translate(${x + 40} 262) rotate(${r}) scale(${s})`}>
          <g className="sway" style={{ animationDelay: `${d}s` }}><path d={leaf} fill="url(#lf)" /><path d="M0 0C2-50 1-100 0-150" stroke="#2c7a18" strokeWidth="2" fill="none" opacity=".55" /></g>
        </g>
      ))}
    </>
  );
}
