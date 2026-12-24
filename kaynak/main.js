import * as THREE from 'three';
import {makePipe} from './boru.js';
import {buildTrack,HW} from './track.js';
import {buildWorld,patchFog,hookMats} from './world.js';
import {makeCar,TEAMS,REFL} from './car.js';
import {buildFx} from './fx.js';
import {buildAudio} from './audio.js';
import {clamp,lerp,sstep,SUN} from './util.js';

const $=id=>document.getElementById(id),LAPS=3,DEMO=location.hash.includes('demo');
const wrap=a=>{a=(a+Math.PI)%(2*Math.PI);return a<0?a+Math.PI:a-Math.PI;};
const damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt));
const fmt=t=>t==null||!isFinite(t)?'–':`${Math.floor(t/60)}:${(t%60).toFixed(3).padStart(6,'0')}`;

let rf,cc,rface=0;
let R,scene,cam,pipe,W,T,fx,au,cars=[],me,PV;
const G={mode:'menu',t:0,clock:0,cam:0,diff:1,team:0,lapTimes:[],best:null,goAt:0,lights:0,shake:0,fov:60,fade:0,hurt:0,intro:0};
const inp={l:0,r:0,u:0,d:0,hb:0,ers:0,st:0,th:0,br:0};

/* ---------- kurulum ---------- */
function init(){
  R=new THREE.WebGLRenderer({canvas:$('c'),antialias:false,powerPreference:'high-performance'});R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;R.toneMapping=THREE.NoToneMapping;R.outputColorSpace=THREE.LinearSRGBColorSpace;
  R.info.autoReset=false;patchFog();scene=new THREE.Scene();cam=new THREE.PerspectiveCamera(60,1,.25,7500);
  T=buildTrack();W=buildWorld(R,scene,T);fx=buildFx(scene);au=buildAudio();PV=T.speedProfile(.86,22);
  cars=TEAMS.map((t,i)=>{const c=makeCar(t);scene.add(c.root);return Object.assign(c,{id:i,phys:{}});});
  rf=new THREE.WebGLCubeRenderTarget(160,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});cc=new THREE.CubeCamera(.4,4000,rf);cc.coordinateSystem=R.coordinateSystem;cc.updateCoordinateSystem();REFL.uCube.value=rf.texture;
  pipe=makePipe(R);hookMats(scene);W.bakeFar(cars.map(c=>c.root));
  G.pr=Math.min(devicePixelRatio||1,1.5);resize();addEventListener('resize',resize);
  ui();setGrid();
  R.compile(scene,cam);
}
function resize(){const w=innerWidth,h=innerHeight;cam.aspect=w/h;cam.updateProjectionMatrix();R.setPixelRatio(G.pr);R.setSize(w,h,false);pipe.setSize(w*G.pr,h*G.pr);}

/* ---------- yarış kurulumu ---------- */
const PRE=[{g:.67,sp:.022},{g:.78,sp:.018},{g:.91,sp:.014}];
function setGrid(){
  const order=cars.filter(c=>c.id!==G.team);order.sort((a,b)=>(a.id*7+3)%11-(b.id*7+3)%11);order.push(cars[G.team]);me=cars[G.team];
  order.forEach((c,k)=>{const g=W.grid[k];const p=T.at(g.s);Object.assign(c,{isMe:c===me,prog:g.s,s:(g.s+T.L)%T.L,d:g.d,v:0,vd:0,yaw:Math.atan2(p.tx,p.tz),lap:0,done:null,off:0,rpm:4200,gear:1,roll:0,pitch:0,steer:0,spin:0,react:.18+Math.random()*.32,lapStart:0,laps:[],brk:false,hit:0});
    if(c.isMe)Object.assign(c,{x:p.x+p.tz*g.d,z:p.z-p.tx*g.d,vx:0,vz:0,wr:0,ers:1,idx:p.i,y:p.y,slip:0,drift:0,surf:'yol'});
    else{const q=PRE[G.diff],sk=q.g+(2-k)*q.sp;c.prof=T.speedProfile(sk,17+sk*6);c.skill=sk;}
    c.name=c.isMe?'Sen':TEAMS[c.id].drv;c.abbr=c.isMe?'SEN':TEAMS[c.id].abbr;});
  G.order=order;Object.assign(G,{raceT:0,lapTimes:[],best:null,bestTrace:null,trace:[],ghostN:0,finAt:null,last:null,delta:null,wrongT:0,stuck:0});
  for(const c of cars)place(c,0);fx.clear();buildRows();
}
/* ---------- oyuncu fiziği ---------- */
const tp={};
function stepMe(c,dt,ctl){
  T.project(c.x,c.z,c.idx,tp);const oldS=c.s;c.idx=tp.i;c.s=tp.s;c.d=tp.d;let ds=c.s-oldS;if(ds>T.L/2)ds-=T.L;if(ds<-T.L/2)ds+=T.L;c.prog+=ds;
  const ad=Math.abs(c.d),L=c.d>0,i=tp.i,kerb=(L?T.KL:T.KR)[i]&&ad>HW-.9&&ad<HW+1.45,out=ad>HW+((L?T.PL:T.PR)[i]?4.1:(L?T.KL:T.KR)[i]?1.5:.5),gr=out&&(L?T.GL:T.GR)[i]>.6&&ad>HW+2.2;
  c.surf=gr?'çakıl':out?'çim':kerb?'kerb':'yol';const mu=gr?.42:out?.52:kerb?.93:1;
  const fx_=Math.sin(c.yaw),fz=Math.cos(c.yaw),lx=fz,lz=-fx_;let vf=c.vx*fx_+c.vz*fz,vl=c.vx*lx+c.vz*lz;const v=Math.hypot(c.vx,c.vz);
  // tutunma: mekanik + yere basma kuvveti
  const Gp=Math.min(43,16.5+.0040*v*v)*mu,hb=ctl.hb&&v>4;
  // boyuna
  let a=0;const rev=vf<1.2&&ctl.br>.1&&ctl.th<.1;
  if(ctl.th>0)a+=Math.min(13.2*mu,(940+(ctl.ers&&c.ers>0?290:0))/Math.max(v,8))*ctl.th;
  if(rev)a-=vf>-9?6:0;else if(ctl.br>0)a-=Math.min(20+.0042*v*v,46)*mu*ctl.br*Math.sign(vf||1);
  if(ctl.th<.05&&!rev)a-=Math.min(Math.abs(vf)*.5,2.6)*Math.sign(vf);
  const tow=c.tow||0;a-=.00128*vf*Math.abs(vf)*(1-.26*tow);if(gr)a-=Math.min(Math.abs(vf)*2,11)*Math.sign(vf);else if(out)a-=Math.min(Math.abs(vf),4.5)*Math.sign(vf);
  if(hb)a-=6.5*Math.sign(vf);a-=9.8*tp.slope*(fx_*tp.tx+fz*tp.tz);
  // batarya
  c.boost=ctl.ers&&c.ers>0&&ctl.th>.3;if(c.boost)c.ers=Math.max(0,c.ers-dt*.115);else if(ctl.br>.2&&v>15)c.ers=Math.min(1,c.ers+dt*.17);else if(ctl.th<.1&&v>15)c.ers=Math.min(1,c.ers+dt*.05);else c.ers=Math.min(1,c.ers+dt*.008);
  // dönüş
  const slip=v>2?Math.atan2(vl,Math.abs(vf)):0;c.slip=slip;
  const pw=ctl.th>.8&&v<38&&Math.abs(ctl.st)>.6?1:0,dr=hb||(c.drift>.12&&Math.abs(slip)>.12&&ctl.th>.3);
  const lim=Math.min(v/8.2,(hb?1.72:1.05+pw*.10+(dr?.22:0)+(ctl.br>.3?.05:0))*Gp/Math.max(v,3));
  let wt=ctl.st*lim*Math.sign(vf||1)+Math.sign(slip)*Math.max(0,Math.abs(slip)-Gp/13/Math.max(v,6))*(hb?.8:dr?1.7:3.4)*Math.min(1,v/12);
  c.wr=damp(c.wr,wt,hb?7:10,dt);if(c.kick){c.wr+=c.kick;c.kick=0;}c.yaw+=c.wr*dt;
  const lon=Math.min(1,Math.abs(a)/(Gp*1.35)),Gl=Gp*Math.sqrt(1-.45*lon*lon)*(hb?.62:dr?.86:1-pw*.07);
  const al=clamp(-vl*13,-Gl,Gl);c.vx+=(fx_*a+lx*al)*dt;c.vz+=(fz*a+lz*al)*dt;
  if(ctl.br>.5&&v<.6&&!rev){c.vx*=.8;c.vz*=.8;}
  c.drift=damp(c.drift,Math.abs(slip)>.10&&v>9?Math.min(1,Math.abs(slip)*2.2):0,8,dt);
  c.x+=c.vx*dt;c.z+=c.vz*dt;
  // bariyer
  const lim2=(L?tp.wl:tp.wr)-((L?T.GL:T.GR)[i]>.6&&(L?tp.wl:tp.wr)>HW+8?1.55:1.0),nd=(c.x-tp.x)*tp.tz-(c.z-tp.z)*tp.tx;
  if(Math.abs(nd)>lim2){const sg=Math.sign(nd),nx=tp.tz*sg,nz=-tp.tx*sg,pen=Math.abs(nd)-lim2;c.x-=nx*pen;c.z-=nz*pen;const vn=c.vx*nx+c.vz*nz;
    if(vn>0){c.vx-=nx*vn*1.28;c.vz-=nz*vn*1.28;const fr=Math.exp(-dt*1.4)*(1-Math.min(.35,vn*.012));c.vx*=fr;c.vz*=fr;
      const ta=Math.atan2(tp.tx,tp.tz),dy=wrap(ta-c.yaw);if(Math.abs(dy)<1.5)c.yaw+=dy*Math.min(.5,vn*.03+dt*2);
      if(vn>1.2){hitFx(c,c.x+nx*.9,c.z+nz*.9,vn/16);}}}
  c.v=Math.hypot(c.vx,c.vz);c.vf=vf;c.steer=damp(c.steer,ctl.st*clamp(1.25-v/90,.32,1)-slip*.5,14,dt);
  c.acc=a;c.lat=al;c.th=ctl.th;c.brk=ctl.br>.1&&!rev;c.hb=hb;
  c.y=tp.y;c.sl=tp.slope*(fx_*tp.tx+fz*tp.tz);
}
function hitFx(c,x,z,k){k=Math.min(1,k);if(c.isMe||me&&Math.hypot(c.wx-me.x,c.wz-me.z)<60){au.crash(k);}if(c.isMe){G.shake=Math.max(G.shake,k*1.3);G.hurt=Math.max(G.hurt,k*.7);}
  for(let i=0;i<10+k*26;i++)fx.spark(x,c.y+.2+Math.random()*.4,z,(c.vx||0)*.5+(Math.random()-.5)*11,Math.random()*5,(c.vz||0)*.5+(Math.random()-.5)*11);}
/* ---------- otomatik pilot (demo ve yarış sonu) ---------- */
const ap={};
function autopilot(c,calm){const la=9+c.v*.34,p=T.at(c.s+la,ap);const x=p.x+p.tz*p.line,z=p.z-p.tx*p.line;const e=wrap(Math.atan2(x-c.x,z-c.z)-c.yaw);const vt=PV[T.idx(c.s+c.v*.10)]*(calm?.6:1);
  const ctl={st:clamp(e*3.6-c.wr*.06+(T.at(c.s,ap).line-c.d)*.035,-1,1),th:c.v<vt?1:0,br:c.v>vt+1.2?clamp((c.v-vt)/5,0,1):0,hb:0,ers:!calm&&c.v>55&&c.ers>.3&&Math.abs(e)<.05};return ctl;}
/* ---------- rakipler ---------- */
const at1={};
function stepAI(c,dt,go){
  if(c.hit>0)c.hit-=dt;
  const i=T.idx(c.s);let tgt=go&&G.raceT>c.react?c.prof[i]:0;if(c.done)tgt*=.72;
  const gap=c.prog-me.prog;if(!c.done&&!DEMO)tgt*=1-clamp(gap/900,-.035,.075);
  // önündeki araca göre çizgi seçimi
  let want=0,lead=1e9;for(const o of cars)if(o!==c){const g=o.prog-c.prog;const gm=((g%T.L)+T.L)%T.L;if(gm<26&&gm>0){const dd=o.d-c.d;if(Math.abs(dd)<2.5&&gm<lead){lead=gm;const room=HW-1.3;const left=o.d+2.75,right=o.d-2.75;const pick=left<room&&(right<-room||Math.abs(left-c.d)<Math.abs(right-c.d))?left:right;want=pick-T.LINE[i];if(gm<9&&Math.abs(dd)<1.9)tgt=Math.min(tgt,o.v*.985);if(gm<6.2&&Math.abs(dd)<1.7)tgt=Math.min(tgt,o.v-2.5);}}}
  c.off=damp(c.off,want,want?1.7:.55,dt);if(c.prog<25)c.off=damp(c.off,c.d-T.LINE[i],20,dt);
  const td=clamp(T.LINE[i]+c.off,-HW+1.15,HW-1.15);let nvd=clamp((td-c.d)*1.6,-1,1)*Math.min(7,c.v*.14);for(const o of cars)if(o!==c&&!o.isMe){const g=o.prog-c.prog,dd=c.d-o.d;if(Math.abs(g)<6&&Math.abs(dd)<2.2)nvd+=Math.sign(dd||(c.id-o.id))*2.4;}
  const lv=T.at(c.s+2,at1).line-T.LINE[i];c.vd=damp(c.vd,nvd+(Math.abs(want)<.1?lv/2*c.v*.9:0),5,dt);
  c.d=clamp(c.d+c.vd*dt,-HW+.9,HW-.9);
  const pv=c.v;if(c.v<tgt)c.v=Math.min(tgt,c.v+Math.max(0,Math.min(12.6,930*c.skill**.5/Math.max(c.v,8))-.00128*c.v*c.v)*dt);else c.v=Math.max(tgt,c.v-(20+.004*c.v*c.v)*dt);
  c.acc=(c.v-pv)/dt;c.brk=c.acc<-6;c.th=c.acc>0?1:.2;
  const p=T.at(c.s,at1),shrink=1/Math.max(.6,1-c.d*p.k);const ds=c.v*dt*shrink;c.s=(c.s+ds)%T.L;c.prog+=ds;
  T.at(c.s,at1);c.x=at1.x+at1.tz*c.d;c.z=at1.z-at1.tx*c.d;c.y=at1.y;c.sl=at1.slope;
  const dy=Math.atan2(c.vd-lv/2*c.v*0,Math.max(c.v,6));const ny=Math.atan2(at1.tx,at1.tz)+dy+at1.k*.9+(c.hit>0?Math.sin(c.hit*18)*c.hit*.25:0);
  c.yaw+=wrap(ny-c.yaw)*(1-Math.exp(-14*dt));c.steer=damp(c.steer,clamp(at1.k*9+c.vd*.02,-.6,.6),9,dt);c.lat=at1.k*c.v*c.v;c.vx=at1.tx*c.v+at1.tz*c.vd;c.vz=at1.tz*c.v-at1.tx*c.vd;c.surf='yol';
}
/* ---------- araç-araç teması ---------- */
function collide(){for(const o of cars){if(o===me)continue;const dx=o.x-me.x,dz=o.z-me.z;if(dx*dx+dz*dz>42)continue;let bp=0,nx=0,nz=0,hx=0,hz=0;
  for(const a of[1.65,.0,-1.65])for(const b of[1.65,.0,-1.65]){const ax=me.x+Math.sin(me.yaw)*a,az=me.z+Math.cos(me.yaw)*a,qx=o.x+Math.sin(o.yaw)*b,qz=o.z+Math.cos(o.yaw)*b,d=Math.hypot(qx-ax,qz-az),p=1.86-d;if(p>bp){bp=p;nx=(qx-ax)/(d||1);nz=(qz-az)/(d||1);hx=(ax+qx)/2;hz=(az+qz)/2;}}
  if(bp<=0)continue;me.x-=nx*bp*.6;me.z-=nz*bp*.6;const p=T.at(o.s,at1),nl=nx*p.tz-nz*p.tx,nt=nx*p.tx+nz*p.tz;o.d=clamp(o.d+nl*bp*.4,-HW+.9,HW-.9);
  const vr=(me.vx-o.vx)*nx+(me.vz-o.vz)*nz;if(vr>0){me.vx-=nx*vr*.72;me.vz-=nz*vr*.72;o.v=Math.max(3,o.v+nt*vr*.5);o.vd+=nl*vr*.6;o.hit=Math.min(.7,vr*.09);const side=nx*Math.cos(me.yaw)-nz*Math.sin(me.yaw);const fr=(hx-me.x)*Math.sin(me.yaw)+(hz-me.z)*Math.cos(me.yaw);me.kick=clamp(-side*fr*vr*.03,-.7,.7);if(vr>.8)hitFx(me,hx,hz,vr/14);}}}
/* ---------- yerleştirme ve görsel süspansiyon ---------- */
const GEAR=[0,16,25,35,46,57,68,79,99];
function drivetrain(c,dt){let g=c.gear;const v=c.v;if(v>GEAR[g]*.985&&g<8){g++;c.sh=.05;if(v>20)c.pop=.07;}else if(g>1&&v<GEAR[g-1]*.80){g--;c.sh=.04;if(v>24)c.pop=.06;}if(g!==c.gear){c.gear=g;if(c.isMe&&G.mode!=='menu'){au.shift();}}
  c.sh=Math.max(0,(c.sh||0)-dt);let r=4600+8000*clamp(v/GEAR[g],0,1.02);if(v<9)r=Math.max(r,c.isMe&&G.mode==='grid'?5000+inp.th*6200+Math.sin(G.clock*40)*inp.th*350:4600+(c.th||0)*4200*(1-v/18));if(c.sh>0)r-=1400;c.rpm=damp(c.rpm,r,22,dt);}
const up=new THREE.Vector3(0,1,0),qa=new THREE.Quaternion(),qb=new THREE.Quaternion(),qx=new THREE.Vector3(1,0,0);
function place(c,dt){
  if(!c.isMe||c.x===undefined){const p=T.at(c.s,at1);c.x=p.x+p.tz*c.d;c.z=p.z-p.tx*c.d;c.y=p.y;c.sl=p.slope;}
  const r=c.root;let j=0;const kv=Math.min(1,c.v/40);if(c.surf==='kerb')j=(Math.sin(c.prog*5)*.020+.03)*kv;else if(c.surf!=='yol')j=(Math.sin(c.prog*2.1)+Math.sin(c.prog*3.7))*.026*kv;
  r.position.set(c.x,c.y+j,c.z);qa.setFromAxisAngle(up,c.yaw);qb.setFromAxisAngle(qx,-Math.atan(c.sl||0));r.quaternion.copy(qa).multiply(qb);
  c.pitch=damp(c.pitch,clamp((c.acc||0)*-.00042,-.012,.020),9,dt);c.roll=damp(c.roll,clamp((c.lat||0)*-.0008,-.03,.03),8,dt);
  const b=Math.sin(G.clock*61+c.id)*.0022*kv+(j?Math.sin(c.prog*4.3)*.008*kv:0);c.body.rotation.set(c.pitch,0,-c.roll);c.body.position.y=b-.012*Math.min(1,c.v*c.v/6400);
  c.spin+=(c.vf??c.v)*dt/.36;for(const w of c.wheels){if(w.f)w.piv.rotation.y=c.steer*.42;w.w.rotation.x=(c.hb&&!w.f)?w.w.rotation.x:c.spin;}
  c.helm.rotation.z=c.roll*2;c.helm.rotation.y=c.steer*.4;const bl=c.brk||(Math.sin(G.clock*30)>0&&c.v>20&&c.th<.5);c.heat=damp(c.heat||0,c.brk&&c.v>18?1:0,c.brk?2.2:.55,dt);c.heatM.color.setRGB(4.6*c.heat**1.6,1.15*c.heat**2.4,.16*c.heat**3);c.pop=Math.max(0,(c.pop||0)-dt);c.flame.visible=c.pop>0;if(c.pop>0){const q=.5+Math.random()*.8;c.flame.scale.set(1,1,1);c.flame.position.z=(q-1)*.2;c.flameM.color.setRGB(5*q,2*q,.7*q);}c.lampM.color.setRGB(bl?7:.45,bl?.12:.008,bl?.06:.008);
}
function trails(c,dt){const v=c.v;if(v<3)return;const s=Math.sin(c.yaw),q=Math.cos(c.yaw),gr=c.surf==='çim'||c.surf==='çakıl';const near=(c.x-cam.position.x)**2+(c.z-cam.position.z)**2<32000;if(!near)return;
  let k=0;if(c.isMe)k=Math.max(0,Math.abs(c.slip)>.085?Math.min(1,(Math.abs(c.slip)-.05)*3):0,c.hb?.9:0,c.brk&&Math.abs(c.acc)>32&&v>14?.35:0,c.th>.9&&v<13&&c.vf>1?.7:0);else k=c.v<14&&c.acc>8?.6:c.hit>.1?.6:0;
  for(let w=0;w<4;w++){const front=w<2,lx=(w%2?-1:1)*(front?.82:.79),lz=front?1.72:-1.75,x=c.x+q*lx+s*lz,z=c.z-s*lx+q*lz;const a=gr?.0:front?k*.45:k*.75;fx.skid(c.id*4+w,x,c.y+.022,z,q,-s,front?.13:.18,a);
    if(!front){if(!gr&&k>.3&&Math.random()<k*dt*75){const l=.55+Math.random()*.2;fx.puff(x,c.y+.18,z,c.vx*.22+(Math.random()-.5)*2.4,.5+Math.random()*1.1,c.vz*.22+(Math.random()-.5)*2.4,.7,3.6+Math.random()*2.4,.9+Math.random()*.9,[l*1.08,l*.98,l*.95],.24*Math.min(1,k*1.2));}
      if(gr&&Math.random()<dt*Math.min(60,v*2)){const g=c.surf==='çakıl';const l=.7+Math.random()*.4;fx.puff(x,c.y+.12,z,c.vx*.35+(Math.random()-.5)*4,1.2+Math.random()*2.2,c.vz*.35+(Math.random()-.5)*4,g?.6:.4,g?3.4:2.0,.6+Math.random()*.8,g?[.62*l,.50*l,.34*l]:[.30*l,.27*l,.13*l],g?.42:.30);}}}
  // taban kıvılcımı
  const kerbS=c.surf==='kerb'&&v>32?.5:0;const sp=(v>74&&Math.abs(c.sl)>.006?.32:0)+kerbS+(c.brk&&v>62?.45:0);if(Math.random()<sp*dt*60)for(let i=0;i<3;i++)fx.spark(c.x-s*1.9+(Math.random()-.5)*.6,c.y+.05,c.z-q*1.9,c.vx*.55+(Math.random()-.5)*5,.8+Math.random()*3.4,c.vz*.55+(Math.random()-.5)*5);
}
/* ---------- kamera ---------- */
const cs={yaw:0,p:new THREE.Vector3(),l:new THREE.Vector3(),init:false},vt=new THREE.Vector3(),vl=new THREE.Vector3();
let tvI=0,tvP=new THREE.Vector3(),tvAt=-99;
function camera(dt){const c=me,s=Math.sin(c.yaw),q=Math.cos(c.yaw),k=Math.min(1,c.v/88);let fov=60;cam.up.set(0,1,0);
  const hideHelm=false;c.helm.visible=true;
  if(G.mode==='menu'){const a=G.clock*.07+.35,w=innerWidth/innerHeight>1.2?1:0;const r=6.6;cam.position.set(c.x+Math.cos(a)*r,c.y+1.05+Math.sin(G.clock*.13)*.35,c.z+Math.sin(a)*r);vl.set(c.x,c.y+.55,c.z);cam.lookAt(vl);cam.translateX(-1.95*w);fov=40;}
  else if(G.mode==='intro'){const u=clamp(G.intro/4.2,0,1);if(u<.5){const e=u/.5,p=T.at(18-e*26,at1);cam.position.set(p.x+p.tz*-4.6,p.y+1.1+e*.8,p.z+p.tx*4.6);const o=T.at(-34-e*8,at1);vl.set(o.x,o.y+.8,o.z);cam.lookAt(vl);fov=46;}else{const e=(u-.5)/.5,f=e*e*(3-2*e),p=T.at(-26-f*18,at1);cam.position.set(p.x+p.tz*(5.4-f*2),p.y+9-f*5.4,p.z-p.tx*(5.4-f*2));const o=T.at(40-f*20,at1);vl.set(o.x,o.y+2,o.z);cam.lookAt(vl);fov=56;}}
  else if(G.mode==='done'&&!DEMO||G.tv){ if(G.clock-tvAt>7||Math.hypot(tvP.x-c.x,tvP.z-c.z)>150){tvAt=G.clock;tvI++;const sd=tvI%2?1:-1,p=T.at(c.s+30+c.v*1.3,at1),w=(sd>0?p.wl:p.wr)-1.6;tvP.set(p.x+p.tz*sd*w,p.y+(tvI%3?1.3:4.8),p.z-p.tx*sd*w);}
    cam.position.copy(tvP);vl.set(c.x+c.vx*.04,c.y+.6,c.z+c.vz*.04);cam.lookAt(vl);fov=clamp(720/Math.max(8,cam.position.distanceTo(vl)),12,58);}
  else if(G.cam===0||G.cam===3){const far=G.cam===3;const va=c.v>4?Math.atan2(c.vx,c.vz):c.yaw;const hd=c.yaw+wrap(va-c.yaw)*(c.vf<-1?0:.55);if(!cs.init){cs.yaw=hd;cs.init=true;}cs.yaw+=wrap(hd-cs.yaw)*(1-Math.exp(-(6.2+k*4)*dt));
    const D=(far?8.6:5.9)+k*.5+clamp(c.acc||0,-30,14)*.022*(cs.a=damp(cs.a||0,1,3,dt)),H=far?3.0:1.92;const sy=Math.sin(cs.yaw),cy=Math.cos(cs.yaw);cs.y=damp(cs.y??c.y,c.y,18,dt);if(Math.abs(cs.y-c.y)>2)cs.y=c.y;cs.D=damp(cs.D??D,D,5,dt);
    const p2=T.at(c.s+9,at1);cam.position.set(c.x-sy*cs.D,cs.y+H-(c.sl||0)*4.5,c.z-cy*cs.D);vl.set(c.x+sy*7,cs.y+.72+(c.sl||0)*7,c.z+cy*7);cam.lookAt(vl);cam.rotateZ(clamp((c.lat||0)*.0009,-.035,.035));fov=(far?56:59)+k*k*22+(c.boost?4:0);}
  else if(G.cam===1){cam.position.set(c.x-s*.33,c.y+1.10+c.body.position.y,c.z-q*.33);vl.set(c.x+s*14,c.y+.72+(c.sl||0)*14,c.z+q*14);cam.lookAt(vl);cam.rotateZ(clamp((c.lat||0)*.0012,-.05,.05));fov=66+k*14;}
  else{cam.position.set(c.x+s*2.05,c.y+.62,c.z+q*2.05);vl.set(c.x+s*20,c.y+.58+(c.sl||0)*18,c.z+q*20);cam.lookAt(vl);fov=68+k*16;}
  if(G.mode!=='menu'&&G.mode!=='intro'){const sh=G.shake*.16+k*k*.010+(c.surf==='kerb'?.022*k:c.surf!=='yol'?.045*k:0),t=G.clock;cam.position.y=Math.max(cam.position.y+(Math.sin(t*71)+Math.sin(t*113))*.5*sh,c.y+.3);cam.rotateX((Math.sin(t*83)+Math.sin(t*47))*.10*sh);cam.rotateY(Math.sin(t*59)*.10*sh);}
  G.fov=G.mode==='race'||G.mode==='grid'?damp(G.fov,fov,5,dt):fov;if(Math.abs(cam.fov-G.fov)>.01){cam.fov=G.fov;cam.updateProjectionMatrix();}cam.updateMatrixWorld();
}
/* ---------- akış ---------- */
function msg(t,cl='',d=2.4){const m=$('msg');m.innerHTML='';const e=document.createElement('div');e.className=cl;e.textContent=t;m.append(e);clearTimeout(msg.t);msg.t=setTimeout(()=>m.innerHTML='',d*1000);}
function start(){au.start();for(const k of['menu','res','pause'])$(k).classList.add('hide');setGrid();G.mode='intro';G.intro=0;G.fade=0;G.paused=false;W.setLights(0);G.pos0=6;cs.init=false;cs.y=undefined;document.activeElement?.blur();}
function toMenu(){for(const k of['res','pause'])$(k).classList.add('hide');$('menu').classList.remove('hide');$('hud').classList.add('off');G.mode='menu';G.paused=false;au.pause(false);setGrid();W.setLights(0);G.fade=0;}
function pause(p){if(!['race','grid','intro'].includes(G.mode))return;G.paused=p;$('pause').classList.toggle('hide',!p);au.pause(p);}
function rescue(c){const p=T.at(c.s,at1);c.x=p.x+p.tz*p.line;c.z=p.z-p.tx*p.line;c.d=p.line;c.yaw=Math.atan2(p.tx,p.tz);const v=Math.min(12,c.v);c.vx=p.tx*v;c.vz=p.tz*v;c.wr=0;G.fade=.2;cs.init=false;G.stuck=0;G.wrongT=0;}
function finish(){G.mode='done';G.finAt=G.clock;tvAt=-99;$('hud').classList.add('off');const pos=rank().indexOf(me)+1;
  setTimeout(()=>{if(G.mode!=='done')return;showResults(pos);},DEMO?1500:3200);}
function rank(){return[...cars].sort((a,b)=>a.done!=null&&b.done!=null?a.done-b.done:a.done!=null?-1:b.done!=null?1:b.prog-a.prog);}
function showResults(pos){const o=rank(),t0=o[0].done??G.raceT;$('rt').textContent=pos===1?'Kazandın!':pos<=3?`Podyum, ${pos}. sıra`:`${pos}. sırada bitirdin`;$('rs').textContent=`Yarış süresi ${fmt(me.done)}, en iyi turun ${fmt(G.best)}`;
  $('rtb').innerHTML=o.map((c,i)=>{const f=c.done??G.raceT+(LAPS*T.L-c.prog)/58;return`<tr class="${c.isMe?'me':''}"><td>${i+1}</td><td><u style="background:${TEAMS[c.id].a}"></u>${c.name}</td><td>${TEAMS[c.id].name}</td><td>${i?'+'+(f-t0).toFixed(3):fmt(f)}</td><td>${fmt(c.isMe?G.best:Math.min(...c.laps))}</td></tr>`;}).join('');$('res').classList.remove('hide');$('again').focus();}
function laps(c){const L=Math.floor(c.prog/T.L)+1;if(c.prog>0&&L>Math.max(1,c.lap)&&c.lap>0&&c.done==null){const lt=G.raceT-c.lapStart;c.lapStart=G.raceT;c.laps.push(lt);
    if(c.isMe){G.last=lt;const nb=G.best==null||lt<G.best;if(nb){G.best=lt;G.bestTrace=G.trace;}G.trace=[];const all=Math.min(...cars.flatMap(o=>o.laps));if(L===LAPS&&L<=LAPS)msg('SON TUR','hot',3);else if(L<=LAPS)msg(lt<=all?`EN HIZLI TUR ${fmt(lt)}`:`Tur ${fmt(lt)}`,lt<=all?'pur':'',3);if(L===LAPS)au.beep(880,.3,.12);}
    if(L>LAPS){c.done=G.raceT;if(c.isMe){finish();}}}
  if(c.prog>0||c.lap===0)c.lap=Math.max(c.lap,Math.max(1,L));}
/* ---------- arayüz ---------- */
function ui(){
  $('teams').innerHTML=TEAMS.map((t,i)=>`<button class="tm${i?'':' on'}" data-i="${i}"><u style="background:linear-gradient(90deg,${t.a} 62%,${t.b} 62%)"></u>${t.name}</button>`).join('');
  $('teams').onclick=e=>{const b=e.target.closest('button');if(!b)return;G.team=+b.dataset.i;[...$('teams').children].forEach(x=>x.classList.toggle('on',x===b));setGrid();};
  $('diff').onclick=e=>{const b=e.target.closest('button');if(!b)return;G.diff=+b.dataset.d;[...$('diff').children].forEach(x=>x.classList.toggle('on',x===b));};
  $('go').onclick=$('again').onclick=$('again2').onclick=()=>{au.pause(false);start();};$('tomenu').onclick=$('tomenu2').onclick=toMenu;$('cont').onclick=()=>pause(false);
  $('rpm').innerHTML='<s></s>'.repeat(15);
  const K={ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r',ArrowUp:'u',KeyW:'u',ArrowDown:'d',KeyS:'d',Space:'hb',ShiftLeft:'ers',ShiftRight:'ers'};
  addEventListener('keydown',e=>{const k=K[e.code];if(k&&G.mode!=='menu'&&$('res').classList.contains('hide')){inp[k]=1;e.preventDefault();}if(e.repeat)return;
    if(e.code==='KeyC'){G.cam=(G.cam+1)%4;cs.init=false;G.fov=70;pipe.cut();}else if(e.code==='KeyR'&&G.mode==='race')rescue(me);else if(e.code==='KeyP'||e.code==='Escape')pause(!G.paused);else if(e.code==='KeyM')au.mute();else if(e.code==='KeyH')document.body.classList.toggle('nohud');else if(e.code==='KeyT')G.tv=!G.tv;
    else if(e.code==='Enter'&&G.mode==='menu'&&document.activeElement?.tagName!=='BUTTON')start();else if((e.code==='Enter'||k)&&G.mode==='intro'&&G.intro>.6)G.intro=99;});
  addEventListener('keyup',e=>{const k=K[e.code];if(k)inp[k]=0;});addEventListener('blur',()=>{for(const k of['l','r','u','d','hb','ers'])inp[k]=0;if(!DEMO)pause(true);});
  const m=$('map').getContext('2d'),bg=document.createElement('canvas');bg.width=540;bg.height=400;const x0=Math.min(...T.X),x1=Math.max(...T.X),z0=Math.min(...T.Z),z1=Math.max(...T.Z),sc=Math.min(484/(x1-x0),344/(z1-z0));ui.p=(x,z)=>[270+(x-(x0+x1)/2)*sc,200+(z-(z0+z1)/2)*sc];
  const g=bg.getContext('2d');g.lineJoin='round';for(const[c,w]of[['rgba(12,10,24,.75)',24],['#fff3e2',11],['#3a3346',5]]){g.strokeStyle=c;g.lineWidth=w;g.beginPath();for(let i=0;i<=T.n;i+=3){const p=ui.p(T.X[i%T.n],T.Z[i%T.n]);g[i?'lineTo':'moveTo'](...p);}g.closePath();g.stroke();}
  {const p=ui.p(T.X[0],T.Z[0]);g.fillStyle='#ff5a2b';g.fillRect(p[0]-3,p[1]-15,6,30);}ui.m=m;ui.bg=bg;
}
let rows=[];
function buildRows(){$('rows').innerHTML='';rows=cars.map(c=>{const e=document.createElement('div');e.className='rw num'+(c.isMe?' me':'');e.innerHTML=`<i></i><u style="background:${TEAMS[c.id].a}"></u><span>${c.abbr}</span><em></em>`;$('rows').append(e);return{c,e,i:e.children[0],g:e.children[3]};});}
let hudT=0;const tx=(id,s)=>{const e=$(id);if(e._t!==s){e._t=s;e.textContent=s;}};
function hud(dt){
  const c=me;tx('spd',''+Math.round(c.v*3.6));tx('gear',G.mode==='grid'?'N':c.vf<-.5?'R':''+c.gear);
  const n=Math.round(clamp((c.rpm-5600)/6900,0,1)*15);if(hud.n!==n||n===15){hud.n=n;const fl=n===15&&Math.sin(G.clock*50)>0;[...$('rpm').children].forEach((s,i)=>s.style.background=i<n?(fl?'#fff':i<6?'#58e08a':i<11?'#ffc163':'#ff3a22'):'');}
  $('ers').firstChild.style.width=(c.ers*100).toFixed(1)+'%';$('ers').classList.toggle('on',!!c.boost);tx('elp',Math.round(c.ers*100)+'%');tx('elt',c.boost?'BATARYA AÇIK':'BATARYA');
  $('slip').style.opacity=(c.tow||0)>.35?1:0;tx('cur',fmt(Math.max(0,G.raceT-c.lapStart)).slice(0,-2));
  const m=ui.m;m.clearRect(0,0,540,400);m.drawImage(ui.bg,0,0);for(const o of[...cars.filter(o=>o!==me),me]){const p=ui.p(o.x,o.z);m.beginPath();m.arc(...p,o.isMe?14:10,0,7);m.fillStyle=o.isMe?'#ff5a2b':TEAMS[o.id].a;m.fill();m.lineWidth=o.isMe?5:3;m.strokeStyle=o.isMe?'#fff':'#0c0a18';m.stroke();}
  hudT-=dt;if(hudT<0){hudT=.2;const o=rank();tx('lap',`${clamp(c.lap,1,LAPS)}/${LAPS}`);rows.forEach(r=>{const p=o.indexOf(r.c);r.e.style.transform=`translateY(${p*33}px)`;r.i.textContent=p+1;const g=(o[0].prog-r.c.prog)/52;r.g.textContent=G.mode==='grid'?'':p?(g<100?'+'+g.toFixed(1):'+1 tur'):'Lider';});
    const p=o.indexOf(me)+1;if(G.mode==='race'&&G.raceT>4&&p!==G.pos0){if(p<G.pos0)msg(p===1?'LİDERSİN':`${p}. SIRAYA ÇIKTIN`,p===1?'hot':'',1.8);G.pos0=p;}if(G.raceT<=4)G.pos0=p;
    tx('lst',fmt(G.last));tx('bst',fmt(G.best));
    if(G.bestTrace&&G.delta!=null){tx('dl',(G.delta>0?'+':'−')+Math.abs(G.delta).toFixed(2));$('dl').className=G.delta>0?'bd':'gd';}else tx('dl','');}
}
/* ---------- ana döngü ---------- */
function pad(){const p=navigator.getGamepads?.()[0];if(!p)return null;const x=Math.abs(p.axes[0])>.08?p.axes[0]:0;return{st:-Math.sign(x)*Math.abs(x)**1.4,th:p.buttons[7]?.value||0,br:p.buttons[6]?.value||0,hb:p.buttons[0]?.pressed,ers:p.buttons[1]?.pressed||p.buttons[5]?.pressed};}
function control(dt){const gp=pad(),v=me.v||0,raw=inp.l-inp.r;const rate=raw===0?8:(Math.sign(raw)!==Math.sign(inp.st)&&inp.st?11:4.6-Math.min(2.0,v/45));inp.st=raw===0?damp(inp.st,0,rate,dt):clamp(inp.st+Math.sign(raw)*rate*dt,-1,1);
  inp.th=clamp(inp.th+(inp.u?6:-9)*dt,0,1);inp.br=clamp(inp.br+(inp.d?8:-12)*dt,0,1);const o={st:inp.st,th:inp.th,br:inp.br,hb:inp.hb,ers:inp.ers};if(gp&&(gp.st||gp.th||gp.br||gp.hb||gp.ers))Object.assign(o,gp);return o;}
function sim(dt){
  G.clock+=dt;
  if(G.mode==='menu'){for(const c of cars){c.v=0;drivetrain(c,dt);place(c,dt);}return;}
  if(G.mode==='intro'){G.intro+=dt;for(const c of cars)place(c,dt);if(G.intro>4.2){G.mode='grid';G.fade=.25;G.lights=0;G.lt=1.1;cs.init=false;$('hud').classList.remove('off');$('lights').classList.remove('hide');[...$('lights').children].forEach(b=>b.className='');G.fov=60;cs.y=undefined;}return;}
  let ctl=control(dt);if(G.mode==='grid'){G.lt-=dt;if(G.lt<=0){if(G.lights<5){G.lights++;W.setLights(G.lights);$('lights').children[G.lights-1].className='on';au.beep(520,.18,.16);G.lt=G.lights<5?.85:.7+Math.random()*1.1;}else{G.mode='race';G.raceT=0;W.setLights(0);$('lights').classList.add('hide');msg('IŞIKLAR SÖNDÜ, BAS!','hot',1.8);au.beep(1040,.5,.2);}}
    for(const c of cars){c.th=c.isMe?ctl.th:.5+.5*Math.sin(G.clock*5+c.id);drivetrain(c,dt);place(c,dt);}return;}
  G.raceT+=dt;const auto=DEMO||G.mode==='done';if(auto)ctl=autopilot(me,G.mode==='done'&&!DEMO);
  // hava koridoru
  let tow=0;for(const o of cars)if(o!==me){const g=((o.prog-me.prog)%T.L+T.L)%T.L;if(g>5&&g<42&&Math.abs(o.d-me.d)<1.9&&me.v>42)tow=Math.max(tow,1-(g-5)/37);}me.tow=damp(me.tow||0,tow,3,dt);
  const n=Math.max(1,Math.ceil(dt*120)),h=dt/n;for(let i=0;i<n;i++){stepMe(me,h,ctl);for(const c of cars)if(!c.isMe)stepAI(c,h,true);collide();}
  for(const c of cars){laps(c);drivetrain(c,dt);place(c,dt);trails(c,dt);}
  // delta
  const lp=((me.prog%T.L)+T.L)%T.L,b=Math.floor(lp/20);if(me.prog>0&&G.mode==='race'){const t=G.raceT-me.lapStart;if(G.trace[b]==null)G.trace[b]=t;if(G.bestTrace?.[b]!=null)G.delta=G.trace[b]-G.bestTrace[b];}
  // ters yön ve takılma
  const p=T.at(me.s,at1),along=me.vx*p.tx+me.vz*p.tz;G.wrongT=along<-3&&me.vf>0?G.wrongT+dt:0;$('warn').classList.toggle('hide',G.wrongT<.8);
  G.stuck=me.v<1.5&&ctl.th>.6&&G.raceT>4?G.stuck+dt:0;if(G.stuck>2.2){rescue(me);msg('Piste geri alındın');}
}
function sounds(){if(!au.ready)return;const on=G.mode!=='menu'&&G.mode!=='intro'||false;const gal=me.s>W.gal[0]&&me.s<W.gal[1];au.engine(me.rpm,me.th||0,me.v,on&&!(G.mode==='done'&&!$('res').classList.contains('hide')&&false),gal);
  const r=on&&G.mode!=='grid';au.tyre(r?Math.max(me.surf==='yol'||me.surf==='kerb'?sstep(.06,.32,Math.abs(me.slip))*.55:0,me.hb?.4:0)*Math.min(1,me.v/15):0,r&&me.surf==='kerb'?Math.min(1,me.v/30):0,r&&(me.surf==='çim'||me.surf==='çakıl')?Math.min(1,me.v/30):0,me.v);
  const near=cars.filter(c=>c!==me).map(c=>({c,d:Math.hypot(c.x-cam.position.x,c.z-cam.position.z)})).sort((a,b)=>a.d-b.d).slice(0,3);const rx=cam.matrixWorld.elements;for(let i=0;i<3;i++){const{c,d}=near[i],dx=(c.x-cam.position.x)/d,dz=(c.z-cam.position.z)/d;const rv=(c.vx-me.vx||0)*dx+(c.vz-me.vz||0)*dz;au.rival(i,c.rpm,on?.55/(1+(d/9)**1.5):0,clamp(dx*rx[0]+dz*rx[2],-.8,.8),clamp(343/(343+rv),.8,1.25));}
  const ds=Math.min(me.s,T.L-me.s);au.cr(G.mode==='menu'?.12:.05+.5*sstep(420,60,ds)*(G.mode==='done'?1.4:1));}
const sp=new THREE.Vector3(),fw=new THREE.Vector3();
let lastT=0,acc=[],frames=0;
// oyuncu çevresinin canlı yansıması: karede bir yüz
function reflectStep(k){const au=R.shadowMap.autoUpdate;R.shadowMap.autoUpdate=false;for(const c of cars)c.root.visible=false;W.noTuft=true;cc.position.set(me.x,me.y+.75,me.z);cc.updateMatrixWorld(true);const seq=[0,1,4,5,2,0,1,4,5,3];
  for(let i=0;i<k;i++){const f=k===6?i:seq[rface++%10];R.setRenderTarget(rf,f);R.clear();R.render(scene,cc.children[f]);}G.rfOK=true;R.setRenderTarget(null);for(const c of cars)c.root.visible=true;W.noTuft=false;R.shadowMap.autoUpdate=au;}
function render(dt){
  W.update(G.clock,cam.position);fx.update(dt,R.domElement.height);cam.getWorldDirection(fw);sp.set(me.x,me.y,me.z);if(G.mode==='race'||G.mode==='grid'||G.mode==='done')sp.addScaledVector(fw.setY(0).normalize(),G.tv||G.mode==='done'?0:48);W.shadowAt(sp);
  const u=pipe.u;u.t.value=G.clock%50;const run=G.mode==='race'||G.mode==='done';u.mb.value=run&&dt>0?.46*Math.min(1.6,1/60/Math.max(dt,.004)):0;u.spd.value=run?clamp((me.v-30)/60,0,1)*1.5+(me.boost?1.2:0):0;
  sp.copy(cam.position).addScaledVector(SUN,1000).project(cam);cam.getWorldDirection(fw);u.sun.value.set(sp.x*.5+.5,sp.y*.5+.5,clamp(fw.dot(SUN)*2.2,0,1));
  G.fade=Math.min(1,G.fade+dt*1.8);u.fade.value=G.fade;G.shake*=Math.exp(-dt*6);G.hurt*=Math.exp(-dt*4);u.hurt.value=G.hurt;R.info.reset();reflectStep(G.rfOK?1:6);pipe.render(scene,cam,dt);
}
function frame(t){requestAnimationFrame(frame);let dt=Math.min(.05,(t-lastT)/1000||.016);const raw=t-lastT;lastT=t;if(G.manual)return;
  if(!G.paused){sim(dt);camera(dt);if(G.mode!=='menu'&&G.mode!=='intro')hud(dt);sounds();}render(G.paused?0:dt);
  // çözünürlüğü kare süresine göre ayarla
  if(raw<200&&!document.hidden){acc.push(raw);if(acc.length>=70){acc.sort((a,b)=>a-b);const m=acc[45];G.ms=m;acc=[];const mx=Math.min(devicePixelRatio||1,1.5);if(m>19.5&&G.pr>.7){G.cap=G.pr*.95;G.capT=t+40000;G.pr=Math.max(.7,G.pr*.88);resize();G.good=0;}else if(m<17.2&&G.pr<mx){if(++G.good>9){G.good=0;const q=Math.min(mx,G.pr*1.1);if(q<(G.cap||9)||t>G.capT){G.pr=q;resize();}}}}}
}
requestAnimationFrame(()=>setTimeout(()=>{init();
  window.__f1={G,pipe,scene,get cars(){return cars},get me(){return me},T,W,R,cam,inp,start,sim,camera,hud,render,rescue,stepMe,autopilot,setGrid,pause,toMenu};
  camera(0.016);render(.016);$('load').style.opacity=0;setTimeout(()=>$('load').remove(),700);if(DEMO)start();requestAnimationFrame(frame);},30));
