// The rooms behind the windows, worked out in the pixel: a box with walls, floor and ceiling, furniture in homes, aisles, tables or counters in stores.
// They move the right way when you walk past. P = metres (along the wall, up from the floor, 0 at the glass), d = view ray, z into the room. Needs hh(float).
export const ROOMS = `
#define RBOX(C,R,K) { vec3 k_=abs(id)*(R),m_=((C)-P)*id,l_=m_-k_,u_=m_+k_; float a_=max(max(l_.x,l_.y),l_.z),b_=min(min(u_.x,u_.y),u_.z); if(a_<b_&&a_>.01&&a_<t){ t=a_; bn=l_; bk=K; } }
vec3 safeInv(vec3 d){ return 1./mix(d,vec3(1e-4),lessThan(abs(d),vec3(1e-4))); }
vec3 roomHome(vec3 P,vec3 d,float w,float sd){
 float h1=hh(sd+21.),h2=hh(sd+22.7),h3=hh(sd+23.1),h4=hh(sd+24.9),h5=hh(sd+25.3),h6=hh(sd+26.6),A=max(w*.5+.35,1.5+.8*h1),D=3.2+1.6*h2,H=2.5,wx=(h3-.5)*1.6*max(0.,A-w*.5-.3); P.x+=wx;
 vec3 id=safeInv(d),wc=h4<.3?vec3(.47,.42,.32):h4<.5?vec3(.30,.35,.28):h4<.7?vec3(.29,.35,.41):h4<.85?vec3(.47,.31,.27):vec3(.52,.50,.46),bn=vec3(-1.),c;
 float tx=((d.x>0.?A:-A)-P.x)*id.x,ty=((d.y>0.?H:0.)-P.y)*id.y,tz=(D-P.z)*id.z,t=min(tx,min(ty,tz)),s1=h5<.5?1.:-1.,bk=0.; int f=t==tz?0:t==tx?1:d.y>0.?3:2;
 RBOX(vec3(s1*(A-.8-.3*h1),.98,D-.2),vec3(.55+.2*h6,.98,.2),1.)
 if(h6<.6) RBOX(vec3(-s1*(A-1.05),.42,D-.42),vec3(.95,.42,.42),2.) else RBOX(vec3(-s1*(A-.28),.45,D*.55),vec3(.28,.45,.6),3.)
 RBOX(vec3((h2-.5)*1.2,.73,D*.46),vec3(.62,.03,.42),4.)
 RBOX(vec3((h2-.5)*1.2,.35,D*.46),vec3(.05,.35,.05),4.)
 vec3 h=P+d*t; float li=mix(1.,.15,smoothstep(0.,D,h.z));
 if(bk>.5){ vec3 n=step(vec3(t-1e-3),bn);
  if(bk<1.5){ c=vec3(.21,.125,.072)*(.8+.4*h5); if(n.z>.5){ float y=h.y*2.9,ry=fract(y),cx=floor(h.x*17.),b=hh(cx+floor(y)*7.3+sd); c=ry<.10?c:ry<.35+.55*b&&b>.32?mix(vec3(.34,.10,.08),mix(vec3(.12,.20,.26),vec3(.40,.35,.22),step(.8,b)),hh(cx*3.1+floor(y)))*(.7+.6*b):c*.26; } }
  else if(bk<2.5){ c=mix(vec3(.30,.21,.13),vec3(.17,.23,.22),step(.5,h1))*(.72+.38*step(.05,abs(fract(h.x*1.05+.5)-.5))); if(n.z>.5&&h.y<.42) c*=.72; }
  else if(bk<3.5){ c=vec3(.27,.175,.10); if(n.x>.5) c*=.5+.5*step(.07,fract(h.y*3.4)); }
  else c=vec3(.25,.155,.09);
  c*=n.y>.5?1.18:n.x>.5?.70:.92; }
 else { if(f<2){ c=wc*(f==1?.82:1.); float u=f==0?h.x:h.z; if(h5>.55) c*=.93+.09*sin(u*24.); if(h5<.4&&h.y<.95) c=mix(c,vec3(.50,.47,.40),.8)*(h.y>.90?1.15:1.); if(h.y<.12||h.y>2.42) c=vec3(.48,.45,.39);
   if(f==0){ float xd=(h1-.5)*A; if(abs(h.x-xd)<.52&&h.y<2.12) c=abs(h.x-xd)<.43&&h.y<2.03?vec3(.035,.030,.026):vec3(.50,.47,.41); vec2 q=vec2(h.x-xd+(h2>.5?1.15:-1.15),h.y-1.55); if(abs(q.x)<.34&&abs(q.y)<.25) c=abs(q.x)<.29&&abs(q.y)<.20?mix(vec3(.15,.19,.16),vec3(.36,.31,.20),smoothstep(-.2,.2,q.y+.08*sin(q.x*9.))):vec3(.12,.07,.035); } }
  else if(f==2){ float p=floor(h.x*7.); c=h6<.65?vec3(.255,.158,.088)*(.76+.34*hh(p+floor(h.z*.7+hh(p)*3.)*5.)):vec3(.31,.285,.245); if(h4>.35&&abs(h.x)<A*.62&&abs(h.z-D*.46)<.95) c=mix(vec3(.31,.10,.075),vec3(.14,.17,.24),step(.68,h4))*(.8+.5*step(.12,min(A*.62-abs(h.x),.95-abs(h.z-D*.46)))); li*=1.+1.5*smoothstep(1.9,.4,h.z)*smoothstep(w*.5+.3,w*.5-.1,abs(h.x-wx)); }
  else c=vec3(.50,.48,.43);
  li*=.50+.50*smoothstep(0.,.55,min(f==1?1.:A-abs(h.x),min(f==2?1.:h.y,min(f==3?1.:H-h.y,f==0?1.:D-h.z)))); }
 return c*li; }
vec3 roomShop(vec3 P,vec3 d,float ty_,float sd){
 float D=7.6,H=3.05,t0=ty_; vec3 id=safeInv(d),h,n=vec3(0.),c; float ty=((d.y>0.?H:0.)-P.y)*id.y,tz=(D-P.z)*id.z,t=min(ty,tz),bk=0.,u,q; int f=t==tz?0:d.y>0.?3:2; bool rack=t0<.5||t0>2.5;
 if(rack){ float z0=1.5,z1=D-1.7,Y=1.5,pr=2.3; // aisles of shelves, end on
  if(d.y<0.&&P.y>Y){ u=(Y-P.y)*id.y; h=P+d*u; q=mod(h.x,pr)-pr*.5; if(u<t&&abs(q)<.25&&h.z>z0&&h.z<z1){ t=u; bk=1.; n.y=1.; } }
  u=(z0-P.z)*id.z; h=P+d*u; q=mod(h.x,pr)-pr*.5; if(u<t&&abs(q)<.25&&h.y<Y&&h.y>0.){ t=u; bk=2.; n=vec3(0.,0.,1.); }
  float sg=d.x>0.?1.:-1.,e=pr*.5-sg*.25,x0=sg>0.?(floor((P.x-e)/pr)+1.)*pr+e:(ceil((P.x-e)/pr)-1.)*pr+e;
  for(int i=0;i<4;i++){ u=(x0+sg*pr*float(i)-P.x)*id.x; if(u>t) break; h=P+d*u; if(h.y<Y&&h.y>0.&&h.z>z0&&h.z<z1){ t=u; bk=3.; n=vec3(1.,0.,0.); break; } } }
 else { float zc=t0<1.5?D-2.4:2.3,yc=1.06; u=(zc-P.z)*id.z; h=P+d*u; if(u>0.&&u<t&&h.y<yc&&h.y>0.){ t=u; bk=4.; n=vec3(0.,0.,1.); } // a counter
  if(P.y>yc&&d.y<0.){ u=(yc-P.y)*id.y; h=P+d*u; if(u<t&&h.z>zc-.04&&h.z<zc+.62){ t=u; bk=5.; n=vec3(0.,1.,0.); } }
  if(t0<1.5){ if(P.y>.75&&d.y<0.){ u=(.75-P.y)*id.y; h=P+d*u; vec2 g=mod(h.xz+vec2(0.,.3),vec2(1.9,1.8))-vec2(.95,.9); if(u<t&&h.z>.6&&h.z<D-2.9&&max(abs(g.x),abs(g.y))<.40){ t=u; bk=6.; n=vec3(0.,1.,0.); } } } }
 h=P+d*t; float li=mix(1.,.12,smoothstep(0.,D,h.z));
 if(bk>.5){ if(bk<1.5) c=vec3(.34,.33,.31); else if(bk<3.5){ float z=bk<2.5?h.x:h.z,y=h.y/.37,ry=fract(y),k=floor(y),s2=floor(h.x+.5)*3.3+sd*.01,b=hh(floor(z/.14)*1.7+k*9.1+s2),p=hh(floor(z/.62)*5.3+k*3.7+s2); c=ry<.08?vec3(.42,.42,.40):b>.52&&ry<.22+.6*p?(p<.22?vec3(.42,.08,.05):p<.42?vec3(.46,.34,.07):p<.60?vec3(.08,.16,.36):p<.78?vec3(.10,.25,.10):vec3(.50,.48,.42))*(.75+.45*b):vec3(.115,.112,.105); if(bk>2.5) c*=.80; }
  else if(bk<4.5) c=t0<1.5?vec3(.30,.07,.055)*(.8+.3*step(.06,fract(h.x*1.2))):vec3(.24,.15,.085)*(.75+.35*step(.03,fract(h.x*.8))); else if(bk<5.5) c=vec3(.40,.38,.34); else c=vec3(.42,.28,.16); }
 else if(f==0){ c=rack?vec3(.42,.40,.35):vec3(.40,.35,.27); if(rack&&h.y<2.08){ float g=fract(h.x/.82); c=abs(g-.5)>.455||h.y>2.0||h.y<.18?vec3(.46,.46,.44):vec3(.050,.060,.066)+vec3(.05)*step(fract(h.y/.36),.09)+step(.78,hh(floor(h.x/.10)+floor(h.y/.36)*7.))*step(fract(h.y/.36),.7)*vec3(.12,.16,.10); }
  else if(h.y<2.62&&h.y>2.08) c=t0<.5?vec3(.40,.095,.06):t0<1.5?vec3(.09,.24,.13):vec3(.07,.15,.32); else if(!rack&&abs(mod(h.x,5.)-2.5)<.46&&h.y<2.05) c=vec3(.045,.040,.036); }
 else if(f==2){ vec2 g=floor(h.xz/.42); c=vec3(.37,.355,.31)*(mod(g.x+g.y,2.)<.5?1.:rack?.94:.62)*(.86+.2*hh(dot(g,vec2(1.3,7.7)))); vec2 p=floor(h.xz/.30); if(hh(dot(p,vec2(3.7,11.3))+sd*.0)>.90){ vec2 e=abs(fract(h.xz/.30)-.5); if(max(e.x,e.y)<.40) c=vec3(.50,.47,.38); } li*=1.+1.1*smoothstep(2.6,.5,h.z); }
 else { vec2 g=h.xz/.61,e=fract(g); float r=hh(dot(floor(g),vec2(1.9,5.3))); c=r>.94?vec3(.03):vec3(.50,.50,.47)*(min(e.x,e.y)<.05?.55:.92+.1*r); vec2 l=abs(mod(h.xz,vec2(2.44,2.44))-1.22); if(l.x<.29&&l.y<.60) c=vec3(.62,.62,.58); }
 li*=.55+.45*smoothstep(0.,.5,min(f==2?1.:h.y,min(f==3?1.:H-h.y,f==0?1.:D-h.z))); c*=n.y>.5?1.15:1.; return c*li; }
`
