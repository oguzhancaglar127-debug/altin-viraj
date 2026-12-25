// Başka bilgisayarda sürülen araçlar: gelen son durumdan "şimdi"ye taşınır, tahmin farkı yumuşakça kapanır.
import {yuzey} from './fizik.js';
import {aracArac} from './carpisma.js';
const clamp=(x,a,b)=>x<a?a:x>b?b:x,wrap=a=>{a=(a+Math.PI)%(2*Math.PI);return a<0?a+Math.PI:a-Math.PI;};
const yu=(v,k)=>Math.round((v||0)*k)/k,YER=['yol','kerb','kerb','çim','çakıl'];
/* [yarış saati, x, z, yaw, vx, vz, dönüş hızı, ilerleme, direksiyon, yunuslama, yatma, lastik kayması, bayraklar, pit] */
export function durumYaz(c,t){let k=0;for(const w of c.w)if(w.on)k=Math.max(k,w.lock?.75:clamp((w.rho-1.28)*.85,0,1)*Math.min(1,w.sv/3.5));
  return[yu(t,1e3),yu(c.x,1e3),yu(c.z,1e3),yu(wrap(c.yaw),1e4),yu(c.vx,100),yu(c.vz,100),yu(c.wr,1e3),yu(c.prog,100),yu(c.steer,1e3),yu(c.pt,1e4),yu(c.rl,1e4),yu(k,100),
    (c.brk?1:0)|(c.boost?2:0)|(c.hb?4:0)|(c.th>.5?8:0)|(c.out?16:0)|(c.hayalet?32:0)|(c.gizli?64:0)|(c.bitti?128:0)|(c.las?256:0),yu(c.pitD,100)];}
/* dönüş hızıyla yay çizerek yas saniye ileri taşı */
function tasi(a,yas,o={}){const f=a[6]*yas,sh=Math.sin(f/2),ch=Math.cos(f/2),s=Math.sin(f),q=Math.cos(f);o.x=a[1]+(a[4]*ch+a[5]*sh)*yas;o.z=a[2]+(a[5]*ch-a[4]*sh)*yas;o.vx=a[4]*q+a[5]*s;o.vz=a[5]*q-a[4]*s;o.yaw=a[3]+f;return o;}
const yasi=(a,simdi)=>clamp(simdi-a[0],0,.5);
export const UZAK={net:true,ags:null,ex:0,ez:0,eyaw:0,evx:0,evz:0,ewr:0,carpT:-9,sessiz:0};
export function durumAl(c,a,simdi){if(c.ags&&a[0]<=c.ags[0])return;const p=tasi(a,yasi(a,simdi));c.ags=a;c.ex=c.x-p.x;c.ez=c.z-p.z;c.eyaw=wrap(c.yaw-p.yaw);
  if(Math.hypot(c.ex,c.ez)>12)c.ex=c.ez=c.eyaw=0;if(a[0]>c.carpT+.05)c.evx=c.evz=c.ewr=0;}
const p={},tp={};
export function uzakAdim(c,T,simdi,dt){const a=c.ags;if(!a){c.vx=c.vz=c.v=c.vf=0;return;}
  c.sessiz=simdi-a[0];const yas=yasi(a,simdi),dur=c.sessiz>.9;tasi(a,yas,p);
  c.ex+=c.evx*dt;c.ez+=c.evz*dt;c.eyaw+=c.ewr*dt;const k=Math.exp(-7*dt),q=Math.exp(-3*dt);c.ex*=k;c.ez*=k;c.eyaw*=k;c.evx*=q;c.evz*=q;c.ewr*=q;
  c.x=p.x+c.ex;c.z=p.z+c.ez;c.yaw=p.yaw+c.eyaw;c.vx=dur?0:p.vx+c.evx;c.vz=dur?0:p.vz+c.evz;c.wr=a[6]+c.ewr;
  const v=c.v=Math.hypot(c.vx,c.vz);T.project(c.x,c.z,T.idx(a[7]+v*yas),tp);
  const L=T.L;let g=tp.s-((a[7]%L)+L)%L;if(g>L/2)g-=L;if(g<-L/2)g+=L;c.prog=a[7]+g;c.s=tp.s;c.idx=tp.i;c.d=tp.d;
  c.pitD=a[13]>=0?a[13]+(dur?0:yas):a[13];const W=(c.d>0?tp.wl:tp.wr)-.9;if(!(c.pitD>-2)&&Math.abs(c.d)>W){c.d=Math.sign(c.d)*W;c.x=tp.x+tp.tz*c.d;c.z=tp.z-tp.tx*c.d;}
  const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),b=a[12];c.vf=c.vx*fx+c.vz*fz;c.vl=c.vx*fz-c.vz*fx;c.slip=v>2?Math.atan2(c.vl,Math.abs(c.vf)):0;
  c.y=tp.y;c.sl=tp.slope*(fx*tp.tx+fz*tp.tz);c.tx=tp.tx;c.tz=tp.tz;c.tk=tp.k;c.wl=tp.wl;c.wr_=tp.wr;c.ry=wrap(c.yaw-Math.atan2(tp.tx,tp.tz));
  const y=1-Math.exp(-16*dt);c.steer+=(a[8]-c.steer)*y;c.pt+=(a[9]-c.pt)*y;c.rl+=(a[10]-c.rl)*y;c.hv=0;c.bottom=0;
  c.brk=!!(b&1);c.boost=!!(b&2);c.hb=!!(b&4);c.th=b&8?1:0;c.out=!!(b&16);c.hayalet=!!(b&32)||dur;c.bitti=!!(b&128);if(!(c.out&&c.outT>26))c.gizli=!!(b&64)||c.sessiz>3;
  c.acc=c.brk?-28:c.th?6:-2;c.lat=c.wr*v;const srf=c.pitD>-2?0:yuzey(T,tp.i,c.d);c.surf=YER[srf];
  for(let i=0;i<4;i++){const w=c.w[i];w.om=w.on?(c.hb&&i>1?0:c.vf/.36):0;w.srf=srf;w.h=0;w.lock=0;w.rho=1.28+a[11]/.85;w.sv=3.5;}}
/* temas: iki taraf da kendi aracını kesin hesaplar; ötekinin payı burada tahmin olarak tutulur, yeni durum gelince silinir */
export function uzakCarp(a,b,E,simdi){if(a.net&&b.net)return;const c=a.net?a:b,{x,z,vx,vz,wr}=c;const dv=aracArac(a,b,E);c.ex+=c.x-x;c.ez+=c.z-z;if(dv){c.evx+=c.vx-vx;c.evz+=c.vz-vz;c.ewr+=c.wr-wr;c.carpT=simdi;}}
/* ağdan gelen aracı bu bilgisayardaki pilota devret */
export function yerelYap(c){c.net=false;c.no=null;c.ctl=null;c.gizli=false;c.hayalet=false;c.hv=c.hvv=c.ptv=c.rlv=0;for(const w of c.w){w.om=w.on?c.v/.36:0;w.h=undefined;w.rho=0;w.sv=0;}}
