// Yapay pilotlar: oyuncuyla aynı fiziği direksiyon, gaz ve frenle sürer.
import {HW} from './track.js';
import {P,mfInv,latMax} from './fizik.js';
import {lastikTut} from './hava.js';
const clamp=(x,a,b)=>x<a?a:x>b?b:x,wrap=a=>{a=(a+Math.PI)%(2*Math.PI);return a<0?a+Math.PI:a-Math.PI;};
// hiz: tempo, atak: geçiş isteği, sav: savunma, sogukkanli: hata yapmama, yagmur: ıslak zemin becerisi
export const KARAKTER=[
  {hiz:.985,atak:.8,sav:.6,sogukkanli:.70,yagmur:.6},{hiz:.990,atak:.6,sav:.8,sogukkanli:.85,yagmur:.5},{hiz:1.0,atak:.9,sav:.7,sogukkanli:.80,yagmur:.9},
  {hiz:.988,atak:.4,sav:.5,sogukkanli:.95,yagmur:.8},{hiz:.978,atak:1.,sav:.9,sogukkanli:.45,yagmur:.4},{hiz:.995,atak:.7,sav:.9,sogukkanli:.75,yagmur:.6},
  {hiz:.968,atak:.5,sav:.4,sogukkanli:.80,yagmur:.7},{hiz:.972,atak:.8,sav:.5,sogukkanli:.60,yagmur:.9},{hiz:.980,atak:.6,sav:.7,sogukkanli:.70,yagmur:.5},
  {hiz:.970,atak:.9,sav:.6,sogukkanli:.50,yagmur:.7},{hiz:.965,atak:.5,sav:.8,sogukkanli:.85,yagmur:.6},{hiz:.975,atak:.7,sav:.5,sogukkanli:.65,yagmur:.8}];
export const DESTEK_BOT={tc:2,abs:1,esc:1,cs:1};
// hız profili asfalt tutunmasına göre; hava değişirken yüzde birlik basamaklarla yeniden hesaplanır
const prof=new Map(),tut=(c,E)=>lastikTut(c.las,E.wet);
export function profil(T,g){const k=Math.round(g*100);let V=prof.get(k);if(!V){g=k/100;prof.set(k,V=T.limitProfile({A:15.9*g,B:.0035*g,C:15.5*g,D:.0046*g}));}return V;}
export function pilotKur(c,tempo,rnd=Math.random){c.ai={...KARAKTER[c.id],tempo,rnd,lane:c.d,tl:0,err:0,errT:2+rnd()*8,tip:0,rev:0,dur:0,react:.16+rnd()*.30,st:0,off:0};}

/* fren yardımı: viraja sığmayacak hızda gazı keser, freni basar */
export function frenYardimi(c,T,E,ctl){const v=c.v;if(v<14||Math.abs(c.d)>HW+1.5||ctl.hb)return;const g=tut(c,E),V=profil(T,g),u=Math.max(v,20),cond=Math.sqrt(clamp(latMax(c,E,u)/((15.9+.0035*u*u)*g),.3,1.05));
  const dv=v-V[T.idx(c.s+v*.13)]*.925*cond*(1-.07*(c.dmg.fwL+c.dmg.fwR));if(dv>-1)ctl.th=Math.min(ctl.th,clamp(.25-dv*.6,0,1));if(dv>.3)ctl.br=Math.max(ctl.br,clamp(dv*.36,.05,1));}
/* direksiyon yardımı: araç kenara taşacaksa yolu izlemeye çeker, pist içindeyken neredeyse hissedilmez */
const a3={};
export function yonYardimi(c,T,E,ctl){const v=c.v;if(v<12||Math.abs(c.d)>HW+4||ctl.hb||Math.abs(wrap(c.ry))>1)return;
  const va=Math.atan2(c.vx,c.vz),rv=wrap(va-Math.atan2(c.tx,c.tz)),t=.85,kn=HW-1.3,dp=c.d+v*Math.sin(rv)*t+.5*(c.wr*v-v*v*c.tk)*t*t;
  const x=clamp((Math.abs(dp)-kn+1.6)/3.4,0,1),g=.22+.66*x*x*(3-2*x),tgt=clamp(c.d+v*Math.sin(rv)*.35,-kn,kn),p=T.at(c.s+5.5+v*.27,a3),dx=p.x+p.tz*tgt-c.x,dz=p.z-p.tx*tgt-c.z,ld=Math.hypot(dx,dz)||1;
  const kap=2*Math.sin(clamp(wrap(Math.atan2(dx,dz)-va),-1.5,1.5))/ld,f=v*v*kap/Math.max(latMax(c,E,v),4);const st=clamp(Math.sign(f)*Math.min(1,mfInv(Math.min(.985,Math.abs(f))))-clamp((c.wr-v*kap)*.10,-.35,.35),-1,1);
  ctl.st+=(st-ctl.st)*g;}
const a1={},a2={};
export function pilot(c,cars,T,E,dt,t){
  const A=c.ai,ctl=c.ctl||(c.ctl={st:0,th:0,br:0,hb:0,ers:0});ctl.hb=0;ctl.ers=0;if(t<A.react){ctl.st=0;ctl.th=0;ctl.br=.3;return ctl;}
  const tg=tut(c,E),V=profil(T,tg),v=c.v,L=T.L,yolda=Math.abs(c.d)<HW+1.2;
  /* yarış dışı: kenara çek, dur */
  if(c.out){A.lane=(c.d>0?1:-1)*(Math.min(c.wl,c.wr_)-1.6);const e=clamp((A.lane-c.d)*.05-wrap(c.ry),-.6,.6);ctl.st=clamp(e*1.4,-1,1);ctl.th=v<9&&Math.abs(c.d)<HW+1&&A.dur<6?.5:0;ctl.br=v>9||Math.abs(c.d)>=HW+1?.45:0;A.dur+=dt;if(A.dur>6)ctl.br=v>.4?.6:0;return ctl;}
  /* şerit seçimi (saniyede ~10 kez) */
  A.tl-=dt;const kI=Math.abs(T.LK[T.idx(c.s+v*.6)]),duz=kI<.004;let lim=1e9,near=99;
  for(const o of cars){if(o===c||o.gizli)continue;let g=o.prog-c.prog;g=((g%L)+L*1.5)%L-L/2;if(g>0&&g<140){const ov=Math.abs(o.d-c.d),rel=v-o.v;if(ov<2.15&&g<90){const pay=6.0+Math.max(0,1.6-A.atak)+v*.012;const w=Math.max(0,o.v)+Math.max(-4,(g-pay))*(rel>15?.45:.95);if(w<lim){lim=w;}}if(ov<4&&g<near)near=g;}}
  if(A.tl<=0){A.tl=.09+A.rnd()*.04;const la=T.at(c.s+10+v*.45,a1).line;let bc=1e9,bd=la;const cn=1+Math.min(3,kI*110);
    for(let q=-6;q<=6;q++){const d=q===-6?clamp(la,-HW+1.2,HW-1.2):q*(HW-1.25)/5.5*.98;if(Math.abs(d)>HW-1.15)continue;
      let cost=.34*Math.abs(d-la)*cn+.22*Math.abs(d-A.lane)+.10*Math.abs(d-c.d);
      for(const o of cars){if(o===c||o.gizli)continue;let g=o.prog-c.prog;g=((g%L)+L*1.5)%L-L/2;const rel=v-o.v;if(g<-22||g>Math.max(46,rel*4))continue;
        const sep=Math.abs(d-o.d),ek=Math.max(0,2.45-sep);
        if(Math.abs(g)<6.6){cost+=ek*26;if((o.d-c.d)*(o.d-d)<0&&Math.abs(o.d-c.d)>1.2)cost+=45;}
        else if(g>0){const tt=(g-5.5)/Math.max(rel,.6);if(tt<4.2)cost+=ek*(1-tt/4.4)*(3.2+7*A.atak+(o.v<12?22:0));else if(g<22&&!duz)cost+=0;else if(g<30&&duz)cost-=Math.max(0,1.6-sep)*.35;}
        else if(rel<0||g>-12){if(duz&&A.sav>.55&&g>-16&&!o.out)cost-=Math.max(0,1.3-Math.abs(d-(o.d*.6+la*.4)))*A.sav*1.0;else cost+=ek*.8;}}
      if(cost<bc){bc=cost;bd=d;}}
    A.lane=bd;A.off=bd-la;}
  /* hata: baskı altında ve ıslakta artar */
  A.errT-=dt*(1+(near<14?1.2:0)+E.wet*(1.6-A.yagmur));if(A.errT<0){const z=1-A.sogukkanli;A.errT=(9+A.rnd()*26)*(.55+A.sogukkanli);if(A.rnd()<.35+z){A.err=.7+A.rnd()*1.1;A.tip=A.rnd()<.6?1:2;}}
  if(A.err>0)A.err-=dt;const h=A.err>0?(1.25-A.sogukkanli):0;
  /* hedef hız */
  const lm=latMax(c,E,Math.max(v,20)),ref=(15.9+.0035*Math.max(v,20)**2)*tg,cond=Math.sqrt(clamp(lm/ref,.3,1.05));
  const ln=T.at(c.s,a2).line,dev=Math.abs(c.d-ln);let vt=V[T.idx(c.s+v*.11)]*A.tempo*A.hiz*(E.wet?1-.05*(1-A.yagmur)*E.wet:1)*cond;
  if(!duz)vt*=1-.011*Math.max(0,dev-.8);if(A.tip===1)vt*=1+.10*h;if(c.dirty>.4&&!duz)vt*=.988;
  if(!yolda)vt=Math.min(vt,28);vt=Math.min(vt,lim);if(c.bitti)vt*=1-.42*Math.min(1,(c.bittiT||0)/8);
  /* direksiyon: ileri noktaya saf takip, istenen ivmeyi lastik kaymasına çevir */
  const lad=5.5+v*.27,p=T.at(c.s+lad,a1);let tgt=clamp(p.line+A.off*(1-Math.min(.5,kI*18)),-HW+1.1,HW-1.1);if(near>60&&Math.abs(A.off)<.5)tgt=p.line;if(c.pitCik)tgt=4.5;if(A.tip===2&&A.err>0)tgt+=Math.sign(tgt-c.d||1)*h*1.6;
  const X=p.x+p.tz*tgt,Z=p.z-p.tx*tgt,va=v>5?Math.atan2(c.vx,c.vz):c.yaw,dx=X-c.x,dz=Z-c.z,ld=Math.hypot(dx,dz)||1,e=wrap(Math.atan2(dx,dz)-va);
  const kap=2*Math.sin(clamp(e,-1.5,1.5))/ld;let f=v*v*kap/Math.max(lm,4);let st=Math.sign(f)*Math.min(1,mfInv(Math.min(.985,Math.abs(f)))*.98);
  if(v>6)st-=clamp((c.wr-v*kap)*.10,-.35,.35);else st=clamp(wrap(Math.atan2(dx,dz)-c.yaw)*2.2,-1,1);
  ctl.st=clamp(st,-1,1);
  const dv=vt-v;if(dv>=-.4){ctl.th=dv>1?1:clamp(.45+dv*.55,0,1);ctl.br=0;}else{ctl.th=0;ctl.br=clamp(-dv*(v>25?.42:.3),.05,1);}
  ctl.ers=c.ers>.25&&duz&&v>42&&dv>3&&(near<38||A.rnd()<.4||c.ers>.7)?1:0;
  /* takılma: geri vites, olmazsa piste alın */
  const yon=Math.abs(wrap(c.ry));if(v<2.6&&t>4){A.dur+=dt;}else if(v>6)A.dur=Math.max(0,A.dur-dt*2);
  if(A.rev>0){A.rev-=dt;ctl.th=0;ctl.br=1;ctl.ers=0;ctl.st=clamp(wrap(c.ry)*2,-1,1);if(A.rev<=0)A.dur=Math.max(0,A.dur);}
  else if(A.dur>1.1&&A.dur<5&&!(near<8&&yon<.6))A.rev=1.5;
  if(yon>1.35&&v>4&&v<20){ctl.th=.25;ctl.st=clamp(-wrap(c.ry)*2,-1,1);}
  A.kurtar=A.dur>5.5;return ctl;
}
