// Yarış kaydı: saniyede 30 örnek; başta yarış saati (hava ondan bulunur), araç başına 19 değer. Olaylar (kopma, darbe) ayrı listede.
const A=19,F=30,BLOK=F*10;const wrap=a=>{a=(a+Math.PI)%(2*Math.PI);return a<0?a+Math.PI:a-Math.PI;};
export function buildKayit(n){
  let bl=[],say=0,birik=0,ev=[];const sz=n*A+1;
  const yaz=(cars,saat)=>{const b=Math.floor(say/BLOK);if(!bl[b])bl[b]=new Float32Array(BLOK*sz);const o0=(say%BLOK)*sz;bl[b][o0+sz-1]=saat;cars.forEach((c,i)=>{const o=o0+i*A,d=bl[b];d[o]=c.x;d[o+1]=c.y;d[o+2]=c.z;d[o+3]=c.yaw;d[o+4]=c.sl;d[o+5]=c.hv;d[o+6]=c.pt;d[o+7]=c.rl;d[o+8]=c.steer;d[o+9]=c.vf;d[o+10]=c.rpm;d[o+11]=(c.brk?1:0)|(c.boost?2:0)|(c.gizli?4:0)|(c.hb?8:0)|(c.th>.5?16:0);d[o+12]=c.duman||0;d[o+13]=c.acc;d[o+14]=c.vx;d[o+15]=c.vz;d[o+16]=c.prog;d[o+17]=c.lat;d[o+18]=c.pitD;});say++;};
  return{ev,get sure(){return Math.max(0,(say-1)/F);},temizle(){bl=[];say=0;birik=0;ev.length=0;},
    kaydet(cars,dt,saat){birik+=dt;if(say===0||birik>=1/F){birik=say?birik-1/F:0;if(birik>.1)birik=0;yaz(cars,saat);}},
    olay(e){ev.push({...e,t:Math.max(0,(say-1)/F)});},
    // t anındaki durumu araçlara yaz
    oku(t,cars,T){if(say<2)return 0;const u=Math.min(say-1.001,Math.max(0,t*F)),i=Math.floor(u),f=u-i,a=bl[Math.floor(i/BLOK)],b=bl[Math.floor((i+1)/BLOK)],oa=(i%BLOK)*sz,ob=((i+1)%BLOK)*sz;
      cars.forEach((c,k)=>{const p=oa+k*A,q=ob+k*A,m=j=>a[p+j]+(b[q+j]-a[p+j])*f;c.x=m(0);c.y=m(1);c.z=m(2);c.yaw=a[p+3]+wrap(b[q+3]-a[p+3])*f;c.sl=m(4);c.hv=m(5);c.pt=m(6);c.rl=m(7);c.steer=m(8);c.vf=m(9);c.rpm=m(10);const g=a[p+11];c.brk=!!(g&1);c.boost=!!(g&2);c.gizli=!!(g&4);c.hb=!!(g&8);c.th=g&16?1:0;c.duman=m(12);c.acc=m(13);c.vx=m(14);c.vz=m(15);c.prog=m(16);c.lat=m(17);{const e=a[p+18],h=b[q+18];c.pitD=e>=0&&h>=0?e+(h-e)*f:e;}c.v=Math.hypot(c.vx,c.vz);c.s=((c.prog%T.L)+T.L)%T.L;c.idx=T.idx(c.s);c.d=(c.x-T.X[c.idx])*T.TZ[c.idx]-(c.z-T.Z[c.idx])*T.TX[c.idx];});return a[oa+sz-1]+(b[ob+sz-1]-a[oa+sz-1])*f;}};
}
