import * as THREE from 'three';
import {makePipe} from './boru.js';
import {buildTrack,HW} from './track.js';
import {buildWorld,patchFog,hookMats} from './world.js';
import {makeCar,TEAMS,REFL} from './car.js';
import {buildFx} from './fx.js';
import {buildAudio} from './audio.js';
import {clamp,lerp,sstep,SUN} from './util.js';
import {IKINCI,VURGU} from './car.js';
import {havaPlan,havaAn,dogruLastik,lastikTut} from './hava.js';
import {pitHesap,pitDevral,PITSIZ} from './pit.js';
import {buildEkip} from './ekip.js';
import {newState,tutunma} from './fizik.js';
import {pilotKur,KARAKTER} from './pilot.js';
import {ilerlet,kurtar} from './yaris.js';
import {buildEnkaz} from './enkaz.js';
import {buildKayit} from './tekrar.js';
import {buildYagmur} from './yagmur.js';
import {agKur,ayarAl,temizAd,temizKod,EN_COK} from './ag.js';
import {UZAK,durumYaz,durumAl,yerelYap} from './uzak.js';

const $=id=>document.getElementById(id),DEMO=location.hash.includes('demo');
const wrap=a=>{a=(a+Math.PI)%(2*Math.PI);return a<0?a+Math.PI:a-Math.PI;};
const damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt));
const fmt=t=>t==null||!isFinite(t)?'–':`${Math.floor(t/60)}:${(t%60).toFixed(3).padStart(6,'0')}`;

let rf,cc,rface=0;
let R,scene,cam,pipe,W,T,fx,au,enk,yag,kay,ekip,hepsi=[],cars=[],me,foc; // hepsi: 12 araç, cars: bu yarışta pistte olanlar
const G={mode:'menu',t:0,clock:0,cam:0,diff:1,team:0,tur:3,hava:0,hasar:2,des:0,lapTimes:[],best:null,goAt:0,lights:0,shake:0,fov:60,fade:0,hurt:0,intro:0,rp:null,mod:'yaris',y:null,kendi:null,plan:[]};
const inp={l:0,r:0,u:0,d:0,hb:0,ers:0,st:0,th:0,br:0};
const HV={bulut:0,yagis:0,su:0,kala:Infinity}; // o anki hava
const E={wet:0,yagis:0,hasar:2,ev:[],t:0},S={cars:null,T:null,E,t:0,ctl:null,destek:null};
const DESTEK=[{tc:2,abs:1,esc:1,cs:1,fren:1},{tc:1,abs:1,esc:.6,cs:.85},{tc:0,abs:0,esc:0,cs:.4}],TEMPO=[.875,.93,.98],GRID_ME=7;

/* ---------- kurulum ---------- */
function init(){
  R=new THREE.WebGLRenderer({canvas:$('c'),antialias:false,powerPreference:'high-performance'});R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;R.toneMapping=THREE.NoToneMapping;R.outputColorSpace=THREE.LinearSRGBColorSpace;
  R.info.autoReset=false;patchFog();scene=new THREE.Scene();cam=new THREE.PerspectiveCamera(60,1,.25,7500);cam.layers.enable(1);
  T=buildTrack();W=buildWorld(R,scene,T);fx=buildFx(scene);au=buildAudio();enk=buildEnkaz(scene,T);yag=buildYagmur(scene);ekip=buildEkip(scene,T,VURGU);
  for(let id=0;id<12;id++){const c=makeCar(TEAMS[id%6],id>5?1:0);scene.add(c.root);hepsi.push(Object.assign(c,{id,ti:id%6,ad:(id>5?IKINCI[id-6]:TEAMS[id]).ad,drv:(id>5?IKINCI[id-6]:TEAMS[id]).drv},newState(),{lost:new Set()}));}
  S.cars=cars=hepsi;S.T=T;kay=buildKayit(hepsi.length);
  rf=new THREE.WebGLCubeRenderTarget(160,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});cc=new THREE.CubeCamera(.4,4000,rf);cc.coordinateSystem=R.coordinateSystem;cc.updateCoordinateSystem();REFL.uCube.value=rf.texture;
  pipe=makePipe(R);hookMats(scene);W.bakeFar(cars.map(c=>c.root));
  G.pr=Math.min(devicePixelRatio||1,1.5);resize();addEventListener('resize',resize);
  try{const k=JSON.parse(localStorage.getItem('altinviraj')||'{}');for(const q of['diff','team','tur','hava','hasar','des'])if(Number.isInteger(k[q]))G[q]=k[q];}catch{}
  ui();havaKur();setGrid();
  R.compile(scene,cam);
}
/* hava: 0 güneşli, 1 yağmurlu, 2 değişken. Yarışta plan yarış saatiyle okunur, menüde seçimin görüntüsü durur */
function havaKur(){const m=G.mode==='menu';G.plan=m?[]:G.y?G.y.plan:havaPlan(G.hava,G.tur);if(m)Object.assign(HV,G.hava===1?{bulut:1,yagis:1,su:1}:{bulut:G.hava?.52:0,yagis:0,su:0},{kala:Infinity});else havaAn(G.plan,0,HV);G.hm=0;
  /* örnek sayısı yarış içinde değişmez; yağmurlu kare açılışta bir kez çizilir ki yağmur başlarken ekran takılmasın */
  pipe.samples(HV.su||G.plan.length?2:4);if(G.plan.length&&!G.isindi){G.isindi=true;isit();}havaYaz(true);}
function isit(){const o={...HV},f=pipe.u.fade.value;Object.assign(HV,{bulut:1,yagis:1,su:1});havaYaz(true);yag.update(.016,cam,0,0,1);ekip.kok.visible=true;pipe.u.fade.value=0;pipe.u.dr.value=.5;pipe.render(scene,cam,.016);pipe.u.fade.value=f;Object.assign(HV,o);}
function havaYaz(tam){E.wet=HV.su;E.yagis=HV.yagis;W.setHava(HV,tam);pipe.u.wt.value=HV.bulut;pipe.u.ss.value=HV.su>.015?HV.su:0;if(tam)G.rfOK=false;}
function havaAdim(t){havaAn(G.plan,t,HV);havaYaz(false);}
function resize(){const w=innerWidth,h=innerHeight;cam.aspect=w/h;cam.updateProjectionMatrix();R.setPixelRatio(G.pr);R.setSize(w,h,false);pipe.setSize(w*G.pr,h*G.pr);}

/* ---------- yarış kurulumu ---------- */
function setGrid(){
  const las=G.hava===1?1:0; // yarışa hangi lastikle çıkılır
  const y=G.y,kim=c=>y?.kim.find(o=>o.takim===c.id);me=foc=hepsi[y?y.kim.find(o=>o.no===A.ben).takim:G.team];let order;
  if(y)order=y.grid.map(i=>hepsi[i]);else if(G.mod==='serbest')order=[me];
  else{order=hepsi.filter(c=>c!==me).map(c=>[c,KARAKTER[c.id].hiz+(Math.random()-.5)*.022]).sort((a,b)=>b[1]-a[1]).map(a=>a[0]);order.splice(GRID_ME,0,me);}
  cars=S.cars=hepsi.filter(c=>order.includes(c));for(const c of hepsi)c.root.visible=false;$('hud').style.setProperty('--n',G.mod==='serbest'&&!y?0:cars.length);
  order.forEach((c,k)=>{const g=W.grid[k],p=T.at(g.s);c.onar();c.lastik(las);c.uzak(false);Object.assign(c,newState(),{isMe:c===me,las,las0:las,pit:null,pitD:PITSIZ,pitL:null,pitSay:0,pitHay:false,pitCik:false,jk:0,prog:g.s,s:(g.s+T.L)%T.L,d:g.d,x:p.x+p.tz*g.d,z:p.z-p.tx*g.d,y:p.y,idx:p.i,yaw:Math.atan2(p.tx,p.tz),sl:p.slope,wl:p.wl,wr_:p.wr,tx:p.tx,tz:p.tz,tk:p.k,ry:0,
      lost:new Set(),lap:0,done:null,bitti:false,bittiT:0,out:false,outT:0,gizli:false,hayalet:false,duyuru:false,eksik:0,rpm:4200,gear:1,react:0,lapStart:0,laps:[],brk:false,duman:0,scrape:0,kurt:0,sonD:-9,heat:0,ctl:null,start:k+1,net:false,no:null});
    c.w.forEach(w=>w.T=las?52:80);c.root.visible=true;pilotKur(c,c===me?.94:TEMPO[G.diff]);c.name=c.abbr=c.ad;
    if(y){const o=kim(c),var_=o&&(c===me||!A.ev()||A.kisi(o.no)?.yarista);if(o)c.name=c.abbr=o.ad;c.no=var_?o.no:null;if(c!==me&&(var_||!A.ev()))Object.assign(c,UZAK);}});
  S.t=0;S.tur=G.tur;S.destek=DESTEK[G.des];E.hasar=G.hasar;E.ev.length=0;enk.clear();kay.temizle();
  G.order=order;Object.assign(G,{raceT:0,lapTimes:[],best:null,bestTrace:null,trace:[],finAt:null,last:null,delta:null,wrongT:0,stuck:0,tamir:0,hay:0,outAt:null,rp:null,lider:null});
  for(const c of cars)place(c,0);fx.clear();buildRows();if(G.mode==='menu')vitrin();
}
/* menüde seçilen araba peribacalarının önünde durur */
const VIT={s:2600,d:0,a:-.42,yon:.98,h:1.12};
function vitrin(){const c=me,p=T.at(VIT.s);Object.assign(c,{x:p.x+p.tz*VIT.d,z:p.z-p.tx*VIT.d,y:p.y,s:VIT.s,d:VIT.d,idx:p.i,sl:p.slope,yaw:Math.PI/2-VIT.a-VIT.yon});place(c,0);G.rfOK=false;}
/* ---------- darbe ve kopma olayları ---------- */
const rnd=k=>(Math.random()-.5)*k;
function olaylar(){ // simülasyon olaylarını kaydedilebilir hale çevir, uygula
  for(const e of E.ev){const c=e.c;if(e.k==='lastik'){olayYap({k:'l',ci:c.id,v:e.v});continue;}if(e.k==='onar'){olayYap({k:'o',ci:c.id});continue;}const s=Math.sin(c.yaw),q=Math.cos(c.yaw),x=c.x+q*e.lx+s*e.lz,z=c.z-s*e.lx+q*e.lz;
    if(e.k==='darbe'){if(e.dv<1.4&&S.t-c.sonD<.18)continue;c.sonD=S.t;const r={k:'d',ci:c.id,x,y:c.y,z,lx:e.lx,lz:e.lz,dv:e.dv,nl:e.nx*q-e.nz*s,nf:e.nx*s+e.nz*q,vx:c.vx,vz:c.vz};olayYap(r);}
    else{const t=e.p[0]==='w'?+e.p[1]:-1,dv=Math.min(e.dv,22),up=t>=0?2.5+dv*.22:1.2+dv*.20+Math.random()*2;const r={k:'p',ci:c.id,p:e.p,yaw:c.yaw,x:c.x,y:c.y+.02,z:c.z,idx:c.idx,v:[c.vx*(.72+Math.random()*.3)+e.nx*dv*.25+rnd(4),up,c.vz*(.72+Math.random()*.3)+e.nz*dv*.25+rnd(4)],w:[rnd(9+dv),rnd(9+dv),rnd(9+dv)]};
      if(t>=0){const w=c.wheels[t];r.x+=q*w.x+s*w.z;r.z+=-s*w.x+q*w.z;r.y+=.36;const o=Math.max(12,c.v/.36*.8);r.w=[q*o+rnd(6),rnd(8),-s*o+rnd(6)];const sg=w.x>0?1:-1;r.v[0]+=q*sg*3.5;r.v[2]-=s*sg*3.5;}
      olayYap(r);}}
  E.ev.length=0;}
function olayYap(r){kay.olay(r);uygula(r);if(G.y&&A.rol)A.olay(r);}
const yq=new THREE.Quaternion(),yu=new THREE.Vector3(0,1,0);
function uygula(r,sessiz){const c=hepsi[r.ci];if(r.k==='o'){c.onar();c.lastik(c.las);c.lost=new Set();return;}if(r.k==='l'){c.las=r.v;c.lastik(r.v);return;}
  if(r.k==='d'){if(G.hasar&&r.dv>1.7){const f=Math.min(.30,.05+r.dv*.016);c.ez1(clamp(r.lx,-.7,.7),.36,clamp(r.lz,-2.3,2.5),r.nl*f,-.02-f*.12,r.nf*f,.30+Math.min(.34,r.dv*.022));}
    if(sessiz)return;hitFx(c,r.x,r.z,r.dv/13,r.vx,r.vz);if(r.dv>2)enk.kirik(r.x,r.y+.3,r.z,r.vx*.6,2+r.dv*.12,r.vz*.6,Math.min(46,Math.round(r.dv*4)),c.team.a);
    if(r.dv>5)for(let i=0;i<Math.min(16,r.dv);i++)fx.puff(r.x+rnd(1.4),r.y+.3,r.z+rnd(1.4),r.vx*.25+rnd(5),1+Math.random()*2,r.vz*.25+rnd(5),.7,4.5,1+Math.random()*1.2,[.42,.38,.34],.34);return;}
  c.lost.add(r.p);const par=c.kopar(r.p);if(c===me&&!sessiz&&G.mode==='race'&&!c.out&&(r.p==='fwL'||r.p==='fwR'||r.p==='rw'))setTimeout(()=>{if(G.mode==='race'&&!me.out&&me.lost.size)mesaj(`${me.lost.has('rw')?'Arka':'Ön'} kanat kırık, ${pitTamir()?'E ile pite gir':'R ile tamir et'}`,'sari',3.4);},600);if(sessiz||!par.length)return;yq.setFromAxisAngle(yu,r.yaw);enk.ekle({par,teker:r.p[0]==='w',p:[r.x,r.y,r.z],q:yq.toArray(),v:r.v,w:r.w,idx:r.idx});const d=Math.hypot(r.x-foc.x,r.z-foc.z);if(d<70)au.parca(1-d/75);}
function hitFx(c,x,z,k,vx=c.vx,vz=c.vz){k=Math.min(1,k);const d=Math.hypot(x-foc.x,z-foc.z);if(d<70)au.crash(k*(1-d/90));if(c===foc){G.shake=Math.max(G.shake,k*1.5);if(G.mode!=='tekrar')G.hurt=Math.max(G.hurt,k*.8);}
  for(let i=0;i<8+k*34;i++)fx.spark(x,c.y+.2+Math.random()*.4,z,vx*.5+rnd(12),Math.random()*6,vz*.5+rnd(12));}
/* ---------- yerleştirme ve görsel süspansiyon ---------- */
const at1={},GEAR=[0,16,25,35,46,57,68,79,99];
function drivetrain(c,dt){let g=c.gear;const v=c.v,vw=c.w[2].on&&c.w[3].on?Math.abs(c.w[2].om+c.w[3].om)*.18:v;if(v>GEAR[g]*.985&&g<8){g++;c.sh=.05;c.cut=.045;if(v>20)c.pop=.07;}else if(g>1&&v<GEAR[g-1]*.80){g--;c.sh=.04;if(v>24)c.pop=.06;}if(g!==c.gear){c.gear=g;if(c===foc&&G.mode!=='menu')au.shift();}
  c.sh=Math.max(0,(c.sh||0)-dt);let r=4600+8000*clamp(vw/GEAR[g],0,1.04);if(v<9)r=Math.max(r,c.isMe&&G.mode==='grid'?5000+inp.th*6200+Math.sin(G.clock*40)*inp.th*350:4600+(c.th||0)*4200*(1-v/18));if(c.sh>0)r-=1400;if(c.out&&v<3)r=0;c.rpm=damp(c.rpm,r,22,dt);}
const up=new THREE.Vector3(0,1,0),qa=new THREE.Quaternion(),qb=new THREE.Quaternion(),qx=new THREE.Vector3(1,0,0);
/* fizik durumunu ekrana taşı: gövde süspansiyonla yaylanır, tekerler zemini izler */
function place(c,dt){const r=c.root,live=G.mode!=='tekrar';r.visible=!c.gizli;if(c.gizli)return;
  r.position.set(c.x,c.y,c.z);qa.setFromAxisAngle(up,c.yaw);qb.setFromAxisAngle(qx,-Math.atan(c.sl||0));r.quaternion.copy(qa).multiply(qb);
  const kv=Math.min(1,c.v/40),b=Math.sin(G.clock*61+c.id)*.0016*kv,by=clamp(c.hv*1.25,-.16,.3)+b,rx=c.pt*1.35,rz=c.rl*1.5;c.body.rotation.set(rx,0,rz);c.far.rotation.set(rx,0,rz);
  const ser=c.pitD>=0;c.jk=damp(c.jk||0,ser&&c.pitD>.14?.10:0,ser?16:22,dt||.016);c.body.position.y=c.far.position.y=by+c.jk;const uz=Math.hypot(c.x-cam.position.x,c.z-cam.position.z)*Math.tan(cam.fov*.00873)*1.73;c.uzak(c!==foc&&uz>(c.far.visible?34:40));
  c.wheels.forEach((w,i)=>{const p=c.w[i];if(live&&dt)p.gor=(p.gor||0)+clamp(p.om,-90,240)*dt;else if(dt)p.gor=(p.gor||0)+(c.hb&&!w.f?0:c.vf/.36*dt);if(w.f)w.piv.rotation.y=c.steer*1.05;w.piv.position.y=.36+c.jk+(live&&p.on?p.h||0:0);w.piv.visible=!c.lost.has('w'+i)&&!(ser&&c.pitD>.46&&c.pitD<1.29);w.w.rotation.x=(p.gor||0)%6.2832;w.piv.rotation.z=(w.x>0?1:-1)*(w.f?-.045:-.022);});
  c.wheelS.rotation.z=-c.steer*3.2;c.helm.rotation.z=c.rl*2-clamp((c.lat||0)*.0016,-.09,.09);c.helm.rotation.y=c.steer*.8;c.helm.rotation.x=clamp((c.acc||0)*-.0018,-.05,.09);
  const bl=c.brk||((HV.su>.25||c.pitD>PITSIZ)&&Math.sin(G.clock*26)>0)||(Math.sin(G.clock*30)>0&&c.v>20&&c.th<.5);c.heat=damp(c.heat||0,c.brk&&c.v>18?1:0,c.brk?2.2:.55,dt);c.heatM.color.setRGB(4.6*c.heat**1.6,1.15*c.heat**2.4,.16*c.heat**3);c.pop=Math.max(0,(c.pop||0)-dt);c.flame.visible=c.pop>0;if(c.pop>0){const q=.5+Math.random()*.8;c.flame.position.z=(q-1)*.2;c.flameM.color.setRGB(5*q,2*q,.7*q);}c.lampM.color.setRGB(bl?7:.45,bl?.12:.008,bl?.06:.008);
}
function trails(c,dt){if(c.gizli)return;const v=c.v,near=(c.x-cam.position.x)**2+(c.z-cam.position.z)**2<(cam.fov<40?90000:32000);if(!near)return;const live=G.mode!=='tekrar',s=Math.sin(c.yaw),q=Math.cos(c.yaw);
  // motoru yanan araçtan duman
  if(c.out&&(c.dmg.eng>.15||c.lost.has('nose')||c.lost.has('podL')||c.lost.has('podR'))&&Math.random()<dt*16){const l=.10+Math.random()*.14;fx.puff(c.x-s*.9+rnd(.5),c.y+.7,c.z-q*.9+rnd(.5),c.vx*.4+rnd(.8)+.8,1.5+Math.random()*1.2,c.vz*.4+rnd(.8),.45,1.9,2.4+Math.random()*1.6,[l,l,l*1.05],.42);}
  if(v<2.5){c.duman=0;return;}let mk=0;const wet=HV.su,near2=(c.x-cam.position.x)**2+(c.z-cam.position.z)**2<6400;
  for(let w=0;w<4;w++){const f=w<2,p=c.w[w],W0=c.wheels[w],x=c.x+q*W0.x+s*W0.z,z=c.z-s*W0.x+q*W0.z,gr=p.srf>2&&live;
    if(live&&!p.on||c.lost.has('w'+w)){if(v>4&&Math.random()<dt*90)for(let i=0;i<2;i++)fx.spark(x,c.y+.06,z,c.vx*.6+rnd(4),.8+Math.random()*3,c.vz*.6+rnd(4));fx.skid(c.id*4+w,x,c.y+.022,z,q,-s,.05,.5);continue;}
    let k=live?clamp((p.rho-1.28)*.85,0,1)*Math.min(1,p.sv/3.5):(f?0:c.duman);if(live&&p.lock)k=Math.max(k,.75);if(gr)k=0;mk=Math.max(mk,k);
    fx.skid(c.id*4+w,x,c.y+.022,z,q,-s,f?.13:.18,wet>.45?0:k*(f?.6:.8)*(1-wet*1.6));
    if(k>.22&&wet<.35&&Math.random()<k*dt*62*(1-wet*2)){const l=.55+Math.random()*.2;fx.puff(x,c.y+.18,z,c.vx*.22+rnd(2.4),.5+Math.random()*1.1,c.vz*.22+rnd(2.4),.7,3.6+Math.random()*2.4,.9+Math.random()*.9,[l*1.08,l*.98,l*.95],.24*Math.min(1,k*1.2));}
    if(gr&&!f&&Math.random()<dt*Math.min(60,v*2)){const g=p.srf===4,l=.7+Math.random()*.4;fx.puff(x,c.y+.12,z,c.vx*.35+rnd(4),1.2+Math.random()*2.2,c.vz*.35+rnd(4),g?.6:.4,g?3.4:2.0,.6+Math.random()*.8,g?[.62*l,.50*l,.34*l]:[.30*l,.27*l,.13*l],g?.42:.30);}
    // ıslakta su perdesi
    if(wet>.12&&v>11&&!gr&&!f){const own=c===foc&&G.mode==='race'&&!G.tv,a=(own?.028:.088)*Math.min(1,wet*1.25);if(Math.random()<dt*Math.min(own?6:near2?13:6,v*.24)){const l=.60+Math.random()*.14;fx.puff(x-s*.4,c.y+.22,z-q*.4,c.vx*.42+rnd(3),1.1+Math.random()*(1.2+v*.022),c.vz*.42+rnd(3),.55,4.6+v*.024,.75+Math.random()*.6,[l*.95,l,l*1.06],a*Math.min(1,v/45));}}}
  c.duman=live?mk:c.duman;
  // taban ve duvar kıvılcımı
  const sp=live?Math.min(1,c.bottom*.55)+(c.surf==='kerb'&&v>34?.25:0):0;if(wet<.3&&Math.random()<sp*dt*60)for(let i=0;i<3;i++)fx.spark(c.x-s*1.7+rnd(.6),c.y+.05,c.z-q*1.7,c.vx*.55+rnd(5),.8+Math.random()*3.4,c.vz*.55+rnd(5));
  if(live&&c.scrape>.05){const e=c.scr;if(Math.random()<c.scrape*dt*80)for(let i=0;i<4;i++)fx.spark(c.x+q*e.x+s*e.z,c.y+.35,c.z-s*e.x+q*e.z,c.vx*.6+rnd(6),Math.random()*4,c.vz*.6+rnd(6));c.scrape*=Math.exp(-dt*9);}
}
/* ---------- kamera ---------- */
const cs={yaw:0,p:new THREE.Vector3(),l:new THREE.Vector3(),init:false},vt=new THREE.Vector3(),vl=new THREE.Vector3();
let tvI=0,tvP=new THREE.Vector3(),tvAt=-99;
function camera(dt){const c=foc,rp=G.rp,kc=rp?[9,0,1,8][rp.cam]:G.cam,s=Math.sin(c.yaw),q=Math.cos(c.yaw),k=Math.min(1,c.v/88);let fov=60;cam.up.set(0,1,0);
  const hideHelm=false;c.helm.visible=true;
  if(G.mode==='menu'){const a=VIT.a+Math.sin(G.clock*.09)*.24,r=9.4,w=innerWidth>900?clamp($('kutu').getBoundingClientRect().right/innerWidth,0,.6):0;fov=36;cam.position.set(c.x+Math.cos(a)*r,c.y+1.02+Math.sin(G.clock*.13)*.22,c.z+Math.sin(a)*r);vl.set(c.x,c.y+VIT.h,c.z);cam.lookAt(vl);cam.translateX(-r*Math.tan(fov*.00873)*cam.aspect*w);}
  else if(G.mode==='intro'){const u=clamp(G.intro/4.2,0,1);if(u<.5){const e=u/.5,p=T.at(18-e*26,at1);cam.position.set(p.x+p.tz*-4.6,p.y+1.1+e*.8,p.z+p.tx*4.6);const o=T.at(-34-e*8,at1);vl.set(o.x,o.y+.8,o.z);cam.lookAt(vl);fov=46;}else{const e=(u-.5)/.5,f=e*e*(3-2*e),p=T.at(-26-f*18,at1);cam.position.set(p.x+p.tz*(5.4-f*2),p.y+9-f*5.4,p.z-p.tx*(5.4-f*2));const o=T.at(40-f*20,at1);vl.set(o.x,o.y+2,o.z);cam.lookAt(vl);fov=56;}}
  else if(c.pitD>=0&&(kc===0||kc===3||kc===9)){const P=T.pit,e=Math.min(1,c.pitD/6),p=T.at(c.s+7.6-e*2.4,at1),d=P.kutuD-4.3-e*.6;cam.position.set(p.x+p.tz*d,p.y+3.5+e*.3,p.z-p.tx*d);vl.set(c.x+s*.35,c.y+.45,c.z+q*.35);cam.lookAt(vl);fov=43;cs.init=false;if(!cs.kutu){cs.kutu=true;G.fov=fov;pipe.cut();}}
  else if(rp?rp.cam===0:(G.mode==='done'&&!DEMO||G.tv)){ if(G.clock-tvAt>7||Math.hypot(tvP.x-c.x,tvP.z-c.z)>150){tvAt=G.clock;tvI++;const sd=tvI%2?1:-1,p=T.at(c.s+30+c.v*1.3,at1),pl=c.pitD>PITSIZ,w=pl?sd*12.6:(sd>0?p.wl:p.wr)-1.6;tvP.set(p.x+p.tz*sd*w,p.y+(pl?2.7:tvI%3?1.3:4.8),p.z-p.tx*sd*w);}
    cam.position.copy(tvP);vl.set(c.x+c.vx*.04,c.y+.6,c.z+c.vz*.04);cam.lookAt(vl);fov=clamp(720/Math.max(8,cam.position.distanceTo(vl)),12,58);}
  else if(kc===8){const a=Math.atan2(c.vx||s,c.vz||q);cs.h=cs.h==null?a:cs.h+wrap(a-cs.h)*(1-Math.exp(-1.2*dt));const D=17;cam.position.set(c.x-Math.sin(cs.h+.5)*D,c.y+15,c.z-Math.cos(cs.h+.5)*D);vl.set(c.x+c.vx*.12,c.y+.3,c.z+c.vz*.12);cam.lookAt(vl);fov=48;}
  else if(kc===0||kc===3){const far=kc===3;const va=c.v>4?Math.atan2(c.vx,c.vz):c.yaw;const hd=c.yaw+wrap(va-c.yaw)*(c.vf<-1?0:.55);if(!cs.init){cs.yaw=hd;cs.init=true;}cs.yaw+=wrap(hd-cs.yaw)*(1-Math.exp(-(6.2+k*4)*dt));
    const D=(far?8.6:5.9)+k*.5+clamp(c.acc||0,-30,14)*.022*(cs.a=damp(cs.a||0,1,3,dt)),H=far?3.0:1.92;const sy=Math.sin(cs.yaw),cy=Math.cos(cs.yaw);cs.y=damp(cs.y??c.y,c.y,18,dt);if(Math.abs(cs.y-c.y)>2)cs.y=c.y;cs.D=damp(cs.D??D,D,5,dt);
    const p2=T.at(c.s+9,at1);cam.position.set(c.x-sy*cs.D,cs.y+H-(c.sl||0)*4.5,c.z-cy*cs.D);vl.set(c.x+sy*7,cs.y+.72+(c.sl||0)*7,c.z+cy*7);cam.lookAt(vl);cam.rotateZ(clamp((c.lat||0)*.0009,-.035,.035));fov=(far?56:59)+k*k*22+(c.boost?4:0);}
  else if(kc===1){cam.position.set(c.x-s*.33,c.y+1.10+c.body.position.y,c.z-q*.33);vl.set(c.x+s*14,c.y+.72+(c.sl||0)*14,c.z+q*14);cam.lookAt(vl);cam.rotateZ(clamp((c.lat||0)*.0012,-.05,.05));fov=66+k*14;}
  else{cam.position.set(c.x+s*2.05,c.y+.62,c.z+q*2.05);vl.set(c.x+s*20,c.y+.58+(c.sl||0)*18,c.z+q*20);cam.lookAt(vl);fov=68+k*16;}
  if(cs.kutu&&!(c.pitD>=0)){cs.kutu=false;cs.D=undefined;G.fov=fov;pipe.cut();}
  if(G.mode!=='menu'&&G.mode!=='intro'){const sh=G.shake*.16+k*k*.010+(c.surf==='kerb'?.022*k:c.surf!=='yol'?.045*k:0),t=G.clock;cam.position.y=Math.max(cam.position.y+(Math.sin(t*71)+Math.sin(t*113))*.5*sh,c.y+.3);cam.rotateX((Math.sin(t*83)+Math.sin(t*47))*.10*sh);cam.rotateY(Math.sin(t*59)*.10*sh);}
  G.fov=G.mode==='race'||G.mode==='grid'||rp&&rp.cam?damp(G.fov,fov,5,dt):fov;if(Math.abs(cam.fov-G.fov)>.01){cam.fov=G.fov;cam.updateProjectionMatrix();}cam.updateMatrixWorld();
}
/* ---------- akış ---------- */
const mesaj=(t,cl='',d=2.4)=>{const m=$('msg');m.innerHTML='';const e=document.createElement('div');e.className=cl;e.textContent=t;m.append(e);clearTimeout(mesaj.t);mesaj.t=setTimeout(()=>m.innerHTML='',d*1000);};
const gizle=(...k)=>k.forEach(i=>$(i).classList.add('hide')),goster=(...k)=>k.forEach(i=>$(i).classList.remove('hide'));
const serbest=()=>G.mod==='serbest'&&!G.y,simdi=()=>(performance.now()-G.y.t0)/1000;
// serbest sürüş ve online yarış ayarları geçici değiştirir, menüye dönünce oyuncunun kendi seçimi geri gelir
function ayarDon(){if(G.kendi){Object.assign(G,G.kendi);G.kendi=null;}}
function ayarGec(a){G.kendi={diff:G.diff,tur:G.tur,hava:G.hava,hasar:G.hasar};Object.assign(G,a);}
function yesil(){G.mode='race';G.raceT=0;S.t=0;W.setLights(0);$('lights').classList.add('hide');}
function start(y=null){ayarDon();G.y=y;if(y){y.t0=performance.now();y.go=8.7+y.son;ayarGec(y.ayar);}else if(serbest())ayarGec({tur:Infinity});
  au.start();au.pause(false);gizle('menu','res','pause','rep','warn');G.mode='intro';havaKur();setGrid();G.intro=0;G.fade=0;G.paused=false;W.setLights(0);G.pos0=GRID_ME+1;cs.init=false;cs.y=undefined;document.activeElement?.blur();
  $('pitsay').classList.add('hide');$('hud').classList.toggle('serbest',serbest());G.tamir=0;if(serbest()){yesil();$('hud').classList.remove('off');G.fov=60;mesaj('Serbest sürüş');}ipucu(true);}
function toMenu(){const oda=G.y&&A.rol;ayarDon();G.y=null;gizle('res','pause','rep','lights','warn');goster('menu');$('hud').classList.add('off');G.mode='menu';G.paused=false;au.pause(false);havaKur();setGrid();W.setLights(0);G.fade=0;if(oda)A.lobi();bilgi('');panel();}
function pause(p){if(!['race','grid','intro'].includes(G.mode))return;G.paused=p;$('pause').classList.toggle('hide',!p);if(!G.y)au.pause(p);
  tx('ph',G.y?'Yarış sürüyor':'Duraklatıldı');tx('pp',!G.y?'Devam etmek için P tuşuna bas.':!A.rol?'Bağlantı koptu, yarış botlarla sürüyor.':A.ev()?'Online yarış durmaz. Odaya dönersen yarış herkes için biter.':'Online yarış durmaz. Odaya dönersen aracını bilgisayar sürer.');
  $('again2').classList.toggle('hide',!!G.y);tx('tomenu2',G.y&&A.rol?'Odaya dön':'Menü');}
/* gerçekçi hasarda kanat pitte değişir; hafif hasarda ve serbest sürüşte R yerinde tamir eder */
const pitTamir=()=>G.hasar===2&&!serbest();
function rescue(c){if(c.out&&!serbest()||G.tamir>0||c.pit)return;const kir=!pitTamir()&&(c.out||c.lost.size||Object.values(c.dmg).some(x=>x>.08));kurtar(c,T,kir?0:Math.min(12,c.v));c.hayalet=true;G.hay=kir?6:2;if(kir){G.tamir=4;for(const k in c.dmg)c.dmg[k]=0;c.out=c.duyuru=false;c.outT=0;for(const w of c.w)w.on=true;olayYap({k:'o',ci:c.id});mesaj('Araç tamir ediliyor','',3.6);}G.fade=.2;cs.init=false;G.stuck=0;G.wrongT=0;}
function finish(){G.mode='done';$('pitsay').classList.add('hide');G.finAt=G.clock;tvAt=-99;$('hud').classList.add('off');setTimeout(()=>{if(G.mode==='done')showResults();},DEMO?1500:me.out?1200:3200);}
function rank(){const k=c=>c.done!=null?0:c.out?2:1;return[...cars].sort((a,b)=>k(a)-k(b)||(a.done!=null?(a.eksik-b.eksik||a.done-b.done):b.prog-a.prog));}
const yarisan=()=>cars.filter(c=>c.no!=null&&c!==me&&c.done==null&&!c.out).length;
function showResults(){sonucYaz();goster('res');$('again').focus();}
function sonucYaz(){const o=rank(),pos=o.indexOf(me)+1,l=o[0],t0=l.done??G.raceT+(G.tur*T.L-l.prog)/56;
  $('rt').textContent=me.out?'Yarış dışı kaldın':pos===1?'Kazandın!':pos<=3&&cars.length>3?`Podyum, ${pos}. sıra`:`${pos}. sırada bitirdin`;$('rs').textContent=me.out?`${Math.max(1,me.lap)}. turda aracın kullanılamaz hale geldi.`:`${me.start}. sıradan başladın. Yarış süresi ${fmt(me.done)}, en iyi turun ${fmt(G.best)}`;
  const ys=G.y&&A.rol?yarisan():0;if(ys)$('rs').textContent+=`. ${ys} kişi hâlâ yarışıyor${A.ev()?', odaya dönersen yarış onlar için de biter':''}.`;
  tx('again',!G.y?'Tekrar yarış':A.rol?'Odaya dön':'Menü');tx('tomenu',G.y&&A.rol?'Odadan çık':'Menü');$('tomenu').classList.toggle('hide',!!G.y&&!A.rol);$('izle').classList.toggle('hide',!!ys&&A.ev());
  $('rtb').innerHTML=o.map((c,i)=>{const f=c.done??G.raceT+(G.tur*T.L-c.prog)/56,g=c.out&&c.done==null?'Yarış dışı':G.y&&c.done==null?'Yarışta':c.eksik?`+${c.eksik} tur`:i?'+'+Math.max(0,f-t0).toFixed(3):fmt(f);return`<tr class="${c.isMe?'me':''}"><td>${i+1}</td><td><u style="background:${c.team.a}"></u>${c.name}${c.isMe&&!G.y?' (sen)':''}</td><td>${c.team.name}</td><td>${g}</td><td>${fmt(c.isMe?G.best:Math.min(...c.laps))}</td></tr>`;}).join('');}
function laps(c){if(c.done!=null||c.out)return;const L=Math.floor(c.prog/T.L)+1;if(c.prog>0&&L>Math.max(1,c.lap)&&c.lap>0){const lt=G.raceT-c.lapStart;c.lapStart=G.raceT;c.laps.push(lt);
    if(c.isMe){G.last=lt;const nb=G.best==null||lt<G.best;if(nb){G.best=lt;G.bestTrace=G.trace;}G.trace=[];const all=Math.min(...cars.flatMap(o=>o.laps));if(L===G.tur)mesaj('Son tur','hot',3);else if(L<G.tur)mesaj(lt<=all?`En hızlı tur ${fmt(lt)}`:`Tur ${fmt(lt)}`,lt<=all?'pur':'',3);if(L===G.tur)au.beep(880,.3,.12);}
    if((L>G.tur||G.lider)&&!c.net){c.done=G.raceT-(G.y?(c.prog-(L-1)*T.L)/Math.max(c.v,5):0);c.bitti=true;c.eksik=Math.max(0,G.tur-L+1);G.lider??=c;if(G.y&&A.rol)A.bittim({id:c.id,sure:c.done,iyi:Math.min(...c.laps),eksik:c.eksik});if(c.isMe)finish();}}
  if(c.prog>0||c.lap===0)c.lap=Math.max(c.lap,Math.max(1,L));}
/* pit çağrısı: E sırayla önerilen lastiği, ötekini, iptali seçer; pit yolunda son ana kadar lastik değişir */
const LASTIK=['kuru lastik','yağmur lastiği'],yarista=()=>G.mode==='race'&&!me.out&&!me.bitti;
function pitCagir(){if(!yarista()||G.tamir>0)return;const p=me.pit;
  if(p){if(me.pitD===-1&&p.f!=='cik'){p.las=1-p.las;au.beep(700,.1,.12);}return;}
  const o=pitHesap(me,S).las;me.pitL=me.pitL==null?o:me.pitL===o?1-o:null;au.beep(me.pitL==null?430:760,.12,.14);mesaj(me.pitL==null?'Pit iptal':`Pit çağrıldı: ${LASTIK[me.pitL]}`,me.pitL==null?'':'hot',2);}
/* yağmur ve pit duyuruları */
function pitHaber(){const H=G.hm||(G.hm={yag:HV.yagis>.02,pd:PITSIZ}),pd=me.pitD,kez=(k,s)=>{if(G.raceT<(H[k]??-1))return false;H[k]=G.raceT+s;return true;};
  if(HV.kala<18&&kez('bulut',60))mesaj('Bulutlar toplanıyor, yağmur yakın','',3);
  if(HV.yagis>.02!==H.yag){H.yag=!H.yag;mesaj(H.yag?'Yağmur başladı':'Yağmur dindi, yol kuruyor',H.yag?'pur':'',3);H.uyar=G.raceT+4;}
  if(yarista()&&!me.pit&&me.pitL==null&&(G.tur-me.lap>=1)&&dogruLastik(HV.su)!==me.las&&Math.abs(lastikTut(0,HV.su)-lastikTut(1,HV.su))>.025){const u=T.u(me.s);if(G.raceT>(H.uyar||0)&&(u>-1250&&u<-480&&kez('gir',30)||kez('ilk',1e9)))mesaj(me.las?'Yol kurudu, E ile kuru lastiğe geç':'Kuru lastik kayıyor, E ile pite gir','sari',4);}
  if(pd!==H.pd){const o=H.pd;H.pd=pd;
    if(o===PITSIZ&&pd===-1)ipucu(false),mesaj('Pit yolu, araç kendi gidiyor','',2.6);
    if(pd===-1&&o>=0){mesaj(`Pit ${me.sonPit.toFixed(1).replace('.',',')} saniye`,'hot',2.4);au.beep(1040,.35,.2);}
    if(pd===PITSIZ&&o===-1)mesaj('Direksiyon sende','hot',1.6);
    for(const t of[.04,1.30])if(o<t&&pd>=t)for(let i=0;i<4;i++)au.tabanca(i*.035);}
  const ser=pd>=0;$('pitsay').classList.toggle('hide',!ser);if(ser){tx('ps',pd.toFixed(1).replace('.',','));tx('pn',me.pit.hazir?'Yeşil yandı, gaza bas':me.pit.tamir?'Lastik ve kanat değişiyor':'Lastikler değişiyor');$('pitsay').classList.toggle('yesil',!!me.pit.hazir);}}
/* yarış dışı kalanlar: duyuru, sonra uzaktayken kaldırılır */
function disari(dt){for(const c of cars){if(!c.out||c.done!=null)continue;c.outT+=dt;if(!c.duyuru){c.duyuru=true;if(c===me&&serbest())mesaj('Araç dağıldı, yenisi geliyor','sari',2.6);else if(c===me){mesaj('Araç kullanılamaz, yarış dışısın','hot',4);G.outAt=G.raceT;}else if(G.mode==='race')mesaj(`Sarı bayrak: ${c.name} yarış dışı`,'sari',2.6);}
    if(c!==me&&c.outT>26&&Math.hypot(c.x-me.x,c.z-me.z)>150)c.gizli=true;}
  if(serbest()&&me.out&&me.outT>2.8)rescue(me);
  if(G.outAt!=null&&G.mode==='race'&&G.raceT-G.outAt>5)finish();}
/* ---------- tekrar izleme ---------- */
const HIZLAR=[1,.5,.25],KAMLAR=['Televizyon','Takip','Araç içi','Helikopter'];
function tekrarAc(){if(kay.sure<2)return;gizle('res','pause');goster('rep');G.mode='tekrar';G.paused=false;au.pause(false);G.rp={t:0,hiz:0,cam:0,dur:false,ev:0};foc=me;$('hud').classList.add('off');sar(0);}
function tekrarKapat(){gizle('rep');foc=me;G.rp.dur=true;G.mode='done';G.rp=null;goster('res');}
function sar(t){const r=G.rp;r.t=clamp(t,0,kay.sure);r.ev=0;for(const c of cars){c.onar();c.las=c.las0;c.lastik(c.las0);c.jk=0;c.lost=new Set();c.out=false;c.uzak(false);}enk.clear();fx.clear();
  while(r.ev<kay.ev.length&&kay.ev[r.ev].t<=r.t)uygula(kay.ev[r.ev++],true);cs.init=false;cs.h=null;tvAt=-99;pipe.cut();havaAn(G.plan,kay.oku(r.t,cars,T),HV);havaYaz(true);}
function tekrarAdim(dt){const r=G.rp,h=r.dur?0:dt*HIZLAR[r.hiz];r.t+=h;if(r.t>=kay.sure){r.t=kay.sure;r.dur=true;}
  havaAdim(kay.oku(r.t,cars,T));while(r.ev<kay.ev.length&&kay.ev[r.ev].t<=r.t)uygula(kay.ev[r.ev++]);for(const c of cars){if(c.lost.has('w0')||c.lost.has('w1')||c.lost.has('w2')||c.lost.has('w3'))c.out=true;place(c,h);if(h)trails(c,h);}enk.update(h,cars,null,null);ekip.update(cars,h,cam,G.clock);
  tx('rpt',`${fmt(r.t).slice(0,-4)} / ${fmt(kay.sure).slice(0,-4)}`);$('rpb').firstElementChild.style.width=(r.t/kay.sure*100).toFixed(2)+'%';tx('rpd',r.dur?'Oynat':'Durdur');tx('rph',HIZLAR[r.hiz]===1?'Normal hız':HIZLAR[r.hiz]===.5?'Yarım hız':'Çeyrek hız');tx('rpk',KAMLAR[r.cam]);tx('rpc',`${foc.name}, ${foc.team.name}`);return h;}
const rpc={d(){const r=G.rp;if(r.t>=kay.sure)sar(0);r.dur=!r.dur;},h(){G.rp.hiz=(G.rp.hiz+1)%3;},k(){G.rp.cam=(G.rp.cam+1)%4;cs.init=false;cs.h=null;tvAt=-99;pipe.cut();},c(n=1){const o=[...cars].filter(c=>!c.gizli).sort((a,b)=>b.prog-a.prog);foc=o[(o.indexOf(foc)+n+o.length)%o.length];cs.init=false;cs.h=null;tvAt=-99;pipe.cut();},g(s){sar(G.rp.t+s);}};
/* ---------- arayüz ---------- */
const SECIM={diff:['Rakipler',['Kolay','Orta','Zor'],[0,1,2]],tur:['Tur',['3','5','10'],[3,5,10]],hava:['Hava',['Güneşli','Yağmur','Değişken'],[0,1,2]],hasar:['Hasar',['Kapalı','Hafif','Gerçekçi'],[0,1,2]],des:['Sürüş desteği',['Tam','Orta','Kapalı'],[0,1,2]]};
const MOD={yaris:['Peri Vadisi, Kapadokya. 11 rakibin var, sekizinci sıradan başlıyorsun.','Yarışa başla'],serbest:['Rakip yok, tur sınırı yok. Balonların altında istediğin kadar sür.','Sürüşe başla'],online:[`Oda kur, kodu ya da linki arkadaşlarına gönder. En çok ${EN_COK} kişi.`]};
const HATA={'peer-unavailable':'Bu kodla açık bir oda yok. Kodu kontrol et ya da arkadaşından yeni link iste.',dolu:`Oda dolu, en çok ${EN_COK} kişi girebilir.`,'browser-incompatible':'Bu tarayıcı online yarışı desteklemiyor. Chrome, Safari ya da Firefox dene.',zaman:'Bağlantı kurulamadı. Tekrar dene; olmazsa başka bir ağa geç, telefon interneti ya da okul ve iş yeri ağları engelleyebiliyor.'};
const bilgi=t=>tx('bil',t);
function panel(){const on=G.mod==='online',oda=on&&!!A.rol,ev=A.ev(),q=A.rol==='konuk'&&on?A.ayar:G,n=A.oyuncular.length,bot=A.botSay(),kos=A.oyuncular.some(o=>o.yarista);
  $('menu').classList.toggle('odada',oda);[...$('mod').children].forEach(b=>b.classList.toggle('on',b.dataset.m===G.mod));
  for(const[id,g]of[['mod',!oda],['odakod',oda],['sec',!on||oda],['botr',oda&&ev],['tek',!on],['gir',on&&!oda],['oda',oda]])$(id).classList.toggle('hide',!g);
  tx('alt',!oda?(on&&davet?'Arkadaşın seni yarışa çağırıyor. Adını yaz, takımını seç, katıl.':MOD[G.mod][0]):kos?'Yarış sürüyor. Bitince yeni yarışa sen de katılırsın.':ev?'Kodu ya da linki gönder. Gelenler takımının yanında görünür.':`Odayı kuran yarışı başlatınca hep birlikte çıkacaksınız. ${bot?`${bot} bot da yarışacak.`:'Bot yok.'}`);
  $('go').textContent=(MOD[G.mod]||MOD.yaris)[1]||'';tx('okod',A.kod);tx('bs',bot?''+bot:'Yok');$('bm').disabled=!bot;$('bp').disabled=bot>=A.enBot();
  $('bas').classList.toggle('hide',!ev);$('bas').disabled=n+bot<2;if(oda&&ev&&n+bot<2)tx('alt','Tek başınasın. Arkadaşını bekle ya da bot ekle.');
  tx('gb',temizKod($('kod').value).length===5?'Odaya katıl':'Oda kur');renk(oda?A.kisi(A.ben)?.takim??G.team:G.team);
  $('teams').innerHTML=TEAMS.map((t,i)=>{const o=oda&&A.oyuncular.find(o=>o.takim===i),ben=oda?o?.no===A.ben:i===G.team;return`<button class="tm${ben?' on':''}" data-i="${i}" style="--x:${t.a};--y:${t.b}"${o&&!ben?' disabled':''}><u></u><b>${o?o.ad:t.ad}</b><small>${o?t.ad+' ile':t.name}</small></button>`;}).join('');
  $('sec').innerHTML=Object.entries(SECIM).filter(([k])=>!(k==='diff'&&(oda&&!bot||G.mod==='serbest')||k==='tur'&&G.mod==='serbest')).map(([k,[ad,et,dg]])=>`<div class="opt"><span>${oda&&k==='diff'?'Botlar':ad}</span><div class="seg" data-k="${k}">${et.map((t,i)=>`<button data-v="${dg[i]}" class="${(k==='des'?G:q)[k]===dg[i]?'on':''}"${oda&&!ev&&k!=='des'?' disabled':''}>${t}</button>`).join('')}</div></div>`).join('');}
async function baglan(is,t){if(G.mesgul)return;const ad=temizAd($('ad').value);if(!ad){bilgi('Önce adını yaz, arabanın üstünde o görünecek.');$('ad').focus();return;}
  try{localStorage.setItem('altinviraj-ad',ad);}catch{}G.mesgul=true;$('gb').disabled=true;bilgi(t);au.start();let h='';
  try{await is(ad);arkaSaat();}catch(e){h=HATA[e.type]||HATA[e.message]||HATA.zaman;}G.mesgul=false;$('gb').disabled=false;panel();bilgi(h);}
const davetLinki=()=>(location.protocol==='file:'?'https://oguzhancaglar.io/altin-viraj/':location.origin+location.pathname)+'?oda='+A.kod;
function odadanCik(){A.cik();davet='';$('kod').value='';if(location.search)history.replaceState(null,'',location.pathname+location.hash);toMenu();}
let davet=temizKod(new URLSearchParams(location.search).get('oda')||'');if(davet.length!==5)davet='';
function ui(){
  const sakla=()=>{try{localStorage.setItem('altinviraj',JSON.stringify({diff:G.diff,team:G.team,tur:G.tur,hava:G.hava,hasar:G.hasar,des:G.des}));}catch{}};
  $('teams').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(A.rol){A.takim(+b.dataset.i);return;}G.team=+b.dataset.i;setGrid();sakla();panel();};
  $('mod').onclick=e=>{const b=e.target.closest('button');if(!b)return;G.mod=b.dataset.m;bilgi('');setGrid();panel();};
  $('kod').oninput=()=>tx('gb',temizKod($('kod').value).length===5?'Odaya katıl':'Oda kur');$('kod').onblur=()=>{const k=temizKod($('kod').value);$('kod').value=k;};
  $('gir').onsubmit=e=>{e.preventDefault();const h=$('kod').value.trim(),k=temizKod(h);if(!h)baglan(ad=>{A.ayar=ayarAl(G);return A.kur(ad,G.team);},'Oda kuruluyor…');else if(k.length===5)baglan(ad=>A.katil(k,ad,G.team),'Odaya bağlanılıyor…');else bilgi('Davet kodu 5 harf ya da rakamdan oluşur.');};
  $('olink').onclick=async()=>{const u=davetLinki();try{await navigator.clipboard.writeText(u);tx('olink','Kopyalandı');setTimeout(()=>tx('olink','Davet linkini kopyala'),1800);}catch{prompt('Davet linki:',u);}};
  $('bm').onclick=()=>{A.bot=Math.max(0,A.botSay()-1);A.yay();};$('bp').onclick=()=>{A.bot=Math.min(A.enBot(),A.botSay()+1);A.yay();};$('bas').onclick=()=>A.basla();$('ocik').onclick=odadanCik;
  try{$('ad').value=temizAd(localStorage.getItem('altinviraj-ad')||'');}catch{}if(davet){G.mod='online';$('kod').value=davet;}
  $('sec').onclick=e=>{const b=e.target.closest('button');if(!b)return;const g=b.parentElement;G[g.dataset.k]=+b.dataset.v;sakla();if(g.dataset.k==='hava'){havaKur();setGrid();}if(A.ev()){A.ayar=ayarAl(G);A.yay();}else panel();};
  $('go').onclick=$('again2').onclick=()=>start();$('again').onclick=()=>G.y?toMenu():start();$('tomenu').onclick=()=>G.y?odadanCik():toMenu();$('tomenu2').onclick=toMenu;$('cont').onclick=()=>pause(false);$('izle').onclick=tekrarAc;
  $('rpd').onclick=()=>rpc.d();$('rph').onclick=()=>rpc.h();$('rpk').onclick=()=>rpc.k();$('rpc').onclick=()=>rpc.c();$('rpx').onclick=tekrarKapat;{let bas=false;const g=e=>{const r=$('rpb').getBoundingClientRect();sar((e.clientX-r.left)/r.width*kay.sure);};$('rpb').onpointerdown=e=>{bas=true;$('rpb').setPointerCapture(e.pointerId);g(e);};$('rpb').onpointermove=e=>{if(bas)g(e);};$('rpb').onpointerup=()=>bas=false;}
  $('keys').innerHTML=$('ptus').innerHTML=tusYaz(TUSLAR);$('ipucu').innerHTML=tusYaz(TUSLAR.slice(0,6));
  $('rpm').innerHTML='<s></s>'.repeat(15);
  const K={ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r',ArrowUp:'u',KeyW:'u',ArrowDown:'d',KeyS:'d',Space:'hb',ShiftLeft:'ers',ShiftRight:'ers'};
  addEventListener('keydown',e=>{if(e.target?.tagName==='INPUT')return;
    if(G.mode==='tekrar'){const f={Space:()=>rpc.d(),ArrowLeft:()=>rpc.g(-5),ArrowRight:()=>rpc.g(5),ArrowUp:()=>rpc.c(-1),ArrowDown:()=>rpc.c(1),KeyC:()=>rpc.k(),KeyV:()=>rpc.h(),Escape:tekrarKapat,KeyM:()=>au.mute(),KeyH:()=>document.body.classList.toggle('nohud')}[e.code];if(f){e.preventDefault();f();}return;}
    const k=K[e.code];if(k&&G.mode!=='menu'&&$('res').classList.contains('hide')){inp[k]=1;e.preventDefault();}if(e.repeat)return;
    if(e.code==='KeyC'){G.cam=(G.cam+1)%4;cs.init=false;G.fov=70;pipe.cut();}else if(e.code==='KeyR'&&G.mode==='race')rescue(me);else if(e.code==='KeyE'&&!G.paused)pitCagir();else if(e.code==='KeyP'||e.code==='Escape')pause(!G.paused);else if(e.code==='KeyM')au.mute();else if(e.code==='KeyH')document.body.classList.toggle('nohud');else if(e.code==='KeyT')G.tv=!G.tv;
    else if(e.code==='Enter'&&G.mode==='menu'&&document.activeElement?.tagName!=='BUTTON'){if(G.mod!=='online')start();}else if((e.code==='Enter'||k)&&G.mode==='intro'&&G.intro>.6&&!G.y)G.intro=99;});
  addEventListener('keyup',e=>{const k=K[e.code];if(k)inp[k]=0;});addEventListener('blur',()=>{for(const k of['l','r','u','d','hb','ers'])inp[k]=0;if(!DEMO&&!G.y)pause(true);});
  const m=$('map').getContext('2d'),bg=document.createElement('canvas');bg.width=540;bg.height=400;const x0=Math.min(...T.X),x1=Math.max(...T.X),z0=Math.min(...T.Z),z1=Math.max(...T.Z),sc=Math.min(484/(x1-x0),344/(z1-z0));ui.p=(x,z)=>[270+(x-(x0+x1)/2)*sc,200+(z-(z0+z1)/2)*sc];
  const g=bg.getContext('2d');g.lineJoin='round';for(const[c,w]of[['rgba(27,14,24,.80)',24],['#fff3e2',11],['#3a3346',5]]){g.strokeStyle=c;g.lineWidth=w;g.beginPath();for(let i=0;i<=T.n;i+=3){const p=ui.p(T.X[i%T.n],T.Z[i%T.n]);g[i?'lineTo':'moveTo'](...p);}g.closePath();g.stroke();}
  {const p=ui.p(T.X[0],T.Z[0]);g.fillStyle='#ff5a2b';g.fillRect(p[0]-3,p[1]-15,6,30);}ui.m=m;ui.bg=bg;panel();
}
let rows=[];const SATIR=28;
const KOYU=new Set([3,5]);
function renk(i){const s=document.documentElement.style,t=TEAMS[i],k=IKINCI[i];s.setProperty('--v',VURGU[i]);s.setProperty('--vy',KOYU.has(i)?'#1b0e18':'#fff');s.setProperty('--vk',['#ff7ab8','#ff7a63','#4fd8c8','#c9f23c','#8fb0ff','#ffc23a'][i]);
  const e=$('kunye');if(e._i!==i){e._i=i;e.innerHTML=`<b>${t.ad}</b><p>${t.name}, ${t.no} numara<br><span>Pilot</span> ${t.drv}<br><span>Takım arkadaşı</span> ${k.ad}</p>`;}}
const TUSLAR=[['↑ ↓ ← →','sür'],['Boşluk','el freni, drift'],['Shift','batarya'],['E','pite gir'],['C','kamera'],['R','piste dön'],['P','duraklat'],['M','ses']],tusYaz=L=>L.map(([k,a])=>`<span><kbd>${k}</kbd>${a}</span>`).join('');
function ipucu(a){const e=$('ipucu');clearTimeout(ipucu.t);e.classList.toggle('gor',a);if(a)ipucu.t=setTimeout(()=>e.classList.remove('gor'),G.mode==='race'?8000:14000);}
function buildRows(){$('rows').innerHTML='';rows=cars.map(c=>{const e=document.createElement('div');e.className='rw num'+(c.isMe?' me':'');e.innerHTML=`<i></i><u style="background:${c.team.a}"></u><span>${c.abbr}</span><em></em><b></b>`;$('rows').append(e);return{c,e,i:e.children[0],g:e.children[3],l:e.children[4]};});}
let hudT=0;const tx=(id,s)=>{const e=$(id);if(e._t!==s){e._t=s;e.textContent=s;}};
const isiR=t=>t<58?'#4f9dff':t<72?'#5fd0c0':t<112?'#58e08a':t<128?'#ffc163':'#ff4a2a',hasR=d=>d>.5?'#ff3a22':d>.12?'#ffc163':'rgba(255,243,226,.72)';
function durum(){const D=me.dmg,L=me.lost;for(let i=0;i<4;i++){const e=$('t'+i),w=me.w[i];e.setAttribute('fill',w.on?isiR(w.T+(me.las?45*Math.min(1,HV.su+.35):0)):'none');e.setAttribute('stroke',w.on?'none':'#ff3a22');tx('a'+i,w.on?Math.round((1-w.wear)*100)+'%':'–');}
  $('dfl').setAttribute('fill',hasR(L.has('fwL')?1:D.fwL));$('dfr').setAttribute('fill',hasR(L.has('fwR')?1:D.fwR));$('drw').setAttribute('fill',hasR(L.has('rw')?1:D.rw));$('dgv').setAttribute('fill',hasR(Math.max(D.floor,D.pod*.6,D.eng)));}
function havaPanel(){const su=HV.su,k=HV.kala,y=me.pit?me.pit.las:me.pitL,ic=me.pitD>PITSIZ;tx('hvp',su<.04?'Kuru yol':su<.4?'Nemli yol':'Islak yol');tx('hvy',HV.yagis>.02?'yağıyor':k<18?`${Math.ceil(k)} sn sonra yağmur`:su>.04?'kuruyor':'');
  $('hvb').style.width=(su*100).toFixed(0)+'%';tx('hvl',me.las?'Yağmur lastiği':'Kuru lastik');$('hvl').className=me.las?'isl':'';$('hvt').classList.toggle('on',y!=null&&!(ic&&me.pit?.f==='cik'));tx('hvt2',ic&&me.pit?.f==='cik'?'Pit çıkışı':y==null?'Pite gir':`Pit: ${LASTIK[y]}`);}
function hud(dt){
  const c=me;tx('spd',''+Math.round(c.v*3.6));tx('gear',G.mode==='grid'?'N':c.vf<-.5?'R':''+c.gear);
  const n=Math.round(clamp((c.rpm-5600)/6900,0,1)*15);if(hud.n!==n||n===15){hud.n=n;const fl=n===15&&Math.sin(G.clock*50)>0;[...$('rpm').children].forEach((s,i)=>s.style.background=i<n?(fl?'#fff':i<6?'#58e08a':i<11?'#ffc163':'#ff3a22'):'');}
  $('ers').firstChild.style.width=(c.ers*100).toFixed(1)+'%';$('ers').classList.toggle('on',!!c.boost);tx('elp',Math.round(c.ers*100)+'%');tx('elt',c.boost?'Batarya açık':'Batarya');
  $('slip').style.opacity=(c.tow||0)>.35?1:0;tx('cur',fmt(Math.max(0,G.raceT-c.lapStart)).slice(0,-2));
  const m=ui.m;m.clearRect(0,0,540,400);m.drawImage(ui.bg,0,0);for(const o of[...cars.filter(o=>o!==me&&!o.gizli),me]){const p=ui.p(o.x,o.z);m.beginPath();m.arc(...p,o.isMe?14:9,0,7);m.fillStyle=o.out?'#555':o.team.a;m.fill();m.lineWidth=o.isMe?5:3;m.strokeStyle=o.isMe?'#fff':'#0c0a18';m.stroke();}
  hudT-=dt;if(hudT<0){hudT=.2;durum();havaPanel();const o=rank();tx('lap',serbest()?''+Math.max(1,c.lap):`${clamp(c.lap,1,G.tur)}/${G.tur}`);rows.forEach(r=>{const p=o.indexOf(r.c),x=r.c.out&&r.c.done==null;r.e.style.transform=`translateY(${p*SATIR}px)`;r.e.style.opacity=x?.5:1;r.i.textContent=p+1;const g=(o[0].prog-r.c.prog)/54;r.l.className=r.c.las?'isl':'';r.g.textContent=G.mode==='grid'?'':x?'Dışı':r.c.pitD>PITSIZ?'Pit':p?(g<70?'+'+g.toFixed(1):'+1 tur'):'Lider';});
    const p=o.indexOf(me)+1;if(me.pitD>PITSIZ)G.pos0=p;if(G.mode==='race'&&G.raceT>4&&p!==G.pos0){if(p<G.pos0&&!me.out)mesaj(p===1?'Lidersin!':`${p}. sıraya çıktın`,p===1?'hot':'',1.8);G.pos0=p;}if(G.raceT<=4)G.pos0=p;
    tx('lst',fmt(G.last));tx('bst',fmt(G.best));
    if(G.bestTrace&&G.delta!=null){tx('dl',(G.delta>0?'+':'−')+Math.abs(G.delta).toFixed(2));$('dl').className=G.delta>0?'bd':'gd';}else tx('dl','');}
}
/* ---------- arkadaşlarla yarış ---------- */
const yerel=c=>{yerelYap(c);pilotKur(c,TEMPO[G.diff]);pitDevral(c,T,HV.su);},pistte=()=>!!G.y&&['intro','grid','race'].includes(G.mode);
const haber=t=>{if(pistte())mesaj(t,'sari',2.6);else if(G.mode==='menu')bilgi(t);};
const A=agKur({
  oda(){const b=A.kisi(A.ben);if(b&&G.mode==='menu'&&b.takim!==G.team){G.team=b.takim;setGrid();}
    if(G.y)for(const c of cars)if(c.no!=null&&c!==me&&!A.kisi(c.no)?.yarista){if(A.ev()&&c.net)yerel(c);else c.no=null;}panel();},
  // ev sahibinin yarış saatine yavaşça yaklaş; iki ekranda aynı an aynı yerde görünsün
  yarisSaati:()=>G.y?+(simdi()-G.y.go).toFixed(4):null,saat(t){if(!G.y)return;const f=t-(simdi()-G.y.go);if(Math.abs(f)<3)G.y.t0-=clamp(f*350,-60,60);},
  geldi(o){haber(`${o.ad} odaya katıldı`);},cikti(o){haber(`${o.ad} ayrıldı`);},basla(y){start(y);},
  durum(id,s){const c=hepsi[id];if(G.y&&c.net&&cars.includes(c))durumAl(c,s,G.raceT);},
  olay(r){const c=hepsi[r.ci];if(!G.y||!c.net||!cars.includes(c)||G.mode==='tekrar'||G.mode==='menu')return;if(r.k==='o')for(const w of c.w)w.on=true;if(r.k==='p'&&r.p[0]==='w')c.w[+r.p[1]].on=false;kay.olay(r);uygula(r);},
  bitti(b){const c=hepsi[b.id];if(!G.y||!c.net||!cars.includes(c))return;c.done=b.sure;c.bitti=true;c.eksik=b.eksik;if(b.iyi!=null)c.laps=[b.iyi];G.lider??=c;},
  evLobi(){if(pistte()&&!me.out){toMenu();bilgi('Odayı kuran yarışı bitirdi.');}else if(G.y)for(const c of cars)if(c.net)yerel(c);},
  koptu(){if(G.y)for(const c of cars)if(c.net)yerel(c);haber('Bağlantı koptu ya da odayı kuran çıktı');panel();}});
let yolT=0;function yolla(){const t=performance.now();if(!A.rol||t-yolT<38)return;yolT=t;A.yolla(cars.filter(c=>!c.net||A.ev()).map(c=>[c.id,c.net?c.ags:durumYaz(c,G.raceT)]).filter(q=>q[1]));}
/* sekme arkadayken tarayıcı çizimi durdurur; yarış ve bağlantı ayrı bir saatle sürer */
let saat;function arkaSaat(){if(saat)return;const tik=()=>{if(!A.rol)return;A.nabiz();const t=performance.now();if(!G.y||G.manual||!document.hidden&&t-lastK<200)return;const dt=Math.min(.25,(t-lastT)/1000);if(dt>.02){lastT=t;sim(dt);}};
  try{saat=new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)'])));saat.onmessage=tik;}catch{saat=setInterval(tik,100);}}
/* arabaların üstündeki isimler */
const etk=new Map(),iz=new THREE.Vector3();
function adlar(){const gor=!!G.y&&G.mode!=='menu'&&$('res').classList.contains('hide');$('adlar').classList.toggle('hide',!gor);if(!gor)return;
  for(const c of hepsi){let e=etk.get(c.id);if(c.no==null||!cars.includes(c)){e?.classList.add('hide');continue;}
    if(!e){e=document.createElement('div');e.append(document.createElement('u'),document.createElement('span'));e.firstChild.style.background=c.team.a;$('adlar').append(e);etk.set(c.id,e);}if(e._t!==c.name)e.lastChild.textContent=e._t=c.name;
    const d=cam.position.distanceTo(iz.set(c.x,c.y,c.z))*Math.tan(cam.fov*.00873)*1.73;iz.y+=1.35;iz.project(cam);
    const g=!(c===foc&&!G.tv&&(G.mode==='race'||G.mode==='tekrar'&&G.rp.cam>0))&&!c.gizli&&iz.z<1&&Math.abs(iz.x)<1.05&&Math.abs(iz.y)<1.05&&d<170;e.classList.toggle('hide',!g);
    if(g){e.style.transform=`translate(${((iz.x*.5+.5)*innerWidth).toFixed(1)}px,${((.5-iz.y*.5)*innerHeight).toFixed(1)}px) translate(-50%,-100%) scale(${clamp(16/d,.62,1.05).toFixed(3)})`;e.style.opacity=clamp((170-d)/50,0,1).toFixed(2);}}}
/* ---------- ana döngü ---------- */
function pad(){const p=navigator.getGamepads?.()[0];if(!p)return null;const x=Math.abs(p.axes[0])>.08?p.axes[0]:0;return{st:-Math.sign(x)*Math.abs(x)**1.4,th:p.buttons[7]?.value||0,br:p.buttons[6]?.value||0,hb:p.buttons[0]?.pressed,ers:p.buttons[1]?.pressed||p.buttons[5]?.pressed};}
function control(dt){const gp=pad(),py=!!navigator.getGamepads?.()[0]?.buttons[3]?.pressed;if(py&&!control.py)pitCagir();control.py=py;const v=me.v||0,raw=inp.l-inp.r;const rate=raw===0?9:(Math.sign(raw)!==Math.sign(inp.st)&&inp.st?11:4.8-Math.min(2.2,v/40));inp.st=raw===0?damp(inp.st,0,rate,dt):clamp(inp.st+Math.sign(raw)*rate*dt,-1,1);
  inp.th=clamp(inp.th+(inp.u?6:-9)*dt,0,1);inp.br=clamp(inp.br+(inp.d?8:-12)*dt,0,1);const o={st:inp.st,th:inp.th,br:inp.br,hb:inp.hb,ers:inp.ers};if(gp&&(gp.st||gp.th||gp.br||gp.hb||gp.ers))Object.assign(o,gp);return o;}
function sim(dt){
  G.clock+=dt;
  if(G.mode==='menu'){for(const c of cars){c.v=0;drivetrain(c,dt);place(c,dt);}return;}
  if(G.mode==='tekrar'){const h=tekrarAdim(dt);sim.h=h;return;}
  if(G.mode==='intro'){G.intro=G.y?simdi():G.intro+dt;for(const c of cars)place(c,dt);ekip.update(cars,dt,cam,G.clock);if(G.intro>4.2){G.mode='grid';G.fade=.25;G.lights=0;G.lt=1.1;cs.init=false;$('hud').classList.remove('off');$('lights').classList.remove('hide');[...$('lights').children].forEach(b=>b.className='');G.fov=60;cs.y=undefined;}return;}
  const ctl=S.ctl=control(dt);if(G.mode==='grid'){if(G.y)G.lt=(G.lights<5?5.3+.85*G.lights:G.y.go)-simdi();else G.lt-=dt;if(G.lt<=0){if(G.lights<5){G.lights++;W.setLights(G.lights);$('lights').children[G.lights-1].className='on';au.beep(520,.18,.16);G.lt=G.lights<5?.85:.7+Math.random()*1.1;}else{yesil();mesaj('Işıklar söndü, bas!','hot',1.8);au.beep(1040,.5,.2);}}
    for(const c of cars){c.th=c.isMe?ctl.th:.5+.5*Math.sin(G.clock*5+c.id);drivetrain(c,dt);place(c,dt);}return;}
  if(G.y){G.raceT=simdi()-G.y.go;S.sa=G.raceT-dt;}else{S.sa=G.raceT;G.raceT+=dt;}if(G.tamir>0){G.tamir-=dt;ctl.th=0;ctl.br=0;ctl.hb=1;ctl.ers=0;if(G.tamir<=0)mesaj('Hazır, bas!','hot',1.4);}if(me.hayalet&&(G.hay-=dt)<0&&!cars.some(o=>o!==me&&!o.gizli&&Math.hypot(o.x-me.x,o.z-me.z)<7))me.hayalet=false;S.tamirde=G.tamir>0;havaAdim(G.raceT);ilerlet(S,dt,DEMO||G.oto);olaylar();if(G.y)yolla();
  for(const c of cars){laps(c);drivetrain(c,dt);place(c,dt);trails(c,dt);}disari(dt);enk.update(dt,cars,me,E);ekip.update(cars,dt,cam,G.clock);
  if(G.y&&G.mode==='done'&&(sim.sy=(sim.sy||0)-dt)<0&&!$('res').classList.contains('hide')){sim.sy=.5;sonucYaz();}
  if(G.mode==='race'||G.clock-G.finAt<6)kay.kaydet(cars,dt,G.raceT);if(G.mode!=='race')return;
  // delta
  const lp=((me.prog%T.L)+T.L)%T.L,b=Math.floor(lp/20);if(me.prog>0){const t=G.raceT-me.lapStart;if(G.trace[b]==null)G.trace[b]=t;if(G.bestTrace?.[b]!=null)G.delta=G.trace[b]-G.bestTrace[b];}
  // ters yön ve takılma
  const along=me.vx*me.tx+me.vz*me.tz;G.wrongT=along<-3&&me.vf>0&&!me.pit?G.wrongT+dt:0;$('warn').classList.toggle('hide',G.wrongT<.8);
  pitHaber(dt);
  G.stuck=me.v<1.5&&ctl.th>.6&&G.raceT>4&&!me.out&&!me.pit&&!(G.tamir>0)?G.stuck+dt:0;if(G.stuck>2.2){rescue(me);mesaj('Piste geri alındın');}
}
function sounds(){if(!au.ready)return;const c=foc,rp=G.mode==='tekrar',on=G.mode!=='menu'&&G.mode!=='intro'&&!(rp&&G.rp.dur);const gal=c.s>W.gal[0]&&c.s<W.gal[1];au.engine(c.rpm,c.th||0,c.v,on&&!(c.out&&c.v<4),gal);au.yagmur(HV.yagis*(gal?.05:.13));au.sinir(on&&c.pitD===-1&&c.v>26&&c.v<29);
  const r=on&&G.mode!=='grid',rho=rp?1.2+c.duman*1.1:Math.max(...c.w.map(w=>w.on&&w.srf<3?w.rho:0));au.tyre(r?sstep(1.12,2.4,rho)*.6*Math.min(1,c.v/15)*lerp(1,.35,HV.su):0,r&&c.surf==='kerb'?Math.min(1,c.v/30):0,r&&(c.surf==='çim'||c.surf==='çakıl')?Math.min(1,c.v/30):0,c.v);
  const near=cars.filter(o=>o!==c&&!o.gizli&&!(o.out&&o.v<4)).map(c=>({c,d:Math.hypot(c.x-cam.position.x,c.z-cam.position.z)})).sort((a,b)=>a.d-b.d).slice(0,3);const rx=cam.matrixWorld.elements;for(let i=0;i<3;i++){if(!near[i]){au.rival(i,6000,0,0,1);continue;}const{c:o,d}=near[i],dx=(o.x-cam.position.x)/(d||1),dz=(o.z-cam.position.z)/(d||1);const rv=(o.vx-c.vx||0)*dx+(o.vz-c.vz||0)*dz;au.rival(i,o.rpm,on?.55/(1+(d/9)**1.5):0,clamp(dx*rx[0]+dz*rx[2],-.8,.8),clamp(343/(343+rv),.8,1.25));}
  const ds=Math.min(c.s,T.L-c.s);au.cr(G.mode==='menu'?.12:.05+.5*sstep(420,60,ds)*(G.mode==='done'?1.4:1));}
const sp=new THREE.Vector3(),fw=new THREE.Vector3();
let lastT=0,lastK=0,acc=[];
// odak aracın çevresinin canlı yansıması: karede bir yüz
function reflectStep(k){const au=R.shadowMap.autoUpdate;R.shadowMap.autoUpdate=false;const vis=cars.map(c=>c.root.visible);for(const c of cars)c.root.visible=false;enk.kok.visible=false;const yv=yag.m.visible;yag.m.visible=false;W.noTuft=true;cc.position.set(foc.x,foc.y+.75,foc.z);cc.updateMatrixWorld(true);const seq=[0,1,4,5,2,0,1,4,5,3];
  for(let i=0;i<k;i++){const f=k===6?i:seq[rface++%10];R.setRenderTarget(rf,f);R.clear();R.render(scene,cc.children[f]);}G.rfOK=true;R.setRenderTarget(null);cars.forEach((c,i)=>c.root.visible=vis[i]);enk.kok.visible=true;yag.m.visible=yv;W.noTuft=false;R.shadowMap.autoUpdate=au;}
function render(dt){
  const rp=G.mode==='tekrar',yak=rp&&G.rp.cam===0||G.tv||G.mode==='done';if(rp)dt=sim.h||0;
  const ic=foc.s>W.gal[0]+6&&foc.s<W.gal[1]-6;yag.update(dt,cam,yak?0:foc.vx,yak?0:foc.vz,ic?0:HV.yagis);W.update(G.clock,cam.position);fx.update(dt,R.domElement.height);cam.getWorldDirection(fw);sp.set(foc.x,foc.y,foc.z);if(rp||G.mode==='race'||G.mode==='grid'||G.mode==='done')sp.addScaledVector(fw.setY(0).normalize(),yak?0:48);W.shadowAt(sp);
  const u=pipe.u;u.t.value=G.clock%50;const run=rp||G.mode==='race'||G.mode==='done';u.mb.value=run&&dt>0?.46*Math.min(1.6,1/60/Math.max(dt,.004)):0;u.spd.value=run&&!yak?clamp((foc.v-30)/60,0,1)*1.5+(foc.boost?1.2:0):0;u.dr.value=ic||G.mode==='menu'?0:HV.yagis*(yak?.35:(rp?G.rp.cam===2:G.cam===1||G.cam===2)?1:.5);
  sp.copy(cam.position).addScaledVector(SUN,1000).project(cam);cam.getWorldDirection(fw);u.sun.value.set(sp.x*.5+.5,sp.y*.5+.5,clamp(fw.dot(SUN)*2.2,0,1)*Math.max(0,1-HV.bulut*1.5));
  G.fade=Math.min(1,G.fade+(dt||.016)*1.8);u.fade.value=G.fade;G.shake*=Math.exp(-dt*6);G.hurt*=Math.exp(-dt*4);u.hurt.value=G.hurt;R.info.reset();reflectStep(G.rfOK?1:6);pipe.render(scene,cam,dt);
}
function frame(t){requestAnimationFrame(frame);let dt=Math.min(G.y?.25:.05,Math.max(0,t-lastT)/1000||.016);const raw=t-lastT,dur=G.paused&&!G.y;lastT=Math.max(t,lastT);lastK=t;if(G.manual)return;
  if(!dur){sim(dt);camera(dt);if(G.mode==='race'||G.mode==='grid')hud(dt);sounds();}adlar();render(dur?0:dt);
  // çözünürlüğü kare süresine göre ayarla
  if(raw<200&&!document.hidden){acc.push(raw);if(acc.length>=70){acc.sort((a,b)=>a-b);const m=acc[45];G.ms=m;acc=[];const mx=Math.min(devicePixelRatio||1,1.5);if(m>19.5&&G.pr>.7){G.cap=G.pr*.95;G.capT=t+40000;G.pr=Math.max(.7,G.pr*.88);resize();G.good=0;}else if(m<17.2&&G.pr<mx){if(++G.good>9){G.good=0;const q=Math.min(mx,G.pr*1.1);if(q<(G.cap||9)||t>G.capT){G.pr=q;resize();}}}}}
}
document.fonts.load('italic 900 60px "Altin Baslik"','ĞŞİı').catch(()=>{}).then(()=>requestAnimationFrame(()=>setTimeout(()=>{init();
  window.__f1={A,hepsi,G,S,E,pipe,scene,kay,enk,fx,get cars(){return cars},get me(){return me},get foc(){return foc},T,W,R,cam,inp,start,sim,camera,hud,render,rescue,setGrid,pause,toMenu,tekrarAc,tekrarKapat,sar,rpc,VIT,vitrin,uygula,havaKur,havaYaz,HV,ekip,pitCagir,finish,showResults};
  camera(0.016);render(.016);$('load').style.opacity=0;setTimeout(()=>$('load').remove(),700);if(DEMO)start();requestAnimationFrame(frame);},30)));
