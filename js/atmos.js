// Physically based clear-sky model (Hillaire 2020 style: single scattering + isotropic multi-scattering estimate), evaluated in JS into a small table.
const Rg=6360,Rt=6460,bR=[5.802e-3,13.558e-3,33.1e-3],HR=8,HM=1.2,bO=[.65e-3,1.881e-3,.085e-3]; // per km
const TW=64,TH=24;
export class Atmos{
  constructor(){this.T=new Float32Array(TW*TH*3);this.M=new Float32Array(24*6*3);this.haze=-1;this.o=[0,0,0];}
  setHaze(m,alb){ if(m===this.haze&&alb===this.alb)return; this.haze=m;this.alb=alb;this.mS=3.996e-3*m;this.mE=4.4e-3*m;
    for(let y=0;y<TH;y++) for(let x=0;x<TW;x++){const h=(y/(TH-1))**2*99.9+.002,mu=this._mu(x/(TW-1)); this._T(h,mu,(y*TW+x)*3);}
    for(let y=0;y<6;y++) for(let x=0;x<24;x++) this._M(.05+(y/5)**2*60,-.25+1.25*x/23,(y*24+x)*3); }
  _mu(u){const s=u*2-1;return Math.sign(s)*s*s*.999;} _u(mu){return .5+.5*Math.sign(mu)*Math.sqrt(Math.abs(mu));}
  _T(h,mu,o){ const r=Rg+h,b=r*mu,dg=b*b-(r*r-Rg*Rg); if(mu<0&&dg>0){this.T[o]=this.T[o+1]=this.T[o+2]=0;return;}
    const L=-b+Math.sqrt(b*b-r*r+Rt*Rt); let a=0,m=0,z=0; const n=40; for(let i=0;i<n;i++){const t0=(i/n)**2*L,t1=((i+1)/n)**2*L,t=(t0+t1)/2,H=Math.sqrt(r*r+t*t+2*r*mu*t)-Rg,d=t1-t0; a+=Math.exp(-H/HR)*d;m+=Math.exp(-H/HM)*d;z+=Math.max(0,1-Math.abs(H-25)/15)*d;}
    for(let c=0;c<3;c++) this.T[o+c]=Math.exp(-(a*bR[c]+m*this.mE+z*bO[c])); }
  trans(h,mu,out){ const x=this._u(mu)*(TW-1),y=Math.sqrt(Math.min(1,Math.max(0,h)/100))*(TH-1),x0=Math.min(TW-2,x|0),y0=Math.min(TH-2,y|0),fx=x-x0,fy=y-y0,T=this.T,k=(y0*TW+x0)*3,q=k+TW*3;
    for(let c=0;c<3;c++) out[c]=(T[k+c]*(1-fx)+T[k+3+c]*fx)*(1-fy)+(T[q+c]*(1-fx)+T[q+3+c]*fx)*fy; return out;}
  _M(h,mus,o){ // isotropic second order with geometric series
    const L=[0,0,0],F=[0,0,0],t=[0,0,0],n=48,ss=Math.sqrt(1-mus*mus),r=Rg+h;
    for(let i=0;i<n;i++){const mu=1-2*(i+.5)/n,ph=i*2.39996,s=Math.sqrt(1-mu*mu),cs=mu*mus+s*ss*Math.cos(ph); const b=r*mu,dg=b*b-(r*r-Rg*Rg),hit=mu<0&&dg>0; const D=hit?-b-Math.sqrt(dg):-b+Math.sqrt(b*b-r*r+Rt*Rt);
      const tr=[1,1,1],N=14; for(let j=0;j<N;j++){const t0=(j/N)**2*D,t1=((j+1)/N)**2*D,d=t1-t0,tt=(t0+t1)/2,rr=Math.sqrt(r*r+tt*tt+2*r*mu*tt),H=Math.max(0,rr-Rg),ms=(r*mus+tt*cs)/rr; const dR=Math.exp(-H/HR),dM=Math.exp(-H/HM),dO=Math.max(0,1-Math.abs(H-25)/15); this.trans(H,ms,t);
        for(let c=0;c<3;c++){const sc=dR*bR[c]+dM*this.mS,ex=dR*bR[c]+dM*this.mE+dO*bO[c],e=Math.exp(-ex*d),g=tr[c]*(1-e)/Math.max(ex,1e-9); L[c]+=g*sc*t[c]/(4*Math.PI);F[c]+=g*sc; tr[c]*=e;}}
      if(hit){this.trans(0,(r*mus+D*cs)/Rg,t);for(let c=0;c<3;c++)L[c]+=tr[c]*t[c]*Math.max(0,(r*mus+D*cs)/Rg)*this.alb/Math.PI;}}
    for(let c=0;c<3;c++) this.M[o+c]=L[c]/n/(1-Math.min(.95,F[c]/n)); }
  ms(h,mus,out){const x=Math.min(1,Math.max(0,(mus+.25)/1.25))*23,y=Math.sqrt(Math.min(1,Math.max(0,h-.05)/60))*5,x0=Math.min(22,x|0),y0=Math.min(4,y|0),fx=x-x0,fy=y-y0,T=this.M,k=(y0*24+x0)*3,q=k+72;
    for(let c=0;c<3;c++) out[c]=(T[k+c]*(1-fx)+T[k+3+c]*fx)*(1-fy)+(T[q+c]*(1-fx)+T[q+3+c]*fx)*fy; return out;}
  /** radiance towards elevation sin=mu, cos angle to sun computed from az; sun elevation sin=mus; for unit solar irradiance */
  radiance(mu,az,mus,out){ const h=.2,r=Rg+h,s=Math.sqrt(1-mu*mu),ss=Math.sqrt(1-mus*mus),cs=mu*mus+s*ss*Math.cos(az),D=-r*mu+Math.sqrt(r*r*mu*mu-r*r+Rt*Rt),N=22;
    const pR=3/(16*Math.PI)*(1+cs*cs),g=.78,pM=3/(8*Math.PI)*((1-g*g)*(1+cs*cs))/((2+g*g)*Math.pow(1+g*g-2*g*cs,1.5)); let a=1,b=1,e=1; const t=this._t||(this._t=[0,0,0]),m=this._m||(this._m=[0,0,0]); out[0]=out[1]=out[2]=0; const tr=[1,1,1];
    for(let j=0;j<N;j++){const t0=(j/N)**2*D,t1=((j+1)/N)**2*D,d=t1-t0,tt=(t0+t1)/2,rr=Math.sqrt(r*r+tt*tt+2*r*mu*tt),H=Math.max(0,rr-Rg),ms=(r*mus+tt*cs)/rr,dR=Math.exp(-H/HR),dM=Math.exp(-H/HM),dO=Math.max(0,1-Math.abs(H-25)/15); this.trans(H,ms,t);this.ms(H,ms,m);
      for(let c=0;c<3;c++){const sR=dR*bR[c],sM=dM*this.mS,ex=sR+dM*this.mE+dO*bO[c],q=Math.exp(-ex*d); out[c]+=tr[c]*(1-q)/Math.max(ex,1e-9)*((sR*pR+sM*pM)*t[c]+(sR+sM)*m[c]); tr[c]*=q;}}
    return out;}
}
/** solar direction for Coventry CT. day = day of year, h = clock hours, dst */
export function sunDir(day,h,dst,out){ const lat=41.78*Math.PI/180,B=2*Math.PI*(day-81)/364,eq=9.87*Math.sin(2*B)-7.53*Math.cos(B)-1.5*Math.sin(B); // minutes
  const dec=23.44*Math.PI/180*Math.sin(2*Math.PI*(284+day)/365),sol=h-(dst?1:0)+(eq+4*(75-72.34))/60,H=(sol-12)*Math.PI/12;
  const e=Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.cos(H),x=-Math.cos(dec)*Math.sin(H),n=Math.cos(lat)*Math.sin(dec)-Math.sin(lat)*Math.cos(dec)*Math.cos(H);
  out.x=x;out.y=e;out.z=-n;return out;}
