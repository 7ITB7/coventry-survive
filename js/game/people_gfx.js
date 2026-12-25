// People renderer: the player , civilians, guards, farmers and riders. Same idea as zombies_gfx.js: modules (head, hair, top, trousers, arms, shoes,
// pack or vest, weapon) pulled from data textures, one instanced draw per detail level, skeleton posed on the CPU. Notes: out/game/NOTES_people.md
// Original geometry, textures and motion (sculpted and baked by gp/py).
const NB=26, ROWW=NB*3+8, NM=48, SLOTS=10, PN=70, MR=NB*3;
// ---- rest skeleton (metres, facing -z, +x = the figure's right); bone 24 = weapon, 25 = its moving part (bolt, pump, slide, bow string)
const HP=[.092,.93,.006],KN=[.105,.50,-.004],AN=[.112,.085,.026],SH=[.182,1.402,.022],EL=[.352,1.187,.03],WR=[.49,.973,.002],FG=[.541,.894,-.008];
const J=[[0,.96,.006],[0,1.07,.01],[0,1.22,.014],[0,1.485,.034],[0,1.565,.016],[0,1.640,.002]], CLAV=[.03,1.43,.01], BALL=[.125,.022,-.098], HEEL=[.112,.02,.07];
export const CLIPS={idle:{loop:true},walk:{loop:true,tied:'m/s'},run:{loop:true,tied:'m/s'},sprint:{loop:true,tied:'m/s'},crouch:{loop:true,tied:'m/s'},aim:{loop:true},shoot:{loop:false,len:{pistol:.28,shotgun:.85,rifle:1.15,bow:1.1}},reload:{loop:false,len:1.9},melee:{loop:true,len:{fists:.5,knife:.5,hammer:.58,crowbar:.62,machete:.6,torch:.55,bat:.72,axe:.85,spear:.65},hit:{fists:.17,knife:.19,hammer:.23,crowbar:.25,machete:.23,torch:.21,bat:.29,axe:.36,spear:.25}},bow:{loop:true,draw:.55},talk:{loop:true},wave:{loop:true},cower:{loop:true},work:{loop:true,len:.8,hit:.42},hit:{loop:false,len:.55},die:{loop:false,len:1.55},ride:{loop:true}};
const lin=h=>{const n=parseInt(h.slice(1),16),f=v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4;return [f(n>>16),f(n>>8&255),f(n&255)];};
const SKIN=['#e3b092','#d8a07e','#e8bb9f','#c98e69','#b07850','#8d5c3c','#6b432c','#53331f','#d9a88a','#c08560'].map(lin), DARK=[0,0,0,0,1,1,1,1,0,0];
const HAIR=['#3b2a1d','#241a13','#5f4429','#8a6a42','#b08d58','#6e3a20','#8b867e','#181310'].map(lin);
const TOPC={flannel:['#8e2f28','#34566f','#3f6644','#8a5f34','#5c6470','#7c3a50'],flannelf:['#9a4038','#3f6680','#5b7a58','#a3713f','#6b5a7c'],hoodie:['#6c7178','#2f3d58','#7a3a3a','#4c5f4a','#8d8a82','#b9b4a6'],jacket:['#9a7a4e','#4b5a40','#33415a','#5f5348','#7d5a3c'],tee:['#c9c6bd','#4d6a86','#6b7a5a','#8a3d38','#3d4148','#d0b98a'],sweaterf:['#b8a98e','#7a4452','#4b6b72','#c4bfb4','#56607c','#8a7a4c'],moto:['#8e3a34','#3a5a80','#b0713a','#4a6b50'],ken:['#9e3e44']};
const BOTC={jeans:['#4a6286','#33476a','#6b86a6','#2b3345'],slacks:['#8d7c5e','#4b4f57','#5e5648','#353a44'],cargo:['#5f5a42','#6f5c3f','#454a4e','#7a6a4a']};
for(const o of[TOPC,BOTC])for(const k in o)o[k]=o[k].map(lin);
export const WEAPONS=['knife','bat','hammer','crowbar','axe','machete','spear','bow','pistol','shotgun','rifle','torch'];
const WD={knife:{t:-18},bat:{t:-34,two:-.082},hammer:{t:-22},crowbar:{t:-30},axe:{t:-38,two:-.20},machete:{t:-26},spear:{sp:1,two:.44},torch:{t:-30,to:1,mz:[0,.17,0]},bow:{bow:1,mz:[0,0,-.42]},pistol:{gun:1,butt:[0,0,0],L:[-.004,-.046,-.004],mz:[0,.042,-.17]},shotgun:{gun:2,butt:[0,-.030,.32],L:[0,-.014,-.325],mz:[0,.036,-.65],pump:1},rifle:{gun:2,butt:[0,-.030,.32],L:[0,-.014,-.285],mz:[0,.034,-.745]}};
for(const k in WD)WD[k].id=k; const ALIAS={flashlight:'torch',fists:null,none:null,hands:null,build:'hammer'};
const rnd=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const S=Math.sin,C=Math.cos,PI=Math.PI,D=PI/180,cl=(x,a=0,b=1)=>x<a?a:x>b?b:x,ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x);},fr=x=>x-Math.floor(x);
// ---- pose channels
const PX=0,PY=1,PZ=2,PLEAN=3,PYAW=4,PROLL=5,SP=6,CH=9,NK=12,HD=15,JAW=18,CLR=19,CLL=21,AR=23,AL=30,LR=37,LL=44,FLAT=51;
// weapon: position (body space, moves with the chest joint), yaw/pitch/roll, GW 1 = free pose 0 = in the hand, HR HL hands reach for it, AUX moving part, OC 1 = fixed to the back, RB hands and feet on the ride, TW tilt in the hand
const WX=52,WY=53,WZ=54,WA=55,WP=56,WO=57,GW=58,HR=59,HL=60,AUX=61,OC=62,RB=63,TW=64,BT=65,EO=66;
// arm: +0 raise forward, +1 out, +2 twist, +3 elbow, +4 forearm twist, +5 wrist, +6 fingers ; leg: +0 x out, +1 lift, +2 z (back +), +3 pitch (toes up +), +4 yaw out, +5 toe bend, +6 knee out
function arm(p,o,r,out,tw,el,ft,wr,fi){p[o]=r*D;p[o+1]=out*D;p[o+2]=tw*D;p[o+3]=el*D;p[o+4]=ft*D;p[o+5]=wr*D;p[o+6]=fi*D;}
function add(p,o,...v){for(let i=0;i<v.length;i++)p[o+i]+=v[i]*D;}
function base(p,z){ p.fill(0); const a=z.a; p[PY]=-.010; p[PLEAN]=1.5*D; p[SP]=1*D; p[CH]=(3+4*a.sl)*D; p[NK]=(5+4*a.sl)*D; p[JAW]=0; p[CLR+1]=p[CLL+1]=3*D; p[LR]=.004+a.wide; p[LL]=.004+a.wide; p[LR+4]=(8+4*a.a0)*D; p[LL+4]=(8+4*a.a1)*D; arm(p,AR,2,9+a.ao,0,15,18,6,20); arm(p,AL,2,9+a.ao,0,15,18,6,20); }
// keep the head level and facing forward whatever the trunk does
function level(p,pitch=0,yaw=0,k=1){ p[HD]+=pitch*D-k*(p[PLEAN]+p[SP]+p[CH]+p[NK]); p[HD+1]+=yaw*D-k*(p[PYAW]+p[SP+1]+p[CH+1]+p[NK+1]); p[HD+2]-=.8*k*(p[PROLL]+p[SP+2]+p[CH+2]); }
// one foot of a gait. ph 0..1, st = stance share, L = metres per cycle, lift, drag 0..1
function foot(p,o,ph,st,L,lift,drag,run){ const h=L*st/2; let z,y=0,pt; const HS=run?-4:14*(1-drag),TO=run?-52:-34*(1-.45*drag);
  if(ph<st){ const t=ph/st; z=-h+2*h*t; pt=HS*(1-ss(0,.16,t))+TO*ss(run?.45:.62,1,t)**1.3; }
  else { const t=(ph-st)/(1-st),m=L*(1-st)*(run?.9:.8),t2=t*t,t3=t2*t; z=(2*t3-3*t2+1)*h+(t3-2*t2+t)*m+(-2*t3+3*t2)*-h+(t3-t2)*m; y=lift*S(PI*Math.pow(t,run?.85:.8))*(1-.0*drag); pt=TO*(1-ss(0,.55,t))*(run?1.15:1)+HS*ss(.45,1,t); if(drag>0)pt-=14*drag*S(PI*t); }
  p[o+2]+=z; p[o+1]+=y; p[o+3]+=pt*D; p[o+5]+=ph<st?Math.max(0,-pt)*D*ss(.55,.8,ph/st):Math.max(0,-pt)*D*(1-ss(st,st+(1-st)*.35,ph))*.6; }
// legs for any anim: gait along the real direction of travel (z.mf forward, z.mr right), blended with standing
function legs(p,z,ph,v,run){ const k=ss(.12,.55,v); if(k<=0)return 0; const L=run?strideRun(v):strideWalk(v)*z.a.stride,st=run?cl(.50-.035*v,.30,.46):.62,mf=run?1:z.mf,mr=run?0:z.mr,sR=[p[LR+2],p[LL+2],p[LR],p[LL]],r=ph,l=fr(ph+.5); 
  foot(p,LR,mf<-.3?fr(1-r+st):r,st,L,run?.10+.030*v:.045+.03*v,0,run); foot(p,LL,mf<-.3?fr(1-l+st):l,st,L,run?.10+.030*v:.045+.03*v,0,run);
  for(let q=0;q<2;q++){const o=q?LL:LR,dz=p[o+2]-sR[q],sd=q?-1:1; const F=mf<-.3?1:mf,al=Math.abs(mf)>Math.abs(mr)?1:.35; p[o+2]=sR[q]*(1-k)+dz*k*F; p[o]=sR[2+q]-sd*dz*k*mr*.8; p[o+1]*=k; p[o+3]*=k*al; p[o+5]*=k*al;} return k; }
function setW(p,x,y,zz,yaw,pitch,roll,gw=1,hr=1,hl=1){ p[WX]=x;p[WY]=y;p[WZ]=zz;p[WA]=yaw*D;p[WP]=pitch*D;p[WO]=roll*D;p[GW]=gw;p[HR]=hr;p[HL]=hl; }
function stow(p,z){ const w=z.w; if(!w)return; p[OC]=1;p[GW]=1;p[HR]=p[HL]=0; const bk=z.pack?1:0; if(w.gun===1){p[WX]=.175;p[WY]=.93;p[WZ]=.03;p[WP]=-85*D;p[WA]=0;p[WO]=0;return;} p[WX]=bk?.195:.07;p[WY]=w.gun?1.13:w.bow?1.2:1.10;p[WZ]=bk?.17:.165;p[WP]=w.gun?84*D:0;p[WA]=w.gun?0:-90*D;p[WO]=bk?0:-18*D; if(!w.gun){p[WP]=0;p[WO]=(bk?0:16)*D;} }
// how the weapon is carried while nothing is done with it. sw = arm swing amount
function carry(p,z,run,s){ const w=z.w; if(!w)return; p[TW]=(w.t||0)*D;
  if(w.gun===2){ if(run)setW(p,.075,1.165,-.27+.012*s,-52+4*s,34,10); else setW(p,.085,1.150,-.285+.004*s,-46+2*s,-24,6); p[AR]=20*D;p[AR+3]=60*D;p[AL]=30*D;p[AL+3]=60*D; }
  else if(w.gun===1){ if(!run){p[AR+3]+=10*D;} }
  else if(w.sp){ if(run){p[AR]=p[AR]*.35;p[AR+3]=38*D;p[TW]=-20*D;} else {p[AR]=p[AR]*.4+16*D;p[AR+3]=58*D;p[AR+1]=12*D;p[TW]=-14*D;} }
  else if(w.bow){ p[TW]=run?-10*D:-22*D; p[AL]=p[AL]*.4+8*D;p[AL+3]=(run?48:44)*D;p[AL+1]=13*D; }
  else if(w.to){ p[AR]=p[AR]*.3+14*D;p[AR+3]=52*D;p[TW]=-62*D; }
  else if(!run){ p[AR]=p[AR]*.7+3*D;p[AR+3]+=6*D;p[AR+1]+=3*D; } }
function aimPose(p,z,t,k=1){ const w=z.w,a=z.aim,q=S(t*1.3)*.4; 
  if(!w||w.to||(!w.gun&&!w.bow)){ // blades and fists: guard
    p[PY]-=.045; p[LR+2]+=.15;p[LL+2]-=.17;p[LR+4]+=22*D;p[LR]+=.03;p[LL]+=.03; add(p,CH,7,16,0); p[PLEAN]+=5*D; if(w&&w.to){arm(p,AR,58+a/D,8,0,34,10,4,20);p[TW]=-88*D;arm(p,AL,34,12,0,70,20,0,50);level(p,-a/D*.5);return;}
    if(w&&w.sp){setW(p,.13,1.20,-.10,4,-82+a/D,0,1,1,1);p[WZ]-=.02*q;level(p,0);return;}
    arm(p,AR,w?46:58,18,-8,w?92:112,10,4,60); arm(p,AL,64,14,-8,100,12,4,w?40:60); p[TW]=w?-6*D:0; if(w&&w.two!=null){arm(p,AR,40,20,-6,88,0,0,40);p[HL]=1;} level(p,-2); return; }
  if(w.bow){ p[LR+2]+=.13;p[LL+2]-=.13;p[LR+4]+=50*D;p[LL+4]+=6*D;p[PYAW]+=22*D; add(p,SP,-1,12,0);add(p,CH,-3-a/D*.35,24,0); const d=ss(0,.55,t)*k; setW(p,mix(-.10,-.015,d),mix(1.28,1.445,d)+S(a)*.25,mix(-.44,-.60,d),0,a/D,-7,1,1,1); p[AUX]=.40*d; p[HR]=ss(0,.14,t); p[EO]=1; level(p,a/D*.7-2); p[HD+2]+=6*D; return; }
  if(w.gun===1){ p[LR+2]+=.09;p[LL+2]-=.10;p[LR+4]+=12*D;p[PY]-=.02;p[PLEAN]+=3*D; add(p,CH,3-a/D*.3,6,0); setW(p,.035,1.485+S(a)*.42+.001*q,-.52*C(a)-.01,0,a/D+.2*q,0); p[CLR]+=4*D;p[CLL]+=4*D; level(p,a/D*.8-3); return; }
  p[LR+2]+=.13;p[LL+2]-=.16;p[LR+4]+=26*D;p[LL+4]+=2*D;p[LR]+=.02;p[PY]-=.03;p[PLEAN]+=4*D;p[PYAW]+=12*D; add(p,SP,1,6,0); add(p,CH,5-a/D*.35,16,0); setW(p,.118,1.468+S(a)*.03,-.095,-.5,a/D+.25*q,0); p[BT]=1; p[CLR]+=5*D; add(p,NK,13,3,5); level(p,a/D*.8-7,3); p[HD+2]+=13*D; }
const strideWalk=v=>cl(.62+.56*v,.5,1.6), strideRun=v=>cl(.95+.36*v,1.3,3.6);
const F={
 idle(p,z,t,ph,v){ base(p,z); const a=z.a,k=a.k,w=S(t*.55+k),w2=S(t*.37+k*2.1),b=S(t*1.5+k); p[PX]+=.016*w; p[PROLL]+=1.6*D*w; p[LL+2]-=.035+.03*a.a2; p[LR+2]+=.025*a.a3; add(p,SP,.5*b,1.2*w2,-1.3*w); add(p,CH,.9*b,1.5*w2,-.5*w); add(p,AR,1.2*w2,.8*b,0,1.5*w,0,0,3*w); add(p,AL,-1.2*w2,.8*b,0,1.5*w2,0,0,3*w2); const g=S(t*.21+k*3),lk=ss(.35,.75,Math.abs(g))*Math.sign(g); carry(p,z,0,b); if(z.role!=='ken')p[AR+3]+=0; if(v>.12)legs(p,z,ph,v,0); level(p,-1+1.2*b*.3,lk*(z.role==='you'?14:26)); },
 walk(p,z,t,ph,v){ base(p,z); const x=ph*2*PI,s=S(x),c=C(x),s2=C(2*x); legs(p,z,ph,Math.max(v,.5),0); const e=cl(v/1.4,.5,1.3); p[PY]+=-.014-.010*s2*e-.006*v; p[PX]+=.016*s; p[PROLL]+=2.4*s*D; p[PYAW]-=5*c*e*D; p[PLEAN]+=(1+1.4*v)*D; add(p,SP,.5,2*c,-2*s); add(p,CH,1,7*c*e,-1.2*s); const sw=20*e; add(p,AR,-sw*c-1,0,0,6+7*S(x-1.1)*e,0,3*S(x-1.5),0); add(p,AL,sw*c-1,0,0,6+7*S(x+2.0)*e,0,3*S(x+1.6),0); carry(p,z,0,c); level(p,-1); p[HD]+=.8*s2*D; },
 run(p,z,t,ph,v){ base(p,z); gait(p,z,ph,Math.max(v,2.2),0); },
 sprint(p,z,t,ph,v){ base(p,z); gait(p,z,ph,Math.max(v,3.5),1); },
 crouch(p,z,t,ph,v){ base(p,z); const x=ph*2*PI,c=C(x),b=S(t*1.4); p[PY]-=.30; p[PZ]+=.10; p[PLEAN]+=22*D; add(p,SP,8,0,0); add(p,CH,9+b,4,0); p[LR+2]+=.16;p[LL+2]-=.14;p[LR]+=.05;p[LL]+=.05;p[LR+3]-=26*D;p[LR+5]+=26*D;p[LR+6]+=8*D;p[LL+6]+=10*D; const k=legs(p,z,ph,v,0); p[PY]+=.012*C(2*x)*k; add(p,AR,18-9*c*k,4,0,38,0,0,10); add(p,AL,18+9*c*k,4,0,38,0,0,10); carry(p,z,0,0); if(z.w&&z.w.gun===2){p[WY]-=.02;p[WZ]-=.10;p[WP]=-12*D;} level(p,-2); },
 aim(p,z,t,ph,v){ base(p,z); aimPose(p,z,t); step(p,z,ph,v); },
 bow(p,z,t,ph,v){ base(p,z); aimPose(p,z,t); step(p,z,ph,v); },
 shoot(p,z,t,ph,v){ base(p,z); const w=z.w; if(w&&w.bow){ const u=t; aimPose(p,z,u<.10?9:Math.max(0,u-.50)); if(u<.10)p[AUX]=.40*(1-ss(0,.05,u)); else if(u<.50){p[HR]=0;arm(p,AR,40-60*S(PI*ss(.1,.5,u)),30,0,95+20*S(PI*ss(.1,.5,u)),0,0,40);} step(p,z,ph,v); return; }
   aimPose(p,z,9); if(w&&w.pump)p[AUX]=.085*ss(.26,.38,t)*(1-ss(.44,.58,t)); else if(w&&w.gun===2){const q=ss(.30,.45,t)*(1-ss(.62,.80,t));p[AUX]=.072*q;const h=ss(.18,.30,t)*(1-ss(.80,.95,t));p[HR]=1-h*.999;arm(p,AR,46+4*q,24,0,98+10*q,0,0,40);p[WP]+=3*h*D;} else if(w)p[AUX]=.030*(1-ss(.02,.09,t)); step(p,z,ph,v); },
 reload(p,z,t,ph,v){ base(p,z); const w=z.w,u=cl(t/1.9),q=ss(0,.14,u)*(1-ss(.86,1,u)),m=S(PI*cl((u-.12)/.30)),m2=S(PI*cl((u-.50)/.28)); if(!w||!w.gun){carry(p,z,0,0);step(p,z,ph,v);level(p,-6);return;} add(p,CH,6*q,4*q,0); if(w.gun===1)setW(p,.05,1.33,-.34,-14,28,-14); else setW(p,.115,1.235,-.215,-26,26,-16); const o=Math.max(m,m2); p[HL]=1-o*.999; arm(p,AL,18+30*(1-o),10,0,70+30*(1-o),20,10,40); p[AUX]=(w.gun===1?.028:.07)*ss(.80,.86,u)*(1-ss(.88,.94,u)); step(p,z,ph,v); level(p,-20*q); },
 melee(p,z,t,ph,v){ base(p,z); const w=z.w,id=w?w.id:'fists',L=CLIPS.melee.len[id]||.6,H=(CLIPS.melee.hit[id]||.25)/L,n=Math.floor(t/L),u=t/L-n,alt=n&1; const up=ss(0,H*.62,u)*(1-ss(H*.62,H,u)),st=ss(H*.66,H*1.04,u)*(1-ss(H+.22,1,u)),fo=ss(H,H+.2,u)*(1-ss(H+.25,1,u)),gd=1-Math.max(up,st);
   p[PY]-=.04+.03*st; p[LR+2]+=.13;p[LL+2]-=.16-.0*st;p[LR+4]+=18*D;p[LR]+=.02;p[LL]+=.02; p[PZ]-=.09*st-.03*up; p[LL+2]-=.10*st; p[LR+3]-=20*st*D;p[LR+5]+=20*st*D; p[PLEAN]+=(4-4*up+11*st)*D;
   if(!w){ const o=alt?AL:AR,q=alt?AR:AL,sg=alt?-1:1; arm(p,q,60,16,-8,112,12,4,62); arm(p,o,mix(56,52,up)+36*st,18-12*st,-8,112+8*up-100*st,12+40*st,4,62); add(p,SP,0,sg*(6*up-10*st),0); add(p,CH,4*st,sg*(12*up-28*st),0); p[PYAW]-=sg*10*st*D; }
   else if(w.gun||w.bow){ const g=w.gun===2; setW(p,.10+.0*up,1.22+.05*up,-.24-.20*st+.05*up,-30+70*up-64*st,10+30*up-6*st,0,g?1:0,g?1:0,g?1:0); add(p,CH,4*st,18*up-26*st,0); if(!g){arm(p,AR,60+70*up+20*st,14,0,95-20*up-60*st,0,0,40);} }
   else if(w.sp){ setW(p,.14,1.19+.03*up,-.10+.12*up-.34*st,3,-84+2*up,0,1,1,1); add(p,SP,0,8*up-8*st,0); add(p,CH,3*st,20*up-22*st,0); }
   else if(w.two!=null){ const ax=id==='axe'; p[HL]=1; p[TW]=(-4-20*up-10*st)*D; const s1=alt&&!ax?-1:1; if(ax){ arm(p,AR,46+92*up+22*st-20*fo,10,-4,84-2*up-58*st,0,0,40); add(p,SP,-5*up+9*st,6*up-4*st,0); add(p,CH,-10*up+16*st,14*up-10*st,0); } else { arm(p,AR,44+30*up+26*st,mix(18,44,up)-30*st-16*fo,-6,86+18*up-56*st,8,0,40); add(p,SP,0,16*up-16*st-8*fo,0); add(p,CH,3*st,34*up-34*st-14*fo,0); p[PYAW]+=(8*up-12*st)*D; } }
   else { const stab=id==='knife'&&alt; if(stab){arm(p,AR,30-34*up+52*st,14,0,96+14*up-78*st,0,0,40);p[TW]=(-60*st-30*up)*D;add(p,CH,4*st,18*up-30*st,0);} else if(alt){arm(p,AR,72+8*up+14*st,-22*up+42*st,-10,96+16*up-66*st,20,0,40);add(p,SP,0,-10*up+10*st,0);add(p,CH,2*st,-22*up+22*st,0);p[TW]=-20*st*D;} else {arm(p,AR,58+92*up+14*st-26*fo,14+26*up-26*st-14*fo,-6,88+14*up-64*st,8,0,40);add(p,SP,-3*up+5*st,8*up-10*st,0);add(p,CH,-5*up+10*st,22*up-30*st-6*fo,0);p[TW]=(6*up-26*st)*D;} arm(p,AL,38+14*gd,18+10*st,-8,92-20*st,12,4,46); }
   level(p,-3); },
 talk(p,z,t,ph,v){ base(p,z); const a=z.a,k=a.k,b=S(t*1.5+k),g=ss(-.1,.5,S(t*.8+k)),g2=ss(.0,.6,S(t*.63+k*2+1)); p[PX]+=.014*S(t*.5+k); p[LL+2]-=.05; stowOr(p,z); add(p,CH,.8*b,4*S(t*.7+k),0); if(!z.w||p[OC])arm(p,AR,8+22*g+5*S(t*3.1),12+5*g,-10*g,20+62*g+9*S(t*3.7+1),20+30*g,6*S(t*3.3),16+8*S(t*2.7)); arm(p,AL,5+20*g2+5*S(t*2.7),12+4*g2,-10*g2,18+58*g2+9*S(t*3.3),20+26*g2,5*S(t*2.9),18); if(z.w&&!p[OC])carry(p,z,0,b); level(p,-1+2.5*S(t*2.3)*S(t*.9),5*S(t*.6+k)); p[JAW]+=(.02+.05*Math.abs(S(t*7.3))*ss(-.5,.3,S(t*1.1+k))); p[HD+2]+=3*S(t*.9)*D; },
 wave(p,z,t,ph,v){ base(p,z); const w=S(t*7.5),u=ss(0,.3,t); p[PX]+=.012; stow(p,z); add(p,CH,0,-4*u,-3*u); arm(p,AR,2+92*u,9+48*u,0,15+78*u+4*w,18+30*u,6+22*w*u,20-14*u); p[AR+1]+=8*w*u*D; p[CLR]+=8*u*D; legs(p,z,ph,v,0); level(p,1,3); p[JAW]+=.02; },
 cower(p,z,t,ph,v){ base(p,z); const b=S(t*9)*.4+S(t*2.1); stow(p,z); p[PY]-=.40; p[PZ]+=.13; p[PLEAN]+=30*D; add(p,SP,16,0,0); add(p,CH,20+1.2*b,0,1*b); add(p,NK,14,0,0); add(p,HD,10+b,8,0); p[LR+2]+=.13;p[LL+2]-=.10;p[LR+3]-=34*D;p[LR+5]+=34*D;p[LR]-=.01;p[LL]-=.01; arm(p,AR,122+b,2,-34,128,10,10,40); arm(p,AL,118-b,4,-34,132,10,10,40); p[CLR]+=12*D;p[CLL]+=12*D; },
 work(p,z,t,ph,v){ base(p,z); const u=fr(t/.8),H=.525,up=ss(0,.34,u)*(1-ss(.36,H,u)),st=ss(.40,H,u)*(1-ss(.72,1,u)); p[PLEAN]+=12*D;p[PY]-=.05;p[LL+2]-=.14;p[LR+2]+=.10; add(p,SP,6,4*up-4*st,0); add(p,CH,9-4*up+4*st,9*up-8*st,0); const g=z.w&&z.w.gun===2; if(g)stow(p,z); arm(p,AR,46+34*up+6*st,14+6*up,-10,84+22*up-34*st,8,0,46); p[TW]=(4*up-14*st)*D; arm(p,AL,50,2,-14,52,26,14,30); level(p,-24); },
 hit(p,z,t){ base(p,z); const u=cl(t/.55),k=S(Math.min(1,u*3.4)*PI/2)*(1-ss(.35,1,u)),sd=z.a.hs; carry(p,z,0,0); p[PZ]+=.09*k;p[PY]-=.05*k;p[PLEAN]-=5*k*D;p[LR+2]+=.17*ss(.05,.35,u)*(1-ss(.7,1,u)); add(p,SP,2*k,9*sd*k,4*sd*k); add(p,CH,10*k,17*sd*k,6*sd*k); add(p,HD,10*k,12*sd*k,8*sd*k); add(p,AR,18*k,14*k,0,34*k,0,0,14*k); add(p,AL,22*k,16*k,0,40*k,0,0,14*k); level(p,0,0,.4); },
 die(p,z,t){  const u=t,b=z.a.fall<.5; base(p,z); const g=p; if(b){ // forward: knees give way, then the chest hits the ground
     const kn=ss(0,.42,u),fa=ss(.36,.86,u)**1.5,bo=Math.exp(-Math.max(0,u-.86)*9)*S(Math.max(0,u-.86)*22)*.05*(u>.86?1:0); const s=z.a.hs;
     p[PY]=lerp3(p[PY],-.40,-.835,kn,fa)+bo*.4; p[PZ]+=-.02*kn-.16*fa; p[PLEAN]+=(10*kn+66*fa)*D; p[PROLL]+=s*(5*kn+4*fa)*D; p[PYAW]+=s*14*kn*D; for(const o of[LR,LL]){const q=o===LR?1:-1; p[o]+=.03*kn+.05*fa; p[o+2]=mix(p[o+2],.36+.05*q*s,kn); p[o+2]=mix(p[o+2],.91+.02*q*s,fa); p[o+3]=mix(0,-72*D,kn); p[o+3]=mix(p[o+3],-145*D,fa); p[o+1]=mix(0,.045,kn); p[o+5]=mix(0,30*D,kn)*(1-fa); p[o+4]=mix(p[o+4],(14+8*q*s)*D,fa); p[o+6]+=10*D*fa;}
     add(p,SP,14*kn-12*fa,s*8*kn,s*6*kn); add(p,CH,16*kn-14*fa,s*6*kn,s*5*fa); add(p,NK,14*kn-14*fa,s*16*fa,0); add(p,HD,16*kn-16*fa+bo*200,s*34*fa,s*10*fa); p[JAW]+=.15;
     const e=ss(.3,.75,u),A=(o,up,r0,e0)=>arm(p,o,mix(mix(p[o]/D,r0,kn),up?171:-5,fa),12+44*e-(up?18:14)*fa,0,mix(30+e0*kn,up?14:22,fa),20,20-18*fa,30-8*fa); A(AR,s>0,54,30); A(AL,s<0,44,36); p[FLAT]=fa; }
   else { // backwards: a stagger, then flat on the back
     const k=ss(0,.30,u),fa=ss(.22,.80,u)**1.6,bo=Math.exp(-Math.max(0,u-.80)*9)*S(Math.max(0,u-.80)*22)*.05*(u>.8?1:0),s=z.a.hs; p[PY]=lerp3(p[PY],-.12,-.835,k,fa)+bo*.4; p[PZ]+=.10*k+.42*fa; p[PLEAN]=mix(p[PLEAN]-10*k*D,-88*D,fa); p[PYAW]+=s*12*k*D; p[PROLL]+=s*4*fa*D;
     p[LL+2]+=.16*k; p[LL+1]+=.06*S(PI*cl(u/.3)); for(const o of[LR,LL]){const q=o===LR?1:-1,bent=q*s>0?1:0; p[o]+=(.05+.04*bent)*fa; p[o+2]=mix(p[o+2],-.40+.24*bent,fa); p[o+3]=mix(p[o+3],(58-34*bent)*D,fa); p[o+1]+=.02*fa+.12*S(PI*cl((u-.45)/.45)); p[o+4]=mix(p[o+4],30*D,fa); p[o+6]+=(8+28*bent)*D*fa;}
     add(p,SP,-9*k+2*fa,0,s*4*fa); add(p,CH,-8*k-6*fa,s*6*fa,s*4*fa); add(p,NK,12*k-20*fa,0,0); add(p,HD,14*k-16*fa+bo*160,s*36*fa,s*8*fa); p[JAW]+=.32; const w=S(PI*cl(u/.8)); arm(p,AR,(20+58*w)*(1-fa)-(4-3*s)*fa,14+20*w+(34+10*s)*fa,30*fa,(26+12*w)*(1-fa)+(12+34*(s>0))*fa,10,6*(1-fa),34); arm(p,AL,(16+66*w)*(1-fa)-(4+3*s)*fa,14+24*w+(34-10*s)*fa,30*fa,(24+14*w)*(1-fa)+(12+34*(s<0))*fa,10,6*(1-fa),34); p[FLAT]=fa; } },
 ride(p,z,t,ph,v){ base(p,z); const r=z.rb,b=S(t*1.7+z.a.k); stow(p,z); p[RB]=1; const gx=(r[3]+r[6])/2,gy=(r[4]+r[7])/2,gz=(r[5]+r[8])/2,dz=r[2]-gz,dy=gy-r[1]; p[PX]=r[0]; p[PY]=r[1]+.105-J[0][1]; p[PZ]=r[2]-J[0][2]; const pl=Math.atan2(r[10]-r[13],Math.max(.1,r[9]-r[12])); p[PROLL]=-pl*.8; const ln=cl((dz-.40)*62+(.42-dy)*16,4,46); p[PLEAN]+=ln*.45*D-0*D; add(p,SP,ln*.22+3,0,0); add(p,CH,ln*.30+3+.6*b,0,0); p[CLR+1]+=6*D;p[CLL+1]+=6*D; p[LR+6]=p[LL+6]=6*D; p[LR+4]=p[LL+4]=6*D; const sl=(gx-r[0]); add(p,CH,0,sl*60,0); level(p,z.aim/D*.5-3,-z.a.look); p[HD+2]+=pl*.5; },
};
function stowOr(p,z){ if(z.w&&(z.w.gun===2||z.w.bow))stow(p,z); }
function step(p,z,ph,v){ const k=legs(p,z,ph,v,0); if(k>0){const x=ph*2*PI;p[PY]+=(-.012-.009*C(2*x))*k;p[PX]+=.012*S(x)*k;} }
function gait(p,z,ph,v,sp){ const x=ph*2*PI,c=C(x),s=S(x),st=cl(.50-.035*v,.30,.46),e=cl((v-2)/5); legs(p,z,ph,v,1); p[LR]-=.022;p[LL]-=.022; const s2=C(2*x-2*PI*st*2*.5*1.0); p[PY]+=-.050-.030*C(2*(x-PI*st)) +.0*s2; p[PX]+=.010*S(x-.4); p[PLEAN]+=(5+3.5*e+5*sp)*D; p[PYAW]-=9*c*D; p[PROLL]+=2.5*S(x-.4)*D; add(p,SP,2,5*c,-2*s); add(p,CH,3+3*sp,(13+4*sp)*c,-1.5*s); const A=27+13*e+8*sp,E=78+10*sp; arm(p,AR,-6-A*c,10-4*c,-14,E-12*c,16,0,54-20*sp); arm(p,AL,-6+A*c,10+4*c,-14,E+12*c,16,0,54-20*sp); p[CLR+1]+=-5*c*D;p[CLL+1]+=5*c*D; carry(p,z,1,c); level(p,-1-2*sp); }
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
const A1=Math.hypot(EL[0]-SH[0],EL[1]-SH[1],EL[2]-SH[2]),A2=Math.hypot(WR[0]-EL[0],WR[1]-EL[1],WR[2]-EL[2]),GH=[-.026,-.086]; // grip centre in the hand frame
const FA=[0,1].map(()=>({U:M9(),F:M9(),H:M9(),s:new Float64Array(3),e:new Float64Array(3),w:new Float64Array(3)})),Wm=M9(),Wt=M9(),Wp=new Float64Array(3),Ht=M9(),Tw=new Float64Array(3);
const ortho=m=>{ let l=Math.hypot(m[1],m[4],m[7])||1;m[1]/=l;m[4]/=l;m[7]/=l; const k=m[2]*m[1]+m[5]*m[4]+m[8]*m[7];m[2]-=k*m[1];m[5]-=k*m[4];m[8]-=k*m[7];l=Math.hypot(m[2],m[5],m[8])||1;m[2]/=l;m[5]/=l;m[8]/=l; m[0]=m[4]*m[8]-m[7]*m[5];m[3]=m[7]*m[2]-m[1]*m[8];m[6]=m[1]*m[5]-m[4]*m[2]; return m; };
const mixM=(o,a,b,k)=>{for(let i=0;i<9;i++)o[i]=a[i]+(b[i]-a[i])*k;return ortho(o);};
const cols=(o,x0,x1,x2,y0,y1,y2,z0,z1,z2)=>{o[0]=x0;o[3]=x1;o[6]=x2;o[1]=y0;o[4]=y1;o[7]=y2;o[2]=z0;o[5]=z1;o[8]=z2;return o;};
export default async function create(ctx,{max=28}={}){
  const {THREE}=ctx,B=(ctx.base||'')+'tex/game/'; const get=f=>fetch(B+f).then(r=>{if(!r.ok)throw Error(f+' '+r.status);return r;});
  const image=async(f,srgb)=>{ const b=await get(f).then(r=>r.blob()); let bm; const o={premultiplyAlpha:'none',colorSpaceConversion:'none'}; if(ctx.quality<1){const q=await createImageBitmap(b,o);bm=await createImageBitmap(q,{...o,resizeWidth:q.width>>1,resizeHeight:q.height>>1,resizeQuality:'medium'});q.close();}else bm=await createImageBitmap(b,o);
    const t=new THREE.Texture(bm); t.flipY=false;t.premultiplyAlpha=false;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.anisotropy=Math.min(4,ctx.renderer.capabilities.getMaxAnisotropy());t.needsUpdate=true;return t; };
  const gun=async r=>{const b=await r.arrayBuffer(),u=new Uint8Array(b,0,2);return u[0]===31&&u[1]===139?new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():b;};
  const [bin,tA,tN]=await Promise.all([get('p_model.bin').then(gun),image('p_alb.webp',true),image('p_nrm.webp',false)]);
  const hl=new DataView(bin).getUint32(0,true),meta=JSON.parse(new TextDecoder().decode(new Uint8Array(bin,4,hl))),o0=4+hl,mods=meta.m,ix={}; mods.forEach((m,i)=>ix[m.n]=i);
  // ---- expand to one record per triangle corner (2 texels RGBA32UI), so one call can mix all modules
  let corners=0; for(const m of mods)for(const l of m.l){l.first=corners;corners+=l[2]*3;} const VW=2048,VH=Math.ceil(corners*2/VW),vd=new Uint32Array(VW*VH*4);
  for(const m of mods){for(const l of m.l){ const [of,n,nt]=l; let o=o0+of; const cp=(Ty,c,by)=>{const e=c*by;const a=o%by?new Ty(bin.slice(o,o+e)):new Ty(bin,o,c);o+=e;return a;}; const P=cp(Uint16Array,n*5,2),N=cp(Int8Array,n*3,1),BI=cp(Uint8Array,n*4,1),BW=cp(Uint8Array,n*4,1); if((o-o0)%2)o++; const I=cp(Uint16Array,nt*3,2); let w=l.first*8;
      for(let t=0;t<nt;t++)for(let k=0;k<3;k++){const i=I[k*nt+t]; vd[w]=(P[i]|P[n+i]<<16)>>>0;vd[w+1]=(P[2*n+i]|P[3*n+i]<<16)>>>0;vd[w+2]=(P[4*n+i]|(N[i]&255)<<16|(N[n+i]&255)<<24)>>>0;vd[w+3]=N[2*n+i]&255;
        vd[w+4]=(BI[i]|BI[n+i]<<8|BI[2*n+i]<<16|BI[3*n+i]<<24)>>>0;vd[w+5]=(BW[i]|BW[n+i]<<8|BW[2*n+i]<<16|BW[3*n+i]<<24)>>>0;w+=8;} } if(ctx.idle)await ctx.idle(); }
  const vt=new THREE.DataTexture(vd,VW,VH,THREE.RGBAIntegerFormat,THREE.UnsignedIntType); vt.internalFormat='RGBA32UI';vt.minFilter=vt.magFilter=THREE.NearestFilter;vt.generateMipmaps=false;vt.needsUpdate=true;
  const bd=new Float32Array(ROWW*max*4),bt=new THREE.DataTexture(bd,ROWW,max,THREE.RGBAFormat,THREE.FloatType); bt.minFilter=bt.magFilter=THREE.NearestFilter;bt.generateMipmaps=false;bt.needsUpdate=true;
  const pre=s=>mods.map((m,i)=>m.n.startsWith(s)?i:-1).filter(i=>i>=0),arms=['arm','hand','armg','handg'].map(n=>ix[n]),hero=n=>/_ken$|x_pack/.test(n); 
  const SM=[pre('head_'),pre('top_'),pre('bot_'),arms,arms,[ix.boot,ix.sneaker],[ix.boot,ix.sneaker],pre('hair_'),pre('x_'),pre('w_')];
  const uDim={value:1},uG={zV:{value:vt},zB:{value:bt},zA:{value:tA},zN:{value:tN},zDim:uDim};
  // level 3 = the player close up: finest meshes including his own; level 0 leaves those out so other figures stay cheap
  const LODS=[0,1,2,3].map(L=>{const l=L===3?0:L,cap=a=>Math.max(0,...a.filter(i=>i!=null&&(L===0?!hero(mods[i].n):L===3?1:1)).map(i=>mods[i].l[l][2]))*3,sl=new Int32Array(SLOTS+1);SM.forEach((a,i)=>sl[i+1]=sl[i]+cap(a));const mo=new Int32Array(NM*2);mods.forEach((m,i)=>{mo[i*2]=m.l[l].first;mo[i*2+1]=L===0&&hero(m.n)?0:m.l[l][2]*3;});return {L,slot:sl,n:sl[SLOTS],mod:mo};});
  const VMAIN=/* glsl */`
  int zr=int(zRow+.5), zk=0, zi=gl_VertexID; for(int s=0;s<${SLOTS};s++) if(zi>=zSlot[s]) zk=s; int zl=zi-zSlot[zk];
  vec4 m0=texelFetch(zB,ivec2(${MR},zr),0), m1=texelFetch(zB,ivec2(${MR+1},zr),0), m2=texelFetch(zB,ivec2(${MR+6},zr),0); int zm=zk==0?int(m0.x):zk==1?int(m0.y):zk==2?int(m0.z):zk==3?int(m0.w):zk==4?int(m2.z):zk<7?int(m1.x):zk==7?int(m1.y):zk==8?int(m2.x):int(m2.y); bool zmir=zk==4||zk==6;
  vec3 zP=vec3(0.,-9e4,0.), zNn=vec3(0.,1.,0.); zUv=vec2(0.); zTint=vec4(1.); zRest=vec3(0.); zFx=vec4(0.); zR0=vec3(1.,0.,0.);zR1=vec3(0.,1.,0.);zR2=vec3(0.,0.,1.);
  if(zm>=0 && zl<zMod[zm].y){
    if(zmir) zl=(zl/3)*3+2-(zl-(zl/3)*3);
    int c=(zMod[zm].x+zl)*2; ivec2 q=ivec2(c&${2047},c>>11); uvec4 a=texelFetch(zV,q,0), b=texelFetch(zV,q+ivec2(1,0),0);
    vec3 p=vec3(a.x&65535u,a.x>>16,a.y&65535u)/65535.*2.-1.; p.y+=.9; zUv=vec2(a.y>>16,a.z&65535u)/65535.; vec3 n=vec3(ivec3((a.z<<8)|0u,a.z,a.w<<24)>>24)/127.; 
    ivec4 bi=ivec4(b.x&255u,b.x>>8&255u,b.x>>16&255u,b.x>>24); vec4 bw=vec4(b.y&255u,b.y>>8&255u,b.y>>16&255u,b.y>>24)/255.;
    zRest=p; if(zmir){ p.x=-p.x; n.x=-n.x; bi+=ivec4(zk==4?5:4); }
    if(zk==8) p+=n*m2.w;
    if(zk==1||zk==2||zk==8){ float be=exp(-pow((p.y-1.09)/.17,2.)); p+=n*(m1.w*(.35+.9*be*(n.z<0.?1.:.45))); if(zk==2&&p.y>m1.z+.05) p.xz=mix(p.xz,p.xz*vec2(.86,.80),smoothstep(m1.z+.05,m1.z+.11,p.y)); }
    vec4 r0=vec4(0.),r1=vec4(0.),r2=vec4(0.); for(int i=0;i<4;i++){ if(bw[i]<=0.) continue; int x=bi[i]*3; r0+=bw[i]*texelFetch(zB,ivec2(x,zr),0); r1+=bw[i]*texelFetch(zB,ivec2(x+1,zr),0); r2+=bw[i]*texelFetch(zB,ivec2(x+2,zr),0); }
    vec4 ph=vec4(p,1.); zP=vec3(dot(r0,ph),dot(r1,ph),dot(r2,ph)); zNn=normalize(vec3(dot(r0.xyz,n),dot(r1.xyz,n),dot(r2.xyz,n)));
    float mi=zmir?-1.:1.; zR0=r0.xyz*vec3(mi,1.,1.); zR1=r1.xyz*vec3(mi,1.,1.); zR2=r2.xyz*vec3(mi,1.,1.);
    vec4 cs=texelFetch(zB,ivec2(${MR+2},zr),0),ct=texelFetch(zB,ivec2(${MR+3},zr),0),cb=texelFetch(zB,ivec2(${MR+4},zr),0),ch=texelFetch(zB,ivec2(${MR+5},zr),0),cx=texelFetch(zB,ivec2(${MR+7},zr),0);
    zTint=vec4(zk==0||zk==3||zk==4?cs.rgb:zk==1?ct.rgb:zk==2?cb.rgb:zk==7?ch.rgb:zk==8?cx.rgb:vec3(1.),float(zk)); zFx=vec4(cs.w,ct.w,cb.w,ch.w);
  }`;
  const vpars=/* glsl */`uniform highp usampler2D zV; uniform highp sampler2D zB; uniform highp ivec2 zMod[${NM}]; uniform int zSlot[${SLOTS+1}]; in float zRow; out vec2 zUv; out vec4 zTint,zFx; out vec3 zRest,zR0,zR1,zR2;\n`;
  const fpars=/* glsl */`uniform sampler2D zA,zN; uniform float zDim; in vec2 zUv; in vec4 zTint,zFx; in vec3 zRest,zR0,zR1,zR2; float zMask,zEye; bool zSkin;\n`;
  const mats=[],uni=L=>({...uG,zMod:{value:LODS[L].mod},zSlot:{value:LODS[L].slot}});
  function mainMat(L){ const m=new THREE.MeshStandardMaterial({side:THREE.DoubleSide,transparent:true,blending:THREE.NoBlending,forceSinglePass:true,depthWrite:true,roughness:.85,metalness:0,envMapIntensity:.55}); const U=uni(L);
    m.onBeforeCompile=s=>{ Object.assign(s.uniforms,U); s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+vpars).replace('#include <beginnormal_vertex>',VMAIN+'\nvec3 objectNormal=zNn;').replace('#include <begin_vertex>','vec3 transformed=zP;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+fpars).replace('#include <map_fragment>',/* glsl */`
  vec4 zt=texture2D(zA,zUv); if(zt.a<.27) discard; if(zFx.y>0.&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<zFx.y) discard;
  zMask=clamp(zt.a*2.-1.,0.,1.); bool zGun=zTint.a>8.5; zSkin=zTint.a<.5||(zTint.a>2.5&&zTint.a<4.5); vec3 zc=zt.rgb*1.5; if(!zGun) zc*=pow(zTint.rgb,vec3(1.-zMask*zMask));
  { vec3 e=vec3(abs(zRest.x)-.0315,zRest.y-1.664,zRest.z+.0705); zEye=zTint.a<.5?smoothstep(.0165,.0115,length(e))*smoothstep(-.004,-.009,e.z)*smoothstep(.75,.95,zMask):0.; }
  diffuseColor.rgb=zc;`).replace('#include <normal_fragment_begin>',/* glsl */`
  vec3 zn=texture2D(zN,zUv).xyz*2.-1.; zn=normalize(vec3(dot(zR0,zn),dot(zR1,zn),dot(zR2,zn))); vec3 normal=normalize((viewMatrix*vec4(zn,0.)).xyz);
  float faceDirection=gl_FrontFacing?1.:-1.; if(!gl_FrontFacing){ normal=-normal; diffuseColor.rgb*=zTint.a>6.5&&zTint.a<7.5?.6:.32; } vec3 nonPerturbedNormal=normal;`).replace('#include <normal_fragment_maps>','')
      .replace('#include <roughnessmap_fragment>',`float roughnessFactor=zSkin?.62:zTint.a>4.5&&zTint.a<6.5?.72:zTint.a>6.5&&zTint.a<7.5?.68:zGun?mix(.78,.34,zMask):.94; roughnessFactor=mix(roughnessFactor,.16,zEye);`)
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=zGun?zMask*.55:0.;')
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>\n float zf=max(0.,dot(normal,normalize(vViewPosition))); totalEmissiveRadiance+=vec3(.55,.16,.12)*zFx.x*(.35+.65*(1.-zf));`)
      .replace('#include <opaque_fragment>','outgoingLight*=zDim;\n#include <opaque_fragment>'); };
    m.customProgramCacheKey=()=>'people1'; mats.push(m); return m; }
  function depthMat(L){ const m=new THREE.MeshDepthMaterial({side:THREE.DoubleSide,depthPacking:THREE.RGBADepthPacking}); const U=uni(L); m.onBeforeCompile=s=>{Object.assign(s.uniforms,U); s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+vpars).replace('#include <begin_vertex>',VMAIN+'\nvec3 transformed=zP;');}; m.customProgramCacheKey=()=>'peopleDepth1'; mats.push(m); return m; }
  // roads are transparent ribbons (renderOrder -10) with a depth offset: figures draw after them, or the road would cover their soles
  const group=new THREE.Group(); group.name='people'; const geos=[];
  function layer(L,shadow){ const g=new THREE.InstancedBufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(new Uint8Array(LODS[L].n),1)); const rows=new THREE.InstancedBufferAttribute(new Float32Array(max),1); rows.setUsage(THREE.DynamicDrawUsage); g.setAttribute('zRow',rows); g.instanceCount=0; g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e6); geos.push(g);
    const m=new THREE.Mesh(g,shadow?nullMat:mainMat(L)); m.frustumCulled=false; m.visible=false; m.renderOrder=-5; m.castShadow=!!shadow; m.receiveShadow=!shadow; if(shadow)m.customDepthMaterial=depthMat(L); group.add(m); return {g,m,rows,n:0,tri:LODS[L].n/3}; }
  const nullMat=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false}); mats.push(nullMat);
  const main=[layer(0),layer(1),layer(2),layer(3)], shN=layer(1,true), shF=layer(2,true);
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
  const has=n=>ix[n]!=null; let Qd=[[4.5,14,4],[7,22,5],[9,28,7],[13,42,10]],q=Math.max(0,Math.min(3,ctx.quality??1));
  const col=c=>c==null?null:Array.isArray(c)?c:typeof c==='number'?lin('#'+(c&0xffffff).toString(16).padStart(6,'0')):typeof c==='string'?lin(c):[c.r,c.g,c.b];
  const Any=(p,l)=>{const k=l.filter(n=>n===null||has(p+n));return k.length?k:pre(p).filter(i=>!hero(mods[i].n)).slice(0,1).map(i=>mods[i].n.slice(p.length));};
  const soft=c=>{const l=c[0]*.3+c[1]*.59+c[2]*.11;return c.map(v=>(v+(l-v)*.35)*.85);};
  /** role: you, civilian, guard, farmer, rider. tint = faction colour. look overrides: head top bot hair shoe extra (names), skin topColor botColor hairColor extraColor, fem, scale */
  function spawn({seed=1,role='civilian',tint=null,look=null}={}){ if(!free.length)return -1; const row=free.pop(),r=rnd((seed*2654435761)|0),lk=look||{}; for(let i=0;i<3;i++)r(); const ken=role==='you',fem=ken?false:lk.fem??(r()<(role==='guard'?.35:role==='farmer'?.3:.48));
    const head=lk.head||(ken?'ken':pick(Any('head_',fem?['f1','f2']:['m1','m2','m3','m1']),r)),old=head==='m3'||(head==='f2'&&r()<.3); let si=r()*SKIN.length|0; if(head==='f1'&&DARK[si])si=1; 
    let tops=ken?['ken']:role==='farmer'?(fem?[has('top_flannelf')?'flannelf':'flannel']:['flannel','flannel','tee']):role==='rider'?['moto','moto','jacket']:role==='guard'?(fem?['flannelf','sweaterf','jacket']:['tee','flannel','jacket','hoodie']):fem?['sweaterf','flannelf','hoodie','sweaterf','jacket','tee']:['flannel','hoodie','jacket','tee','flannel','jacket'];
    const top=lk.top||pick(Any('top_',tops),r),bot=lk.bot||(ken?'jeans':pick(Any('bot_',role==='guard'?['cargo','cargo','jeans']:role==='rider'?['jeans','cargo']:role==='farmer'?['jeans']:['jeans','jeans','slacks','cargo']),r));
    let hs=ken?['ken']:role==='rider'?['helmet','helmet',fem?'pony':'short']:role==='farmer'?['cap',fem?'pony':'cap','short']:role==='guard'?(fem?['pony','pony','cap','beanie']:['cap','beanie','short','short']):fem?(DARK[si]?['curl','curl','curl','beanie']:['long','pony','long','pony','pony']):DARK[si]?['curl','curl','beanie','cap',null]:['short','short','cap','beanie','short',head==='m3'?null:'short'];
    const hair=lk.hair!==undefined?lk.hair:pick(Any('hair_',hs),r); const ex=lk.extra!==undefined?lk.extra:ken?'pack':role==='guard'?(r()<.68&&top!=='jacket'?'vest':'ban'):role==='farmer'?(r()<.7?'bib':null):null; const extra=ex&&has('x_'+ex)?ex:null;
    const v=ken?1:.86+.22*r(),tc=col(lk.topColor)||pick(TOPC[top]||TOPC.tee,r),bc=col(lk.botColor)||(ken?lin('#46566c'):pick(BOTC[bot]||BOTC.jeans,r)),sk=col(lk.skin)||(ken?SKIN[8]:SKIN[si]); let hc=col(lk.hairColor)||(ken?lin('#644529'):hair==='cap'?pick([[.05,.07,.12],[.20,.16,.10],[.25,.04,.035],[.06,.10,.06]],r):hair==='beanie'?pick([[.10,.11,.13],[.30,.06,.05],[.06,.10,.18],[.30,.24,.13]],r):hair==='helmet'?(col(tint)||pick([[.55,.08,.06],[.08,.22,.45],[.60,.30,.05],[.75,.75,.72]],r)):old?[.36,.35,.33]:DARK[si]?HAIR[7]:pick(HAIR,r)); if((role==='guard')&&(hair==='cap'||hair==='beanie')&&tint!=null)hc=col(tint).map(c=>c*.7);
    const xc=col(lk.extraColor)||(extra==='pack'?lin('#6d6547'):extra==='bib'?lin('#4b648a'):extra==='vest'&&tint==null?lin('#5a5a44'):soft(col(tint)||lin('#a03a30'))); const scale=lk.scale||(ken?1.012:(fem?.925:.99)*(.965+.075*r())),girth=ken?0:head==='m2'?.008+.016*r():-.003+.011*r();
    const a={sl:ken?.15:r()*.7,wide:.004*r(),a0:r(),a1:r(),a2:r(),a3:r(),ao:fem?-2+2*r():2*r()+(girth>.01?4:0),k:ken?0:r()*20,stride:ken?1:.94+.12*r(),fall:r(),hs:r()<.5?-1:1,look:0};
    const z={row,gen:gen++,role,scale,sw:fem?.895:ken?1.0:.97+.05*r(),h:1.78*scale,x:0,y:0,z:0,hd:0,anim:'idle',t:r()*8,ph:r(),v:0,rate:1,bl:1,px:NaN,pz:0,flash:0,fade:-1,a,P:new Float32Array(PN),Q:new Float32Array(PN),hp:new Float32Array(3),wm:new Float32Array(12),hr:new Float32Array(6),rb:new Float32Array(15),sx:0,sz:0,fR:0,fL:0,dist:0,vis:false,solved:false,w:null,pack:extra==='pack',aim:0,mf:1,mr:0,kick:0,ox:0,oy:0,oz:0,skinArm:ken||top==='tee',gr:-1,gl:-1,look:null};
    const short=top==='tee'||top==='ken'; z.aN=short?ix.arm:ix.hand; z.aG=short?ix.armg??ix.arm:ix.handg??ix.hand; const boot=lk.shoe?lk.shoe==='boot':ken||role!=='civilian'||bot==='cargo'||r()<.35;
    put(row,0,ix['head_'+head]??0,ix['top_'+top],ix['bot_'+bot],z.aN); put(row,1,boot?ix.boot:ix.sneaker??ix.boot,hair&&has('hair_'+hair)?ix['hair_'+hair]:-1,mods[ix['top_'+top]].hem,girth); put(row,2,sk[0],sk[1],sk[2],0);put(row,3,tc[0]*v,tc[1]*v,tc[2]*v,0);put(row,4,bc[0]*v,bc[1]*v,bc[2]*v,0);put(row,5,hc[0],hc[1],hc[2],0);put(row,6,extra?ix['x_'+extra]:-1,-1,z.aN,extra==='vest'?.009:extra==='bib'?.003:0);put(row,7,xc[0],xc[1],xc[2],0);
    z.look={head,top,bot,hair,extra,fem}; Z[row]=z; live.push(z); return row+z.gen*4096; }
  const put=(row,i,x,y,zz,w)=>{const o=(row*ROWW+MR+i)*4;bd[o]=x;bd[o+1]=y;bd[o+2]=zz;bd[o+3]=w;};
  const of=id=>{const z=Z[id&4095];return z&&z.gen===Math.floor(id/4096)?z:null;};
  const ONE={shoot:1,melee:1,reload:1,hit:1,die:1,wave:1,bow:1,aim:1,work:1};
  /** opt.aim = pitch in rad (up +); opt.ride = {seat,gripL,gripR,pegL,pegR} world points */
  function set(id,x,y,z_,h,anim='idle',rate=1,opt=null){ const z=of(id); if(!z)return; z.x=x;z.y=y;z.z=z_;z.hd=h;z.rate=rate; z.aimT=opt&&opt.aim||0; if(!F[anim])anim='idle'; const rd=opt&&opt.ride; if(anim==='ride'&&!rd&&!z.hasRide)anim='idle';
    if(rd){ z.hasRide=true; const c=C(h),s=S(h),k=1/z.scale,b=z.rb; let i=0; for(let j=0;j<5;j++){const q=j===0?rd.seat:j===1?rd.gripR:j===2?rd.gripL:j===3?rd.pegR:rd.pegL,dx=q.x-x,dy=q.y-y,dz=q.z-z_; b[i++]=(dx*c+dz*s)*k;b[i++]=dy*k;b[i++]=(-dx*s+dz*c)*k;} } else if(anim!=='ride')z.hasRide=false;
    if(anim!==z.anim&&z.anim!=='die'){ if(!((anim==='aim'||anim==='shoot')&&(z.anim==='aim'||z.anim==='shoot')&&!(z.w&&z.w.bow))||z.anim==='idle'){z.Q.set(z.P);z.bl=0;} else {z.Q.set(z.P);z.bl=.5;} if(anim==='shoot')z.kick=1; if((anim==='aim')&&z.anim==='shoot'&&z.w&&z.w.bow)z.t=9; else if(ONE[anim])z.t=0; z.anim=anim; if(anim==='hit')z.a.hs=-z.a.hs; } }
  function hold(id,w){ const z=of(id); if(!z)return; if(w in ALIAS)w=ALIAS[w]; const d=w?WD[w]:null,n=d&&has('w_'+w)?d:null; if(n===z.w)return; z.w=n; bd[(z.row*ROWW+MR+6)*4+1]=n?ix['w_'+w]:-1; if(z.solved){z.Q.set(z.P);z.bl=Math.min(z.bl,.3);} }
  const kill=z=>{Z[z.row]=null;free.push(z.row);const i=live.indexOf(z);if(i>=0){live[i]=live[live.length-1];live.pop();}};
  // ---- pose vector -> bone matrices
  const wr=(o,b,m,rx,ry,rz,px,py,pz)=>{const i=o+b*12;bd[i]=m[0];bd[i+1]=m[1];bd[i+2]=m[2];bd[i+3]=px-(m[0]*rx+m[1]*ry+m[2]*rz);bd[i+4]=m[3];bd[i+5]=m[4];bd[i+6]=m[5];bd[i+7]=py-(m[3]*rx+m[4]*ry+m[5]*rz);bd[i+8]=m[6];bd[i+9]=m[7];bd[i+10]=m[8];bd[i+11]=pz-(m[6]*rx+m[7]*ry+m[8]*rz);};
  function reach(A,k,wt,px,py,pz){ // two-bone solve of one arm to Tw with hand frame Ht, wt = strength
    const sd=k?-1:1,s=A.s; if(wt<.999){ for(let i=0;i<3;i++)Tw[i]=mix(A.w[i],Tw[i],wt); mixM(Ht,A.H,Ht,wt); px=mix(A.e[0]-(A.s[0]+A.w[0])/2,px*.2,wt);py=mix(A.e[1]-(A.s[1]+A.w[1])/2,py*.2,wt);pz=mix(A.e[2]-(A.s[2]+A.w[2])/2,pz*.2,wt); }
    let dx=Tw[0]-s[0],dy=Tw[1]-s[1],dz=Tw[2]-s[2],d=Math.hypot(dx,dy,dz)||1e-6; const mx=(A1+A2)*.997; let L=d; if(L>mx)L=mx; if(L<.12)L=.12; const ux=dx/d,uy=dy/d,uz=dz/d; const q=px*ux+py*uy+pz*uz; px-=q*ux;py-=q*uy;pz-=q*uz; const pl=Math.hypot(px,py,pz)||1;px/=pl;py/=pl;pz/=pl;
    const ca=cl((A1*A1+L*L-A2*A2)/(2*A1*L),-1,1),sa=Math.sqrt(1-ca*ca); A.e[0]=s[0]+(ux*ca+px*sa)*A1;A.e[1]=s[1]+(uy*ca+py*sa)*A1;A.e[2]=s[2]+(uz*ca+pz*sa)*A1; A.w[0]=s[0]+ux*L;A.w[1]=s[1]+uy*L;A.w[2]=s[2]+uz*L;
    const a0=(A.e[0]-s[0])/A1,a1=(A.e[1]-s[1])/A1,a2=(A.e[2]-s[2])/A1,b0=(A.w[0]-A.e[0])/A2,b1=(A.w[1]-A.e[1])/A2,b2=(A.w[2]-A.e[2])/A2; let z0=px,z1=py,z2=pz; const j=z0*a0+z1*a1+z2*a2;z0-=j*a0;z1-=j*a1;z2-=j*a2; if(sa<.02){z0=px;z1=py;z2=pz;}
    cols(A.U,0,0,0,-a0,-a1,-a2,z0,z1,z2);ortho(A.U); const hx=A.U[0],hy=A.U[3],hz=A.U[6]; // same hinge for the forearm
    cols(A.F,0,0,0,-b0,-b1,-b2,-(b1*hz-b2*hy)*-1,-(b2*hx-b0*hz)*-1,-(b0*hy-b1*hx)*-1); ortho(A.F); if(A.F[0]*hx+A.F[3]*hy+A.F[6]*hz<0){A.F[2]*=-1;A.F[5]*=-1;A.F[8]*=-1;ortho(A.F);} A.H.set(Ht); }
  function solve(z){ const p=z.P,s=z.scale,sw=z.sw,o=z.row*ROWW*4, h=z.hd,w=z.w;
    const fl=p[FLAT]; R0.set(I9); { const c=C(-h),k=S(-h); R0[0]=c;R0[2]=k;R0[6]=-k;R0[8]=c; if(fl>.02&&(z.sx||z.sz)){ const a=Math.atan(z.sx)*fl,b=Math.atan(z.sz)*fl; T.set([C(a),-S(a),0,S(a),C(a),0,0,0,1]); mul(R0,T,R0b.set(R0)||R0b); T.set([1,0,0,0,C(b),S(b),0,-S(b),C(b)]); mul(R0,T,R0b.set(R0)||R0b);} }
    const ox=z.x-O.x,oy=z.y-O.y-(z.fade>0?z.fade*.45:0),oz=z.z-O.z;
    const place=(b,g,rx,ry,rz,px,py,pz)=>{ mul(R1,R0,g); for(let i=0;i<9;i++)R1[i]*=s; const X=px*s,Y=py*s,Zz=pz*s; wr(o,b,R1,rx,ry,rz,ox+R0[0]*X+R0[1]*Y+R0[2]*Zz,oy+R0[3]*X+R0[4]*Y+R0[5]*Zz,oz+R0[6]*X+R0[7]*Y+R0[8]*Zz); JP[b*3]=px;JP[b*3+1]=py;JP[b*3+2]=pz; };
    let ax,ay,az; const jt=(k,r,bx,by,bz)=>{const m=G[k],x=bx-r[0],y=by-r[1],w=bz-r[2];ax=JP[k*3]+m[0]*x+m[1]*y+m[2]*w;ay=JP[k*3+1]+m[3]*x+m[4]*y+m[5]*w;az=JP[k*3+2]+m[6]*x+m[7]*y+m[8]*w;};
    const tri=(g,par,o3)=>{ rY(g,par,-p[o3+1]); rX(g,g,-p[o3]); rZ(g,g,-p[o3+2]); return g; };
    // trunk
    rY(G[0],I9,-p[PYAW]); rX(G[0],G[0],-p[PLEAN]); rZ(G[0],G[0],-p[PROLL]); place(0,G[0],...J[0],p[PX],J[0][1]+p[PY],J[0][2]+p[PZ]);
    tri(G[1],G[0],SP); jt(0,J[0],...J[1]); place(1,G[1],...J[1],ax,ay,az); tri(G[2],G[1],CH); jt(1,J[1],...J[2]); place(2,G[2],...J[2],ax,ay,az);
    tri(G[3],G[2],NK); jt(2,J[2],...J[3]); place(3,G[3],...J[3],ax,ay,az); tri(G[4],G[3],HD); jt(3,J[3],...J[4]); place(4,G[4],...J[4],ax,ay,az); rX(G[5],G[4],-Math.min(.45,p[JAW])); jt(4,J[4],...J[5]); place(5,G[5],...J[5],ax,ay,az);
    // arms, forward pass
    for(let k=0;k<2;k++){ const sd=k?-1:1,b=6+k*5,c=k?AL:AR,q=k?CLL:CLR,A=FA[k]; jt(2,J[2],CLAV[0]*sd,CLAV[1],CLAV[2]); rZ(G[b],G[2],sd*p[q]); rY(G[b],G[b],sd*p[q+1]); place(b,G[b],CLAV[0]*sd,CLAV[1],CLAV[2],ax,ay,az);
      { const m=G[b],x=(SH[0]-CLAV[0])*sd*sw,y=SH[1]-CLAV[1],w=SH[2]-CLAV[2]; A.s[0]=JP[b*3]+m[0]*x+m[1]*y+m[2]*w;A.s[1]=JP[b*3+1]+m[3]*x+m[4]*y+m[5]*w;A.s[2]=JP[b*3+2]+m[6]*x+m[7]*y+m[8]*w; }
      rX(A.U,G[2],p[c]); rZ(A.U,A.U,sd*p[c+1]); rY(A.U,A.U,-sd*p[c+2]); for(let i=0;i<3;i++)A.e[i]=A.s[i]-A.U[i*3+1]*A1; rX(A.F,A.U,p[c+3]); for(let i=0;i<3;i++)A.w[i]=A.e[i]-A.F[i*3+1]*A2; rY(A.H,A.F,sd*p[c+4]*1.2); rZ(A.H,A.H,-sd*p[c+5]); }
    // weapon: in the hand, or posed freely with the hands reaching for it
    if(w){ const gw=p[GW],A=FA[w.bow?1:0],hx=w.bow?-1:1; const H=A.H; cols(Wm,H[0],H[3],H[6],-H[2],-H[5],-H[8],H[1],H[4],H[7]); rX(Wm,Wm,p[TW]); for(let i=0;i<3;i++)Wp[i]=A.w[i]+H[i*3]*GH[0]*hx+H[i*3+1]*GH[1];
      if(gw>.001){ const oc=p[OC]; rY(Wt,I9,-p[WA]); rX(Wt,Wt,p[WP]+z.kk*(w.gun===1?.22:.09)); rZ(Wt,Wt,-p[WO]); if(oc>.001){ mul(R2,G[2],Wt); if(oc>.999)Wt.set(R2); else mixM(Wt,Wt,R2,oc); } const x=p[WX]-J[2][0],y=p[WY]-J[2][1],q=p[WZ]-J[2][2]+z.kk*.035,m=G[2]; 
        for(let i=0;i<3;i++){ let v=JP[6+i]+mix(i===0?x:i===1?y:q,m[i*3]*x+m[i*3+1]*y+m[i*3+2]*q,oc); if(p[BT]>0&&w.butt)v-=p[BT]*(Wt[i*3+1]*w.butt[1]+Wt[i*3+2]*w.butt[2]); Wp[i]=mix(Wp[i],v,gw); } if(gw>.999)Wm.set(Wt); else mixM(Wm,Wm,Wt,gw); }
      const rb=p[RB]; 
      if(p[HR]>.001&&rb<.5){ const gz=w.bow?.110+p[AUX]:0; cols(Ht,Wm[0],Wm[3],Wm[6],Wm[2],Wm[5],Wm[8],-Wm[1],-Wm[4],-Wm[7]); if(w.sp){ /* rear hand of a spear: palm in, thumb to the tip */ } for(let i=0;i<3;i++)Tw[i]=Wp[i]+Wm[i*3+2]*gz-Ht[i*3]*GH[0]-Ht[i*3+1]*GH[1]; if(w.bow)reach(FA[0],0,p[HR],.75,.25,.6); else reach(FA[0],0,p[HR],w.gun===1?.45:.72,-.72,.25); }
      if(p[HL]>.001&&rb<.5&&(w.L||w.two!=null||(w.bow&&gw>.5))){ let lx=0,ly=w.two||0,lz=0; if(w.L){lx=w.L[0];ly=w.L[1];lz=w.L[2]+(w.pump?p[AUX]:0);} if(w.gun===2){ const a=.756,b=.655; cols(Ht,Wm[1],Wm[4],Wm[7],-a*Wm[0]+b*Wm[2],-a*Wm[3]+b*Wm[5],-a*Wm[6]+b*Wm[8],b*Wm[0]+a*Wm[2],b*Wm[3]+a*Wm[5],b*Wm[6]+a*Wm[8]); } else cols(Ht,Wm[0],Wm[3],Wm[6],Wm[2],Wm[5],Wm[8],-Wm[1],-Wm[4],-Wm[7]);
        for(let i=0;i<3;i++)Tw[i]=Wp[i]+Wm[i*3]*lx+Wm[i*3+1]*ly+Wm[i*3+2]*lz+Ht[i*3]*GH[0]-Ht[i*3+1]*GH[1]; reach(FA[1],1,p[HL],-.50,-.80,.10); }
      place(24,Wm,0,.9,0,Wp[0],Wp[1],Wp[2]); const u=p[AUX]; place(25,Wm,0,.9,0,Wp[0]+Wm[2]*u,Wp[1]+Wm[5]*u,Wp[2]+Wm[8]*u); if(w.mz){const m=w.mz,i=o+24*12;for(let j=0;j<3;j++)z.wm[j]=bd[i+j*4]*m[0]+bd[i+j*4+1]*(m[1]+.9)+bd[i+j*4+2]*m[2]+bd[i+j*4+3];z.wm[0]+=O.x;z.wm[1]+=O.y;z.wm[2]+=O.z;z.wm[3]=-bd[i+2]/s;z.wm[4]=-bd[i+6]/s;z.wm[5]=-bd[i+10]/s;if(w.to){z.wm[3]=bd[i+1]/s;z.wm[4]=bd[i+5]/s;z.wm[5]=bd[i+9]/s;}} }
    if(p[RB]>.001){ const r=z.rb; let gx=r[3]-r[6],gy=r[4]-r[7],gz=r[5]-r[8]; const l=Math.hypot(gx,gy,gz)||1;gx/=l;gy/=l;gz/=l; for(let k=0;k<2;k++){ const sd=k?-1:1,q=k?6:3; cols(Ht,0,0,0,0,.50,.86,gx*sd,gy*sd,gz*sd); { const e=Ht[1]*Ht[2]+Ht[4]*Ht[5]+Ht[7]*Ht[8]; Ht[1]-=e*Ht[2];Ht[4]-=e*Ht[5];Ht[7]-=e*Ht[8]; } ortho(Ht); for(let i=0;i<3;i++)Tw[i]=r[q+i]-Ht[i*3]*GH[0]*sd-Ht[i*3+1]*GH[1]; reach(FA[k],k,p[RB],.85*sd,-.42,.30); } }
    // arms, output
    for(let k=0;k<2;k++){ const sd=k?-1:1,b=6+k*5,c=k?AL:AR,A=FA[k],H=A.H,Fm=A.F; mul(G[b+1],A.U,CU[k]); place(b+1,G[b+1],SH[0]*sd,SH[1],SH[2],A.s[0],A.s[1],A.s[2]);
      let tw=Math.atan2(H[2]*Fm[0]+H[5]*Fm[3]+H[8]*Fm[6],H[2]*Fm[2]+H[5]*Fm[5]+H[8]*Fm[8]); rY(R2,Fm,cl(tw,-2.2,2.2)*.5); mul(G[b+2],R2,CF[k]); place(b+2,G[b+2],EL[0]*sd,EL[1],EL[2],A.e[0],A.e[1],A.e[2]); mul(G[b+3],H,CF[k]); place(b+3,G[b+3],WR[0]*sd,WR[1],WR[2],A.w[0],A.w[1],A.w[2]);
      { const m=G[b+3],x=(FG[0]-WR[0])*sd,y=FG[1]-WR[1],w=FG[2]-WR[2]; ax=A.w[0]+m[0]*x+m[1]*y+m[2]*w;ay=A.w[1]+m[3]*x+m[4]*y+m[5]*w;az=A.w[2]+m[6]*x+m[7]*y+m[8]*w; }
      const gp=p[RB]>.5||(w&&(k?p[HL]>.5||(w.bow&&!p[OC]):!p[OC]))||(!w&&z.anim==='melee'); rZ(R2,H,-sd*(gp?0:p[c+6]-.35)); mul(G[b+4],R2,CF[k]); place(b+4,G[b+4],FG[0]*sd,FG[1],FG[2],ax,ay,az);
      const mo=(z.row*ROWW+MR+(k?6:0))*4+(k?2:3); bd[mo]=gp?z.aG:z.aN; const x=(A.w[0]+H[0]*GH[0]*sd+H[1]*GH[1])*s,y=(A.w[1]+H[3]*GH[0]*sd+H[4]*GH[1])*s,q=(A.w[2]+H[6]*GH[0]*sd+H[7]*GH[1])*s,i=k*3; z.hr[i]=z.x+R0[0]*x+R0[1]*y+R0[2]*q;z.hr[i+1]=z.y+R0[3]*x+R0[4]*y+R0[5]*q;z.hr[i+2]=z.z+R0[6]*x+R0[7]*y+R0[8]*q; }
    // legs: planted feet or foot pegs, two-bone IK
    for(let k=0;k<2;k++){ const sd=k?-1:1,b=16+k*4,c=k?LL:LR; jt(0,J[0],HP[0]*sd,HP[1],HP[2]); const hx=ax,hy=ay,hz=az, pt=p[c+3],yw=sd*p[c+4],gy=(k?z.fL:z.fR)/s*(1-fl);
      rY(G[b+2],I9,-yw); rX(G[b+2],G[b+2],pt); const pv=pt<0?BALL:HEEL,m=G[b+2]; let fx=(pv[0]+p[c])*sd,fy=pv[1]+p[c+1]+gy,fz=pv[2]+p[c+2]; const e0=(AN[0]-pv[0])*sd,e1=AN[1]-pv[1],e2=AN[2]-pv[2]; let tx=fx+m[0]*e0+m[1]*e1+m[2]*e2,ty=fy+m[3]*e0+m[4]*e1+m[5]*e2,tz=fz+m[6]*e0+m[7]*e1+m[8]*e2;
      if(p[RB]>.001){const r=z.rb,q=k?12:9,e=p[RB];tx=mix(tx,r[q],e);ty=mix(ty,r[q+1]+.078,e);tz=mix(tz,r[q+2]+.055,e);}
      let dx=tx-hx,dy=ty-hy,dz=tz-hz,d=Math.hypot(dx,dy,dz),mx=(L1+L2)*.9985; if(d>mx){const f=mx/d;dx*=f;dy*=f;dz*=f;d=mx;tx=hx+dx;ty=hy+dy;tz=hz+dz;} const ux=dx/d,uy=dy/d,uz=dz/d; const ko=yw*.75+sd*p[c+6],g0=G[0],qx=S(ko),qz=-C(ko); let wx=g0[0]*qx+g0[2]*qz,wy=g0[3]*qx+g0[5]*qz,wz=g0[6]*qx+g0[8]*qz; const dt=wx*ux+wy*uy+wz*uz; wx-=ux*dt;wy-=uy*dt;wz-=uz*dt; const wl=Math.hypot(wx,wy,wz)||1;wx/=wl;wy/=wl;wz/=wl;
      const ca=cl((L1*L1+d*d-L2*L2)/(2*L1*d),-1,1),sa=Math.sqrt(1-ca*ca); const ex=ux*ca+wx*sa,ey=uy*ca+wy*sa,ez=uz*ca+wz*sa; const kx=hx+ex*L1,ky=hy+ey*L1,kz=hz+ez*L1; const hhx=uy*wz-uz*wy,hhy=uz*wx-ux*wz,hhz=ux*wy-uy*wx;
      const frame=(g,R,vx,vy,vz)=>{const cx=hhy*vz-hhz*vy,cy=hhz*vx-hhx*vz,cz=hhx*vy-hhy*vx; g[0]=hhx*R[0]+vx*R[3]+cx*R[6];g[1]=hhx*R[1]+vx*R[4]+cx*R[7];g[2]=hhx*R[2]+vx*R[5]+cx*R[8];g[3]=hhy*R[0]+vy*R[3]+cy*R[6];g[4]=hhy*R[1]+vy*R[4]+cy*R[7];g[5]=hhy*R[2]+vy*R[5]+cy*R[8];g[6]=hhz*R[0]+vz*R[3]+cz*R[6];g[7]=hhz*R[1]+vz*R[4]+cz*R[7];g[8]=hhz*R[2]+vz*R[5]+cz*R[8];};
      frame(G[b],LT[k],ex,ey,ez); place(b,G[b],HP[0]*sd,HP[1],HP[2],hx,hy,hz); frame(G[b+1],LS[k],(tx-kx)/L2,(ty-ky)/L2,(tz-kz)/L2); place(b+1,G[b+1],KN[0]*sd,KN[1],KN[2],kx,ky,kz); place(b+2,G[b+2],AN[0]*sd,AN[1],AN[2],tx,ty,tz);
      { const x=(BALL[0]-AN[0])*sd,y=BALL[1]-AN[1],w=BALL[2]-AN[2]; ax=tx+m[0]*x+m[1]*y+m[2]*w;ay=ty+m[3]*x+m[4]*y+m[5]*w;az=tz+m[6]*x+m[7]*y+m[8]*w; } rX(G[b+3],G[b+2],p[c+5]); place(b+3,G[b+3],BALL[0]*sd,BALL[1],BALL[2],ax,ay,az); }
    { const i=o+4*12,x=0,y=1.665,w=-.01; z.hp[0]=bd[i]*x+bd[i+1]*y+bd[i+2]*w+bd[i+3]+O.x;z.hp[1]=bd[i+4]*x+bd[i+5]*y+bd[i+6]*w+bd[i+7]+O.y;z.hp[2]=bd[i+8]*x+bd[i+9]*y+bd[i+10]*w+bd[i+11]+O.z; } }
  const R0b=M9(),fr6=new THREE.Frustum(),pmv=new THREE.Matrix4(),sph=new THREE.Sphere(new THREE.Vector3(),1.25); const ord=[]; let poseMs=0; const byDist=(a,b)=>a.dist-b.dist;
  function update(dt,camPos){ const t0=performance.now(); const c=ctx.camera; cam.x=camPos?camPos.x:c.position.x;cam.y=camPos?camPos.y:c.position.y;cam.z=camPos?camPos.z:c.position.z; O.x=Math.round(cam.x/16)*16;O.y=Math.round(cam.y/16)*16;O.z=Math.round(cam.z/16)*16; group.position.set(O.x,O.y,O.z); group.updateMatrixWorld(true);
    c.updateMatrixWorld(); pmv.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse); fr6.setFromProjectionMatrix(pmv,c.coordinateSystem,c.reversedDepth); for(const l of main)l.n=0; shN.n=shF.n=0; let nb=0; ord.length=0; const dk=Qd[q],zoom=Math.tan(c.fov*PI/360)/.6,shR=[0,24,34,48][q],k15=dt>0?dt/.18:0;
    for(let i=live.length-1;i>=0;i--){ const z=live[i]; if(z.fade>=0){z.fade+=dt/2;if(z.fade>=1){kill(z);continue;}}
      // stride and direction follow the ground really covered
      const fx=S(z.hd),fz=-C(z.hd),loco=z.anim==='walk'||z.anim==='run'||z.anim==='sprint'||z.anim==='crouch'; let v=loco?z.rate:0,mf=1,mr=0; if(z.px===z.px&&dt>0){ const mx=z.x-z.px,mz=z.z-z.pz,m=Math.hypot(mx,mz)/dt; if(m>.12&&m<12){v=m;mf=(mx*fx+mz*fz)/dt/m;mr=(mx*C(z.hd)+mz*S(z.hd))/dt/m;} } z.px=z.x;z.pz=z.z; const e=Math.min(1,dt*8); z.v+=(v-z.v)*(z.solved?e:1); z.mf+=(mf-z.mf)*e;z.mr+=(mr-z.mr)*e; z.aim+=(z.aimT-z.aim)*Math.min(1,dt*18+(z.solved?0:1)); 
      const run=z.anim==='run'||z.anim==='sprint',sv=z.v/z.scale; z.ph=fr(z.ph+z.v*dt/((run?strideRun(Math.max(sv,2.2)):strideWalk(sv)*z.a.stride)*z.scale)+1); z.t+=dt*(loco||z.anim==='die'||z.anim==='ride'?1:Math.max(0,z.rate)); if(z.bl<1)z.bl=Math.min(1,z.bl+k15); if(z.flash>0)z.flash=Math.max(0,z.flash-dt*7); if(z.kick>0){z.kick=Math.max(0,z.kick-dt*4.5);} z.kk=z.kick*z.kick*(z.w&&z.w.bow?0:1);
      z.dist=Math.hypot(z.x-cam.x,z.y+1-cam.y,z.z-cam.z); sph.center.set(z.x,z.y+.9,z.z); z.vis=z.dist<260&&fr6.intersectsSphere(sph); if(z.vis||z.dist<shR||z.role==='you'){ord.push(z);} else {z.hp[0]=z.x;z.hp[1]=z.y+1.62*z.scale;z.hp[2]=z.z;z.hr[0]=z.x;z.hr[1]=z.y+1.1;z.hr[2]=z.z;if(z.bl<1&&z.anim!=='die')z.bl=1;} }
    ord.sort(byDist); let n0=0; const f=(++tick)&1;
    for(let i=0;i<ord.length;i++){ const z=ord[i]; const far=z.dist>34&&((i+f)&1)&&z.solved&&z.bl>=1&&z.anim!=='ride'; 
      if(!far){ if(z.dist<30&&ctx.height&&z.anim!=='ride')ground(z); else {z.fR*=.8;z.fL*=.8;} F[z.anim](z.P,z,z.t,z.ph,z.v/z.scale); if(z.bl<1){const k=z.bl*z.bl*(3-2*z.bl),P=z.P,Q=z.Q;for(let j=0;j<PN;j++)P[j]=Q[j]+(P[j]-Q[j])*k;} solve(z); z.solved=true; z.ox=O.x;z.oy=O.y;z.oz=O.z; }
      else if(z.ox!==O.x||z.oy!==O.y||z.oz!==O.z){solve(z);z.ox=O.x;z.oy=O.y;z.oz=O.z;}
      const o=(z.row*ROWW+MR+2)*4; bd[o+3]=z.flash; bd[o+7]=z.fade>0?ss(.25,1,z.fade):0;
      if(z.vis){ const dz=z.dist*zoom,ken=z.role==='you',L=ken&&dz<Math.max(8,dk[0]*1.4)?3:!ken&&dz<dk[0]&&n0<dk[2]?(n0++,0):dz<dk[1]?1:2,l=main[L]; l.rows.array[l.n++]=z.row; if(z.dist<45&&z.anim!=='ride'){ const lie=z.P[FLAT],k4=nb*4,g=.46*(1-ss(30,45,z.dist))*(1-Math.max(0,z.fade)); ba.array[k4]=z.x-O.x;ba.array[k4+1]=z.y-O.y;ba.array[k4+2]=z.z-O.z;ba.array[k4+3]=g*(1+.5*lie); const w=.42*z.scale; bb.array[k4]=w+.02*lie;bb.array[k4+1]=w+.55*lie;bb.array[k4+2]=z.hd;bb.array[k4+3]=Math.round(cl(z.sx,-.8,.8)*1000)+cl(z.sz/4+.5,.05,.95); nb++; } }
      if(z.dist<shR){ shN.rows.array[shN.n++]=z.row; shF.rows.array[shF.n++]=z.row; } }
    for(const l of main){l.g.instanceCount=l.n;l.m.visible=l.n>0;if(l.n)l.rows.needsUpdate=true;} for(const l of[shN,shF]){l.m.visible=l.n>0;if(l.n)l.rows.needsUpdate=true;} bg.instanceCount=nb;blob.visible=nb>0;ba.needsUpdate=bb.needsUpdate=nb>0; if(ord.length)bt.needsUpdate=true;
    // droplets
    if(pLive>0){ const P=pg.attributes.position.array,Sz=pg.attributes.aS.array; pLive=0; for(let i=0;i<NP;i++){ if(Sz[i]<=0)continue; pv[i*4+3]-=dt; const mist=Sz[i]>=.03; if(pv[i*4+3]<=0){Sz[i]=0;continue;} pLive++; if(mist){pv[i*4]*=1-3*dt;pv[i*4+1]*=1-3*dt;pv[i*4+2]*=1-3*dt;Sz[i]+=dt*.35;}else pv[i*4+1]-=9.8*dt; P[i*3]+=pv[i*4]*dt;P[i*3+1]+=pv[i*4+1]*dt;P[i*3+2]+=pv[i*4+2]*dt; }
      pg.attributes.position.needsUpdate=pg.attributes.aS.needsUpdate=true; const sk=ctx.u?.uSkyCol?.value,su=ctx.u?.uSunCol?.value; if(sk)pm.uniforms.uC.value.setRGB((sk.r+su.r*.4)*.045,(sk.g+su.g*.4)*.006,(sk.b+su.b*.4)*.005,THREE.LinearSRGBColorSpace); pm.uniforms.uPx.value=ctx.renderer.domElement.height/(2*Math.tan(c.fov*PI/360)); pts.position.set(pO.x-O.x,pO.y-O.y,pO.z-O.z); }
    pts.visible=pLive>0; poseMs+=(performance.now()-t0-poseMs)*.1; }
  let tick=0; const pO={x:0,y:0,z:0};
  // slope under a body and height under each foot; ignored where the body stands on a floor, not the terrain
  function ground(z){ const h0=ctx.height(z.x,z.z); if(h0==null||Math.abs(h0-z.y)>.28){z.fR=z.fL=z.sx=z.sz=0;return;} const e=.45; if(z.P[FLAT]>.02||!z.solved||z.anim==='die'||(tick+z.row)%6===0){const a=ctx.height(z.x+e,z.z),b=ctx.height(z.x-e,z.z),c=ctx.height(z.x,z.z+e),d=ctx.height(z.x,z.z-e);z.sx=(a-b)/(2*e);z.sz=(c-d)/(2*e);}
    const s=z.scale,ch=C(z.hd),sh=S(z.hd); for(let k=0;k<2;k++){const c=k?LL:LR,x=(AN[0]+z.P[c])*(k?-s:s),w=z.P[c+2]*s; const y=cl(z.sx*(x*ch-w*sh)+z.sz*(x*sh+w*ch)+h0-z.y,-.22,.22); if(k)z.fL=y;else z.fR=y;} }
  function blood(x,y,z,dx=0,dz=0){ if(pLive===0){pO.x=Math.round(x);pO.y=Math.round(y);pO.z=Math.round(z);} const P=pg.attributes.position.array,Sz=pg.attributes.aS.array; for(let i=0;i<20;i++){const k=pi=(pi+1)%NP,m=i<5,r=Math.random; P[k*3]=x-pO.x+(r()-.5)*.05;P[k*3+1]=y-pO.y+(r()-.5)*.05;P[k*3+2]=z-pO.z+(r()-.5)*.05; const s=m?.7:1.2+2*r(); pv[k*4]=dx*s+(r()-.5)*1.5;pv[k*4+1]=(m?.2:.6)+r()*1.3;pv[k*4+2]=dz*s+(r()-.5)*1.5;pv[k*4+3]=m?.18+r()*.14:.35+r()*.35;Sz[k]=m?.07+r()*.07:.007+r()*.012;} pLive=1;pts.visible=true; }
  const xyz=(out,a,i)=>{out.x=a[i];out.y=a[i+1];out.z=a[i+2];return out;};
  return {group,spawn,set,hold,blood,looks:id=>of(id)?.look,update,
    /** recoil without changing the anim (rapid fire while 'aim' is set) */ kick(id){const z=of(id);if(z)z.kick=1;},
    hitFlash(id){const z=of(id);if(z){z.flash=1;if(z.anim==='hit'&&z.t>.1){z.t=0;z.Q.set(z.P);z.bl=0;z.a.hs=-z.a.hs;}}},
    headPos(id,out={}){const z=of(id);if(!z)return null;if(!z.solved){out.x=z.x;out.y=z.y+1.66*z.scale;out.z=z.z;return out;}return xyz(out,z.hp,0);},
    handPos(id,out={},left=false){const z=of(id);if(!z)return null;if(!z.solved){out.x=z.x;out.y=z.y+1;out.z=z.z;return out;}return xyz(out,z.hr,left?3:0);},
    /** end of the barrel (or lamp) and the way it points */ muzzle(id,out={},dir){const z=of(id);if(!z||!z.w||!z.w.mz||!z.solved)return null;if(dir)xyz(dir,z.wm,3);return xyz(out,z.wm,0);},
    info(id){const z=of(id);return z?{height:z.h,radius:.26*z.scale,role:z.role,fem:z.look.fem}:null;},
    remove(id){const z=of(id);if(z)kill(z);}, fade(id){const z=of(id);if(z&&z.fade<0)z.fade=0;}, setDim(k){uDim.value=k;},
    setQuality(v){q=Math.max(0,Math.min(3,v|0));}, stats:()=>({live:live.length,lod:main.map(l=>l.n),shadow:shN.n,tris:main.reduce((a,l)=>a+l.n*l.tri,0)+(blob.visible?bg.instanceCount*2:0),shadowTris:shN.n*(shN.tri+shF.tri),calls:main.filter(l=>l.n).length+(blob.visible?1:0)+(pts.visible?1:0),shadowCalls:shN.n?2:0,ms:+poseMs.toFixed(2),triPer:LODS.map(l=>l.n/3)}),
    debug:{Z,F,mods,LODS,of}, dispose(){group.parent?.remove(group);geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());[vt,bt,tA,tN].forEach(t=>t.dispose());tA.image.close?.();tN.image.close?.();live.length=0;Z.fill(null);}};
}
