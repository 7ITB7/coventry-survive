// Zombie renderer: modular bodies (head, hair, top, trousers, arms, shoes) pulled from data textures, one draw call per detail level,
// skeleton posed on the CPU every frame (procedural clips + two-bone leg IK, so feet stay planted). Notes: out/game/NOTES_zombies.md
const NB=24, ROWW=NB*3+8, NM=20, SLOTS=8, PN=52;
// ---- rest skeleton (metres, facing -z, +x = the figure's right)
const HP=[.092,.93,.006],KN=[.105,.50,-.004],AN=[.112,.085,.026],SH=[.182,1.402,.022],EL=[.352,1.187,.03],WR=[.49,.973,.002],FG=[.541,.894,-.008];
const J=[[0,.96,.006],[0,1.07,.01],[0,1.22,.014],[0,1.485,.034],[0,1.565,.016],[0,1.640,.002]], CLAV=[.03,1.43,.01], BALL=[.125,.022,-.098], HEEL=[.112,.02,.07];
export const CLIPS={idle:{loop:true},walk:{loop:true,tied:'m/s'},run:{loop:true,tied:'m/s'},attack:{loop:true,len:1.15,hit:.46},hit:{loop:false,len:.62},climb:{loop:true,len:1.0,hit:.38},die:{loop:false,len:1.55}};
const lin=h=>{const n=parseInt(h.slice(1),16),f=v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4;return [f(n>>16),f(n>>8&255),f(n&255)];};
const SKIN=['#a9a48c','#9c9a88','#b3a590','#8f8d7a','#a39a94','#8a7a66','#7b6a5a','#94826e','#9aa08e'].map(lin);
const HAIR=['#2a211b','#17130f','#4a3827','#6b5a44','#77726a','#3a2016','#8a7550'].map(lin);
const TOPC={flannel:['#7e2b24','#2f4a5c','#3e5a3a','#6d5030','#55585e','#6a2f45'],jacket:['#6a5638','#3d4a35','#2f3642','#4a4038','#7a6a4c'],hoodie:['#4c5158','#2b3140','#5b3230','#3f4a3c','#77726a','#5a4a66'],scrub:['#3f7480','#4a6b9a','#5b8a74','#7d5a80','#38527a'],dress:['#b9bcb8','#8fa6bd','#c2b9a2','#9a9fb0','#7f8a92'],turnout:['#4e4028','#5c4c30','#2c2a28']}; const worn=h=>{const c=lin(h),l=c[0]*.3+c[1]*.59+c[2]*.11;return c.map(v=>(v+(l-v)*.32)*.95+.006);}; for(const k in TOPC)TOPC[k]=TOPC[k].map(worn);
const BOTC={jeans:['#34445c','#28344a','#4a5a70','#22262e'],slacks:['#3a3a3c','#4b463c','#2b3140','#5a5244'],cargo:['#4a4a38','#5a4d38','#33353a','#4e4028']}; for(const k in BOTC)BOTC[k]=BOTC[k].map(worn);
const rnd=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const S=Math.sin,C=Math.cos,PI=Math.PI,D=PI/180,cl=(x,a=0,b=1)=>x<a?a:x>b?b:x,ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x);},fr=x=>x-Math.floor(x);
// pose vector channels
const PX=0,PY=1,PZ=2,PLEAN=3,PYAW=4,PROLL=5,SP=6,CH=9,NK=12,HD=15,JAW=18,CLR=19,CLL=21,AR=23,AL=30,LR=37,LL=44,FLAT=51;
// arm: +0 raise forward, +1 out, +2 twist, +3 elbow, +4 forearm twist, +5 wrist, +6 fingers ; leg: +0 x out, +1 lift, +2 z (back +), +3 pitch (toes up +), +4 yaw out, +5 toe bend, +6 knee out
function base(p,z){ p.fill(0); const a=z.a; p[PY]=-.018-.02*a.crouch; p[PLEAN]=4*D; p[SP]=(5+7*a.slouch)*D; p[CH]=(8+13*a.slouch)*D; p[NK]=(4+7*a.slouch)*D; p[HD]=(-15-20*a.slouch)*D+a.nod; p[SP+2]=a.bend*.5; p[CH+2]=a.bend*.6; p[CH+1]=a.twist; p[NK+2]=a.tilt*.45; p[HD+2]=a.tilt*.6; p[HD+1]=a.turn; p[JAW]=a.jaw;
  p[CLR]=a.shr; p[CLL]=-a.shr; p[CLR+1]=p[CLL+1]=6*D; p[LR]=.012+a.wide; p[LL]=.012+a.wide; p[LR+4]=7*D+a.toeR; p[LL+4]=7*D+a.toeL;
  arm(p,AR,6+a.a0*10,9,0,16+a.a1*18,10,8+a.a2*25,24+a.a3*30); arm(p,AL,4+a.a1*12,10,0,14+a.a0*22,10,6+a.a3*30,22+a.a2*32); }
function arm(p,o,r,out,tw,el,ft,wr,fi){p[o]=r*D;p[o+1]=out*D;p[o+2]=tw*D;p[o+3]=el*D;p[o+4]=ft*D;p[o+5]=wr*D;p[o+6]=fi*D;}
function add(p,o,...v){for(let i=0;i<v.length;i++)p[o+i]+=v[i]*D;}
// one foot of a gait. ph 0..1, st = stance share, L = metres per cycle, lift, drag 0..1
function foot(p,o,ph,st,L,lift,drag,run){ const h=L*st/2; let z,y=0,pt; const HS=run?-4:14*(1-drag),TO=run?-52:-34*(1-.45*drag);
  if(ph<st){ const t=ph/st; z=-h+2*h*t; pt=HS*(1-ss(0,.16,t))+TO*ss(run?.45:.62,1,t)**1.3; }
  else { const t=(ph-st)/(1-st),m=L*(1-st)*(run?.9:.8),t2=t*t,t3=t2*t; z=(2*t3-3*t2+1)*h+(t3-2*t2+t)*m+(-2*t3+3*t2)*-h+(t3-t2)*m; y=lift*S(PI*Math.pow(t,run?.85:.8))*(1-.0*drag); pt=TO*(1-ss(0,.55,t))*(run?1.15:1)+HS*ss(.45,1,t); if(drag>0)pt-=14*drag*S(PI*t); }
  p[o+2]+=z; p[o+1]+=y; p[o+3]+=pt*D; p[o+5]+=ph<st?Math.max(0,-pt)*D*ss(.55,.8,ph/st):Math.max(0,-pt)*D*(1-ss(st,st+(1-st)*.35,ph))*.6; }
const strideWalk=v=>cl(.50+.62*v,.45,1.45), strideRun=v=>cl(1.0+.36*v,1.2,3.0);
const F={
 idle(p,z,t){ base(p,z); const a=z.a,k=a.k; const w=S(t*.9+k),w2=S(t*.53+k*2.1),b=S(t*1.7+k); p[PX]+=.022*w; p[PROLL]+=2.2*D*w; p[PZ]+=.012*w2; add(p,SP,1.2*b+1.5*w2,2*w2,-1.8*w); add(p,CH,1.3*b,2.5*w,-1*w); const tw=Math.max(0,S(t*.31+k*3)-.93)*14; add(p,HD,3*w2-6*tw,9*S(t*.23+k)+tw*10*S(t*21),4*w+tw*5*S(t*27)); add(p,AR,2.5*w2,1.5*b,0,3*w,0,4*w2,8*S(t*1.3+k)); add(p,AL,-2.5*w,1.5*b,0,3*w2,0,4*w,8*S(t*1.1)); p[JAW]+=.05*(1+b); if(a.limp>0){p[LR+3]-=0;} p[LR+2]-=.06*a.st; p[LL+2]+=.08*a.st; },
 walk(p,z,t,ph,v){ base(p,z); const a=z.a,L=strideWalk(v)*a.stride,bad=a.limp; const st=.64,phL=fr(ph+.5-.05*bad); const x=ph*2*PI,s=S(x),c=C(x),s2=S(2*x+.6);
   foot(p,LR,ph,st,L,.055+.035*v,0,false); foot(p,LL,phL,st-.05*bad,L,(.05+.03*v)*(1-.75*bad),bad,false); p[LL+4]+=24*D*bad; p[LL]+=.02*bad;
   // weight over the standing foot; the trunk drops and lurches onto the bad leg
   const wt=S(x-.12*2*PI+PI*.12); p[PX]+=.034*wt+.012*bad; p[PY]+=-.024-.012*v+.014*s2-.022*bad*ss(.2,1,-wt); p[PROLL]+=(3.2*wt-3.5*bad*ss(0,1,-wt))*D; p[PYAW]+=(6+4*v)*c*D*-1; p[PLEAN]+=(3+5*v)*D;
   add(p,SP,2*s2+3*v,3*c,-3.5*wt+5*bad*ss(0,1,-wt)); add(p,CH,2*s2+3*v,6*c,-3*wt+4*bad*ss(0,1,-wt)); add(p,NK,-2-2*v,-3*c,2*wt); add(p,HD,-3*s2-4*v,-3*c+4*S(t*.7+a.k),4*S(x+.8)); p[JAW]+=.06+.05*S(t*1.9+a.k);
   if(a.reach>.5){ const q=S(t*1.3+a.k); arm(p,AR,58+16*a.a0+7*s2+5*q,8+4*q,-6,34+22*a.a1-6*s2,30,34+10*S(x*2),34+10*q); arm(p,AL,40+30*a.a2+8*S(2*x+1.4),10,-4,52+20*a.a3+6*s2,26,40+12*s2,30-10*q); if(a.a0<.35)arm(p,AR,6+10*s,10,0,18+6*s,8,12,28); p[CLR+1]+=10*D;p[CLL+1]+=10*D; }
   else { add(p,AR,-13*c*(.6+.5*v)+3*s2,2+2*wt,0,7*S(x-1.0),0,7*S(x-1.5),0); add(p,AL,11*c*(.6+.5*v)*(1-.4*bad)+3*s2,2-2*wt,0,7*S(x+2.1),0,8*S(x+1.6),0); } },
 run(p,z,t,ph,v){ base(p,z); const a=z.a,L=strideRun(v),st=cl(.52-.045*v,.34,.5),x=ph*2*PI,c=C(x),s2=S(2*x-.5); foot(p,LR,ph,st,L,.16+.035*v,0,true); foot(p,LL,fr(ph+.5),st,L,.15+.035*v,0,true); p[LR]-=.03;p[LL]-=.03;
   p[PY]+=-.055+.032*S(2*x-2*PI*st*1.0+.2); p[PX]+=.016*S(x-.4); p[PLEAN]+=(9+2.2*v)*D; p[PYAW]-=11*c*D; p[PROLL]+=4*S(x-.4)*D; add(p,SP,4+2*s2,6*c,-3*S(x)); add(p,CH,4+3*s2,13*c,-3*S(x)); add(p,NK,-9,-5*c,0); add(p,HD,-13-3*s2,-4*c,5*S(x)); p[JAW]+=.22+.08*s2; const w=a.a0>.5?1:0;
   arm(p,AR,(w?74:30)-32*c+6*s2,16,-8,(w?44:74)+14*S(x-1),20,20+14*s2,46); arm(p,AL,(w?34:82)+34*c+6*s2,14,-8,(w?72:40)+14*S(x+2),20,22-12*s2,46); p[CLR+1]+=14*D;p[CLL+1]+=14*D; },
 attack(p,z,t){ base(p,z); const a=z.a,u=fr(t/1.15); const up=ss(0,.26,u)*(1-ss(.30,.42,u)),hit=ss(.30,.42,u)*(1-ss(.62,1,u)),pull=ss(.46,.58,u)*(1-ss(.72,1,u)),q=S(u*2*PI);
   p[LR+2]-=.20*ss(.1,.40,u)*(1-ss(.8,1,u))-.02; p[LR+1]+=.05*S(PI*cl((u-.12)/.28)); p[LL+2]+=.14; p[LL+3]-=22*D*hit; p[LL+5]+=22*D*hit; p[PZ]+=.05*up-.15*hit+.05*pull; p[PY]+=-.03-.05*hit; p[PLEAN]+=(-5*up+15*hit)*D; p[PYAW]+=8*q*D; add(p,SP,-7*up+9*hit,5*q,0); add(p,CH,-10*up+13*hit-9*pull,-8*q,3*q); add(p,NK,10*hit,0,0); add(p,HD,-6*up-10*hit+12*pull,6*S(u*4*PI)*pull,9*S(u*6*PI)*pull); p[JAW]+=.20+.35*up+.25*hit-.3*pull;
   arm(p,AR,42+70*up+44*hit-6*pull,12+16*up-10*hit,-10,58-8*up-34*hit+36*pull,30,30-38*up+4*hit,22+2*up+46*pull); arm(p,AL,38+58*up+48*hit-4*pull,14+18*up-10*hit,-10,62-4*up-38*hit+34*pull,30,28-36*up+4*hit,20+4*up+48*pull); p[CLR]+=6*up*D;p[CLL]+=6*up*D;p[CLR+1]+=18*hit*D;p[CLL+1]+=18*hit*D; },
 hit(p,z,t){ base(p,z); const a=z.a,u=cl(t/.62),k=Math.sin(Math.min(1,u*3.2)*PI/2)*(1-ss(.35,1,u)),sd=a.hs,w=S(t*24)*k*.35; p[PZ]+=.13*k; p[PY]-=.05*k; p[PLEAN]-=9*k*D; p[PYAW]+=16*sd*k*D; p[LL+2]+=.20*ss(.05,.35,u)*(1-ss(.7,1,u)); p[LL+1]+=.05*S(PI*cl(u/.35)); add(p,SP,-10*k,9*sd*k,5*sd*k); add(p,CH,-15*k,18*sd*k,7*sd*k); add(p,NK,8*k,12*sd*k,0); add(p,HD,-14*k+14*w,16*sd*k,12*sd*k); p[JAW]+=.3*k; add(p,AR,30*k,26*k,0,22*k,0,-20*k,-12*k); add(p,AL,16*k,34*k,0,30*k,0,-20*k,-12*k); },
 climb(p,z,t){ base(p,z); const u=fr(t),v=fr(t+.5),h=x=>ss(0,.30,x)*(1-ss(.32,.40,x)),d=x=>ss(.32,.40,x)*(1-ss(.62,1,x)),a=h(u),b=h(v),ad=d(u),bd=d(v); p[PZ]-=.05; p[PLEAN]+=9*D+3*D*(ad+bd); p[PY]-=.02+.02*(ad+bd); p[LR+2]-=.16;p[LL+2]+=.20;p[LL+3]-=16*D;p[LL+5]+=16*D; p[PROLL]+=3*(a-b)*D; add(p,SP,3,-7*(a-b),-3*(a-b)); add(p,CH,2,-12*(a-b),-5*(a-b)); add(p,HD,-14+7*(ad+bd),5*(a-b),6*S(t*2*PI)); p[JAW]+=.25+.2*(ad+bd);
   arm(p,AR,108+42*a-8*ad,14,-14,70+22*a-34*ad,40,-18,74); arm(p,AL,108+42*b-8*bd,14,-14,70+22*b-34*bd,40,-18,74); p[CLR]+=(8+10*a)*D;p[CLL]+=(8+10*b)*D; },
 die(p,z,t){ const u=t,b=z.a.fall<.5; base(p,z); const g=p; if(b){ // forward: knees give way, then the chest hits the ground
     const kn=ss(0,.42,u),fa=ss(.36,.86,u)**1.5,bo=Math.exp(-Math.max(0,u-.86)*9)*S(Math.max(0,u-.86)*22)*.05*(u>.86?1:0); const s=z.a.hs;
     p[PY]=lerp3(p[PY],-.40,-.835,kn,fa)+bo*.4; p[PZ]+=-.02*kn-.16*fa; p[PLEAN]+=(10*kn+66*fa)*D; p[PROLL]+=s*(5*kn+4*fa)*D; p[PYAW]+=s*14*kn*D; for(const o of[LR,LL]){const q=o===LR?1:-1; p[o]+=.03*kn+.05*fa; p[o+2]=mix(p[o+2],.36+.05*q*s,kn); p[o+2]=mix(p[o+2],.91+.02*q*s,fa); p[o+3]=mix(0,-72*D,kn); p[o+3]=mix(p[o+3],-145*D,fa); p[o+1]=mix(0,.045,kn); p[o+5]=mix(0,30*D,kn)*(1-fa); p[o+4]=mix(p[o+4],(14+8*q*s)*D,fa); p[o+6]+=10*D*fa;}
     add(p,SP,14*kn-12*fa,s*8*kn,s*6*kn); add(p,CH,16*kn-14*fa,s*6*kn,s*5*fa); add(p,NK,14*kn-14*fa,s*16*fa,0); add(p,HD,16*kn-16*fa+bo*200,s*34*fa,s*10*fa); p[JAW]+=.15;
     const e=ss(.3,.75,u),A=(o,up,r0,e0)=>arm(p,o,mix(mix(p[o]/D,r0,kn),up?171:-5,fa),12+44*e-(up?18:14)*fa,0,mix(30+e0*kn,up?14:22,fa),20,20-18*fa,30-8*fa); A(AR,s>0,54,30); A(AL,s<0,44,36); p[FLAT]=fa; }
   else { // backwards: a stagger, then flat on the back
     const k=ss(0,.30,u),fa=ss(.22,.80,u)**1.6,bo=Math.exp(-Math.max(0,u-.80)*9)*S(Math.max(0,u-.80)*22)*.05*(u>.8?1:0),s=z.a.hs; p[PY]=lerp3(p[PY],-.12,-.835,k,fa)+bo*.4; p[PZ]+=.10*k+.42*fa; p[PLEAN]=mix(p[PLEAN]-10*k*D,-88*D,fa); p[PYAW]+=s*12*k*D; p[PROLL]+=s*4*fa*D;
     p[LL+2]+=.16*k; p[LL+1]+=.06*S(PI*cl(u/.3)); for(const o of[LR,LL]){const q=o===LR?1:-1,bent=q*s>0?1:0; p[o]+=(.05+.04*bent)*fa; p[o+2]=mix(p[o+2],-.40+.24*bent,fa); p[o+3]=mix(p[o+3],(58-34*bent)*D,fa); p[o+1]+=.02*fa+.12*S(PI*cl((u-.45)/.45)); p[o+4]=mix(p[o+4],30*D,fa); p[o+6]+=(8+28*bent)*D*fa;}
     add(p,SP,-9*k+2*fa,0,s*4*fa); add(p,CH,-8*k-6*fa,s*6*fa,s*4*fa); add(p,NK,12*k-20*fa,0,0); add(p,HD,14*k-16*fa+bo*160,s*36*fa,s*8*fa); p[JAW]+=.32; const w=S(PI*cl(u/.8)); arm(p,AR,(20+58*w)*(1-fa)-(4-3*s)*fa,14+20*w+(34+10*s)*fa,30*fa,(26+12*w)*(1-fa)+(12+34*(s>0))*fa,10,6*(1-fa),34); arm(p,AL,(16+66*w)*(1-fa)-(4+3*s)*fa,14+24*w+(34-10*s)*fa,30*fa,(24+14*w)*(1-fa)+(12+34*(s<0))*fa,10,6*(1-fa),34); p[FLAT]=fa; } },
 crawl(p,z,t,ph,v){ base(p,z); const a=z.a,x=ph*2*PI,s=S(x),c=C(x); p[PY]=-.80+.012*S(2*x); p[PZ]=.42; p[PLEAN]=80*D; p[PYAW]=0; p[PROLL]=9*s*D; p[SP]=-14*D;p[SP+1]=9*c*D;p[SP+2]=8*s*D; p[CH]=-22*D;p[CH+1]=12*c*D;p[CH+2]=8*s*D; p[NK]=-26*D;p[NK+2]=0; p[HD]=(-20+5*S(2*x))*D; p[HD+1]=6*S(t*.8+a.k)*D-8*c*D; p[HD+2]=a.tilt*.6; p[JAW]+=.2+.1*s;
   for(const o of[LR,LL]){const q=o===LR?1:-1; p[o]=.05+.025*q*s; p[o+1]=.045; p[o+2]=1.50-.06*(1+q*s)*(q>0?1:.3); p[o+3]=-143*D; p[o+4]=(16+10*q*a.st)*D; p[o+5]=0; p[o+6]=14*D+8*q*s*D;}
   const R=(o,q)=>{const e=q<.5?0:S(PI*(q-.5)*2),k=q<.5?q*2:1-ss(0,1,(q-.5)*2); arm(p,o,99-52*k+14*e,16+20*k+12*e,0,12+52*S(PI*Math.min(1,k*.9+.05))+22*k,46,-34+44*e,18+24*e);}; R(AR,ph); R(AL,fr(ph+.5)); p[CLR]=(14*C(x))*D;p[CLL]=-14*C(x)*D; p[FLAT]=1; },
};
const mix=(a,b,k)=>a+(b-a)*k, lerp3=(a,b,c,k,f)=>mix(mix(a,b,k),c,f);
// ---- small matrix kit: 3x3 row-major in Float64Array(9)
const M9=()=>new Float64Array(9);
const mul=(o,a,b)=>{const a0=a[0],a1=a[1],a2=a[2],a3=a[3],a4=a[4],a5=a[5],a6=a[6],a7=a[7],a8=a[8],b0=b[0],b1=b[1],b2=b[2],b3=b[3],b4=b[4],b5=b[5],b6=b[6],b7=b[7],b8=b[8];o[0]=a0*b0+a1*b3+a2*b6;o[1]=a0*b1+a1*b4+a2*b7;o[2]=a0*b2+a1*b5+a2*b8;o[3]=a3*b0+a4*b3+a5*b6;o[4]=a3*b1+a4*b4+a5*b7;o[5]=a3*b2+a4*b5+a5*b8;o[6]=a6*b0+a7*b3+a8*b6;o[7]=a6*b1+a7*b4+a8*b7;o[8]=a6*b2+a7*b5+a8*b8;return o;};
const rX=(o,m,a)=>{const c=C(a),s=S(a);for(let i=0;i<9;i+=3){const y=m[i+1],z=m[i+2];o[i]=m[i];o[i+1]=y*c+z*s;o[i+2]=-y*s+z*c;}return o;}; // o = m * Rx(a)
const rY=(o,m,a)=>{const c=C(a),s=S(a);for(let i=0;i<9;i+=3){const x=m[i],z=m[i+2];o[i]=x*c-z*s;o[i+1]=m[i+1];o[i+2]=x*s+z*c;}return o;};
const rZ=(o,m,a)=>{const c=C(a),s=S(a);for(let i=0;i<9;i+=3){const x=m[i],y=m[i+1];o[i]=x*c+y*s;o[i+1]=-x*s+y*c;o[i+2]=m[i+2];}return o;};
const nrm=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l);},crs=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
// canonical arm frames: columns map rest -> "hanging straight down, palm to the thigh"
const canon=(a,b,s)=>{const d=nrm([(b[0]-a[0])*s,b[1]-a[1],b[2]-a[2]]); let f=[0,0,-1]; const k=f[2]*d[2]; f=nrm([-d[0]*k,-d[1]*k,-1-d[2]*k]); const r=crs(f,[-d[0],-d[1],-d[2]]); return new Float64Array([r[0],r[1],r[2],-d[0],-d[1],-d[2],-f[0],-f[1],-f[2]]);};
const CU=[canon(SH,EL,1),canon(SH,EL,-1)],CF=[canon(EL,WR,1),canon(EL,WR,-1)];
const legRest=(a,b,s)=>{const d=nrm([(b[0]-a[0])*s,b[1]-a[1],b[2]-a[2]]);let h=[1,0,0];const k=d[0];h=nrm([1-d[0]*k,-d[1]*k,-d[2]*k]);const c=crs(h,d);return new Float64Array([h[0],h[1],h[2],d[0],d[1],d[2],c[0],c[1],c[2]]);};
const LT=[legRest(HP,KN,1),legRest(HP,KN,-1)],LS=[legRest(KN,AN,1),legRest(KN,AN,-1)],L1=Math.hypot(KN[0]-HP[0],KN[1]-HP[1],KN[2]-HP[2]),L2=Math.hypot(AN[0]-KN[0],AN[1]-KN[1],AN[2]-KN[2]);
const R0=M9(),R1=M9(),R2=M9(),G=Array.from({length:NB},M9),T=new Float64Array(9),I9=new Float64Array([1,0,0,0,1,0,0,0,1]),JP=new Float64Array(NB*3);
export default async function create(ctx,{max=40}={}){
  const {THREE}=ctx,B=(ctx.base||'')+'tex/game/'; const get=f=>fetch(B+f).then(r=>{if(!r.ok)throw Error(f+' '+r.status);return r;});
  const image=async(f,srgb)=>{ const b=await get(f).then(r=>r.blob()); let bm; const o={premultiplyAlpha:'none',colorSpaceConversion:'none'}; if(ctx.quality<1){const q=await createImageBitmap(b,o);bm=await createImageBitmap(q,{...o,resizeWidth:q.width>>1,resizeHeight:q.height>>1,resizeQuality:'medium'});q.close();}else bm=await createImageBitmap(b,o);
    const t=new THREE.Texture(bm); t.flipY=false;t.premultiplyAlpha=false;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.anisotropy=Math.min(4,ctx.renderer.capabilities.getMaxAnisotropy());t.needsUpdate=true;return t; };
  const gun=async r=>{const b=await r.arrayBuffer(),u=new Uint8Array(b,0,2);return u[0]===31&&u[1]===139?new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():b;};
  const [bin,tA,tN]=await Promise.all([get('z_model.bin').then(gun),image('z_alb.webp',true),image('z_nrm.webp',false)]);
  const hl=new DataView(bin).getUint32(0,true),meta=JSON.parse(new TextDecoder().decode(new Uint8Array(bin,4,hl))),o0=4+hl,mods=meta.m,ix={}; mods.forEach((m,i)=>ix[m.n]=i);
  // ---- expand to one record per triangle corner (2 texels RGBA32UI), so one call can mix all modules
  let corners=0; for(const m of mods)for(const l of m.l){l.first=corners;corners+=l[2]*3;} const VW=2048,VH=Math.ceil(corners*2/VW),vd=new Uint32Array(VW*VH*4);
  for(const m of mods){for(const l of m.l){ const [of,n,nt]=l; let o=o0+of; const cp=(Ty,c,by)=>{const e=c*by;const a=o%by?new Ty(bin.slice(o,o+e)):new Ty(bin,o,c);o+=e;return a;}; const P=cp(Uint16Array,n*5,2),N=cp(Int8Array,n*3,1),BI=cp(Uint8Array,n*4,1),BW=cp(Uint8Array,n*4,1); if((o-o0)%2)o++; const I=cp(Uint16Array,nt*3,2); let w=l.first*8;
      for(let t=0;t<nt;t++)for(let k=0;k<3;k++){const i=I[k*nt+t]; vd[w]=(P[i]|P[n+i]<<16)>>>0;vd[w+1]=(P[2*n+i]|P[3*n+i]<<16)>>>0;vd[w+2]=(P[4*n+i]|(N[i]&255)<<16|(N[n+i]&255)<<24)>>>0;vd[w+3]=N[2*n+i]&255;
        vd[w+4]=(BI[i]|BI[n+i]<<8|BI[2*n+i]<<16|BI[3*n+i]<<24)>>>0;vd[w+5]=(BW[i]|BW[n+i]<<8|BW[2*n+i]<<16|BW[3*n+i]<<24)>>>0;w+=8;} } if(ctx.idle)await ctx.idle(); }
  const vt=new THREE.DataTexture(vd,VW,VH,THREE.RGBAIntegerFormat,THREE.UnsignedIntType); vt.internalFormat='RGBA32UI';vt.minFilter=vt.magFilter=THREE.NearestFilter;vt.generateMipmaps=false;vt.needsUpdate=true;
  const bd=new Float32Array(ROWW*max*4),bt=new THREE.DataTexture(bd,ROWW,max,THREE.RGBAFormat,THREE.FloatType); bt.minFilter=bt.magFilter=THREE.NearestFilter;bt.generateMipmaps=false;bt.needsUpdate=true;
  const pre=s=>mods.map((m,i)=>m.n.startsWith(s)?i:-1).filter(i=>i>=0),cap=(L,a)=>Math.max(...a.map(i=>mods[i].l[L][2]))*3, SM=[pre('head_'),pre('top_'),pre('bot_'),[ix.arm,ix.hand],[ix.arm,ix.hand],[ix.boot,ix.sneaker],[ix.boot,ix.sneaker],pre('hair_')];
  const uG={zV:{value:vt},zB:{value:bt},zA:{value:tA},zN:{value:tN},zNight:ctx.u?.uNight||{value:0},zHead:{value:0}};
  const LODS=[0,1,2].map(L=>{const sl=new Int32Array(SLOTS+1);SM.forEach((a,i)=>sl[i+1]=sl[i]+cap(L,a.filter(x=>x!=null)));return {L,slot:sl,n:sl[SLOTS],mod:Int32Array.from({length:NM*2},(_,i)=>{const m=mods[i>>1];return !m?0:i&1?m.l[L][2]*3:m.l[L].first;})};});
  const VMAIN=/* glsl */`
  int zr=int(zRow+.5), zk=0, zi=gl_VertexID; for(int s=0;s<${SLOTS};s++) if(zi>=zSlot[s]) zk=s; int zl=zi-zSlot[zk];
  vec4 m0=texelFetch(zB,ivec2(72,zr),0), m1=texelFetch(zB,ivec2(73,zr),0); int zm=zk==0?int(m0.x):zk==1?int(m0.y):zk==2?int(m0.z):zk<5?int(m0.w):zk<7?int(m1.x):int(m1.y); bool zmir=zk==4||zk==6;
  vec3 zP=vec3(0.,-9e4,0.), zNn=vec3(0.,1.,0.); zUv=vec2(0.); zTint=vec4(1.); zRest=vec3(0.); zFx=vec4(0.); zR0=vec3(1.,0.,0.);zR1=vec3(0.,1.,0.);zR2=vec3(0.,0.,1.);
  if(zm>=0 && zl<zMod[zm].y){
    if(zmir) zl=(zl/3)*3+2-(zl-(zl/3)*3);
    int c=(zMod[zm].x+zl)*2; ivec2 q=ivec2(c&${VW-1},c>>${Math.log2(VW)}); uvec4 a=texelFetch(zV,q,0), b=texelFetch(zV,q+ivec2(1,0),0);
    vec3 p=vec3(a.x&65535u,a.x>>16,a.y&65535u)/65535.*2.-1.; p.y+=.9; zUv=vec2(a.y>>16,a.z&65535u)/65535.; vec3 n=vec3(ivec3((a.z<<8)|0u,a.z,a.w<<24)>>24)/127.; 
    ivec4 bi=ivec4(b.x&255u,b.x>>8&255u,b.x>>16&255u,b.x>>24); vec4 bw=vec4(b.y&255u,b.y>>8&255u,b.y>>16&255u,b.y>>24)/255.;
    zRest=p; if(zmir){ p.x=-p.x; n.x=-n.x; bi+=ivec4(zk==4?5:4); }
    // body build: a belly and heavier or thinner limbs, along the surface normal; trousers tuck in under the shirt
    if(zk==1||zk==2){ float be=exp(-pow((p.y-1.09)/.17,2.)); p+=n*(m1.w*(.35+.9*be*(n.z<0.?1.:.45))+(zk==2?0.:.0)); if(zk==2&&p.y>m1.z+.05) p.xz=mix(p.xz,p.xz*vec2(.86,.80),smoothstep(m1.z+.05,m1.z+.11,p.y)); }
    vec4 r0=vec4(0.),r1=vec4(0.),r2=vec4(0.); for(int i=0;i<4;i++){ if(bw[i]<=0.) continue; int x=bi[i]*3; r0+=bw[i]*texelFetch(zB,ivec2(x,zr),0); r1+=bw[i]*texelFetch(zB,ivec2(x+1,zr),0); r2+=bw[i]*texelFetch(zB,ivec2(x+2,zr),0); }
    vec4 ph=vec4(p,1.); zP=vec3(dot(r0,ph),dot(r1,ph),dot(r2,ph)); zNn=normalize(vec3(dot(r0.xyz,n),dot(r1.xyz,n),dot(r2.xyz,n)));
    float mi=zmir?-1.:1.; zR0=r0.xyz*vec3(mi,1.,1.); zR1=r1.xyz*vec3(mi,1.,1.); zR2=r2.xyz*vec3(mi,1.,1.);
    vec4 cs=texelFetch(zB,ivec2(74,zr),0),ct=texelFetch(zB,ivec2(75,zr),0),cb=texelFetch(zB,ivec2(76,zr),0),ch=texelFetch(zB,ivec2(77,zr),0);
    zTint=vec4(zk==0||zk==3||zk==4?cs.rgb:zk==1?ct.rgb:zk==2?cb.rgb:zk==7?ch.rgb:vec3(1.),float(zk)); zFx=vec4(cs.w,ct.w,cb.w,ch.w);
  }`;
  const vpars=/* glsl */`uniform highp usampler2D zV; uniform highp sampler2D zB; uniform highp ivec2 zMod[${NM}]; uniform int zSlot[${SLOTS+1}]; in float zRow; out vec2 zUv; out vec4 zTint,zFx; out vec3 zRest,zR0,zR1,zR2;\n`;
  const fpars=/* glsl */`uniform sampler2D zA,zN; uniform float zNight,zHead; in vec2 zUv; in vec4 zTint,zFx; in vec3 zRest,zR0,zR1,zR2; float zMask,zAO,zEye,zWet;\n`;
  const mats=[],uni=L=>({...uG,zMod:{value:LODS[L].mod},zSlot:{value:LODS[L].slot}});
  function mainMat(L){ const m=new THREE.MeshStandardMaterial({side:THREE.DoubleSide,transparent:true,blending:THREE.NoBlending,forceSinglePass:true,depthWrite:true,roughness:.85,metalness:0,envMapIntensity:.55}); const U=uni(L);
    m.onBeforeCompile=s=>{ Object.assign(s.uniforms,U); s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+vpars).replace('#include <beginnormal_vertex>',VMAIN+'\nvec3 objectNormal=zNn;').replace('#include <begin_vertex>','vec3 transformed=zP;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+fpars).replace('#include <map_fragment>',/* glsl */`
  vec4 zt=texture2D(zA,zUv); if(zt.a<.27) discard; if(zFx.y>0.&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<zFx.y) discard;
  zMask=clamp(zt.a*2.-1.,0.,1.); vec3 zc=zt.rgb*1.5; zWet=zMask*smoothstep(.02,.07,zc.r-zc.g*1.7)*step(zTint.a,4.5); zc=mix(zc,zc.rrr*vec3(.62,.34,.27),zWet*.75); zc*=pow(zTint.rgb,vec3(1.-zMask*zMask));
  { vec3 e=vec3(abs(zRest.x)-.0315,zRest.y-1.664,zRest.z+.0705); zEye=zTint.a<.5?smoothstep(.0165,.0115,length(e))*smoothstep(-.004,-.009,e.z)*smoothstep(.75,.95,zMask):0.; }
  diffuseColor.rgb=zc;`).replace('#include <normal_fragment_begin>',/* glsl */`
  vec3 zn=texture2D(zN,zUv).xyz*2.-1.; zn=normalize(vec3(dot(zR0,zn),dot(zR1,zn),dot(zR2,zn))); vec3 normal=normalize((viewMatrix*vec4(zn,0.)).xyz);
  float faceDirection=gl_FrontFacing?1.:-1.; if(!gl_FrontFacing){ normal=-normal; diffuseColor.rgb*=zTint.a>6.5?.6:.32; } vec3 nonPerturbedNormal=normal;`).replace('#include <normal_fragment_maps>','')
      .replace('#include <roughnessmap_fragment>',`float roughnessFactor=zTint.a<.5||(zTint.a>2.5&&zTint.a<4.5)?.72:zTint.a>4.5&&zTint.a<6.5?.78:zTint.a>6.5?.80:.94; roughnessFactor=mix(roughnessFactor,.38,zWet*.8); roughnessFactor=mix(roughnessFactor,.18,zEye);`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>\n float zf=max(0.,dot(normal,normalize(vViewPosition))); totalEmissiveRadiance+=vec3(.95,.80,.48)*zEye*zNight*(.14+.60*pow(zf,3.)); totalEmissiveRadiance+=vec3(.55,.16,.12)*zFx.x*(.35+.65*(1.-zf));`); };
    m.customProgramCacheKey=()=>'zombie1'; mats.push(m); return m; }
  function depthMat(L){ const m=new THREE.MeshDepthMaterial({side:THREE.DoubleSide,depthPacking:THREE.RGBADepthPacking}); const U=uni(L); m.onBeforeCompile=s=>{Object.assign(s.uniforms,U); s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+vpars).replace('#include <begin_vertex>',VMAIN+'\nvec3 transformed=zP;');}; m.customProgramCacheKey=()=>'zombieDepth1'; mats.push(m); return m; }
  // roads are transparent ribbons (renderOrder -10) with a depth offset: figures draw after them, or the road would cover their soles
  const group=new THREE.Group(); group.name='zombies'; const geos=[];
  function layer(L,shadow){ const g=new THREE.InstancedBufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(new Uint8Array(LODS[L].n),1)); const rows=new THREE.InstancedBufferAttribute(new Float32Array(max),1); rows.setUsage(THREE.DynamicDrawUsage); g.setAttribute('zRow',rows); g.instanceCount=0; g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e6); geos.push(g);
    const m=new THREE.Mesh(g,shadow?nullMat:mainMat(L)); m.frustumCulled=false; m.visible=false; m.renderOrder=-5; m.castShadow=!!shadow; m.receiveShadow=!shadow; if(shadow)m.customDepthMaterial=depthMat(L); group.add(m); return {g,m,rows,n:0,tri:LODS[L].n/3}; }
  const nullMat=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false}); mats.push(nullMat);
  const main=[layer(0),layer(1),layer(2)], shN=layer(1,true), shF=layer(2,true);
  for(const [q,far] of [[shN,0],[shF,1]]){ q.m.onBeforeRender=()=>{q.g.instanceCount=0;}; q.m.onBeforeShadow=(r,o,c,sc)=>{const near=sc.right-sc.left<90; q.g.instanceCount=near!==!!far?q.n:0;}; }
  // ---- contact shade under the feet
  const bg=new THREE.InstancedBufferGeometry(); bg.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,0,-1,-1,0,1,1,0,1,1,0,-1]),3)); bg.setIndex([0,1,2,0,2,3]); const ba=new THREE.InstancedBufferAttribute(new Float32Array(max*4),4),bb=new THREE.InstancedBufferAttribute(new Float32Array(max*4),4); ba.setUsage(THREE.DynamicDrawUsage);bb.setUsage(THREE.DynamicDrawUsage); bg.setAttribute('a',ba);bg.setAttribute('b',bb); bg.instanceCount=0; bg.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e6); geos.push(bg);
  const bm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,vertexShader:'attribute vec4 a,b; varying vec3 v; void main(){ vec2 p=position.xz*b.xy; float c=cos(b.z),s=sin(b.z); vec3 q=a.xyz+vec3(p.x*c-p.y*s,0.,p.x*s+p.y*c); q.y+=.025+(q.x-a.x)*floor(b.w)/1000.+(q.z-a.z)*(fract(b.w)*2.-1.)*2.; v=vec3(position.xz,a.w); gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.); }',fragmentShader:'varying vec3 v; void main(){ float r=dot(v.xy,v.xy); gl_FragColor=vec4(0.,0.,0.,v.z*pow(max(0.,1.-r),1.6)); }'}); mats.push(bm);
  const blob=new THREE.Mesh(bg,bm); blob.frustumCulled=false; blob.renderOrder=-8; group.add(blob);
  // ---- blood droplets
  const NP=160,pp=new Float32Array(NP*4),pv=new Float32Array(NP*4); const pg=new THREE.BufferGeometry(),pa=new THREE.BufferAttribute(pp,4); pa.setUsage(THREE.DynamicDrawUsage); pg.setAttribute('position',pa); pg.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e6); geos.push(pg); let pi=0,pLive=0;
  const pm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uC:{value:new THREE.Color()},uPx:{value:700}},vertexShader:'uniform float uPx; varying float vS; void main(){ vec4 p=modelViewMatrix*vec4(position.xyz,1.); gl_Position=projectionMatrix*p; float s=position.w; gl_PointSize=s>0.?clamp(uPx*s/-p.z,1.5,60.):0.; if(s<=0.) gl_Position=vec4(2.,2.,2.,1.); vS=s; }'.replaceAll('position.w','aS').replace('uniform float uPx;','uniform float uPx; attribute float aS;'),fragmentShader:'uniform vec3 uC; varying float vS;\n#include <common>\nvoid main(){ vec2 q=gl_PointCoord-.5; float r=dot(q,q)*4.; if(r>1.)discard; float mist=step(.03,vS); gl_FragColor=vec4(uC*(1.+.8*(1.-gl_PointCoord.y)*(1.-mist)),mix(1.,.34*(1.-r),mist));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}); mats.push(pm);
  { const p3=new THREE.BufferAttribute(new Float32Array(NP*3),3),p1=new THREE.BufferAttribute(new Float32Array(NP),1); p3.setUsage(THREE.DynamicDrawUsage);p1.setUsage(THREE.DynamicDrawUsage); pg.setAttribute('position',p3);pg.setAttribute('aS',p1); }
  const pts=new THREE.Points(pg,pm); pts.frustumCulled=false;pts.visible=false;pts.renderOrder=4;group.add(pts);
  // ---- instances
  const Z=new Array(max).fill(null),free=Array.from({length:max},(_,i)=>max-1-i),live=[]; let gen=1; const O={x:0,y:0,z:0},cam={x:0,y:0,z:0}; const pick=(a,r)=>a[Math.min(a.length-1,r()*a.length|0)];
  const has=n=>ix[n]!=null; let Qd=[[4,14,5],[7,22,6],[9,28,8],[13,42,12]],q=Math.max(0,Math.min(3,ctx.quality??1));
  function spawn({seed=1,kind='walker'}={}){ if(!free.length)return -1; const row=free.pop(),r=rnd((seed*2654435761)|0); for(let i=0;i<3;i++)r(); const fem=r()<.42&&kind!=='brute';
    let heads=(fem?['head_f1','head_f2']:kind==='brute'?['head_m2']:kind==='runner'?['head_m1','head_m1','head_m3']:['head_m1','head_m2','head_m3']).filter(has); if(!heads.length)heads=mods.filter(m=>m.n.startsWith('head_')).map(m=>m.n);
    const f=(l)=>{const k=l.filter(n=>has('top_'+n));return k.length?k:mods.filter(m=>m.n.startsWith('top_')).map(m=>m.n.slice(4));}; const top=pick(f(fem?['scrub','scrub','hoodie','flannel','hoodie']:kind==='brute'?['turnout','jacket','turnout']:kind==='runner'?['hoodie','dress','flannel']:['flannel','jacket','hoodie','dress','turnout','flannel','jacket','dress']),r); const bots={flannel:['jeans','jeans','cargo'],jacket:['jeans','cargo','slacks'],hoodie:['jeans','jeans','slacks'],scrub:['slacks'],dress:['slacks'],turnout:['cargo']}[top].filter(n=>has('bot_'+n)); const bot=pick(bots.length?bots:mods.filter(m=>m.n.startsWith('bot_')).map(m=>m.n.slice(4)),r);
    const head=pick(heads,r); const hairs=(fem?['long','long','long','short']:head==='head_m3'?['fringe','fringe','cap',null]:['short','short','cap','fringe','short','long']).filter(h=>h===null||has('hair_'+h)); const hair=hairs.length?pick(hairs,r):null; const tc=pick(TOPC[top],r),bc=top==='scrub'?tc:top==='turnout'?tc:pick(BOTC[bot],r),sk=pick(SKIN,r),v=.80+.24*r(); const old=head==='head_m3';
    const scale=(fem?.925:.985)*(.965+.075*r())*(kind==='brute'?1.13:1), girth=kind==='brute'?.024:kind==='runner'?-.004:head==='head_m2'||head==='head_f2'?.006+.018*r():-.004+.012*r();
    const a={slouch:.25+.75*r(),bend:(r()-.5)*.30,twist:(r()-.5)*.22,tilt:(r()-.5)*.85,turn:(r()-.5)*.35,nod:(r()-.45)*.22,jaw:.04+.16*r(),shr:(r()-.5)*.26,toeR:(r()-.4)*.22,toeL:(r()-.4)*.25,wide:.02*r()+(kind==='brute'?.03:0),a0:r(),a1:r(),a2:r(),a3:r(),k:r()*20,st:r()*2-1,crouch:r(),limp:kind==='runner'?0:kind==='brute'?.25*r():Math.max(0,r()*1.35-.3),reach:kind==='brute'?r()*.7:r(),stride:.9+.2*r(),fall:r(),hs:r()<.5?-1:1}; if(a.limp>1)a.limp=1;
    const z={row,gen:gen++,kind,scale,sw:fem?.90:kind==='brute'?1.10:.97+.06*r(),h:1.78*scale,x:0,y:0,z:0,hd:0,anim:'idle',t:r()*8,ph:r(),v:1,rate:1,prev:'idle',pt:0,bl:1,px:NaN,pz:0,flash:0,fade:-1,gone:false,a,P:new Float32Array(PN),Q:new Float32Array(PN),hp:new Float32Array(3),sx:0,sz:0,fR:0,fL:0,dist:0,vis:false,sweep:0,hit:0};
    const o=row*ROWW*4+72*4,put=(i,x,y,zz,w)=>{bd[o+i*4]=x;bd[o+i*4+1]=y;bd[o+i*4+2]=zz;bd[o+i*4+3]=w;}; const short=top==='scrub'; put(0,ix[head],ix['top_'+top],ix['bot_'+bot],short?ix.arm:ix.hand); put(1,top==='turnout'||bot==='cargo'||top==='jacket'||r()<.3?ix.boot:ix.sneaker,hair?ix['hair_'+hair]:-1,mods[ix['top_'+top]].hem,girth);
    const hc=hair==='cap'?pick([[.05,.06,.09],[.12,.10,.07],[.16,.03,.03],[.05,.08,.05]],r):old?[.22,.21,.19]:pick(HAIR,r); put(2,sk[0]*v,sk[1]*v,sk[2]*v,0);put(3,tc[0]*v,tc[1]*v,tc[2]*v,0);put(4,bc[0]*v,bc[1]*v,bc[2]*v,0);put(5,hc[0],hc[1],hc[2],0); z.look={head,top,bot,hair};
    if(kind==='crawler')z.a.fall=0; Z[row]=z; live.push(z); return row+z.gen*4096; }
  const of=id=>{const z=Z[id&4095];return z&&z.gen===Math.floor(id/4096)?z:null;};
  function set(id,x,y,z_,h,anim='idle',rate=1){ const z=of(id); if(!z)return; z.x=x;z.y=y;z.z=z_;z.hd=h;z.rate=rate; if(!F[anim])anim='idle'; if(z.kind==='crawler'&&anim!=='die')anim='crawl'; if(anim!==z.anim&&!(z.anim==='die')){ z.prev=z.anim;z.pt=z.t;z.Q.set(z.P);z.bl=0;z.anim=anim; if(anim==='attack'||anim==='hit'||anim==='climb'||anim==='die'){z.t=anim==='die'&&z.kind==='crawler'?1.3:0;if(anim==='hit')z.a.hs=-z.a.hs;} } }
  const kill=z=>{Z[z.row]=null;free.push(z.row);const i=live.indexOf(z);if(i>=0){live[i]=live[live.length-1];live.pop();}};
  // ---- pose vector -> bone matrices
  const wr=(o,b,m,rx,ry,rz,px,py,pz)=>{const i=o+b*12;bd[i]=m[0];bd[i+1]=m[1];bd[i+2]=m[2];bd[i+3]=px-(m[0]*rx+m[1]*ry+m[2]*rz);bd[i+4]=m[3];bd[i+5]=m[4];bd[i+6]=m[5];bd[i+7]=py-(m[3]*rx+m[4]*ry+m[5]*rz);bd[i+8]=m[6];bd[i+9]=m[7];bd[i+10]=m[8];bd[i+11]=pz-(m[6]*rx+m[7]*ry+m[8]*rz);};
  function solve(z){ const p=z.P,s=z.scale,sw=z.sw,o=z.row*ROWW*4, h=z.hd;
    // root: heading, slope lean for lying bodies, scale. Rows act on model space.
    const fl=p[FLAT]; R0.set(I9); { const c=C(-h),k=S(-h); R0[0]=c;R0[2]=k;R0[6]=-k;R0[8]=c; if(fl>.02&&(z.sx||z.sz)){ const a=Math.atan(z.sx)*fl,b=Math.atan(z.sz)*fl; T.set([C(a),-S(a),0,S(a),C(a),0,0,0,1]); mul(R0,T,R0); T.set([1,0,0,0,C(b),S(b),0,-S(b),C(b)]); mul(R0,T,R0);} }
    const ox=z.x-O.x,oy=z.y-O.y-(z.fade>0?z.fade*.45:0),oz=z.z-O.z;
    const put=(b,g,rx,ry,rz,px,py,pz)=>{ mul(R1,R0,g); for(let i=0;i<9;i++)R1[i]*=s; const X=px*s,Y=py*s,Zz=pz*s; wr(o,b,R1,rx,ry,rz,ox+R0[0]*X+R0[1]*Y+R0[2]*Zz,oy+R0[3]*X+R0[4]*Y+R0[5]*Zz,oz+R0[6]*X+R0[7]*Y+R0[8]*Zz); JP[b*3]=px;JP[b*3+1]=py;JP[b*3+2]=pz; };
    const at=(m,a,b,k)=>{const x=(a[0]-b[0]),y=a[1]-b[1],zz=a[2]-b[2];return JP[k*3]+m[0]*x+m[1]*y+m[2]*zz;}; let ax,ay,az; const jt=(k,ri,bx,by,bz)=>{const m=G[k],r=ri,x=bx-r[0],y=by-r[1],w=bz-r[2];ax=JP[k*3]+m[0]*x+m[1]*y+m[2]*w;ay=JP[k*3+1]+m[3]*x+m[4]*y+m[5]*w;az=JP[k*3+2]+m[6]*x+m[7]*y+m[8]*w;};
    const tri=(g,par,o3)=>{ rY(g,par,-p[o3+1]); rX(g,g,-p[o3]); rZ(g,g,-p[o3+2]); return g; };
    // trunk
    rY(G[0],I9,-p[PYAW]); rX(G[0],G[0],-p[PLEAN]); rZ(G[0],G[0],-p[PROLL]); put(0,G[0],...J[0],p[PX],J[0][1]+p[PY],J[0][2]+p[PZ]);
    tri(G[1],G[0],SP); jt(0,J[0],...J[1]); put(1,G[1],...J[1],ax,ay,az); tri(G[2],G[1],CH); jt(1,J[1],...J[2]); put(2,G[2],...J[2],ax,ay,az);
    tri(G[3],G[2],NK); jt(2,J[2],...J[3]); put(3,G[3],...J[3],ax,ay,az); tri(G[4],G[3],HD); jt(3,J[3],...J[4]); put(4,G[4],...J[4],ax,ay,az); rX(G[5],G[4],-Math.min(.45,p[JAW])); jt(4,J[4],...J[5]); put(5,G[5],...J[5],ax,ay,az);
    // arms
    for(let k=0;k<2;k++){ const sd=k?-1:1,b=6+k*5,c=k?AL:AR,q=k?CLL:CLR; jt(2,J[2],CLAV[0]*sd,CLAV[1],CLAV[2]); rZ(G[b],G[2],sd*p[q]); rY(G[b],G[b],sd*p[q+1]); T[0]=CLAV[0]*sd; put(b,G[b],T[0],CLAV[1],CLAV[2],ax,ay,az);
      { const m=G[b],x=(SH[0]-CLAV[0])*sd*sw,y=SH[1]-CLAV[1],w=SH[2]-CLAV[2]; ax=JP[b*3]+m[0]*x+m[1]*y+m[2]*w;ay=JP[b*3+1]+m[3]*x+m[4]*y+m[5]*w;az=JP[b*3+2]+m[6]*x+m[7]*y+m[8]*w; }
      rX(R2,G[2],p[c]); rZ(R2,R2,sd*p[c+1]); rY(R2,R2,-sd*p[c+2]); mul(G[b+1],R2,CU[k]); put(b+1,G[b+1],SH[0]*sd,SH[1],SH[2],ax,ay,az); { const m=G[b+1],x=(EL[0]-SH[0])*sd,y=EL[1]-SH[1],w=EL[2]-SH[2]; ax+=m[0]*x+m[1]*y+m[2]*w;ay+=m[3]*x+m[4]*y+m[5]*w;az+=m[6]*x+m[7]*y+m[8]*w; }
      rX(R2,R2,p[c+3]); mul(G[b+2],R2,CF[k]); put(b+2,G[b+2],EL[0]*sd,EL[1],EL[2],ax,ay,az); { const m=G[b+2],x=(WR[0]-EL[0])*sd,y=WR[1]-EL[1],w=WR[2]-EL[2]; ax+=m[0]*x+m[1]*y+m[2]*w;ay+=m[3]*x+m[4]*y+m[5]*w;az+=m[6]*x+m[7]*y+m[8]*w; }
      rY(R2,R2,sd*p[c+4]*1.2); rZ(R2,R2,-sd*p[c+5]); mul(G[b+3],R2,CF[k]); put(b+3,G[b+3],WR[0]*sd,WR[1],WR[2],ax,ay,az); { const m=G[b+3],x=(FG[0]-WR[0])*sd,y=FG[1]-WR[1],w=FG[2]-WR[2]; ax+=m[0]*x+m[1]*y+m[2]*w;ay+=m[3]*x+m[4]*y+m[5]*w;az+=m[6]*x+m[7]*y+m[8]*w; }
      rZ(R2,R2,-sd*(p[c+6]-.35)); mul(G[b+4],R2,CF[k]); put(b+4,G[b+4],FG[0]*sd,FG[1],FG[2],ax,ay,az); }
    // legs: planted feet, two-bone IK
    for(let k=0;k<2;k++){ const sd=k?-1:1,b=16+k*4,c=k?LL:LR; jt(0,J[0],HP[0]*sd,HP[1],HP[2]); const hx=ax,hy=ay,hz=az, pt=p[c+3],yw=sd*p[c+4],gy=(k?z.fL:z.fR)/s*(1-fl);
      rY(G[b+2],I9,-yw); rX(G[b+2],G[b+2],pt); const pv=pt<0?BALL:HEEL,m=G[b+2]; let fx=(pv[0]+p[c])*sd,fy=pv[1]+p[c+1]+gy,fz=pv[2]+p[c+2]; const e0=(AN[0]-pv[0])*sd,e1=AN[1]-pv[1],e2=AN[2]-pv[2]; let tx=fx+m[0]*e0+m[1]*e1+m[2]*e2,ty=fy+m[3]*e0+m[4]*e1+m[5]*e2,tz=fz+m[6]*e0+m[7]*e1+m[8]*e2;
      let dx=tx-hx,dy=ty-hy,dz=tz-hz,d=Math.hypot(dx,dy,dz),mx=(L1+L2)*.9985; if(d>mx){const f=mx/d;dx*=f;dy*=f;dz*=f;d=mx;tx=hx+dx;ty=hy+dy;tz=hz+dz;} const ux=dx/d,uy=dy/d,uz=dz/d; const ko=yw*.75+sd*p[c+6],g0=G[0],qx=S(ko),qz=-C(ko); let wx=g0[0]*qx+g0[2]*qz,wy=g0[3]*qx+g0[5]*qz,wz=g0[6]*qx+g0[8]*qz; const dt=wx*ux+wy*uy+wz*uz; wx-=ux*dt;wy-=uy*dt;wz-=uz*dt; const wl=Math.hypot(wx,wy,wz)||1;wx/=wl;wy/=wl;wz/=wl;
      const ca=cl((L1*L1+d*d-L2*L2)/(2*L1*d),-1,1),sa=Math.sqrt(1-ca*ca); const ex=ux*ca+wx*sa,ey=uy*ca+wy*sa,ez=uz*ca+wz*sa; const kx=hx+ex*L1,ky=hy+ey*L1,kz=hz+ez*L1; const hhx=uy*wz-uz*wy,hhy=uz*wx-ux*wz,hhz=ux*wy-uy*wx;
      const frame=(g,R,vx,vy,vz)=>{const cx=hhy*vz-hhz*vy,cy=hhz*vx-hhx*vz,cz=hhx*vy-hhy*vx; g[0]=hhx*R[0]+vx*R[3]+cx*R[6];g[1]=hhx*R[1]+vx*R[4]+cx*R[7];g[2]=hhx*R[2]+vx*R[5]+cx*R[8];g[3]=hhy*R[0]+vy*R[3]+cy*R[6];g[4]=hhy*R[1]+vy*R[4]+cy*R[7];g[5]=hhy*R[2]+vy*R[5]+cy*R[8];g[6]=hhz*R[0]+vz*R[3]+cz*R[6];g[7]=hhz*R[1]+vz*R[4]+cz*R[7];g[8]=hhz*R[2]+vz*R[5]+cz*R[8];};
      frame(G[b],LT[k],ex,ey,ez); put(b,G[b],HP[0]*sd,HP[1],HP[2],hx,hy,hz); frame(G[b+1],LS[k],(tx-kx)/L2,(ty-ky)/L2,(tz-kz)/L2); put(b+1,G[b+1],KN[0]*sd,KN[1],KN[2],kx,ky,kz); put(b+2,G[b+2],AN[0]*sd,AN[1],AN[2],tx,ty,tz);
      { const x=(BALL[0]-AN[0])*sd,y=BALL[1]-AN[1],w=BALL[2]-AN[2]; ax=tx+m[0]*x+m[1]*y+m[2]*w;ay=ty+m[3]*x+m[4]*y+m[5]*w;az=tz+m[6]*x+m[7]*y+m[8]*w; } rX(G[b+3],G[b+2],p[c+5]); put(b+3,G[b+3],BALL[0]*sd,BALL[1],BALL[2],ax,ay,az); }
    { const i=o+4*12,x=0,y=1.665,w=-.01; z.hp[0]=bd[i]*x+bd[i+1]*y+bd[i+2]*w+bd[i+3]+O.x;z.hp[1]=bd[i+4]*x+bd[i+5]*y+bd[i+6]*w+bd[i+7]+O.y;z.hp[2]=bd[i+8]*x+bd[i+9]*y+bd[i+10]*w+bd[i+11]+O.z; } }
  const fr6=new THREE.Frustum(),pmv=new THREE.Matrix4(),sph=new THREE.Sphere(new THREE.Vector3(),1.25); const ord=[]; let poseMs=0; const byDist=(a,b)=>a.dist-b.dist;
  function update(dt,camPos){ const t0=performance.now(); const c=ctx.camera; cam.x=camPos?camPos.x:c.position.x;cam.y=camPos?camPos.y:c.position.y;cam.z=camPos?camPos.z:c.position.z; O.x=Math.round(cam.x/16)*16;O.y=Math.round(cam.y/16)*16;O.z=Math.round(cam.z/16)*16; group.position.set(O.x,O.y,O.z); group.updateMatrixWorld(true);
    c.updateMatrixWorld(); pmv.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse); fr6.setFromProjectionMatrix(pmv,c.coordinateSystem,c.reversedDepth); for(const l of main)l.n=0; shN.n=shF.n=0; let nb=0; ord.length=0; const dk=Qd[q],zoom=Math.tan(c.fov*PI/360)/.6,shR=[0,24,34,48][q],k15=dt>0?dt/.16:0; let calm=true;
    for(let i=live.length-1;i>=0;i--){ const z=live[i]; if(z.fade>=0){z.fade+=dt/2;if(z.fade>=1){kill(z);continue;}}
      // time and stride: legs advance with the ground really covered
      let v=z.rate; const fx=S(z.hd),fz=-C(z.hd); if(z.px===z.px){ const mx=z.x-z.px,mz=z.z-z.pz; if(dt>0){const m=Math.hypot(mx,mz)/dt; if(m>.15*v&&m<9)v=(mx*fx+mz*fz<0?-1:1)*m;} } z.px=z.x;z.pz=z.z; z.v+=(v-z.v)*Math.min(1,dt*6+(z.v===1&&dt===0?1:0)); const loco=z.anim==='walk'||z.anim==='run'||z.anim==='crawl';
      if(loco){ const L=(z.anim==='walk'?strideWalk(Math.abs(z.v))*z.a.stride:z.anim==='run'?strideRun(Math.abs(z.v)):.56)*z.scale; z.ph=fr(z.ph+(z.anim==='crawl'&&z.rate<=0.02?0:v)*dt/L+1); z.t+=dt; } else z.t+=dt*(z.anim==='die'?1:Math.max(0,z.rate)); if(z.bl<1)z.bl=Math.min(1,z.bl+k15); if(z.flash>0)z.flash=Math.max(0,z.flash-dt*7);
      z.dist=Math.hypot(z.x-cam.x,z.y+1-cam.y,z.z-cam.z); sph.center.set(z.x,z.y+.85,z.z); z.vis=z.dist<260&&fr6.intersectsSphere(sph); if(z.vis||z.dist<shR){ord.push(z);} else {z.hp[0]=z.x;z.hp[1]=z.y+1.62*z.scale;z.hp[2]=z.z;if(z.bl<1&&z.anim!=='die')z.bl=1;} }
    ord.sort(byDist); let n0=0; const f=(++tick)&1;
    for(let i=0;i<ord.length;i++){ const z=ord[i]; const far=z.dist>34&&((i+f)&1)&&z.solved&&z.bl>=1; 
      if(!far){ if(z.dist<26&&ctx.height)ground(z); else {z.fR*=.8;z.fL*=.8;} F[z.anim](z.P,z,z.t,z.ph,Math.abs(z.v)/z.scale); if(z.bl<1){const k=z.bl*z.bl*(3-2*z.bl),P=z.P,Q=z.Q;for(let j=0;j<PN;j++)P[j]=Q[j]+(P[j]-Q[j])*k;} solve(z); z.solved=true; z.ox=O.x;z.oy=O.y;z.oz=O.z; }
      else if(z.ox!==O.x||z.oy!==O.y||z.oz!==O.z){solve(z);z.ox=O.x;z.oy=O.y;z.oz=O.z;}
      const o=(z.row*ROWW+74)*4; bd[o+3]=z.flash; bd[o+7]=z.fade>0?ss(.25,1,z.fade):0;
      if(z.vis){ const L=z.dist*zoom<dk[0]&&n0<dk[2]?(n0++,0):z.dist*zoom<dk[1]?1:2,l=main[L]; l.rows.array[l.n++]=z.row; if(z.dist<45){ const lie=z.P[FLAT],k4=nb*4,g=.46*(1-ss(30,45,z.dist))*(1-Math.max(0,z.fade)); ba.array[k4]=z.x-O.x+(lie>.02?0:0);ba.array[k4+1]=z.y-O.y;ba.array[k4+2]=z.z-O.z;ba.array[k4+3]=g*(1+.5*lie); const w=.42*z.scale; bb.array[k4]=w+.02*lie;bb.array[k4+1]=w+.55*lie;bb.array[k4+2]=z.hd;bb.array[k4+3]=Math.round(cl(z.sx,-.8,.8)*1000)+cl(z.sz/4+.5,.05,.95); nb++; } }
      if(z.dist<shR){ shN.rows.array[shN.n++]=z.row; shF.rows.array[shF.n++]=z.row; } }
    for(const l of main){l.g.instanceCount=l.n;l.m.visible=l.n>0;if(l.n){l.rows.needsUpdate=true;}} for(const l of[shN,shF]){l.m.visible=l.n>0;if(l.n)l.rows.needsUpdate=true;} bg.instanceCount=nb;blob.visible=nb>0;ba.needsUpdate=bb.needsUpdate=nb>0; if(ord.length)bt.needsUpdate=true;
    // droplets
    if(pLive>0){ const P=pg.attributes.position.array,Sz=pg.attributes.aS.array; pLive=0; for(let i=0;i<NP;i++){ if(Sz[i]<=0)continue; pv[i*4+3]-=dt; const mist=Sz[i]>=.03; if(pv[i*4+3]<=0){Sz[i]=0;continue;} pLive++; if(mist){pv[i*4]*=1-3*dt;pv[i*4+1]*=1-3*dt;pv[i*4+2]*=1-3*dt;Sz[i]+=dt*.35;}else pv[i*4+1]-=9.8*dt; P[i*3]+=pv[i*4]*dt;P[i*3+1]+=pv[i*4+1]*dt;P[i*3+2]+=pv[i*4+2]*dt; }
      pg.attributes.position.needsUpdate=pg.attributes.aS.needsUpdate=true; const sk=ctx.u?.uSkyCol?.value,su=ctx.u?.uSunCol?.value; if(sk)pm.uniforms.uC.value.setRGB((sk.r+su.r*.4)*.045,(sk.g+su.g*.4)*.006,(sk.b+su.b*.4)*.005,THREE.LinearSRGBColorSpace); pm.uniforms.uPx.value=ctx.renderer.domElement.height/(2*Math.tan(c.fov*PI/360)); pts.position.set(pO.x-O.x,pO.y-O.y,pO.z-O.z); }
    pts.visible=pLive>0; poseMs+=(performance.now()-t0-poseMs)*.1; }
  let tick=0; const pO={x:0,y:0,z:0};
  // slope under a body and height under each foot; ignored where the body stands on a floor, not the terrain
  function ground(z){ const h0=ctx.height(z.x,z.z); if(h0==null||Math.abs(h0-z.y)>.28){z.fR=z.fL=z.sx=z.sz=0;return;} const e=.45,lie=z.P[FLAT]>.02||!z.solved||z.anim==='die'; if(lie||(tick+z.row)%6===0){const a=ctx.height(z.x+e,z.z),b=ctx.height(z.x-e,z.z),c=ctx.height(z.x,z.z+e),d=ctx.height(z.x,z.z-e);z.sx=(a-b)/(2*e);z.sz=(c-d)/(2*e);}
    const s=z.scale,ch=C(z.hd),sh=S(z.hd); for(let k=0;k<2;k++){const c=k?LL:LR,x=(AN[0]+z.P[c])*(k?-s:s),w=z.P[c+2]*s; const y=cl(z.sx*(x*ch-w*sh)+z.sz*(x*sh+w*ch)+h0-z.y,-.22,.22); if(k)z.fL=y;else z.fR=y;} }
  function blood(x,y,z,dx=0,dz=0){ if(pLive===0){pO.x=Math.round(x);pO.y=Math.round(y);pO.z=Math.round(z);} const P=pg.attributes.position.array,Sz=pg.attributes.aS.array; for(let i=0;i<20;i++){const k=pi=(pi+1)%NP,m=i<5,r=Math.random; P[k*3]=x-pO.x+(r()-.5)*.05;P[k*3+1]=y-pO.y+(r()-.5)*.05;P[k*3+2]=z-pO.z+(r()-.5)*.05; const s=m?.7:1.2+2*r(); pv[k*4]=dx*s+(r()-.5)*1.5;pv[k*4+1]=(m?.2:.6)+r()*1.3;pv[k*4+2]=dz*s+(r()-.5)*1.5;pv[k*4+3]=m?.18+r()*.14:.35+r()*.35;Sz[k]=m?.07+r()*.07:.007+r()*.012;} pLive=1;pts.visible=true; }
  return {group,spawn,set,blood,update,looks:id=>of(id)?.look,
    hitFlash(id){const z=of(id);if(z){z.flash=1;if(z.anim==='hit'&&z.t>.1){z.t=0;z.Q.set(z.P);z.bl=0;z.a.hs=-z.a.hs;}}},
    headPos(id,out){const z=of(id);if(!z)return null;out=out||{};if(!z.solved){out.x=z.x;out.y=z.y+1.62*z.scale;out.z=z.z;}else{out.x=z.hp[0];out.y=z.hp[1];out.z=z.hp[2];}return out;},
    info(id){const z=of(id);return z?{height:z.kind==='crawler'?.6:z.h,radius:.27*z.scale*(z.kind==='brute'?1.2:1),kind:z.kind}:null;},
    remove(id){const z=of(id);if(z)kill(z);}, fade(id){const z=of(id);if(z&&z.fade<0)z.fade=0;},
    setQuality(v){q=Math.max(0,Math.min(3,v|0));}, stats:()=>({live:live.length,lod:main.map(l=>l.n),shadow:shN.n,tris:main.reduce((a,l)=>a+l.n*l.tri,0)+(blob.visible?bg.instanceCount*2:0),shadowTris:shN.n*(shN.tri+shF.tri),calls:main.filter(l=>l.n).length+(blob.visible?1:0)+(pts.visible?1:0),shadowCalls:shN.n?2:0,ms:+poseMs.toFixed(2),triPer:LODS.map(l=>l.n/3)}),
    debug:{Z,F,mods,LODS}, dispose(){group.parent?.remove(group);geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());[vt,bt,tA,tN].forEach(t=>t.dispose());tA.image.close?.();tN.image.close?.();live.length=0;Z.fill(null);}};
}
