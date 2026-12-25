// Yarış simülasyonu: pilot kararları + fizik + temas. Ekrandan bağımsız çalışır.
import {step} from './fizik.js';
import {duvar,aracArac} from './carpisma.js';
import {pilot,DESTEK_BOT,frenYardimi,yonYardimi} from './pilot.js';
import {uzakAdim,uzakCarp} from './uzak.js';
import {pitAdim,pitBak,pitKarar} from './pit.js';
export const HZ=240;
export function kurtar(c,T,v=10){const p=T.at(c.s,{}),d=Math.max(-4.5,Math.min(4.5,p.line));c.x=p.x+p.tz*d;c.z=p.z-p.tx*d;c.d=d;c.idx=p.i;c.y=p.y;c.yaw=Math.atan2(p.tx,p.tz);c.vx=p.tx*v;c.vz=p.tz*v;c.v=v;c.wr=0;c.hv=0;c.hvv=c.pt=c.ptv=c.rl=c.rlv=0;for(const w of c.w){w.om=v/.36;w.h=undefined;}if(c.ai){c.ai.dur=0;c.ai.rev=0;c.ai.lane=d;}}
/* hava koridoru ve kirli hava */
function hava(cars,L,dt){for(const c of cars){let tow=0,dirt=0;if(c.v>28)for(const o of cars){if(o===c||o.v<25||o.pit)continue;let g=o.prog-c.prog;g=((g%L)+L)%L;if(g>4.5&&g<48){const w=Math.max(0,1-Math.abs(o.d-c.d)/2.3)*(1-(g-4.5)/44);tow=Math.max(tow,w);dirt=Math.max(dirt,w);}}
    const k=1-Math.exp(-4*dt);c.tow+=((c.v>42?tow:0)-c.tow)*k;c.dirty+=(dirt-c.dirty)*k;}}
/* bir kare ilerlet. S:{cars,T,E,t,tur}; oyuncu denetimi c.isMe ? S.ctl : pilot. c.net: başka bilgisayarda sürülen araç */
export function ilerlet(S,dt,oto=false){
  const{cars,T,E}=S;hava(cars,T.L,dt);for(const c of cars){if(c.net)continue;const ben=c.isMe&&!oto&&!c.bitti;if(!c.gizli&&!c.pit){if(!ben&&c.ai)pitKarar(c,S);pitBak(c,S,ben);}if(c.pit){if(!c.gizli)pitAdim(c,S,dt,!ben||S.ctl.th>.3);if(c.bitti)c.bittiT=(c.bittiT||0)+dt;continue;}if(c.bitti)c.bittiT=(c.bittiT||0)+dt;if(c.isMe&&!oto&&!c.bitti&&!c.out){c.ctl=S.ctl;if(S.destek.fren){frenYardimi(c,T,E,c.ctl);yonYardimi(c,T,E,c.ctl);}}else if(!c.gizli)pilot(c,cars,T,E,dt,S.t);}
  const n=Math.max(1,Math.round(dt*HZ)),h=dt/n;
  for(let q=0;q<n;q++){E.t=S.t+q*h;for(const c of cars)if(c.net)uzakAdim(c,T,S.sa+(q+1)*h,h);else if(!c.gizli&&!c.pit)step(c,c.ctl,c.isMe&&!oto&&!c.bitti&&!c.out?S.destek:DESTEK_BOT,h,T,E);
    if(q&1||n===1){for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++)if(!cars[i].gizli&&!cars[j].gizli&&!cars[i].hayalet&&!cars[j].hayalet&&!(cars[i].pitD>-2)&&!(cars[j].pitD>-2))cars[i].net||cars[j].net?uzakCarp(cars[i],cars[j],E,S.sa+q*h):aracArac(cars[i],cars[j],E);}
    for(const c of cars)if(!c.gizli&&!c.net&&!c.pit)duvar(c,T,E,h);}
  S.t+=dt;for(const c of cars)if(c.ai&&c.ai.kurtar&&!c.pit&&!c.out&&!c.net&&(!c.isMe||oto)){kurtar(c,T);c.kurt=(c.kurt||0)+1;c.ai.kurtar=false;}
}
