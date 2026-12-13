export const VERT = `
uniform vec2 uSize; varying vec2 vUv;
void main(){ vUv=(position.xy+uSize*.5)/uSize; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;

export const FRAG = `
precision highp float;
uniform sampler2D uArt,uUI,uAtlas; uniform float uTime,uTheme; uniform int uFinish; uniform vec2 uMouse; uniform vec3 uAccent;
varying vec2 vUv;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*noise(p);p*=2.;a*=.5;}return v;}
float bayer(vec2 p){
  float bm[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
  int i=int(mod(p.x,4.))+4*int(mod(p.y,4.)); return (bm[i]+.5)/16.;
}
vec3 rainbow(float t){return .5+.5*cos(6.2831*(t+vec3(0.,.33,.67)));}
float ink(vec2 uv){
  float l=dot(texture2D(uArt,uv).rgb,vec3(.299,.587,.114)); l=mix(l,1.-l,uTheme); return clamp(l*2.4,0.,1.);
}
float glyph(vec2 id,vec2 f,vec2 gd,out float l){
  l=ink((id+.5)/gd); float lv=floor(l*9.99);
  return texture2D(uAtlas,vec2((lv+f.x)/10.,1.-f.y)).r;
}
void main(){
  vec2 uv=vUv, m=uMouse; vec3 art=texture2D(uArt,uv).rgb; float L=ink(uv);
  vec3 BG=mix(vec3(.02,.05,.035),vec3(.93,.96,.9),uTheme);
  vec3 FG=mix(uAccent*1.1+.12,vec3(.04,.12,.07),uTheme);
  vec3 sol=vec3(.6,.27,1.), mint=vec3(.08,.95,.58), cg=vec3(.55,.76,.32);
  vec2 gp=floor(uv*vec2(170.,106.));
  vec3 col=art;

  if(uFinish==0){ // holographic foil
    float f=fbm(uv*5.+m*.5); float t=L*.7+uv.x*.9+uv.y*.5+m.x*.5-m.y*.3+f*.6;
    col=mix(art*.75,rainbow(t)*.9,clamp(.15+L*.7,0.,1.)*.6);
    float s=1.-abs(dot(uv-.5-m*.35,normalize(vec2(1.,.8)))*4.); col+=pow(max(s,0.),10.)*.45;
  } else if(uFinish==1){ // liquid chrome
    float n=fbm(uv*vec2(3.,2.)+vec2(uTime*.03,0.)+m*.25+L*.6); float g=.5+.5*sin(n*14.+L*5.+m.x*2.-m.y);
    col=vec3(pow(g,1.6))*vec3(.92,.97,1.)+.04+L*.12;
  } else if(uFinish==2){ // gold leaf
    float n=fbm(uv*vec2(8.,5.)+m*.4); float cr=abs(noise(uv*40.+n*4.)-.5)*2.;
    vec3 gold=mix(vec3(.55,.33,.06),vec3(1.,.85,.4),n*.7+cr*.4+L*.3);
    vec2 fc=floor(uv*vec2(240.,150.)); float fl=step(.985,hash(fc))*(.5+.5*sin(uTime*3.+hash(fc+1.)*30.+m.x*5.));
    col=gold*(.45+.8*L)+fl*vec3(1.,.95,.7);
  } else if(uFinish==3){ // ascii gradient
    vec2 gd=vec2(80.,50.),id=floor(uv*gd),f=fract(uv*gd); float l; float a=glyph(id,f,gd,l);
    vec3 gr=mix(cg,mix(mint,sol,smoothstep(.4,1.,uv.x)),smoothstep(0.,.8,uv.x+uv.y*.2));
    col=mix(BG,gr*(.6+.6*l),a);
  } else if(uFinish==4){ // 1-bit dither
    col=mix(BG,FG,step(bayer(gp),L));
  } else if(uFinish==5){ // particle glow
    vec2 gd=vec2(70.,43.75),id=floor(uv*gd),f=fract(uv*gd)-.5; vec2 jit=(vec2(hash(id),hash(id+7.))-.5)*.6;
    float d=length(f-jit),l=ink((id+.5)/gd),tw=.6+.4*sin(uTime*2.+hash(id+3.)*6.28);
    vec3 pc=mix(FG,sol,step(.6,hash(id+1.)));
    col=BG+pc*(smoothstep(.22,0.,d)*l*1.4+exp(-d*d*14.)*l*.7*tw)+art*.18;
  } else if(uFinish==6){ // sand grain
    float gr=hash(floor(uv*vec2(380.,237.))); float dune=fbm(vec2(uv.x*3.+uv.y*1.5,uv.y*30.)+m);
    col=mix(vec3(.18,.13,.07),vec3(.95,.8,.5),clamp(L*1.1+dune*.35,0.,1.))*(.75+.5*gr);
  } else if(uFinish==7){ // duotone dither
    col=mix(mix(vec3(.12,.04,.25),vec3(.85,.78,1.),uTheme),mix(mint,vec3(.8,1.,.5),uv.y),step(bayer(gp),L));
  } else if(uFinish==8){ // LED screen
    vec2 gd=vec2(96.,60.),id=floor(uv*gd),f=fract(uv*gd); vec3 s=texture2D(uArt,(id+.5)/gd).rgb*2.2+.04;
    float sp=floor(f.x*3.); vec3 mask=vec3(sp==0.,sp==1.,sp==2.)+.15;
    col=s*mask*smoothstep(.5,.35,length(f-.5)*1.15)*1.5*(.95+.05*sin(uTime*40.+id.y));
  } else if(uFinish==9){ // ascii cutouts
    vec2 gd=vec2(64.,40.),id=floor(uv*gd),f=fract(uv*gd); float l; float a=glyph(id,f,gd,l);
    float r=smoothstep(.55,0.,length((uv-.5-m*.2)*vec2(1.6,1.)));
    col=mix(art*.6,mix(BG,mint*(.7+.5*l),a),max(step(.28,l)*.6,r));
  } else if(uFinish==10){ // greyscale dither
    float q=floor(clamp(L+(bayer(gp)-.5)*.34,0.,1.)*3.+.5)/3.;
    col=mix(mix(vec3(.03),vec3(.95),q),mix(vec3(.95),vec3(.05),q),uTheme);
  } else if(uFinish==11){ // dot matrix halftone
    mat2 R=mat2(.7071,-.7071,.7071,.7071); vec2 gd=vec2(110.,68.75); vec2 p=R*(uv*gd); vec2 id=floor(p),f=fract(p)-.5;
    float l=ink(((id+.5)*R)/gd); col=mix(BG,FG*(.8+.4*uv.x),smoothstep(.12+.45*l,.0+.45*l,length(f)));
  } else { // starlight stipple
    vec2 gd=vec2(220.,137.5),id=floor(uv*gd),f=fract(uv*gd)-.5; float l=ink((id+.5)/gd),h=hash(id);
    float tw=.5+.5*sin(uTime*3.+h*60.); float d=length(f);
    col=BG+vec3(.85,1.,.92)*smoothstep(.45,.15,d)*step(h,l*l*.9)*(.5+.5*tw)
       +vec3(.7,.9,1.)*step(.9985,hash(id+9.))*smoothstep(.5,0.,d)*(.5+.5*tw)*1.5;
  }
  vec4 ui=texture2D(uUI,uv); col=mix(col,ui.rgb,ui.a);
  col+=pow(max(0.,1.-length((uv-.5)-m*vec2(.5,.35))*1.3),3.)*.2;
  if(uFinish==0) col+=ui.a*rainbow(uv.x*2.+uv.y+m.x)*.05;
  gl_FragColor=vec4(col,1.);
}`;
