// Araç fiziği: dört ayrı lastik, süspansiyon, yük aktarımı, yere basma, lastik ısısı ve aşınması.
// three.js'e bağlı değil; oyuncu ve botlar aynı adımı kullanır.
// Araç ekseni: +z ileri, +x sol, yaw arttıkça sola döner. Birimler SI.
import {HW} from './track.js';
import {lastikTut} from './hava.js';

export const P={M:860,IZ:1320,IP:980,IR:210,G:9.81,H:.29,RW:.36,
  X:[.82,-.82,.79,-.79],Z:[1.72,1.72,-1.75,-1.75],
  K:[185e3,185e3,172e3,172e3],C:[7400,7400,7200,7200],ARB:[90e3,42e3],
  DF:2.42,FAERO:.492,DRAG:1.10,PW:808e3,ERS:250e3,FMAX:13.6e3,
  MU:1.74,MUR:1.045,AP:[.108,.108,.100,.100],KP:.095,IW:[1.3,1.3,4.2,4.2],
  BRK:15.6e3,BIAS:.575,DMAX:.42};
const MB=1.732,MC=1.5,clamp=(x,a,b)=>x<a?a:x>b?b:x,wrap=a=>{a=(a+Math.PI)%(2*Math.PI);return a<0?a+Math.PI:a-Math.PI;};
export const mf=r=>Math.sin(MC*Math.atan(MB*r));
export const mfInv=f=>Math.tan(Math.asin(Math.min(.998,Math.max(0,f)))/MC)/MB; // istenen kuvvet oranı -> kayma oranı
export const YUZEY=['yol','kerb','boya','çim','çakıl'];
const MUS=[1,.95,.96,.50,.44],MUW=[.73,.50,.55,.30,.36],ROLL=[0,0,0,.26,.85];

export function newState(){return{x:0,z:0,y:0,yaw:0,vx:0,vz:0,wr:0,v:0,vf:0,vl:0,idx:0,s:0,d:0,prog:0,slip:0,acc:0,lat:0,sl:0,
  hv:0,hvv:0,pt:0,ptv:0,rl:0,rlv:0,st:0,steer:0,ers:1,boost:false,las:0,surf:'yol',bottom:0,tow:0,dirty:0,cut:0,
  w:[0,1,2,3].map(()=>({om:0,sx:0,sy:0,rho:0,N:2100,T:78,wear:0,srf:0,on:true,rot:0,lock:0,sv:0})),
  dmg:{fwL:0,fwR:0,rw:0,floor:0,pod:0,eng:0}};}

export function yuzey(T,i,d){const L=d>0,a=Math.abs(d);if(a<HW-.1||L&&T.PIT[i])return 0;const k=(L?T.KL:T.KR)[i];if(k&&a<HW+1.45)return 1;if(a<HW+.15)return 0;
  if((L?T.PL:T.PR)[i]&&a<HW+4.05)return 2;return(L?T.GL:T.GR)[i]>.6&&a>HW+2.2?4:3;}
function yukseklik(srf,d,s){if(srf===1){const q=Math.abs(d)-HW;return(.006+.066*clamp((q+.12)/.8,0,1))+Math.sin(s*5.2)*.007;}if(srf===3)return Math.sin(s*1.9+d)*.011+Math.sin(s*3.3+d*2.1)*.008;if(srf===4)return-.03+Math.sin(s*2.7+d*3)*.014;return 0;}

/* lastiğin o anki tutunması: ısı penceresi ve aşınma */
export function tutunma(w){const t=w.T-88,h=1-(t<0?.000052:.000040)*t*t;return clamp(h,.80,1)*(1-.075*w.wear-(w.wear>.75?(w.wear-.75)*.5:0));}

const tp={},FX=[0,0,0,0],FY=[0,0,0,0],RH=[0,0,0,0];
// ctl:{st,th,br,hb,ers} , a (destek):{tc,abs,esc,cs} , E:{wet}
export function step(c,ctl,a,dt,T,E){
  T.project(c.x,c.z,c.idx,tp);{let ds=tp.s-c.s;if(ds>T.L/2)ds-=T.L;if(ds<-T.L/2)ds+=T.L;c.prog+=ds;}
  c.idx=tp.i;c.s=tp.s;c.d=tp.d;const i0=tp.i;
  const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),lx=fz,lz=-fx;
  const vf=c.vx*fx+c.vz*fz,vl=c.vx*lx+c.vz*lz,v=Math.hypot(vf,vl),av=Math.abs(vf);
  const ta=Math.atan2(tp.tx,tp.tz),ry=wrap(c.yaw-ta),cr=Math.cos(ry),sr=Math.sin(ry),D=c.dmg,wet=E.wet,tut=lastikTut(c.las,wet),oran=tut/(1-.27*wet),las=c.las;
  c.slip=v>2?Math.atan2(vl,av):0;
  /* hava */
  const v2=v*v,cb=Math.max(.3,Math.cos(c.slip)),df=P.DF*v2*cb*cb*(1-.22*D.floor);
  const dfF=df*P.FAERO*(1-.40*(D.fwL+D.fwR))*(1-.14*c.dirty),dfR=df*(1-P.FAERO)*(1-.62*D.rw)*(1-.05*c.dirty);
  const drag=P.DRAG*(1-.27*c.tow)*(1-.16*D.rw+.10*D.floor+.05*(D.fwL+D.fwR)+.06*D.pod);
  /* süspansiyon yükleri */
  const ge=P.G+clamp(T.VC[i0]*v2*cr*cr,-7,9);let sN=0,mP=0,mR=0,off=0;
  for(let i=0;i<4;i++){const w=c.w[i],oz=P.Z[i],ox=P.X[i],along=oz*cr-ox*sr,dd=c.d+ox*cr+oz*sr-.5*tp.k*along*along;w.d=dd;w.srf=yuzey(T,i0,dd);
    if(w.srf>2)off++;const h=w.on?yukseklik(w.srf,dd,c.prog+along):-.17;const rv=clamp((h-(w.h??h))/dt,-2.5,2.5);w.h=h;RH[i]=h;w.rv=rv;}
  for(let i=0;i<4;i++){const w=c.w[i],o=i^1,y=c.hv-c.pt*P.Z[i]+c.rl*P.X[i],yo=c.hv-c.pt*P.Z[o]+c.rl*P.X[o],yv=c.hvv-c.ptv*P.Z[i]+c.rlv*P.X[i];
    const cp=RH[i]-y,co=RH[o]-yo;let N=P.M*P.G/4+P.K[i]*cp+P.C[i]*(w.rv*.5-yv)+(w.on&&c.w[o].on?P.ARB[i>>1]*(cp-co):0);
    if(cp>.045)N+=4e5*(cp-.045);w.N=N=clamp(N,0,24e3);sN+=N;mP-=N*P.Z[i];mR+=N*P.X[i];}
  /* direksiyon: ön tekerin gideceği yöne göre kayma açısı iste */
  const bf=v>1?Math.atan2(vl+c.wr*P.Z[0],Math.max(av,1.5)):0;c.st=ctl.st;
  const kin=P.DMAX*Math.min(1,9/Math.max(v,.1)),low=clamp((v-3)/6,0,1);
  let dl=vf<-.5?ctl.st*P.DMAX*.8:(1-low)*ctl.st*P.DMAX+low*(bf*a.cs+ctl.st*(P.AP[0]*1.06+(1-a.cs)*Math.min(kin,3.47*24/Math.max(v2,30))));
  dl=clamp(dl,-P.DMAX,P.DMAX);const cd=Math.cos(dl),sd=Math.sin(dl);
  /* güç */
  const omR=(c.w[2].om+c.w[3].om)/2,vw=Math.max(Math.abs(omR)*P.RW,1);const rev=vf<1.2&&ctl.br>.1&&ctl.th<.1&&!ctl.hb;
  c.boost=!!(ctl.ers&&c.ers>0&&ctl.th>.3);
  let Td=0;if(c.cut>0)c.cut-=dt;else if(ctl.th>0)Td=Math.min(P.FMAX,(P.PW*(1-.45*D.eng)+(c.boost?P.ERS:0))/Math.max(vw,9))*ctl.th*P.RW;
  if(ctl.th<.05&&!rev)Td-=clamp(omR*9,-820,820);if(rev)Td=vf>-9?-P.M*5.5*P.RW:0;
  if(c.boost)c.ers=Math.max(0,c.ers-dt*.115);else if(ctl.br>.2&&v>15)c.ers=Math.min(1,c.ers+dt*.17);else c.ers=Math.min(1,c.ers+dt*(ctl.th<.1&&v>15?.05:.008));
  if(a.esc>0&&Math.abs(c.slip)>.14&&!ctl.hb&&Td>0)Td*=clamp(1-(Math.abs(c.slip)-.14)*5*a.esc,.12,1);
  const lsd=clamp((c.w[2].om-c.w[3].om)*70,-700,700);
  /* lastikler */
  let sFx=0,sFy=0,Mz=0,lonSum=0;c.lockN=0;
  for(let i=0;i<4;i++){const w=c.w[i],fr=i<2,x=P.X[i],z=P.Z[i],vxb=vf-c.wr*x,vyb=vl+c.wr*z;const C=fr?cd:1,S=fr?sd:0;
    const vlo=vxb*C+vyb*S,vla=-vxb*S+vyb*C,den=Math.max(Math.abs(vlo),3);
    if(!w.on){const f=.55*w.N*Math.min(1,v*2)/Math.max(v,.5);const Fx=-vxb*f,Fy=-vyb*f;sFx+=Fx;sFy+=Fy;Mz+=z*Fy-x*Fx;w.om=0;w.rho=0;w.sv=v;FX[i]=FY[i]=0;continue;}
    const g=tutunma(w),mus=(MUS[w.srf]*(1-wet)+MUW[w.srf]*wet)*oran,Fz=w.N,mu=P.MU*(fr?1:P.MUR)*mus*g*(1-.030*(Fz/3000-1));const cap=Math.max(0,mu*Fz);
    const wide=mus<.7?1.5:1,sy=-vla/Math.max(Math.abs(vlo),2.5)/(P.AP[i]*wide),kd=den*P.KP*wide;
    const sx0=(w.om*P.RW-vlo)/kd,rho=Math.max(1e-4,Math.hypot(sx0,sy)),sec=cap*mf(rho)/rho;
    let Tq=0;if(!fr)Tq=Td/2+(i===2?-lsd:lsd);const latU=Math.min(.95,Math.abs(sy)),room=Math.sqrt(1-latU*latU*.9);
    if(!fr&&a.tc>0&&Tq>0&&!ctl.hb)Tq=Math.min(Tq,cap*P.RW*(a.tc>1?.93*room:Math.min(1.02,room+.14))+40);
    let Tb=rev?0:ctl.br*P.BRK*(fr?P.BIAS:1-P.BIAS)/2;if(a.abs&&!ctl.hb)Tb=Math.min(Tb,cap*P.RW*(.96*room+.02)+Math.max(0,-Tq));if(ctl.hb&&!fr)Tb=Math.max(Tb,5200);
    // kapalı (örtük) çözüm: k·(ωR−v) kuvvetiyle kararlı
    const k=sec/kd,q=dt/P.IW[i],dn=1+q*P.RW*P.RW*k;let om=(w.om+q*(Tq+P.RW*k*vlo))/dn;const bk=q*Tb/dn;om=Math.abs(om)<=bk?0:om-Math.sign(om)*bk;w.om=om;
    let Fx=clamp(k*(om*P.RW-vlo),-cap,cap),Fy=sec*sy;const m=Math.hypot(Fx,Fy);if(m>cap&&m>0){Fx*=cap/m;Fy*=cap/m;}
    const lm=Math.abs(vla)*150/dt*.6;Fy=clamp(Fy,-lm,lm);if(v<1.5){const lo=Math.abs(om*P.RW-vlo)*180/dt;Fx=clamp(Fx,-lo,lo);}
    if(ROLL[w.srf]&&v>.2)Fx-=Math.sign(vlo)*Math.min(ROLL[w.srf]*(.12+.88*clamp((v-6)/15,0,1))*Fz,Math.abs(vlo)*900);
    w.sx=(om*P.RW-vlo)/kd;w.sy=sy;w.rho=Math.hypot(w.sx,sy);const sv=w.sv=Math.hypot(om*P.RW-vlo,vla);w.lock=om*P.RW<vlo*.55&&vlo>5?1:0;c.lockN+=w.lock;
    // ısı ve aşınma
    const pw=Math.min(m,cap)*Math.min(sv,14),dry=w.srf<3;w.T+=(pw*(dry?(fr?.00066:.00036):.0002)*(1-.35*wet)*(las?1.55-.55*wet:1)+Math.abs(vlo)*Fz*.0000125-(w.T-(28-8*wet))*(.045+.0014*v+wet*.03)-Math.max(0,w.T-102)*.10)*dt;w.wear=Math.min(1,w.wear+(pw*(fr?9.5e-8:5.5e-8)*(1+Math.max(0,w.T-108)*.03)*(1-.4*wet)*(las?3.2-2.2*wet:1)+(w.lock?.0012*Math.min(1,v/40):0))*dt);
    w.rot+=om*dt;const bx=Fx*C-Fy*S,by=Fx*S+Fy*C;sFx+=bx;sFy+=by;Mz+=z*by-x*bx;FX[i]=bx;FY[i]=by;}
  const grF=sFx;sFx-=drag*vf*v;sFy-=drag*1.9*vl*v;
  const sl=tp.slope*(fx*tp.tx+fz*tp.tz);c.sl=sl;const gx=-P.G*tp.slope*tp.tx,gz=-P.G*tp.slope*tp.tz;
  if(D.fwL!==D.fwR)Mz+=(D.fwL-D.fwR)*v2*.12;
  /* denge desteği: tutunmanın taşıyamayacağı savrulmayı sönümler */
  if(a.esc>0&&v>8&&!ctl.hb){const lim=sN*P.MU*tut*.98/P.M/v,ex=Math.abs(c.wr)-lim;if(ex>0)Mz-=Math.sign(c.wr)*ex*P.IZ*9*a.esc;const b=Math.abs(c.slip)-.07;if(b>0&&Math.sign(c.wr)===-Math.sign(c.slip))Mz-=c.wr*b*P.IZ*26*a.esc;}
  Mz-=c.wr*P.IZ*.35;
  const ax=sFx/P.M,ay=sFy/P.M;c.acc=ax;c.lat=ay;
  c.vx+=(fx*ax+lx*ay+gx)*dt;c.vz+=(fz*ax+lz*ay+gz)*dt;c.wr+=Mz/P.IZ*dt;c.wr=clamp(c.wr,-7,7);
  if(v<.5&&ctl.th<.05&&!rev){c.vx*=.9;c.vz*=.9;c.wr*=.9;}
  c.yaw+=c.wr*dt;c.x+=c.vx*dt;c.z+=c.vz*dt;
  /* gövde: yaylanma, yunuslama, yatma */
  const hv0=c.hvv;c.hvv+=(sN-dfF-dfR-P.M*ge)/P.M*dt;c.hv=clamp(c.hv+c.hvv*dt,-.12,.25);
  c.ptv+=(mP+dfF*P.Z[0]+dfR*P.Z[2]-grF*P.H)/P.IP*dt;c.pt=clamp(c.pt+c.ptv*dt,-.12,.12);
  c.rlv+=(mR+(FY[0]+FY[1]+FY[2]+FY[3])*P.H)/P.IR*dt;c.rl=clamp(c.rl+c.rlv*dt,-.2,.2);
  c.bottom=v>30?Math.max(0,-(c.hv-c.pt*1.0)-.036)*40:0;
  c.v=Math.hypot(c.vx,c.vz);c.vf=vf;c.vl=vl;c.steer=dl;c.y=tp.y;c.th=ctl.th;c.brk=ctl.br>.1&&!rev;c.hb=ctl.hb&&v>4;c.off4=off;c.rev=rev;
  const sf=Math.max(c.w[0].srf===1||c.w[1].srf===1||c.w[2].srf===1||c.w[3].srf===1?1:0,off>=2?(c.w.some(w=>w.srf===4)?4:3):0);c.surf=YUZEY[sf];
  c.tx=tp.tx;c.tz=tp.tz;c.tk=tp.k;c.wl=tp.wl;c.wr_=tp.wr;c.ry=ry;
}
/* aracın o anda taşıyabildiği yanal ivme (botlar kullanır) */
export function latMax(c,E,v=c.v){const D=c.dmg,f=Math.min(1-.40*(D.fwL+D.fwR),1-.62*D.rw),g=(tutunma(c.w[0])+tutunma(c.w[1])+tutunma(c.w[2])+tutunma(c.w[3]))/4;return(15.9+.0035*v*v*(.3+.7*f)*(1-.22*D.floor))*lastikTut(c.las,E.wet)*g;}
