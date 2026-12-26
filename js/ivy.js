// Ivy on old walls, worked out in the pixel: how far it has climbed, single leaves close by, a green cover from afar. Needs uNz (noise).
export const IVY = `
float ivh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
/** q = metres along the wall and up from the ground, amt 0..1. rgb = leaf color, a = cover. sh = shade it throws on the wall */
vec4 ivy(vec2 q,float amt,float sd,out float sh,out vec2 tilt){ sh=0.; tilt=vec2(0.); float a1=texture2D(uNz,vec2(q.x*.037+sd,sd*.7)).r,a2=texture2D(uNz,vec2(q.x*.17+sd*3.,.31)).g;
 float top=(a1*.68+a2*.32-.62+amt*.42)*19.; if(q.y>top+1.4||amt<.02) return vec4(0.);
 float m=texture2D(uNz,q*vec2(.33,.23)+sd).b, m2=texture2D(uNz,q*1.3+sd*2.).r, c=smoothstep(-.4,1.5,top-q.y+(m-.5)*3.4+(m2-.5)*1.1); if(c<.02) return vec4(0.);
 vec2 fw=fwidth(q); float px=2.*sqrt(fw.x*fw.y+1e-9), fine=1.-smoothstep(.011,.030,px),m3=clamp((texture2D(uNz,mat2(.80,.60,-.60,.80)*q*2.7+sd,-1.6).g+texture2D(uNz,mat2(.54,-.84,.84,.54)*q*1.63+sd*3.,-1.6).b-1.)*.85+.5,0.,1.),m4=texture2D(uNz,mat2(.92,.39,-.39,.92)*q*1.1+sd*4.,-1.2).r; float red=smoothstep(.50,.66,texture2D(uNz,q*.11+sd*5.).g+(m-.5)*.3);
 vec3 far=mix(mix(vec3(.046,.078,.022),vec3(.090,.124,.034),smoothstep(.40,.62,m4)),vec3(.175,.078,.026),smoothstep(.30,.70,red*.85+(m3-.5)*1.5))*(.10+.55*m2+1.25*smoothstep(.28,.72,m3)); float cov=smoothstep(.34,.52,c+(m2-.5)*.45+(m3-.5)*.55); vec4 o=vec4(far,cov); sh=c*.55; tilt=vec2(m3-.5,m4-.45)*1.7;
 if(fine>.02){ vec2 tl2=vec2(0.); float zb=-1.; vec3 lc=vec3(0.); for(int k=0;k<2;k++){ float s=k==0?.115:.088; mat2 rt=k==0?mat2(.966,.259,-.259,.966):mat2(.819,-.574,.574,.819); vec2 p=rt*(q/s)+float(k)*vec2(.37,.71)+sd*7.,b=floor(p-.5); for(int y=0;y<2;y++)for(int x=0;x<2;x++){ vec2 e=b+vec2(x,y); float r1=ivh(e+float(k)*17.),r2=ivh(e+31.7+float(k)*9.); if(r2>c*1.12-.05) continue; float z=r1+float(k)*.2; if(z<zb) continue;
    float an=(r2/max(c,.05)-.5)*1.9,ca=cos(an),sa=sin(an); vec2 d=(p-(e+.5+vec2(r1-.5,fract(r1*7.3)-.5)*.72))*rt; d=mat2(ca,-sa,sa,ca)*d*(.86+.34*fract(r1*5.7)); float ax=abs(d.x),lobe=ax*1.05+abs(d.y+.04)*.70-.10*smoothstep(.18,.0,abs(d.y-.16))*smoothstep(.05,.3,ax); if(lobe>.45) continue; zb=z;
    float h1=fract(r1*13.7); lc=mix(mix(vec3(.040,.074,.020),vec3(.100,.138,.034),h1),mix(vec3(.205,.052,.020),vec3(.225,.150,.034),h1),step(.62-red*.5+.5*(1.-red),fract(r1*5.1+r2))); lc*=.72+.55*fract(r1*3.3)+.35*smoothstep(-.4,.4,d.y); lc*=1.-.28*smoothstep(.035,.0,ax)-.35*smoothstep(.30,.45,lobe); tl2=vec2(r1-.5,fract(r1*7.3)-.35)*.9+vec2(sign(d.x)*.25,0.); } } tilt=mix(tilt,tl2,fine);
  vec4 n=vec4(lc,zb>=0.?1.:0.); sh=mix(sh,c*(zb<0.?.62:0.),fine); o=mix(o,n,fine); } return o; }
`
