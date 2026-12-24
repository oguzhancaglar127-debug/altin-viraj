// Çarpışma: araç-araç ve araç-bariyer için dönmeli darbe çözümü, hasar hesabı.
import {P} from './fizik.js';
const clamp=(x,a,b)=>x<a?a:x>b?b:x;
export const PARCA=['fwL','fwR','nose','rw','podL','podR','mirL','mirR','flL','flR','w0','w1','w2','w3'];

const kopar=(c,p,E,lx,lz,nx,nz,dv)=>{if(c.lost.has(p))return;c.lost.add(p);E.ev.push({k:'parca',c,p,lx,lz,nx,nz,dv});};
function teker(c,i,E,lx,lz,nx,nz,dv){if(!c.w[i].on)return;c.w[i].on=false;c.out=true;kopar(c,'w'+i,E,lx,lz,nx,nz,dv);if(i<2){const s=i?'R':'L';if(dv>9&&!c.lost.has('fw'+s)){c.dmg['fw'+s]=1;kopar(c,'fw'+s,E,lx,lz,nx,nz,dv);}}}

/* dv: darbenin araca kazandırdığı hız değişimi (m/s). lx,lz: araç eksenindeki temas noktası. nx,nz: aracı iten yön (dünya) */
export function hasarVer(c,lx,lz,dv,nx,nz,E){
  if(dv>.5)E.ev.push({k:'darbe',c,lx,lz,nx,nz,dv});
  if(!E.hasar)return;const hafif=E.hasar===1,k=dv/(hafif?1.9:1),D=c.dmg,sL=lx>0,S=sL?'L':'R',O=sL?'R':'L';const kp=p=>kopar(c,p,E,lx,lz,nx,nz,dv);
  const kan=(s,q)=>{D['fw'+s]=Math.min(1,D['fw'+s]+q);if(D['fw'+s]>.5){D['fw'+s]=hafif?.6:1;kp('fw'+s);}};
  if(k>2)D.floor=Math.min(1,D.floor+(k-2)*.035);
  if(lz>1.9||(lz>1.35&&Math.abs(lx)<.6)){
    if(k>1.3){kan(S,(k-1.3)*.34);if(Math.abs(lx)<.45||k>5)kan(O,(k-2)*.30);}
    if(k>7.5)kp('nose');if(k>5)kp('mir'+S);
    if(!hafif){if(k>8)teker(c,sL?0:1,E,lx,lz,nx,nz,dv);if(k>13)teker(c,sL?1:0,E,lx,lz,nx,nz,dv);if(k>17)kp('pod'+S);if(k>21){kp('podL');kp('podR');}}
  }else if(lz<-1.95){
    if(k>3){D.rw=Math.min(1,D.rw+(k-3)*.22);if(D.rw>.5){D.rw=hafif?.6:1;kp('rw');}}
    if(!hafif){if(k>9)teker(c,sL?2:3,E,lx,lz,nx,nz,dv);if(k>10)D.eng=Math.min(1,D.eng+(k-10)*.12);if(k>15)teker(c,sL?3:2,E,lx,lz,nx,nz,dv);}
  }else{
    const f=Math.abs(lz-1.72)<.62,r=Math.abs(lz+1.75)<.62;
    if(k>1.8&&!r)kp('mir'+S);
    if((f||r)&&!hafif){if(k>4.8)teker(c,(f?0:2)+(sL?0:1),E,lx,lz,nx,nz,dv);}
    if(!f){if(k>2.4)kp('fl'+S);if(k>3.4){D.pod=Math.min(1,D.pod+.5);kp('pod'+S);}}
    if(k>6)kan(S,.6);
  }
  if(!hafif&&dv>15)c.out=true;
}
/* tek noktaya darbe uygula; döndürdüğü değer dv */
function darbe(c,lx,lz,nx,nz,J){const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),nl=nx*fz-nz*fx,nf=nx*fx+nz*fz;c.vx+=nx*J/P.M;c.vz+=nz*J/P.M;c.wr+=(lz*nl-lx*nf)*J/P.IZ;}
const kol=(c,lx,lz,nx,nz)=>{const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),nl=nx*fz-nz*fx,nf=nx*fx+nz*fz,q=lz*nl-lx*nf;return 1/P.M+q*q/P.IZ;};
const hiz=(c,lx,lz)=>{const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw);return[c.vx+c.wr*(lz*fz-lx*fx),c.vz+c.wr*(-lz*fx-lx*fz)];};
const on=c=>c.lost.has('nose')?1.95:c.lost.has('fwL')&&c.lost.has('fwR')?2.45:2.76;

export function duvar(c,T,E,dt){
  const lim=Math.min(c.wl,c.wr_);if(Math.abs(c.d)<lim-3.4)return;const cr=Math.cos(c.ry),sr=Math.sin(c.ry),zf=on(c);
  let best=0,bx=0,bz=0,sg=0;
  for(const[x,z]of[[.95,zf],[-.95,zf],[.97,-2.5],[-.97,-2.5],[1,1.72],[-1,1.72],[.99,-1.75],[-.99,-1.75]]){
    const al=z*cr-x*sr,d=c.d+x*cr+z*sr-.5*c.tk*al*al,W=d>0?c.wl:c.wr_,tyre=(d>0?T.GL:T.GR)[c.idx]>.6&&W>HWT+8?.62:.06,p=Math.abs(d)-(W-tyre);if(p>best){best=p;bx=x;bz=z;sg=Math.sign(d);c.sunger=tyre>.5;}}
  if(best<=0)return;
  // n: duvardan piste doğru
  const nx=-c.tz*sg,nz=c.tx*sg;const pz=Math.min(best,.35);c.x+=nx*pz;c.z+=nz*pz;c.d-=sg*pz;
  const[vx,vz]=hiz(c,bx,bz),vn=vx*nx+vz*nz;if(vn>=0)return;const e=c.sunger?.10:.16,kn=kol(c,bx,bz,nx,nz),J=-(1+e)*vn/kn;darbe(c,bx,bz,nx,nz,J);
  const tx=-nz,tz=nx,vt=vx*tx+vz*tz,Jt=clamp(-vt/kol(c,bx,bz,tx,tz),-J*(c.sunger?.45:.26),J*(c.sunger?.45:.26));darbe(c,bx,bz,tx,tz,Jt);
  const dv=J/P.M;c.hvv+=Math.min(1.1,dv*.05);c.scrape=Math.min(1,Math.abs(vt)/40);c.scr={x:bx,z:bz};if(dv>.35)hasarVer(c,bx,bz,dv*(c.sunger?.72:1),nx,nz,E);
}
const HWT=6.6;
const ucg=c=>{const f=on(c),r=-2.55,fx=Math.sin(c.yaw),fz=Math.cos(c.yaw);return{fx,fz,cx:c.x+fx*(f+r)/2,cz:c.z+fz*(f+r)/2,hl:(f-r)/2,hw:.97,m:(f+r)/2};};
const kose=b=>[[1,1],[-1,1],[1,-1],[-1,-1]].map(([s,q])=>[b.cx+b.fx*q*b.hl+b.fz*s*b.hw,b.cz+b.fz*q*b.hl-b.fx*s*b.hw]);
export function aracArac(a,b,E){
  const dx=b.x-a.x,dz=b.z-a.z;if(dx*dx+dz*dz>36)return false;const A=ucg(a),B=ucg(b),ex=B.cx-A.cx,ez=B.cz-A.cz;let mp=1e9,nx=0,nz=0;
  for(const[ux,uz]of[[A.fx,A.fz],[A.fz,-A.fx],[B.fx,B.fz],[B.fz,-B.fx]]){
    const r=o=>Math.abs(o.fx*ux+o.fz*uz)*o.hl+Math.abs(o.fz*ux-o.fx*uz)*o.hw,q=ex*ux+ez*uz,p=r(A)+r(B)-Math.abs(q);if(p<=0)return false;if(p<mp){mp=p;const s=q<0?-1:1;nx=ux*s;nz=uz*s;}}
  // temas noktası: diğerinin içinde kalan köşelerin ortalaması
  let px=0,pz=0,k=0;const ic=(o,x,z)=>{const u=x-o.cx,w=z-o.cz;return Math.abs(u*o.fx+w*o.fz)<o.hl+.03&&Math.abs(u*o.fz-w*o.fx)<o.hw+.03;};
  for(const[x,z]of kose(A))if(ic(B,x,z)){px+=x;pz+=z;k++;}for(const[x,z]of kose(B))if(ic(A,x,z)){px+=x;pz+=z;k++;}
  if(k){px/=k;pz/=k;}else{px=(A.cx+B.cx)/2;pz=(A.cz+B.cz)/2;}
  const h=Math.max(0,mp-.01)*.5;a.x-=nx*h;a.z-=nz*h;b.x+=nx*h;b.z+=nz*h;
  const L=c=>{const u=px-c.x,w=pz-c.z,fx=Math.sin(c.yaw),fz=Math.cos(c.yaw);return[clamp(u*fz-w*fx,-1.02,1.02),clamp(u*fx+w*fz,-2.6,2.78)];};
  const[ax,az]=L(a),[bx,bz]=L(b),va=hiz(a,ax,az),vb=hiz(b,bx,bz),rx=vb[0]-va[0],rz=vb[1]-va[1],vn=rx*nx+rz*nz;if(vn>=0)return false;
  const J=-(1+.14)*vn/(kol(a,ax,az,nx,nz)+kol(b,bx,bz,nx,nz));darbe(a,ax,az,-nx,-nz,J);darbe(b,bx,bz,nx,nz,J);
  const tx=-nz,tz=nx,vt=rx*tx+rz*tz,Jt=clamp(-vt/(kol(a,ax,az,tx,tz)+kol(b,bx,bz,tx,tz)),-J*.22,J*.22);darbe(a,ax,az,-tx,-tz,Jt);darbe(b,bx,bz,tx,tz,Jt);
  const dv=J/P.M;if(dv>.35){if(!a.net)hasarVer(a,ax,az,dv,-nx,-nz,E);if(!b.net)hasarVer(b,bx,bz,dv,nx,nz,E);a.temas=b.temas=E.t;a.son=b;b.son=a;}return dv;
}
