// Brick, clapboard, shingle and roof courses for walls and roofs (houses.js, landmarks.js). lay: 0 clapboard, 1 old clapboard, 2 shingles, 3 brick, 10 roof shingles, 11 three-tab roof
export const COURSE = `
vec2 hBp; float puF(float t,float a){return floor(t)*(1.-a)+max(0.,fract(t)-a);} /* how much of a pixel w high lies in the part of its course above a */ float pulse(float y,float a,float w){w=max(w,.02);return clamp((puF(y+.5*w,a)-puF(y-.5*w,a))/w,0.,1.);}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
// bricks, boards and shingles are drawn one by one, never the same twice: no picture holds them, so they stay sharp from a step away and cost no memory. f = size of a pixel in uv
vec3 courses(float lay,vec2 uv,vec2 f,vec3 c,float nz){
  bool rf=lay>9.; float rows=lay==3.?30.:16., cols=lay<1.5?.89:lay==3.?10.:lay==11.?8.:13.; float wy=f.y*rows, wx=f.x*cols, K=1.-smoothstep(.40,1.15,max(wy,lay<1.5?0.:wx*.55)), y=uv.y*rows, r=floor(y), fy=y-r, aa=max(wy,.006); vec2 b=vec2(0.); vec3 p=c, far=c*.955;
  if(lay==3.){ vec3 mc=vec3(.37,.335,.285)*(.74+.52*nz); far=mix(c,vec3(.34,.31,.265),.20); if(K<.004) return far;
    float x=uv.x*cols+.5*mod(r,2.)+(h12(vec2(r,7.))-.5)*.10, i=floor(x), fx=x-i, h=h12(vec2(i,r)), g=h12(vec2(i+31.,r+17.)); vec2 d=vec2(min(fx,1.-fx)*203.,min(fy,1.-fy)*67.7); float e=min(d.x,d.y)+(nz-.5)*3.6, w=max(1.5,.55*max(wx*203.,wy*67.7)), m=smoothstep(5.-w,5.+w,e);
    vec3 bc=c*(.78+.46*h)*mix(vec3(.96,1.02,1.06),vec3(1.10,.95,.86),g); bc*=g>.94?vec3(.52):g<.05?vec3(1.25,1.22,1.12):vec3(1.); bc*=.90+.20*nz; mc*=fy>.5?.66:1.04; p=mix(mc,bc,m);
    float bw=(1.-smoothstep(5.,13.,e))*smoothstep(1.,5.,e); b=(d.x<d.y?vec2(sign(fx-.5),0.):vec2(0.,sign(fy-.5)))*bw*.62+(vec2(h,g)-.5)*.07*m; }
  else { if(K<.004) return far; float o=h12(vec2(r,3.)), x=uv.x*cols+o*9., i=floor(x), fx=x-i, j=0., h, sh, mm=(lay<1.5?3200.:lay==2.?2032.:lay==10.?2290.:2440.)/cols;
    if(lay<1.5){ h=h12(vec2(i,r)); float d=min(fx,1.-fx)*mm, ax=wx*mm; j=(1.-smoothstep(1.,2.6+ax,d))*.42/(1.+ax*.3); float old=lay; p*=1.+(h-.5)*mix(.085,.20,old); sh=pulse(y,.90,wy)*.72; float lip=1.-pulse(y,.06,wy); p*=1.+.13*lip; b.y=.11-.50*lip+.30*sh; 
      if(old>.5){ float n1=texture2D(uNz,uv*vec2(.37,1.9)+r*.37).r, n2=texture2D(uNz,uv*vec2(1.7,5.3)+h).g, pe=smoothstep(.56,.62,n1*.62+n2*.38+(.30-fy)*.12+(h-.5)*.10); p=mix(p,mix(vec3(.17,.135,.10),vec3(.30,.275,.24),n2)*(.75+.5*nz),pe); b.y-=.25*smoothstep(.02,.3,pe)*(1.-pe); } }
    else if(lay==11.){ x=uv.x*cols+.5*mod(r,2.); i=floor(x); fx=x-i; h=h12(vec2(floor((i+1.)/3.),r)); float d=min(fx,1.-fx)*mm, ax=wx*mm; j=(1.-smoothstep(2.5,6.+ax,d))*.62/(1.+ax*.12); p*=1.+(h-.5)*.20+(h12(vec2(i,r))-.5)*.16; sh=pulse(y,.93,wy)*.60; b.y=-.26*(1.-smoothstep(.02,.09+aa,fy)); }
    else { float jl=(h12(vec2(i,r+5.))-.5)*.62, jr=(h12(vec2(i+1.,r+5.))-.5)*.62, id=fx<jl?i-1.:fx>1.+jr?i+1.:i, d=min(abs(fx-jl),abs(fx-1.-jr))*mm, ax=wx*mm; h=h12(vec2(id,r)); float g=h12(vec2(id+9.,r)); if(lay==2.){ j=(1.-smoothstep(1.5,4.5+ax,d))*.68/(1.+ax*.14); p*=1.+(h-.5)*.36; p*=mix(vec3(1.05,1.,.93),vec3(.95,1.,1.05),g); sh=pulse(y,.89+(g-.5)*.08,wy)*.74; b=vec2((g-.5)*.10,.12-.42*(1.-smoothstep(.02,.08+aa,fy))); }
      else { float t=step(.5,g); j=(1.-smoothstep(1.,3.5+ax,d))*.40/(1.+ax*.14); p*=(.80+.40*h)*(1.+.06*t); sh=max(pulse(y,.93,wy)*.62,(1.-t)*pulse(y,.72,wy)*.22); b.y=-.34*(1.-smoothstep(.02,.10+aa,fy)); } }
    p*=(1.-j)*(1.-sh)*(.94+.12*nz); }
  hBp=b*K*(1.-smoothstep(.10,.42,max(wy,lay<1.5?0.:wx*.6))); return mix(far,p,K); }
`;
