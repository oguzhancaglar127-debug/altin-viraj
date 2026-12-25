// Pit stop: ağza gelince aracı pit yolu devralır (hız sınırı, kuyruk, kutuda durma), çıkışta geri verir. Pilotların pit kararı da burada.
import {HW} from './track.js';
import {lastikTut,dogruLastik} from './hava.js';
const kis=(x,a,b)=>x<a?a:x>b?b:x,yum=(a,b,x)=>{const t=kis((x-a)/(b-a),0,1);return t*t*(3-2*t);},sar=a=>{a=(a+Math.PI)%(2*Math.PI);return a<0?a+Math.PI:a-Math.PI;};
export const PITSIZ=-2,YOLDA=-1; // c.pitD: -2 pistte, -1 pit yolunda, 0 ve üstü: kutuda geçen saniye
const hasarli=c=>Math.max(c.dmg.fwL,c.dmg.fwR,c.dmg.rw)>.08||c.dmg.pod>.2||c.dmg.floor>.25;
export const kutuU=(T,c)=>T.pit.kutu[c.id%6];

export function pitGir(c,T,las){const P=T.pit,u=T.u(c.s),L=Math.max(40,-225-u);
  c.pit={f:'gir',u,u0:u,L,d0:c.d,k0:Math.tan(kis(sar(c.ry||0),-.5,.5)),y0:sar((c.ry||0)-kis(sar(c.ry||0),-.5,.5)),las,t:0,sure:0,kutu:kutuU(T,c),k:0,kr:0,v:c.v,bekle:0};c.pitD=YOLDA;c.pitL=null;c.pitSay=(c.pitSay||0)+1;}
/* pit yolunda u konumundaki yanal yer (çıkış kayması hariç) */
function dYol(P,p,u){const t=kis((u-p.u0)/p.L,0,1),B=p.kutu;return p.d0+(P.serit-p.d0)*t*t*(3-2*t)+p.k0*p.L*t*(1-t)*(1-t)+(P.kutuD-P.serit)*yum(B-26,B-3,u)*(1-yum(B+3,B+24,u));}
const o1={};
function yerlestir(c,T,u,d,eg,kap,v,a,dt){const s=((u%T.L)+T.L)%T.L,o=T.at(s,o1),ta=Math.atan2(o.tx,o.tz),ry=Math.atan(eg);
  c.s=s;c.d=d;c.idx=o.i;c.x=o.x+o.tz*d;c.z=o.z-o.tx*d;c.y=o.y;c.tx=o.tx;c.tz=o.tz;c.tk=o.k;c.wl=o.wl;c.wr_=o.wr;c.ry=ry;c.yaw=ta+ry;c.sl=o.slope;
  const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw);c.vx=fx*v;c.vz=fz*v;c.v=c.vf=v;c.vl=0;c.wr=v*kap;c.slip=0;c.acc=a;c.lat=v*v*kap;const y=1-Math.exp(-10*dt);c.steer+=(kis(Math.atan(3.47*kap),-.42,.42)-c.steer)*y;
  c.pt+=(kis(-a*.0007,-.02,.03)-c.pt)*y;c.rl+=(kis(-c.lat*.0010,-.03,.03)-c.rl)*y;c.hv+=(0-c.hv)*y;c.hvv=c.ptv=c.rlv=0;c.surf='yol';c.off4=0;c.bottom=0;c.lockN=0;c.rev=false;c.tow=c.dirty=0;
  for(const w of c.w){w.om=v/.36;w.srf=0;w.h=0;w.rho=0;w.sx=w.sy=0;w.lock=0;w.sv=0;}}
/* bir kare: aracı pit yolunda ilerlet. hazirMi: oyuncu gaza bastı mı */
export function pitAdim(c,S,dt,hazirMi){const{T,E,cars}=S,P=T.pit,p=c.pit;let u=p.u,v=p.v,vt=1e3,a;const kay=.45+.55*lastikTut(c.las,E.wet);
  if(p.f==='enkaz'){v=Math.max(0,v-16*dt);u+=v*dt;c.prog+=v*dt;yerlestir(c,T,u,p.d0,0,0,v,-16,dt);p.u=u;p.v=v;c.th=0;c.brk=false;p.t+=dt;if(v===0&&p.t>6)c.gizli=true;return;}
  if(p.f==='kutu'){p.t+=dt;c.pitD=p.t;c.ers=Math.min(1,c.ers+dt*.10);
    if(!p.takildi&&p.t>.95){p.takildi=true;c.las=p.las;for(const w of c.w){w.T=p.las?62:84;w.wear=0;}E.ev.push({k:'lastik',c,v:p.las});}
    if(p.tamir&&!p.onardi&&p.t>p.sure*.62){p.onardi=true;for(const k in c.dmg)c.dmg[k]=0;E.ev.push({k:'onar',c});}
    yerlestir(c,T,u,P.kutuD,0,0,0,0,dt);c.th=0;c.brk=true;
    if(p.t>p.sure){p.hazir=true;p.bekle+=dt; // hızlı şeritten gelen varsa bekle
      const dolu=cars.some(o=>{if(o===c||o.pitD!==YOLDA||o.v<3||o.d>18.4)return false;const g=T.u(o.s)-u;return g>-56&&g<6;});if((!dolu||p.bekle>4)&&(hazirMi||p.bekle>1.6)){p.f='cik';c.pitD=YOLDA;c.sonPit=p.t;}}
    return;}
  const d=dYol(P,p,u);
  if(p.f!=='cik')vt=Math.min(vt,Math.sqrt(2*13*Math.max(0,p.kutu-u))+.25);
  if(u<P.lim0)vt=Math.min(vt,Math.sqrt(P.hiz**2+2*24*kay*(P.lim0-u)));else if(u<P.lim1)vt=Math.min(vt,P.hiz);
  for(const o of cars){if(o===c||o.gizli)continue;const g=T.u(o.s)-u;if(o.pitD>PITSIZ){if(g>.5&&g<70&&p.k<.3&&Math.abs(dYol(P,p,u+g)-o.d)<(o.v>1&&o.ry<-.03&&g<45?4.8:2.3))vt=Math.min(vt,o.v*.97+Math.sqrt(2*11*Math.max(0,g-6.7)));}
    else if(u<-255&&Math.abs(g)<7&&o.d>c.d-.6&&o.d<c.d+4.6)vt=Math.min(vt,o.v-5);}
  const dv=vt-v;a=dv>=0?Math.min(dv/dt,(u<P.lim1?9.5:11.5)*kay):-Math.min(-dv/dt,46*kay);if(p.f==='gir'&&u<P.lim0-90)a=Math.min(a,3);v=Math.max(0,v+a*dt);
  // çıkış: piste yaslan, soldan gelen varsa kaçış yolunda bekle
  let ks=0;if(u>138){const dolu=p.k>.56&&cars.some(o=>{if(o===c||o.gizli||o.pitD>PITSIZ||o.d<1.4)return false;const g=T.u(o.s)-u;return g>-8-Math.max(0,o.v-v)*1.1&&g<8;});ks=dolu?0:1;}p.kr+=(ks-p.kr)*Math.min(1,dt*5);
  const db=dYol(P,p,u+1.5),dc=dYol(P,p,u-1.5),gen=P.serit-4.8,qk=p.k,e=(db-dc)/3-gen*6*qk*(1-qk)*p.kr/94,ez=Math.hypot(1,e),du=v*dt/ez;p.k=Math.min(1,p.k+du*p.kr/94);
  const kap=(db-2*d+dc)/2.25/ez**3-gen*6*(1-2*qk)*(p.kr/94)**2;u+=du;c.prog+=du;p.u=u;p.v=v;
  p.y0*=Math.exp(-5*dt);yerlestir(c,T,u,dYol(P,p,u)-gen*yum(0,1,p.k),e,kap,v,a,dt);c.yaw+=p.y0;c.th=a>1?1:a>-1?.35:0;c.brk=a<-4;c.boost=false;
  for(const w of c.w)w.T+=((c.las?58:80)-w.T)*.05*dt;
  if(p.f!=='cik'&&p.kutu-u<.06){p.u=p.kutu;p.v=0;p.f='kutu';p.t=0;p.tamir=hasarli(c)||c.lost.size>0;const zor=Math.random();p.sure=2.05+Math.random()*.75+(zor<.07?1.2+Math.random()*1.6:0)+(p.tamir?3.4:0);c.pitD=0;}
  else if(p.f==='gir'&&u>P.burun)p.f='yol';
  if(p.f==='cik'&&(p.k>=.995||u>P.agiz2-4)){c.pit=null;c.pitD=PITSIZ;c.hayalet=true;c.pitHay=true;c.pitCik=true;for(const w of c.w){w.om=v/.36;w.h=undefined;}c.hv=0;if(c.ai){c.ai.lane=c.d;c.ai.off=0;c.ai.dur=0;c.ai.rev=0;c.ai.err=0;}}
}
/* pistteki araç pit ağzına geldi mi? surer: bu bilgisayardaki oyuncu */
export function pitBak(c,S,surer){const{T,E}=S,P=T.pit,u=T.u(c.s);
  if(c.pitCik&&(u>335||u<120))c.pitCik=false;
  if(c.pitHay&&!S.cars.some(o=>o!==c&&!o.gizli&&Math.hypot(o.x-c.x,o.z-c.z)<6.2)){c.pitHay=false;c.hayalet=false;}
  if(c.prog<0||u<P.gir||u>P.burun+30)return;const duz=Math.abs(sar(c.ry||0))<.8&&c.vf>5;
  if(c.out){if(u>P.burun-1&&c.d>T.WL0[c.idx]+.3)c.pit={f:'enkaz',u,v:c.v,d0:c.d,t:0};return;}
  if(c.hayalet&&surer&&S.tamirde)return;
  // solunda araba varken içeri kırma, son ana kadar bekle
  const solu=u<P.gec-12&&S.cars.some(o=>o!==c&&!o.gizli&&!(o.pitD>PITSIZ)&&Math.abs(T.u(o.s)-u)<6.5&&o.d>c.d&&o.d<c.d+4.5);
  if(c.pitL!=null&&u<P.gec&&duz&&!solu&&Math.abs(c.d)<HW+4)pitGir(c,T,c.pitL);
  else if(surer&&u>P.agiz+8&&c.d>HW+1.7&&duz||u>P.burun-3&&c.d>T.WL0[c.idx]+.2)pitGir(c,T,c.pitL??dogruLastik(E.wet));}

/* ---------- karar ---------- */
const asin=w=>1-.075*w-(w>.75?(w-.75)*.5:0),turS=g=>62*Math.pow(g,-.7);
export const PIT_KAYIP=16; // pite girmenin saniye olarak bedeli
/* kalan turlarda lastik değiştirmek kaç saniye kazandırır? kazanç ve seçilecek lastik */
export function pitHesap(c,S,o={}){const{T,E}=S,kal=S.tur-Math.floor(c.prog/T.L)-1;o.kal=kal;o.kazanc=-1e3;o.las=dogruLastik(E.wet);if(!(kal>0))return o;
  const n=Math.min(kal,12),w=Math.max(...c.w.map(q=>q.wear)),D=c.dmg,ek=4.5*(D.fwL+D.fwR)+7*D.rw+3*D.floor+1.5*D.pod;let kalan=0;const yeni=[0,0];
  for(let j=0;j<n;j++){const su=E.yagis>.25?Math.min(1,E.wet+.16+.8*j):Math.max(0,E.wet-.1-.6*j);kalan+=turS(lastikTut(c.las,su)*asin(Math.min(1,w+.07*(j+.5))))+ek;for(const l of[0,1])yeni[l]+=turS(lastikTut(l,su)*asin(.07*(j+.5)));}
  o.las=yeni[1]<yeni[0]?1:0;o.kazanc=kalan-yeni[o.las]-PIT_KAYIP-(hasarli(c)?3.4:0);return o;}
const h1={};
/* pilot, son viraja gelmeden bir kez karar verir */
export function pitKarar(c,S){const{T,E,cars}=S,A=c.ai,u=T.u(c.s);if(u<-760||u>-430||c.prog<0||c.bitti||c.out)return;const tur=Math.floor(c.prog/T.L);if(A.pitTur===tur)return;A.pitTur=tur;
  const h=pitHesap(c,S,h1);if(!(h.kal>0)){c.pitL=null;return;}
  // takım arkadaşı hemen önde giriyorsa sıra beklemek de pahalı
  const es=cars.some(o=>o!==c&&o.id%6===c.id%6&&(o.pitD>PITSIZ||o.pitL!=null)&&Math.abs(o.prog-c.prog)<420);
  const esik=(A.rnd()-.35)*9*(1.35-A.yagmur)+(es?5:0);c.pitL=h.kazanc>esik?h.las:null;}
/* ağdaki aracı bu bilgisayar devralınca: pit yolunun neresindeyse oradan sürdür */
export function pitDevral(c,T,su){if(!(c.pitD>PITSIZ))return;const P=T.pit,u=T.u(c.s),t=Math.max(0,c.pitD),las=dogruLastik(su),kutu=kutuU(T,c),pd=c.pitD;if(u<P.burun){pitGir(c,T,las);return;}
  const f=kis((P.serit-c.d)/(P.serit-4.8),0,1);c.pit={f:pd>=0?'kutu':u<kutu?'yol':'cik',u:pd>=0?kutu:u,u0:u-999,L:40,d0:P.serit,k0:0,y0:0,las:pd>.95?c.las:las,t,sure:Math.max(2.4,t+.3),takildi:pd>.95,kutu,k:u>138?.5-Math.sin(Math.asin(1-2*f)/3):0,kr:0,v:pd>=0?0:Math.min(c.v,P.hiz),bekle:0};c.pitL=null;c.pitD=pd;}
