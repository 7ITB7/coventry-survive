// Animals: The four dogs and the local wildlife. One sculpted mesh per kind pulled from data textures, one draw call per detail level,
import {cel} from './cel.js';
import {LK,GMIST} from '../look.js';
import {LEAN,small,turn,slim,push} from '../lean.js';
// 31-bone skeleton posed on the CPU (procedural gaits, two-bone leg IK, planted feet). Notes: out/game/NOTES_animals.md
const SHELLS=9,NB=31,ROWW=NB*3+8,PN=62,NM=16;
const S=Math.sin,C=Math.cos,PI=Math.PI,D=PI/180,cl=(x,a=0,b=1)=>x<a?a:x>b?b:x,ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x);},fr=x=>x-Math.floor(x),mix=(a,b,k)=>a+(b-a)*k;
const rnd=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
export const DOGS=['otis','charlie','orson','boomer'],WILD=['deer','buck','coyote','fox','bear','raccoon','turkey','goose'];
export const CLIPS={idle:{loop:true},sit:{loop:true},lie:{loop:true},walk:{loop:true,tied:'m/s'},trot:{loop:true,tied:'m/s'},run:{loop:true,tied:'m/s'},attack:{loop:true,len:1.0,hit:.38},bark:{loop:true,len:.9,hit:.12},sniff:{loop:true},alert:{loop:true},hit:{loop:false,len:.5},die:{loop:false,len:1.2},eat:{loop:true},peck:{loop:true},fly:{loop:true,len:.36}};
// pose channels. Angles in radians, distances in withers heights. Pitch + = nose (or tail) up, yaw + = to the right
const PX=0,PY=1,PZ=2,PIT=3,YAW=4,ROL=5,LO=6,CH=9,NK=12,N2=15,HD=18,JAW=21,TON=22,ER=23,EL=25,TL=27,LG=31,BODY=55,FOL=56,FLAT=57,FLAP=58;
const FR=LG,FL=LG+6,HR=LG+12,HL=LG+18,LEGS=[FR,FL,HR,HL]; // leg: +0 out, +1 lift, +2 back, +3 cannon pitch (+ = lies back), +4 toe pitch, +5 knee or elbow out
const add=(p,o,a,b=0,c=0)=>{p[o]+=a*D;p[o+1]+=b*D;p[o+2]+=c*D;};
const feet=(p,o,x,y,z,c=0,t=0,k=0)=>{p[o]+=x;p[o+1]+=y;p[o+2]+=z;p[o+3]+=c*D;p[o+4]+=t*D;p[o+5]+=k;};
// per-kind character
const T_={ // hip height share, ear carriage, pant, tail carriage (deg), wag, walk height dip, look, rough
 otis:{pant:1,tail:4,wag:1.2,rough:.50,fz:0,bark:1.0,girth:1},orson:{pant:.15,tail:-6,wag:1,rough:.55,ear:0,bark:1.1},boomer:{pant:.1,tail:0,wag:1,rough:.50,ear:0,bark:1.2},charlie:{pant:.55,tail:26,wag:1.5,rough:.92,fur:[.060,.0050,.5],tint:[1.42,1.35,1.21],bark:1.5},
 deer:{pant:0,shut:4,tail:0,wag:0,rough:.80,bound:1},buck:{pant:0,shut:4,tail:0,wag:0,rough:.80,bound:1},coyote:{pant:.1,shut:4,tail:-4,wag:.15,rough:.88,fur:[.050,.0042,.9]},fox:{pant:0,shut:5,tail:0,wag:.12,rough:.85,fur:[.060,.0036,.9]},bear:{pant:0,shut:5,tail:0,wag:0,rough:.80,fur:[.050,.0055,.9],heavy:1},raccoon:{pant:0,shut:5,tail:-4,wag:.1,rough:.88,fur:[.085,.0034,.9],heavy:.4},turkey:{rough:.55},goose:{rough:.75}};
const breathe=(p,z,t,k=1)=>{const b=S(t*(z.c.pant>.4?8.5:2.1)+z.a.k)*k;p[CH]+=.35*b*D;p[PY]+=.0012*b;};
const face=(p,z,t,pant)=>{const q=pant??z.c.pant??0;p[JAW]=q>.3?.78+.10*S(t*17+z.a.k):q*.5;p[TON]=q>.3?1:0;};
const ears=(p,back,up)=>{p[ER]+=back;p[EL]+=back;p[ER+1]+=up;p[EL+1]+=up;};
const tail=(p,up,yaw,cup,cyaw)=>{p[TL]+=up*D;p[TL+1]+=yaw*D;p[TL+2]+=cup*D;p[TL+3]+=cyaw*D;};
const wag=(p,z,t,k=1,f=9)=>{const w=(z.c.wag||0)*k;p[TL+1]+=22*w*S(t*f)*D;p[TL+3]+=16*w*S(t*f-.9)*D;p[ROL]+=.9*w*S(t*f)*D;p[LO+1]+=1.6*w*S(t*f)*D;};
// one leg of a gait: ph 0..1 of its own cycle, st stance share, L metres... here in withers heights per cycle
function step(p,o,ph,st,L,lift,g,hind){ const h=L*st/2; let z,y=0,c,tp=0; const HS=hind?10:20,TO=(hind?-50:-46)-(g>1?10:0),SW=hind?-52:(g>1?-112:-78-14*g);
  if(ph<st){const t=ph/st; z=-h+2*h*t; c=mix(HS,0,ss(0,.35,t))+TO*ss(.42,1,t)**1.25; y=.035*ss(.72,1,t)**2; }
  else {const t=(ph-st)/(1-st),m=L*(1-st)*.85,t2=t*t,t3=t2*t; z=(2*t3-3*t2+1)*h+(t3-2*t2+t)*m+(-2*t3+3*t2)*-h+(t3-t2)*m; y=.035*(1-ss(0,.3,t))**2+lift*S(PI*Math.pow(t,.80)); c=mix(mix(TO,SW,ss(0,.38,t)),HS,ss(.42,.96,t)); tp=mix(0,hind?-48:-60,ss(0,.3,t))*(1-ss(.62,.97,t)); }
  p[o+1]+=y;p[o+2]+=z;p[o+3]+=c*D;p[o+4]+=tp*D; }
const strideL=(v,hh,k)=>Math.max(.5*hh,k*hh*Math.pow(v*v/(9.81*hh)+1e-4,.3)); // metres per cycle at speed v, hip height hh
const GAIT={walk:{k:2.25,st:.62},trot:{k:2.05,st:.42},run:{k:2.25,st:.26}};
const duty=(g,L)=>Math.min(GAIT[g].st,.70/L);
const F={
 stand(p,z,t){p.fill(0);tail(p,z.c.tail||0,0,0,0);p[FR]+=z.a.f0*.01;p[HL+2]+=.05*z.a.f1;p[HR+2]-=.03*z.a.f1;p[FL+2]+=.03*z.a.f0;},
 idle(p,z,t){F.stand(p,z,t);const k=z.a.k,l=S(t*.37+k)*S(t*.21+k*2),w=S(t*.6+k);breathe(p,z,t);face(p,z,t);p[PX]+=.012*w;add(p,NK,2*S(t*.5+k),9*l);add(p,N2,0,12*l);add(p,HD,-2*S(t*.5+k)+3*S(t*.31),16*l,7*S(t*.43+k*3)*ss(.3,.9,S(t*.17+k)));const tw=Math.max(0,S(t*.9+k)-.94)*14;p[ER+1]+=tw*.3*S(t*38);p[EL]+=tw*.15;wag(p,z,t,.55+.45*S(t*.4+k));tail(p,3*S(t*.7),4*S(t*.45+k),0,0);},
 alert(p,z,t){F.stand(p,z,t);breathe(p,z,t,.5);p[JAW]=0;const k=z.a.k,q=Math.round(1.2*S(t*.7+k))*14;add(p,NK,13,q*.3);add(p,N2,7,q*.4);add(p,HD,-10,q*.4);ears(p,z.c.pant!=null?-.10:0,.30);tail(p,26,2*S(t*6),8,0);p[PY]+=.012;p[HR+2]+=.07;p[HL+2]+=.03;if(z.deer){p[FR+1]+=.20*ss(.86,.97,S(t*.8+k));p[FR+3]-=80*D*ss(.86,.97,S(t*.8+k));}},
 sit(p,z,t){p.fill(0);const k=z.a.k,l=S(t*.35+k)*S(t*.23+k*2),big=z.heavy;p[FOL]=1;p[PIT]=z.sitP+7*D;p[PY]=-.49+(z.furry?.02:0);p[PZ]=.02;add(p,LO,-3);add(p,CH,-5);p[FLAT]=.0;for(const o of[HR,HL])feet(p,o,.035,0,-.10,76,0,.10);p[FR+2]+=.0;p[FL+2]+=.02;add(p,NK,-8+1.5*S(t*.5),10*l);add(p,N2,-6,10*l);add(p,HD,-26+2*S(t*.41+k),18*l,9*S(t*.31+k)*ss(.2,.9,S(t*.19+k)));breathe(p,z,t);face(p,z,t);tail(p,60,0,6,0);wag(p,z,t,.8,8);p[ROL]=0;},
 lie(p,z,t){p.fill(0);const k=z.a.k,l=S(t*.33+k)*S(t*.21+k);p[FOL]=1;p[PY]=-.585+z.belly;p[PIT]=(z.dog?8:7)*D;add(p,CH,2);add(p,HD,-6);p[PZ]=.03;for(const o of[HR,HL])feet(p,o,.045,0,-.20,74,0,.20);feet(p,FR,.03,0,-.40,78);feet(p,FL,.03,0,-.36,78);add(p,NK,-4,10*l);add(p,N2,-3,12*l);add(p,HD,-2+2*S(t*.4),14*l,6*S(t*.27+k));breathe(p,z,t);face(p,z,t);tail(p,24,14,10,14);wag(p,z,t,.35,6);p[ROL]=0;},
 walk(p,z,t,ph,v){F.stand(p,z,t);const L=z.L,st=duty('walk',L),lf=.075+.03*v,x=ph*2*PI,h=z.c.heavy||0;step(p,HL,ph,st,L,lf*.8,0,1);step(p,FL,fr(ph-.25+1),st,L,lf,0,0);step(p,HR,fr(ph+.5),st,L,lf*.8,0,1);step(p,FR,fr(ph+.25),st,L,lf,0,0);
   const s=S(x),c=C(x);p[PY]+=-.016+.007*C(2*x+.6);p[PIT]+=.7*S(2*x+.4)*D;p[YAW]+=2.2*c*D;p[ROL]+=(2+3*h)*s*D;add(p,LO,0,-2.2*c,-.8*s);add(p,CH,.5*S(2*x),-2.4*c,-1.2*s);add(p,NK,-9-6*h+2.4*S(2*x+1.9),1.5*c);add(p,N2,-3,0);add(p,HD,8+4*h-2.4*S(2*x+1.9),2*c,-1*s);if(z.deer){add(p,NK,-8);add(p,HD,6);}tail(p,2,7*s,2,7*S(x-.8));wag(p,z,t,.45,8);face(p,z,t);ears(p,0,.05*S(2*x+.5));if(h){p[HD+1]+=5*s*D;}},
 trot(p,z,t,ph,v){F.stand(p,z,t);const L=z.L,st=duty('trot',L),lf=.13+.02*v,x=ph*2*PI,h=z.c.heavy||0;step(p,HL,ph,st,L,lf*.75,1,1);step(p,FR,fr(ph+.02),st,L,lf,1,0);step(p,HR,fr(ph+.5),st,L,lf*.75,1,1);step(p,FL,fr(ph+.52),st,L,lf,1,0);
   const s=S(x),c=C(x),b=S(2*x-PI*st*2-PI/2+.3);p[PY]+=-.022+.024*b;p[YAW]+=1.6*c*D;p[ROL]+=1.6*s*D;add(p,LO,.8*b,-2*c);add(p,CH,.8*b,-1.8*c);add(p,NK,-6+1.5*b,1.2*c);add(p,HD,4-1.6*b,1.4*c);tail(p,12,6*s,8,8*S(x-.9));face(p,z,t,Math.max(z.c.pant||0,z.dog?.5:0));ears(p,.10,.13*S(2*x-1.6));},
 run(p,z,t,ph,v){F.stand(p,z,t);const L=z.L,st=duty('run',L),h=z.c.heavy||0,bo=z.c.bound?1:0,lf=.17+.05*bo,x=ph*2*PI;step(p,HR,ph,st,L,lf,2,1);step(p,HL,fr(ph-(bo?.04:.09)+1),st,L,lf,2,1);step(p,FL,fr(ph-.47+1),st,L,lf+.03,2,0);step(p,FR,fr(ph-(bo?.55:.58)+1),st,L,lf+.03,2,0);
   const f=C(2*PI*(ph-.90)),b=C(4*PI*(ph-.40)),q=S(2*PI*(ph-.12)),A=(.75+.25*cl(v/8))*(1-.25*h);p[PY]+=-.035+(.035+.025*bo)*b+.02*bo*C(2*PI*(ph-.4));p[PIT]+=(8*f*A+4.5*q)*D;add(p,LO,-11*f*A);add(p,CH,-9*f*A);add(p,NK,-14+7*f*A-3*q,0);add(p,N2,-5+2*f,0);add(p,HD,13+5*f*A-2*q,0);if(bo){add(p,NK,16);add(p,HD,-8);tail(p,115,5*S(x),10,0);}else tail(p,20+8*f,5*S(x),10+8*S(x-1),6*S(x-1));p[YAW]+=1.5*S(x)*D;face(p,z,t,Math.max(z.c.pant||0,z.dog?.6:0));ears(p,z.erect?.45:.55+.15*b,z.erect?-.1:.18+.30*S(4*PI*(ph-.25)));},
 sniff(p,z,t){F.stand(p,z,t);const k=z.a.k,l=S(t*.8+k),r=z.reach;p[PIT]-=5*D;p[PY]-=.03;feet(p,FR,.015,0,-.07);feet(p,FL,.015,0,.06);add(p,CH,-6,5*l);add(p,NK,-r*.62+2*S(t*1.3),14*l);add(p,N2,-r*.38,10*l);add(p,HD,r*.42+z.low,6*l,3*S(t*7));p[HD]+=1.2*S(t*15)*D;p[JAW]=0;breathe(p,z,t);tail(p,12,0,6,0);wag(p,z,t,.6,7);ears(p,-.12,-.05);},
 eat(p,z,t){F.sniff(p,z,t*.35);p[JAW]=.35+.35*S(t*11);p[HD]+=3*S(t*5.5)*D;p[HD+1]+=3*S(t*2.7)*D;},
 bark(p,z,t){F.stand(p,z,t);const u=fr(t/.9),j=Math.max(ss(0,.10,u)*(1-ss(.16,.26,u)),ss(.34,.42,u)*(1-ss(.50,.60,u)));add(p,NK,8+5*j);add(p,N2,4);add(p,HD,2+13*j);p[JAW]=1.05*j;p[PZ]-=.035*j;p[PIT]+=2.2*j*D;p[PY]-=.02;add(p,CH,2*j);feet(p,FR,.02,0,-.03);feet(p,FL,.02,0,-.03);tail(p,26,4*S(t*8),10,0);ears(p,-.12+.2*j,.12-.15*j);},
 attack(p,z,t){F.stand(p,z,t);const u=fr(t/1.0),cr=ss(0,.16,u)*(1-ss(.20,.34,u)),lu=ss(.20,.36,u)*(1-ss(.78,1,u)),op=ss(.08,.26,u)*(1-ss(.34,.40,u)),sh=ss(.42,.50,u)*(1-ss(.74,.86,u)),w=S(u*2*PI*6.5)*sh;
   p[PZ]+=.11*cr-.26*lu;p[PY]+=-.09*cr-.03*lu;p[PIT]+=(-7*cr+7*lu-3*sh)*D;p[ROL]+=5*w*D;feet(p,FR,.03,.12*S(PI*cl((u-.17)/.2)),-.26*lu,-60*S(PI*cl((u-.17)/.2)));feet(p,FL,.03,.12*S(PI*cl((u-.21)/.2)),-.20*lu,-60*S(PI*cl((u-.21)/.2)));feet(p,HR,.01,0,.06,-14*lu);feet(p,HL,.01,.05*S(PI*cl((u-.3)/.2)),-.10*lu);
   add(p,LO,3*lu,3*w);add(p,CH,-4*cr+3*lu,5*w);add(p,NK,-14*cr-20*lu-6*sh,14*w,8*w);add(p,N2,-6*cr-4*lu,14*w,8*w);add(p,HD,16*cr+22*lu*(1-.4*sh),18*w,14*w);p[JAW]=1.55*op+.22*sh;ears(p,.40*(cr+lu),-.15*cl(cr+lu));tail(p,14,8*w,8,-8*w);},
 hit(p,z,t){F.stand(p,z,t);const u=cl(t/.5),k=S(Math.min(1,u*3)*PI/2)*(1-ss(.3,1,u)),s=z.a.hs;p[PY]-=.10*k;p[PZ]+=.08*k;p[ROL]+=9*s*k*D;p[YAW]+=8*s*k*D;add(p,LO,-6*k,12*s*k);add(p,CH,-6*k,10*s*k);add(p,NK,-12*k,16*s*k);add(p,HD,6*k,16*s*k,10*s*k);p[JAW]=.7*k;ears(p,.4*k,-.2*k);tail(p,-30*k,0,-20*k,0);feet(p,FR,.03*k,0,-.05*k);feet(p,HL,.04*k,0,.05*k);},
 die(p,z,t){const u=t/1.2,s=z.a.hs;F.stand(p,z,t);const b=ss(0,.40,u),r=ss(.22,.72,u)**1.4,bo=S(PI*cl((u-.72)/.22))*.018;p[PY]+=mix(-.20*b,-(.82-z.half),r)+bo;p[PX]-=s*.22*r;p[ROL]=s*90*r*D;p[PIT]*=1-r;p[BODY]=ss(.18,.42,u);p[FLAT]=r;
   const up=s>0?0:1;for(let i=0;i<4;i++){const o=LEGS[i],top=(i&1)===up?1:0;p[o]+=(top?-.13:.02)*r;p[o+1]+=.10*b*(1-r)+(.10+.05*top)*r;p[o+2]+=(i<2?-.10:.10)*r*(1-.6*top)+(.05-.1*top)*r;p[o+3]+=(i<2?-34:-22)*r*D;p[o+4]+=-40*r*D;}
   add(p,LO,-3*r,4*s*r);add(p,CH,-3*r,0);add(p,NK,-14*b-6*r,-6*s*r,0);add(p,N2,-6*r,-4*s*r);add(p,HD,6*b-2*r,-4*s*r,0);p[JAW]=.35*r;p[TON]=0;ears(p,.2*r,-.2*r);tail(p,-14*r,0,-4*r,0);},
 // ---- birds
 bstand(p){p.fill(0);},
 bidle(p,z,t){p.fill(0);const k=z.a.k,q=Math.round(1.4*S(t*.8+k))*22+4*S(t*.5);add(p,HD,0,q);add(p,N2,2*S(t*.6+k),q*.25);p[PY]+=.002*S(t*2);p[TL]+=2*S(t*.6)*D;},
 bwalk(p,z,t,ph,v){p.fill(0);const L=z.L,run=z.anim==='run',st=duty(run?'trot':'walk',L)*(run?1:.98),x=ph*2*PI;step(p,HR,ph,st,L,.10,0,1);step(p,HL,fr(ph+.5),st,L,.10,0,1);p[PY]-=.012+.006*S(2*x);p[PX]+=(z.kind==='goose'?.022:.010)*S(x-.7);p[ROL]+=(z.kind==='goose'?5:2)*S(x-.7)*D;const b=fr(ph*2),n=(b<.55?mix(1,-1,b/.55):mix(-1,1,ss(.55,1,b)));add(p,NK,(run?-24:0)-4*n);add(p,N2,3*n+(run?4:0));add(p,HD,(run?18:0)+1.5*n);if(run){p[PIT]-=5*D;p[TL]+=6*D;}},
 bpeck(p,z,t){p.fill(0);const k=z.a.k,u=fr(t*.22+k),dn=ss(.0,.16,u)*(1-ss(.74,.92,u)),j=dn*Math.max(0,S(t*9));p[PIT]-=17*dn*D;p[PY]-=.05*dn;add(p,NK,-z.reach*.60*dn-3*j,6*S(t*.7)*dn);add(p,N2,-z.reach*.40*dn-4*j,5*S(t*1.1)*dn);add(p,HD,z.low*dn-4*j,18*S(t*.6)*(1-dn));p[JAW]=.5*j;},
 blie(p,z,t){p.fill(0);p[PY]-=z.sitBird;for(const o of[HR,HL])feet(p,o,.0,0,-.02,60);add(p,HD,0,20*S(t*.4+z.a.k));},
 battack(p,z,t){p.fill(0);const u=fr(t),q=ss(0,.36,u)*(1-ss(.42,.8,u));add(p,NK,-40*q);add(p,N2,14*q);add(p,HD,20*q);p[PIT]-=8*q*D;p[FLAP]=.6*q;p[JAW]=q;},
 bdie(p,z,t){const u=t/1.2,s=z.a.hs,r=ss(.1,.6,u);p.fill(0);p[PY]=-(z.byH-z.half)*r;p[ROL]=s*96*r*D;p[BODY]=ss(.05,.3,u);p[FLAT]=r;for(const o of[HR,HL])feet(p,o,0,.12*r,.10*r,-30*r,-40*r);add(p,NK,-30*r);add(p,N2,-10*r,-10*s*r);p[FLAP]=.5*S(PI*cl(u*1.4))*S(t*30);},
 bhit(p,z,t){p.fill(0);const k=S(PI*cl(t/.5));p[FLAP]=.8*k;p[PY]+=.05*k;add(p,NK,12*k);p[ROL]+=8*z.a.hs*k*D;},
 fly(p,z,t){p.fill(0);const x=t/.36*2*PI,f=S(x);p[BODY]=1;p[PY]=-.02*S(x+.4)*1.2;p[FLAP]=(12+34*f)*D;p[FLAP+1]=(-10-22*S(x-.9))*D;p[FLAP+2]=(4-20*S(x-1.5))*D;add(p,NK,2*S(x));add(p,HD,-2*S(x));p[TL]=3*S(x)*D;},
};
const BF={idle:'bidle',alert:'bidle',bark:'bidle',sit:'blie',lie:'blie',walk:'bwalk',trot:'bwalk',run:'bwalk',sniff:'bpeck',eat:'bpeck',peck:'bpeck',attack:'battack',hit:'bhit',die:'bdie',fly:'fly'},QF={peck:'eat',fly:'run',down:'die'};
// ---- 3x3 row-major matrices
const M9=()=>new Float64Array(9);
const mul=(o,a,b)=>{const a0=a[0],a1=a[1],a2=a[2],a3=a[3],a4=a[4],a5=a[5],a6=a[6],a7=a[7],a8=a[8],b0=b[0],b1=b[1],b2=b[2],b3=b[3],b4=b[4],b5=b[5],b6=b[6],b7=b[7],b8=b[8];o[0]=a0*b0+a1*b3+a2*b6;o[1]=a0*b1+a1*b4+a2*b7;o[2]=a0*b2+a1*b5+a2*b8;o[3]=a3*b0+a4*b3+a5*b6;o[4]=a3*b1+a4*b4+a5*b7;o[5]=a3*b2+a4*b5+a5*b8;o[6]=a6*b0+a7*b3+a8*b6;o[7]=a6*b1+a7*b4+a8*b7;o[8]=a6*b2+a7*b5+a8*b8;return o;};
const rX=(o,m,a)=>{const c=C(a),s=S(a);for(let i=0;i<9;i+=3){const y=m[i+1],z=m[i+2];o[i]=m[i];o[i+1]=y*c+z*s;o[i+2]=-y*s+z*c;}return o;};
const rY=(o,m,a)=>{const c=C(a),s=S(a);for(let i=0;i<9;i+=3){const x=m[i],z=m[i+2];o[i]=x*c-z*s;o[i+1]=m[i+1];o[i+2]=x*s+z*c;}return o;};
const rZ=(o,m,a)=>{const c=C(a),s=S(a);for(let i=0;i<9;i+=3){const x=m[i],y=m[i+1];o[i]=x*c+y*s;o[i+1]=-x*s+y*c;o[i+2]=m[i+2];}return o;};
const nrm=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l);},crs=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const boneRest=(a,b)=>{const d=nrm(sub(b,a)),k=d[0],h=nrm([1-d[0]*k,-d[1]*k,-d[2]*k]),c=crs(h,d);return new Float64Array([...h,...d,...c]);};
const I9=new Float64Array([1,0,0,0,1,0,0,0,1]),R0=M9(),R1=M9(),RT=M9(),RF=M9(),RG=M9(),TT=M9(),G=Array.from({length:NB},M9),JP=new Float64Array(NB*3);
const PAR=[-1,0,1,2,3,4,5,6,5,8,5,10,0,12,13];
export default async function create(ctx,{max=24}={}){
  const {THREE}=ctx,B=(ctx.base||'')+'tex/game/'; const get=f=>fetch(B+f).then(r=>{if(!r.ok)throw Error(f+' '+r.status);return r;});
  const image=(f,srgb)=>turn(async()=>{ const b=await get(small(f)).then(r=>r.blob()); let bm; const o={premultiplyAlpha:'none',colorSpaceConversion:'none'}; if(!LEAN&&ctx.quality<1){const q=await createImageBitmap(b,o);bm=await createImageBitmap(q,{...o,resizeWidth:q.width>>1,resizeHeight:q.height>>1,resizeQuality:'medium'});q.close();}else bm=await createImageBitmap(b,o);
    const t=new THREE.Texture(bm); t.flipY=false;t.premultiplyAlpha=false;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.anisotropy=Math.min(4,ctx.renderer.capabilities.getMaxAnisotropy());t.needsUpdate=true;return push(ctx.renderer,slim(t)); });
  const gun=async r=>{const b=await r.arrayBuffer(),u=new Uint8Array(b,0,2);return u[0]===31&&u[1]===139?new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():b;};
  const [bin,tA,tN]=await Promise.all([get('d_model.bin').then(gun),image('d_alb.webp',true),image('d_nrm.webp',false)]);
  const hl=new DataView(bin).getUint32(0,true),meta=JSON.parse(new TextDecoder().decode(new Uint8Array(bin,4,hl))),o0=4+hl,mods=meta.m,ix={}; mods.forEach((m,i)=>ix[m.n]=i);
  // ---- skeleton of each kind: joints of all 31 bones, leg lengths and rest frames
  for(const m of mods){ const j=m.J,mir=a=>[-a[0],a[1],a[2]]; const list=[j.pel,j.loi,j.che,j.nk,j.n2,j.hd,j.jaw,j.ton,j.ear,j.ea2,mir(j.ear),mir(j.ea2),j.t0,j.t1,j.t2]; for(const k of[['sh','el','wr','fb'],['hi','kn','ho','hb']]){for(const q of k)list.push(j[q]);for(const q of k)list.push(mir(j[q]));} m.j=new Float64Array(NB*3);list.forEach((v,i)=>m.j.set(v,i*3));
    m.leg=[0,1,2,3].map(i=>{const o=15+i*4,P=b=>[m.j[(o+b)*3],m.j[(o+b)*3+1],m.j[(o+b)*3+2]],a=P(0),b=P(1),c=P(2),d=P(3);return {o,a,b,c,d,R1:boneRest(a,b),R2:boneRest(b,c),L1:Math.hypot(...sub(b,a)),L2:Math.hypot(...sub(c,b)),e:sub(c,d),hind:i>1,s:i&1?-1:1,ch:LEGS[i]};}); }
  // ---- one record per triangle corner (2 texels RGBA32UI)
  let corners=0; for(const m of mods)for(const l of m.l){l.first=corners;corners+=l[2]*3;} const VW=2048,VH=Math.ceil(corners*2/VW),vd=new Uint32Array(VW*VH*4);
  for(const m of mods){for(const l of m.l){ const [of,n,nt]=l; let o=o0+of; const cp=(Ty,c,by)=>{const e=c*by;const a=o%by?new Ty(bin.slice(o,o+e)):new Ty(bin,o,c);o+=e;return a;}; const P=cp(Uint16Array,n*5,2),N=cp(Int8Array,n*3,1),BI=cp(Uint8Array,n*4,1),BW=cp(Uint8Array,n*4,1); if((o-o0)%2)o++; const I=cp(Uint16Array,nt*3,2); let w=l.first*8;
      for(let t=0;t<nt;t++)for(let k=0;k<3;k++){const i=I[k*nt+t]; vd[w]=(P[i]|P[n+i]<<16)>>>0;vd[w+1]=(P[2*n+i]|P[3*n+i]<<16)>>>0;vd[w+2]=(P[4*n+i]|(N[i]&255)<<16|(N[n+i]&255)<<24)>>>0;vd[w+3]=N[2*n+i]&255; vd[w+4]=(BI[i]|BI[n+i]<<8|BI[2*n+i]<<16|BI[3*n+i]<<24)>>>0;vd[w+5]=(BW[i]|BW[n+i]<<8|BW[2*n+i]<<16|BW[3*n+i]<<24)>>>0;w+=8;} } if(ctx.idle)await ctx.idle(); }
  const vt=new THREE.DataTexture(vd,VW,VH,THREE.RGBAIntegerFormat,THREE.UnsignedIntType); vt.internalFormat='RGBA32UI';vt.minFilter=vt.magFilter=THREE.NearestFilter;vt.generateMipmaps=false;vt.needsUpdate=true;push(ctx.renderer,slim(vt));
  const bd=new Float32Array(ROWW*max*4),bt=new THREE.DataTexture(bd,ROWW,max,THREE.RGBAFormat,THREE.FloatType); bt.minFilter=bt.magFilter=THREE.NearestFilter;bt.generateMipmaps=false;bt.needsUpdate=true;
  const uInk={value:new THREE.Color(1,1,1)},zPx={value:.0011};
  const uG={zV:{value:vt},zB:{value:bt},zA:{value:tA},zN:{value:tN},zNight:ctx.u?.uNight||{value:0},zDim:{value:1},zPx:zPx,uInk:uInk,uSunC:ctx.u?.uSunCol||{value:new THREE.Color(1,1,1)},uSunW:ctx.u?.uSun||{value:new THREE.Vector3(0,1,0)}};
  const LODS=[0,1,2].map(L=>({L,n:Math.max(...mods.map(m=>m.l[L][2]))*3,mod:Int32Array.from({length:NM*2},(_,i)=>{const m=mods[i>>1];return !m?0:i&1?m.l[L][2]*3:m.l[L].first;})}));
  const M0=NB*3,VMAIN=/* glsl */`
  int zr=int(zRow+.5); vec4 m0=texelFetch(zB,ivec2(${M0},zr),0),m1=texelFetch(zB,ivec2(${M0+1},zr),0); int zm=int(m0.x+.5),zl=gl_VertexID;
  vec3 zP=vec3(0.,-9e4,0.),zNn=vec3(0.,1.,0.); zUv=vec2(0.); zTint=vec4(m1.rgb,m0.w); zFx=vec4(m0.y,m0.z,m1.w,0.); zNv=vec3(0.,1.,0.);zR0=vec3(1.,0.,0.);zR1=vec3(0.,1.,0.);zR2=vec3(0.,0.,1.);
  if(zl<zMod[zm].y){ int c=(zMod[zm].x+zl)*2; ivec2 q=ivec2(c&${VW-1},c>>${Math.log2(VW)}); uvec4 a=texelFetch(zV,q,0),b=texelFetch(zV,q+ivec2(1,0),0);
    vec3 p=vec3(a.x&65535u,a.x>>16,a.y&65535u)/65535.*3.2-1.6; p.y+=.8; zUv=vec2(a.y>>16,a.z&65535u)/65535.; vec3 n=vec3(ivec3((a.z<<8)|0u,a.z,a.w<<24)>>24)/127.;
    ivec4 bi=ivec4(b.x&255u,b.x>>8&255u,b.x>>16&255u,b.x>>24); vec4 bw=vec4(b.y&255u,b.y>>8&255u,b.y>>16&255u,b.y>>24)/255.;
    vec4 r0=vec4(0.),r1=vec4(0.),r2=vec4(0.); for(int i=0;i<4;i++){ if(bw[i]<=0.) continue; int x=bi[i]*3; r0+=bw[i]*texelFetch(zB,ivec2(x,zr),0); r1+=bw[i]*texelFetch(zB,ivec2(x+1,zr),0); r2+=bw[i]*texelFetch(zB,ivec2(x+2,zr),0); }

#ifdef FURRY
    vec4 m2=texelFetch(zB,ivec2(${M0+2},zr),0); float sh=(float(gl_InstanceID%${SHELLS})+1.)/${SHELLS}.; zRest=p; float fl=m2.x*mix(.30,1.,smoothstep(.10,.55,p.y/m2.w))*(1.-.80*smoothstep(-.52,-.62,p.z/m2.w)); vec3 fd=normalize(n+vec3(0.,-m2.z*sh,m2.z*.7*sh)); p+=fd*fl*sh; zFur=vec4(sh,m2.y,fl/m2.x,0.);
#endif
    vec4 ph=vec4(p,1.); zP=vec3(dot(r0,ph),dot(r1,ph),dot(r2,ph)); zNn=normalize(vec3(dot(r0.xyz,n),dot(r1.xyz,n),dot(r2.xyz,n))); zR0=r0.xyz;zR1=r1.xyz;zR2=r2.xyz; zNv=zNn; }`;
  const vpars=/* glsl */`uniform highp usampler2D zV; uniform highp sampler2D zB; uniform highp ivec2 zMod[${NM}]; in float zRow; out vec2 zUv; out vec4 zTint,zFx; out vec3 zR0,zR1,zR2,zNv;\n#ifdef FURRY\nout vec4 zFur; out vec3 zRest;\n#endif\n`;
  const fpars=/* glsl */`uniform sampler2D zA,zN; uniform float zNight,zDim; in vec2 zUv; in vec4 zTint,zFx; in vec3 zR0,zR1,zR2,zNv; uniform vec3 uSunW,uSunC; float zGl; const bool zSkin=false;\n#ifdef FURRY\nin vec4 zFur; in vec3 zRest;\n#endif\n`;
  const {CELB,CELP,CELO,CELM,CELE}=cel(THREE,{refl:'zGl>=.5'});
  const mats=[],uni=L=>({...uG,zMod:{value:LODS[L].mod}});
  function mainMat(L,fur){ const m=new THREE.MeshStandardMaterial({side:THREE.DoubleSide,transparent:true,blending:THREE.NoBlending,forceSinglePass:true,depthWrite:true,roughness:.8,metalness:0,envMapIntensity:.6}); const U=uni(L);
    m.onBeforeCompile=s=>{ Object.assign(s.uniforms,U); const df=fur?'\n#define FURRY\n':'\n'; s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>'+df+vpars).replace('#include <beginnormal_vertex>',VMAIN+'\nvec3 objectNormal=zNn;').replace('#include <begin_vertex>','vec3 transformed=zP;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>'+df+fpars).replace('#include <map_fragment>',/* glsl */`
  vec4 zt=texture2D(zA,zUv); if(zFx.y>0.&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<zFx.y) discard; zGl=smoothstep(.12,1.,zt.a); diffuseColor.rgb=zt.rgb*mix(zTint.rgb,vec3(1.),zGl);
#ifdef FURRY
  { if(zGl>.10) discard; vec3 g=zRest/zFur.y; g+=.35*sin(g.yzx*.63+vec3(0.,2.,4.)); vec3 c=floor(g),q=g-c-.5; float h=fract(sin(dot(c,vec3(12.9898,78.233,37.719)))*43758.5453); q-=(vec3(fract(h*17.),fract(h*41.),fract(h*71.))-.5)*.5; float top=.35+.65*h; if(zFur.x>top||length(q)>.66*(1.-.72*zFur.x/top)) discard; diffuseColor.rgb*=mix(.70,1.20,zFur.x)*(.88+.24*fract(h*7.)); }
#endif`)
      .replace('#include <normal_fragment_begin>',/* glsl */`
  vec3 zn=texture2D(zN,zUv).xyz*2.-1.; zn=normalize(mix(normalize(vec3(dot(zR0,zn),dot(zR1,zn),dot(zR2,zn))),normalize(zNv),.62)); vec3 normal=normalize((viewMatrix*vec4(zn,0.)).xyz);
  float faceDirection=gl_FrontFacing?1.:-1.; if(!gl_FrontFacing){ normal=-normal; diffuseColor.rgb*=.4; } vec3 nonPerturbedNormal=normal;`).replace('#include <normal_fragment_maps>','')
      .replace('#include <roughnessmap_fragment>',`float roughnessFactor=mix(1.,.16,zGl);`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>\n float zf=max(0.,dot(normal,normalize(vViewPosition))); totalEmissiveRadiance+=vec3(.50,.85,.50)*smoothstep(.86,.98,zt.a)*zNight*pow(zf,3.)*.35*zFx.z; totalEmissiveRadiance+=vec3(.55,.16,.12)*zFx.x*(.35+.65*(1.-zf))*(covLook.x>.5?.20:1.); totalEmissiveRadiance+=diffuseColor.rgb*pow(1.-zf,3.)*.10*(1.-zGl)*(1.-zNight*.8);`)
      .replace('#include <lights_physical_pars_fragment>',CELP).replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\n if(zGl<.5){ material.specularColor=vec3(0.); material.specularF90=0.; }').replace('#include <lights_fragment_begin>',CELB).replace('#include <lights_fragment_maps>',CELM).replace('#include <lights_fragment_end>',CELE).replace('#include <opaque_fragment>',CELO); };
    m.customProgramCacheKey=()=>'animal2'+(fur?'f':''); mats.push(m); return m; }
  function inkMat(L){ const m=new THREE.MeshBasicMaterial({side:THREE.BackSide}); const U=uni(L); m.onBeforeCompile=s=>{ Object.assign(s.uniforms,U); s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float zPx;\n'+vpars).replace('#include <begin_vertex>',VMAIN+'\n{ vec3 wq=(modelMatrix*vec4(zP,1.)).xyz; zP+=zNn*clamp(distance(wq,cameraPosition)*zPx,.0008,.0070); } vec3 transformed=zP;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uInk;\n'+fpars).replace('#include <map_fragment>','if(zFx.y>0.&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<zFx.y) discard; vec3 zc=texture2D(zA,zUv).rgb*zTint.rgb; diffuseColor.rgb=zc*.14*uInk*zDim;'); }; m.customProgramCacheKey=()=>'animalInk'; mats.push(m); return m; }
  function depthMat(L){ const m=new THREE.MeshDepthMaterial({side:THREE.DoubleSide,depthPacking:THREE.RGBADepthPacking}); const U=uni(L); m.onBeforeCompile=s=>{Object.assign(s.uniforms,U); s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+vpars).replace('#include <begin_vertex>',VMAIN+'\nvec3 transformed=zP;');}; m.customProgramCacheKey=()=>'animalDepth1'; mats.push(m); return m; }
  const group=new THREE.Group(); group.name='animals'; const geos=[],nullMat=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false}); mats.push(nullMat);
  function layer(L,shadow,fur,ink){ const g=new THREE.InstancedBufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(new Uint8Array(LODS[L].n),1)); const rows=new THREE.InstancedBufferAttribute(new Float32Array(fur?6*SHELLS:max),1); rows.setUsage(THREE.DynamicDrawUsage); g.setAttribute('zRow',rows); g.instanceCount=0; g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e6); geos.push(g);
    const m=new THREE.Mesh(g,shadow?nullMat:ink?inkMat(L):mainMat(L,fur)); m.frustumCulled=false; m.visible=false; m.renderOrder=-5; m.castShadow=!!shadow; m.receiveShadow=!shadow&&!ink; if(shadow)m.customDepthMaterial=depthMat(L); group.add(m); return {g,m,rows,n:0,tri:LODS[L].n/3}; }
  const main=[layer(0),layer(1),layer(2)],shN=layer(1,true),shF=layer(2,true),furL=layer(1,false,true); furL.m.renderOrder=-4; const inks=[layer(0,false,false,true),layer(1,false,false,true)];
  for(const [q,far] of [[shN,0],[shF,1]]){ q.m.onBeforeRender=()=>{q.g.instanceCount=0;}; q.m.onBeforeShadow=(r,o,c,sc)=>{const near=sc.right-sc.left<90; q.g.instanceCount=near!==!!far?q.n:0;}; }
  const main0=[...main,furL,...inks],FURN=[0,1,3,6];
  // ---- contact shade
  const bg=new THREE.InstancedBufferGeometry(); bg.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,0,-1,-1,0,1,1,0,1,1,0,-1]),3)); bg.setIndex([0,1,2,0,2,3]); const ba=new THREE.InstancedBufferAttribute(new Float32Array(max*4),4),bb=new THREE.InstancedBufferAttribute(new Float32Array(max*4),4); ba.setUsage(THREE.DynamicDrawUsage);bb.setUsage(THREE.DynamicDrawUsage); bg.setAttribute('a',ba);bg.setAttribute('b',bb); bg.instanceCount=0; bg.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e6); geos.push(bg);
  const bm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,vertexShader:GMIST+'attribute vec4 a,b; varying vec3 v; void main(){ vec2 p=position.xz*b.xy; float c=cos(b.z),s=sin(b.z); vec3 q=a.xyz+vec3(p.x*c-p.y*s,0.,p.x*s+p.y*c); q.y+=.025+(q.x-a.x)*floor(b.w)/1000.+(q.z-a.z)*(fract(b.w)*2.-1.)*2.; v=vec3(position.xz,a.w); vClr=covClear((modelMatrix*vec4(q,1.)).xyz-cameraPosition); gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.); }',fragmentShader:'varying float vClr; varying vec3 v; void main(){ float r=dot(v.xy,v.xy); gl_FragColor=vec4(0.,0.,0.,vClr*v.z*pow(max(0.,1.-r),1.5)); }'}); mats.push(bm);
  const blob=new THREE.Mesh(bg,bm); blob.frustumCulled=false; blob.renderOrder=-8; group.add(blob);
  // ---- instances
  const Z=new Array(max).fill(null),free=Array.from({length:max},(_,i)=>max-1-i),live=[]; let gen=1,tick=0; const O={x:0,y:0,z:0},cam={x:0,y:0,z:0}; let Qd=[[4,13,3],[8,22,5],[11,30,7],[16,46,12]],q=Math.max(0,Math.min(3,ctx.quality??1));
  const dimsOf=m=>({H:m.J.hd[1]});
  function spawn(kind,{seed=1}={}){ if(typeof kind==='object'){seed=kind.seed??1;kind=kind.kind;} const mi=ix[kind]; if(mi==null||!free.length)return -1; const row=free.pop(),r=rnd((seed*2654435761)|0); for(let i=0;i<3;i++)r(); const m=mods[mi],dog=DOGS.includes(kind),c=T_[kind]||{},scale=dog?1:kind==='buck'?.97+.08*r():.92+.15*r();
    const a={k:dog?seed*1.7+mi*2.3:r()*20,f0:r()*2-1,f1:r()*2-1,hs:r()<.5?-1:1},J=m.J,W=m.W; const el=m.bird?0:Math.atan2(J.hd[1]-J.nk[1],J.nk[2]-J.hd[2])/D;
    const z={row,gen:gen++,kind,mi,m,W,scale,c,dog,deer:kind==='deer'||kind==='buck',heavy:!!c.heavy,furry:kind==='charlie',short:0,erect:!['otis','orson','boomer','charlie'].includes(kind),belly:{otis:-.01,charlie:.0,bear:-.02,raccoon:.05,deer:-.06,buck:-.06}[kind]||0,half:{otis:.17,charlie:.17,bear:.21,raccoon:.21,turkey:.155,goose:.15}[kind]||.135,byH:J.pel[1]/W,reach:m.bird?(kind==='goose'?128:118):el+(z0=>z0)(kind==='bear'?26:kind==='raccoon'?22:44),low:m.bird?(kind==='goose'?62:58):{deer:-10,buck:-10,bear:4}[kind]||0,sitBird:J.pel[1]/W-(kind==='goose'?.165:.17),L:.7,
      hh:(m.bird?J.hi[1]:J.hi[1]*.97)*scale,x:0,y:0,z:0,hd:0,anim:'idle',f:'idle',t:r()*8,ph:r(),v:1,rate:1,bl:1,px:NaN,pz:0,flash:0,fade:-1,a,P:new Float32Array(PN),Q:new Float32Array(PN),hp:new Float32Array(3),mp:new Float32Array(3),sx:0,sz:0,tx:0,tz:0,dist:0,vis:false,solved:false,ox:0,oy:0,oz:0};
    z.sitP=.8; if(!m.bird){const L=m.leg[0],top=L.c[1]+(L.L1+L.L2)*.95,dz=J.pel[2]-J.sh[2],dy=J.sh[1]-J.pel[1]; for(let a=.95;a>.2;a-=.02){z.sitP=a;if(J.pel[1]-.49*W+dz*S(a)+dy*C(a)<=top)break;}}
    const tv=dog?0:(r()-.5)*.30,tr=dog?0:(r()-.5)*.10,o=(row*ROWW+M0)*4; z.o1=o; bd[o]=mi;bd[o+1]=0;bd[o+2]=0;bd[o+3]=c.rough??.8;bd[o+4]=1+tv+tr;bd[o+5]=1+tv;bd[o+6]=1+tv-tr;bd[o+7]=m.bird?0:dog?.5:1; if(c.tint){bd[o+4]=c.tint[0];bd[o+5]=c.tint[1];bd[o+6]=c.tint[2];} if(c.fur){bd[o+8]=c.fur[0]*W;bd[o+9]=c.fur[1];bd[o+10]=c.fur[2];bd[o+11]=W;} Z[row]=z;live.push(z);z.f=m.bird?BF.idle:'idle';return row+z.gen*4096; }
  const of=id=>{const z=Z[id&4095];return z&&z.gen===Math.floor(id/4096)?z:null;};
  const ONCE={attack:1,hit:1,die:1,bark:1};
  function set(id,x,y,z_,h,anim='idle',rate=1){ const z=of(id); if(!z)return; z.x=x;z.y=y;z.z=z_;z.hd=h;z.rate=rate; if(anim==='down')anim='die';if(anim==='sit'&&z.deer)anim='lie'; if(anim===z.anim||z.anim==='die')return; const f=z.m.bird?(BF[anim]||'bidle'):(QF[anim]||anim); if(!F[f]||(!z.m.bird&&f[0]==='b'&&f!=='bark'))return;
    z.Q.set(z.P);z.bl=0;z.anim=anim;z.f=f;if(ONCE[anim]){z.t=0;if(anim==='hit'||anim==='die')z.a.hs=-z.a.hs;} if(z.kind==='goose'){const fl=anim==='fly'&&ix.goosefly!=null;const mi=fl?ix.goosefly:ix.goose;if(mi!==z.mi){z.mi=mi;z.m=mods[mi];z.bl=1;bd[z.o1]=mi;}} }
  const kill=z=>{Z[z.row]=null;free.push(z.row);const i=live.indexOf(z);if(i>=0){live[i]=live[live.length-1];live.pop();}};
  // ---- pose -> bones
  let ax=0,ay=0,az=0; const SC=new Float64Array(9);
  function solve(z){ const p=z.P,s=z.scale,W=z.W,m=z.m,j=m.j,o=z.row*ROWW*4,h=z.hd;
    { const c=C(-h),k=S(-h);R0.set(I9);R0[0]=c;R0[2]=k;R0[6]=-k;R0[8]=c; if(z.sx||z.sz){const a=Math.atan(z.sx),b=Math.atan(z.sz);TT.set([C(a),-S(a),0,S(a),C(a),0,0,0,1]);mul(R0,TT,R0);TT.set([1,0,0,0,C(b),S(b),0,-S(b),C(b)]);mul(R0,TT,R0);} }
    const ox=z.x-O.x,oy=z.y-O.y-(z.fade>0?z.fade*.4*W/.6:0),oz=z.z-O.z;
    const put=(b,g,px,py,pz)=>{ JP[b*3]=px;JP[b*3+1]=py;JP[b*3+2]=pz; mul(R1,R0,g); const i=o+b*12,rx=j[b*3],ry=j[b*3+1],rz=j[b*3+2]; for(let r=0;r<3;r++){const a=R1[r*3]*s,b_=R1[r*3+1]*s,c=R1[r*3+2]*s;bd[i+r*4]=a;bd[i+r*4+1]=b_;bd[i+r*4+2]=c;bd[i+r*4+3]=(r===0?ox:r===1?oy:oz)+s*(R0[r*3]*px+R0[r*3+1]*py+R0[r*3+2]*pz)-(a*rx+b_*ry+c*rz);} };
    const at=(k,b)=>{const g=G[k],x=j[b*3]-j[k*3],y=j[b*3+1]-j[k*3+1],w=j[b*3+2]-j[k*3+2];ax=JP[k*3]+g[0]*x+g[1]*y+g[2]*w;ay=JP[k*3+1]+g[3]*x+g[4]*y+g[5]*w;az=JP[k*3+2]+g[6]*x+g[7]*y+g[8]*w;};
    const tri=(b,par,o3)=>{const g=G[b];rY(g,G[par],-p[o3+1]);rX(g,g,p[o3]);rZ(g,g,p[o3+2]);at(par,b);put(b,g,ax,ay,az);};
    rY(G[0],I9,-p[YAW]);rX(G[0],G[0],p[PIT]);rZ(G[0],G[0],p[ROL]);put(0,G[0],p[PX]*W,j[1]+p[PY]*W,j[2]+p[PZ]*W);
    tri(1,0,LO);tri(2,1,CH);tri(3,2,NK);tri(4,3,N2);tri(5,4,HD);
    rX(G[6],G[5],(1-p[JAW])*(m.open+(z.c.shut||0))*D);at(5,6);put(6,G[6],ax,ay,az); {const k=.30+.70*cl(p[TON]);const g=G[7];for(let i=0;i<9;i++)g[i]=G[6][i]*k;at(6,7);put(7,g,ax,ay,az);}
    for(let k=0;k<2;k++){const b=8+k*2,sd=k?-1:1,c=k?EL:ER;rY(G[b],G[5],-sd*p[c]);rZ(G[b],G[b],sd*p[c+1]);at(5,b);put(b,G[b],ax,ay,az);rY(G[b+1],G[b],-sd*p[c]*.5);rZ(G[b+1],G[b+1],sd*p[c+1]*.8);at(b,b+1);put(b+1,G[b+1],ax,ay,az);}
    rY(G[12],G[0],p[TL+1]);rX(G[12],G[12],-p[TL]);at(0,12);put(12,G[12],ax,ay,az); for(let b=13;b<15;b++){rY(G[b],G[b-1],p[TL+3]);rX(G[b],G[b],-p[TL+2]);at(b-1,b);put(b,G[b],ax,ay,az);}
    const kB=cl(p[BODY]); if(kB>0){rY(RG,I9,-p[YAW]*kB);rX(RG,RG,p[PIT]*kB);rZ(RG,RG,p[ROL]*kB);}
    for(let i=0;i<4;i++){ const L=m.leg[i],c=L.ch,b=L.o,sd=L.s;
      if(m.bird&&!L.hind){ // wings: forward chain
        const f=p[FLAP],g1=G[b],g2=G[b+1],g3=G[b+2],g4=G[b+3];rZ(g1,G[2],sd*f);at(2,b);put(b,g1,ax,ay,az);rZ(g2,g1,sd*p[FLAP+1]);at(b,b+1);put(b+1,g2,ax,ay,az);rZ(g3,g2,sd*p[FLAP+2]);at(b+1,b+2);put(b+2,g3,ax,ay,az);g4.set(g3);at(b+2,b+3);put(b+3,g4,ax,ay,az);continue; }
      const root=L.hind?0:2; at(root,b); let hx=ax,hy=ay,hz=az; let tz=L.d[2]+p[c+2]*W; if(!L.hind){ const sh=p[c+2]*W*.40; tz+=p[FOL]*(hz-L.a[2]); const g=G[2];hx+=g[2]*sh;hy+=g[5]*sh;hz+=g[8]*sh; } else tz+=p[FOL]*(hz-L.a[2])*0;
      let bx=L.d[0]+sd*p[c]*W,by=L.d[1]+p[c+1]*W,bz=tz; rX(RF,I9,p[c+3]);
      if(kB>0){ const x=bx-j[0],y=by-j[1],w=bz-j[2],X=JP[0]+RG[0]*x+RG[1]*y+RG[2]*w,Y=JP[1]+RG[3]*x+RG[4]*y+RG[5]*w,Zz=JP[2]+RG[6]*x+RG[7]*y+RG[8]*w;bx=mix(bx,X,kB);by=mix(by,Y,kB);bz=mix(bz,Zz,kB);mul(RT,RG,RF);RF.set(RT); }
      const e=L.e; let kx=bx+RF[0]*e[0]+RF[1]*e[1]+RF[2]*e[2],ky=by+RF[3]*e[0]+RF[4]*e[1]+RF[5]*e[2],kz=bz+RF[6]*e[0]+RF[7]*e[1]+RF[8]*e[2];
      let dx=kx-hx,dy=ky-hy,dz=kz-hz,d=Math.hypot(dx,dy,dz)||1e-6;const mx=(L.L1+L.L2)*.995,mn=Math.abs(L.L1-L.L2)*1.05+.004; if(d>mx||d<mn){const f=(d>mx?mx:mn)/d;dx*=f;dy*=f;dz*=f;d*=f;kx=hx+dx;ky=hy+dy;kz=hz+dz;}
      const ux=dx/d,uy=dy/d,uz=dz/d,g0=G[root],qx=sd*p[c+5],qz=L.hind?-1:1; let wx=g0[0]*qx+g0[2]*qz,wy=g0[3]*qx+g0[5]*qz,wz=g0[6]*qx+g0[8]*qz; if(kB<.5&&!L.hind){wy-=.0;} const dt=wx*ux+wy*uy+wz*uz;wx-=ux*dt;wy-=uy*dt;wz-=uz*dt;const wl=Math.hypot(wx,wy,wz)||1;wx/=wl;wy/=wl;wz/=wl;
      const ca=cl((L.L1*L.L1+d*d-L.L2*L.L2)/(2*L.L1*d),-1,1),sa=Math.sqrt(1-ca*ca),ex=ux*ca+wx*sa,ey=uy*ca+wy*sa,ez=uz*ca+wz*sa,nx=hx+ex*L.L1,ny=hy+ey*L.L1,nz=hz+ez*L.L1,ns=L.hind?1:-1,Hx=ns*(uy*wz-uz*wy),Hy=ns*(uz*wx-ux*wz),Hz=ns*(ux*wy-uy*wx);
      frame(G[b],L.R1,Hx,Hy,Hz,ex,ey,ez);put(b,G[b],hx,hy,hz); frame(G[b+1],L.R2,Hx,Hy,Hz,(kx-nx)/L.L2,(ky-ny)/L.L2,(kz-nz)/L.L2);put(b+1,G[b+1],nx,ny,nz);
      G[b+2].set(RF);put(b+2,G[b+2],kx,ky,kz); bx=kx-(RF[0]*e[0]+RF[1]*e[1]+RF[2]*e[2]);by=ky-(RF[3]*e[0]+RF[4]*e[1]+RF[5]*e[2]);bz=kz-(RF[6]*e[0]+RF[7]*e[1]+RF[8]*e[2]); if(kB>0)rX(G[b+3],RG,p[c+4]);else rX(G[b+3],I9,p[c+4]); put(b+3,G[b+3],bx,by,bz); }
    { const i=o+5*12,H=m.hc; for(let r=0;r<3;r++)z.hp[r]=bd[i+r*4]*H[0]+bd[i+r*4+1]*H[1]+bd[i+r*4+2]*H[2]+bd[i+r*4+3]+(r===0?O.x:r===1?O.y:O.z); } }
  const frame=(g,R,hx,hy,hz,vx,vy,vz)=>{const cx=hy*vz-hz*vy,cy=hz*vx-hx*vz,cz=hx*vy-hy*vx;g[0]=hx*R[0]+vx*R[3]+cx*R[6];g[1]=hx*R[1]+vx*R[4]+cx*R[7];g[2]=hx*R[2]+vx*R[5]+cx*R[8];g[3]=hy*R[0]+vy*R[3]+cy*R[6];g[4]=hy*R[1]+vy*R[4]+cy*R[7];g[5]=hy*R[2]+vy*R[5]+cy*R[8];g[6]=hz*R[0]+vz*R[3]+cz*R[6];g[7]=hz*R[1]+vz*R[4]+cz*R[7];g[8]=hz*R[2]+vz*R[5]+cz*R[8];};
  // the terrain under the animal: the body leans with the slope (level on interior floors)
  function ground(z,dt){ if((tick+z.row)%4===0||!z.solved){const h0=ctx.height(z.x,z.z); if(h0==null||Math.abs(h0-z.y)>.28)z.tx=z.tz=0; else {const e=.4*z.W/.6*z.scale,a=ctx.height(z.x+e,z.z),b=ctx.height(z.x-e,z.z),c=ctx.height(z.x,z.z+e),d=ctx.height(z.x,z.z-e);z.tx=cl((a-b)/(2*e),-.9,.9);z.tz=cl((c-d)/(2*e),-.9,.9);}} const k=z.solved?Math.min(1,dt*9):1;z.sx+=(z.tx-z.sx)*k;z.sz+=(z.tz-z.sz)*k; }
  const fr6=new THREE.Frustum(),pmv=new THREE.Matrix4(),sph=new THREE.Sphere(new THREE.Vector3(),1.1),ord=[]; let poseMs=0; const byDist=(a,b)=>a.dist-b.dist;
  function update(dt,camPos){ const t0=performance.now(),c=ctx.camera; cam.x=camPos?camPos.x:c.position.x;cam.y=camPos?camPos.y:c.position.y;cam.z=camPos?camPos.z:c.position.z; O.x=Math.round(cam.x/16)*16;O.y=Math.round(cam.y/16)*16;O.z=Math.round(cam.z/16)*16;group.position.set(O.x,O.y,O.z);group.updateMatrixWorld(true);
    c.updateMatrixWorld();pmv.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);fr6.setFromProjectionMatrix(pmv,c.coordinateSystem,c.reversedDepth);for(const l of main)l.n=0;for(const l of inks)l.n=0;{const sk=ctx.u?.uSkyCol?.value,su=ctx.u?.uSunCol?.value;zPx.value=1.25*2*Math.tan(c.fov*PI/360)/Math.max(300,ctx.renderer.domElement.height);if(sk)uInk.value.setRGB((sk.r+su.r*.35)*.9,(sk.g+su.g*.35)*.9,(sk.b+su.b*.35)*.9,THREE.LinearSRGBColorSpace);}shN.n=shF.n=furL.n=0;let nb=0;ord.length=0;const dk=Qd[q],zoom=Math.tan(c.fov*PI/360)/.6,shR=[0,22,32,46][q],k15=dt>0?dt/.18:0;
    for(let i=live.length-1;i>=0;i--){ const z=live[i]; if(z.fade>=0){z.fade+=dt/2;if(z.fade>=1){kill(z);continue;}}
      let v=z.rate;const fx=S(z.hd),fz=-C(z.hd),loco=z.anim==='walk'||z.anim==='trot'||z.anim==='run'; if(z.px===z.px&&dt>0){const mx=z.x-z.px,mz=z.z-z.pz,m=Math.hypot(mx,mz)/dt;if(m>.15*v&&m<22)v=(mx*fx+mz*fz<0?-1:1)*m;} z.px=z.x;z.pz=z.z;z.v+=(v-z.v)*Math.min(1,dt*6+(z.v===1&&dt===0?1:0));
      if(loco){const g=GAIT[z.m.bird?(z.anim==='walk'?'walk':'trot'):z.anim],hh=z.hh,L=strideL(Math.abs(z.v),hh,g.k*(z.m.bird?1.05:1));z.L=L/(z.W*z.scale);z.ph=fr(z.ph+v*dt/L+4);z.t+=dt;}else z.t+=dt*(z.anim==='die'?1:Math.max(0,z.rate)); if(z.bl<1)z.bl=Math.min(1,z.bl+k15);if(z.flash>0)z.flash=Math.max(0,z.flash-dt*7);
      z.dist=Math.hypot(z.x-cam.x,z.y+.4-cam.y,z.z-cam.z);sph.center.set(z.x,z.y+.5,z.z);sph.radius=.5+z.W*1.0;z.vis=z.dist<260&&fr6.intersectsSphere(sph);if(z.vis||z.dist<shR)ord.push(z);else{z.hp[0]=z.x+fx*z.W*.8;z.hp[1]=z.y+z.m.J.hd[1]*z.scale;z.hp[2]=z.z+fz*z.W*.8;if(z.bl<1&&z.anim!=='die')z.bl=1;} }
    ord.sort(byDist);let n0=0;const f=(++tick)&1;
    for(let i=0;i<ord.length;i++){ const z=ord[i],far=z.dist>34&&((i+f)&1)&&z.solved&&z.bl>=1;
      if(!far){ if(z.dist<60&&ctx.height)ground(z,dt); F[z.f](z.P,z,z.t,z.ph,Math.abs(z.v)); if(z.bl<1){const k=z.bl*z.bl*(3-2*z.bl),P=z.P,Q=z.Q;for(let j=0;j<PN;j++)P[j]=Q[j]+(P[j]-Q[j])*k;} solve(z);z.solved=true;z.ox=O.x;z.oy=O.y;z.oz=O.z; }
      else if(z.ox!==O.x||z.oy!==O.y||z.oz!==O.z){solve(z);z.ox=O.x;z.oy=O.y;z.oz=O.z;}
      bd[z.o1+1]=z.flash;bd[z.o1+2]=z.fade>0?ss(.25,1,z.fade):0; const sz=(.55+.75*z.W)*z.scale*(z.dog?1.15:1);
      if(z.vis){ const dz=z.dist*zoom/sz,L=dz<dk[0]&&n0<dk[2]?(n0++,0):dz<dk[1]?1:2,l=main[L];l.rows.array[l.n++]=z.row; const ik=!LK.x&&inks[L];if(ik&&(L===0||dz<26))ik.rows.array[ik.n++]=z.row; if(false&&z.c.fur&&q>0&&z.fade<0&&dz<(q>1?7:5)&&furL.n<FURN[q]*SHELLS)for(let k=0;k<SHELLS;k++)furL.rows.array[furL.n++]=z.row; if(z.dist<45&&z.f!=='fly'){const lie=z.P[FLAT],low=Math.max(lie,cl(-z.P[PY]*2)),k4=nb*4;if(z.anim!=='die')z.pool=0;else if(z.hurt&&!z.dog&&lie>.6&&!z.pool&&LK.x&&z.fade<=0){z.pool=1;ctx.gore?.under(z,.62);}ba.array[k4]=z.x-O.x;ba.array[k4+1]=z.y-O.y;ba.array[k4+2]=z.z-O.z;ba.array[k4+3]=(.40+.22*low)*(1-ss(30,45,z.dist))*(1-Math.max(0,z.fade));const w=z.W*z.scale;bb.array[k4]=(z.m.bird?.26:.34+.22*lie)*w;bb.array[k4+1]=(z.m.bird?.34:.72)*w;bb.array[k4+2]=z.hd;bb.array[k4+3]=Math.round(cl(z.sx,-.8,.8)*1000)+cl(z.sz/4+.5,.05,.95);nb++;} }
      if(z.dist<shR){shN.rows.array[shN.n++]=z.row;shF.rows.array[shF.n++]=z.row;} }
    for(const l of main0){l.g.instanceCount=l.n;l.m.visible=l.n>0;if(l.n)l.rows.needsUpdate=true;}for(const l of[shN,shF]){l.m.visible=l.n>0;if(l.n)l.rows.needsUpdate=true;}bg.instanceCount=nb;blob.visible=nb>0;if(nb)ba.needsUpdate=bb.needsUpdate=true;if(ord.length)bt.needsUpdate=true; poseMs+=(performance.now()-t0-poseMs)*.1; }
  return {group,spawn,set,update,kinds:mods.map(m=>m.n).filter(n=>n!=='goosefly'),
    hitFlash(id){const z=of(id);if(z){z.flash=1;z.hurt=1;if(z.anim==='hit'&&z.t>.1){z.t=0;z.Q.set(z.P);z.bl=0;z.a.hs=-z.a.hs;}}},
    headPos(id,out){const z=of(id);if(!z)return null;out=out||{};if(!z.solved){out.x=z.x+S(z.hd)*z.W*.8;out.y=z.y+z.m.J.hd[1]*z.scale;out.z=z.z-C(z.hd)*z.W*.8;}else{out.x=z.hp[0];out.y=z.hp[1];out.z=z.hp[2];}return out;},
    info(id){const z=of(id);return z?{kind:z.kind,dog:z.dog,bird:!!z.m.bird,height:z.m.J.hd[1]*z.scale,withers:z.W*z.scale,length:z.W*z.scale*(z.m.bird?.9:1.5),radius:(z.m.bird?.24:.42)*z.W*z.scale}:null;},
    remove(id){const z=of(id);if(z)kill(z);},fade(id){const z=of(id);if(z&&z.fade<0)z.fade=0;},setQuality(v){q=Math.max(0,Math.min(3,v|0));},setDim(k){uG.zDim.value=k;},
    stats:()=>({live:live.length,lod:main.map(l=>l.n),shadow:shN.n,fur:furL.n/SHELLS,tris:main0.reduce((a,l)=>a+l.n*l.tri,0)+(blob.visible?bg.instanceCount*2:0),shadowTris:shN.n*(shN.tri+shF.tri),calls:main0.filter(l=>l.n).length+(blob.visible?1:0),shadowCalls:shN.n?2:0,ms:+poseMs.toFixed(2),triPer:LODS.map(l=>l.n/3)}),
    debug:{Z,F,mods,LODS,bd},dispose(){group.parent?.remove(group);geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());[vt,bt,tA,tN].forEach(t=>t.dispose());tA.image.close?.();tN.image.close?.();live.length=0;Z.fill(null);}};
}
