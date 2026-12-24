// Kopan parçalar ve karbon kırıkları: zemine, duvara ve araçlara çarpan katı cisimler.
import * as THREE from 'three';
import {hookMats} from './world.js';
import {hasarVer} from './carpisma.js';
const MAX=56,NS=520,clamp=(x,a,b)=>x<a?a:x>b?b:x;
const v1=new THREE.Vector3(),v2=new THREE.Vector3(),v3=new THREE.Vector3(),q1=new THREE.Quaternion(),ax=new THREE.Vector3();
export function buildEnkaz(scene,T){
  const L=[],tp={},kok=new THREE.Group();scene.add(kok); // yansıma dokusu çizilirken topluca gizlenir
  const zemin=(o,x,z)=>{T.project(x,z,o.idx,tp);o.idx=tp.i;o.d=tp.d;const a=Math.abs(tp.d),W=tp.d>0?tp.wl:tp.wr;o.W=W;return a>W+.4?tp.y-1.4:a>6.6?tp.y+(a<8?.05:-.01):tp.y;};
  /* kırıklar */
  const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.Float32BufferAttribute([-.5,0,-.35,.55,.04,-.1,-.1,-.03,.5, .55,.04,-.1,.35,.0,.55,-.1,-.03,.5],3));sg.computeVertexNormals();
  const sm=new THREE.InstancedMesh(sg,new THREE.MeshStandardMaterial({roughness:.45,metalness:.25,side:THREE.DoubleSide}),NS);sm.castShadow=true;sm.frustumCulled=false;sm.instanceMatrix.setUsage(THREE.DynamicDrawUsage);const zero=new THREE.Matrix4().makeScale(0,0,0),M=new THREE.Matrix4(),col=new THREE.Color();
  for(let i=0;i<NS;i++){sm.setMatrixAt(i,zero);sm.setColorAt(i,col.set('#111'));}scene.add(sm);hookMats(sm);const S=[...Array(NS)].map(()=>({l:0}));let si=0,canli=0;
  const kirik=(x,y,z,vx,vy,vz,n,c1)=>{for(let k=0;k<n;k++){const i=si++%NS,s=S[i];Object.assign(s,{x:x+(Math.random()-.5)*.5,y:y+Math.random()*.3,z:z+(Math.random()-.5)*.5,vx:vx*(.5+Math.random()*.7)+(Math.random()-.5)*9,vy:vy*Math.random()+1+Math.random()*4.5,vz:vz*(.5+Math.random()*.7)+(Math.random()-.5)*9,a:Math.random()*6,w:(Math.random()-.5)*30,s:.05+Math.random()**2.5*.34,l:14+Math.random()*10,gy:y-.3,yer:false,u:new THREE.Vector3(Math.random()-.5,Math.random()-.5,Math.random()-.5).normalize()});sm.setColorAt(i,col.set(Math.random()<.42?c1:'#0d0e11'));}sm.instanceColor.needsUpdate=true;canli=30;};
  /* parça: r={par:[[geo,mat]...],teker,p:[x,y,z],q:[..],v:[..],w:[..]} */
  const ekle=r=>{if(L.length>=MAX)sil(L[0]);const g=new THREE.Group(),bb=new THREE.Box3();for(const[geo]of r.par){geo.computeBoundingBox();bb.union(geo.boundingBox);}const c=bb.getCenter(new THREE.Vector3()),h=bb.getSize(new THREE.Vector3()).multiplyScalar(.5);h.max(v1.set(.03,.03,.03));
    for(const[geo,mat]of r.par){const m=new THREE.Mesh(geo,mat);m.position.copy(c).negate();m.castShadow=m.receiveShadow=true;g.add(m);}kok.add(g);
    const q=new THREE.Quaternion(...r.q),o={g,h,q,teker:r.teker,p:new THREE.Vector3(...r.p).add(r.teker?v1.set(0,0,0):v1.copy(c).applyQuaternion(q)),v:new THREE.Vector3(...r.v),w:new THREE.Vector3(...r.w),t:0,uyku:0,idx:r.idx,R:.36};o.I=r.teker?.075:Math.max(.02,h.lengthSq()*.42);o.r=h.length();L.push(o);return o;};
  const sil=o=>{kok.remove(o.g);const i=L.indexOf(o);if(i>=0)L.splice(i,1);};
  const temas=(o,rx,ry,rz,gy,mu,e)=>{ // zeminle tek nokta
    const y=o.p.y+ry-gy;if(y>=0)return 0;const w=o.w,vx=o.v.x+w.y*rz-w.z*ry,vy=o.v.y+w.z*rx-w.x*rz,vz=o.v.z+w.x*ry-w.y*rx;
    if(vy<0){const k=1/(1+(rx*rx+rz*rz)/o.I),J=-(1+(vy<-1.2?e:0))*vy*k;let fx=0,fz=0;const vt=Math.hypot(vx,vz);if(vt>1e-4){const kt=1/(1+(ry*ry+.5*(rx*rx+rz*rz))/o.I),jt=Math.min(mu*J,vt*kt);fx=-vx/vt*jt;fz=-vz/vt*jt;}
      o.v.x+=fx;o.v.y+=J;o.v.z+=fz;w.x+=(ry*fz-rz*J)/o.I;w.y+=(rz*fx-rx*fz)/o.I;w.z+=(rx*J-ry*fx)/o.I;}
    return-y;};
  const adim=(o,h)=>{o.v.y-=9.81*h;const sp=o.v.length(),dr=1-Math.min(.5,(o.teker?.02:.05+.012*sp)*h);o.v.multiplyScalar(dr);o.w.multiplyScalar(1-Math.min(.4,.25*h));o.w.clampLength(0,70);
    o.p.addScaledVector(o.v,h);const wl=o.w.length();if(wl>1e-3){q1.setFromAxisAngle(ax.copy(o.w).divideScalar(wl),wl*h);o.q.premultiply(q1).normalize();}
    const gy=zemin(o,o.p.x,o.p.z);let up=0;const cim=Math.abs(o.d)>8.2;
    if(o.teker){v1.set(1,0,0).applyQuaternion(o.q);v2.set(-v1.x*-v1.y,-(1-v1.y*v1.y),-v1.z*-v1.y);const l=v2.length();if(l>.02)v2.multiplyScalar(o.R/l);else v2.set(0,0,0);
      for(const s of[1,-1])up=Math.max(up,temas(o,v2.x+v1.x*s*.16,v2.y+v1.y*s*.16,v2.z+v1.z*s*.16,gy,cim?.75:.6,cim?.2:.52));if(cim)o.v.multiplyScalar(1-.5*h);}
    else for(let k=0;k<8;k++){v1.set(k&1?o.h.x:-o.h.x,k&2?o.h.y:-o.h.y,k&4?o.h.z:-o.h.z).applyQuaternion(o.q);up=Math.max(up,temas(o,v1.x,v1.y,v1.z,gy,cim?.8:.38,.28));}
    if(up>0)o.p.y+=up*.6;
    // bariyer
    const a=Math.abs(o.d);if(a>o.W-.3&&a<o.W+.8&&o.p.y-gy<1.15+(a>o.W?1.4:0)&&!o.asti){const s=Math.sign(o.d),nx=-tp.tz*s,nz=tp.tx*s,vn=o.v.x*nx+o.v.z*nz;if(vn<0){o.v.x-=nx*vn*1.4;o.v.z-=nz*vn*1.4;o.w.multiplyScalar(.7);}const p=a-(o.W-.3);o.p.x+=nx*p;o.p.z+=nz*p;}else if(a>o.W+.8)o.asti=true;
    if(o.v.lengthSq()<.05&&o.w.lengthSq()<.5)o.uyku+=h;else o.uyku=0;};
  const update=(dt,cars,me,E)=>{
    for(let i=L.length-1;i>=0;i--){const o=L[i];o.t+=dt;
      if(o.uyku<.5){const n=Math.max(1,Math.ceil(dt*180));for(let k=0;k<n;k++)adim(o,dt/n);}
      for(const c of cars){if(c.gizli||o.t<.35)continue;const dx=o.p.x-c.x,dz=o.p.z-c.z;if(dx*dx+dz*dz>14||o.p.y-c.y>1.1)continue;const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),lz=dx*fx+dz*fz,lx=dx*fz-dz*fx,r=Math.min(.45,o.r*.6);if(Math.abs(lz)>2.7+r||Math.abs(lx)>.95+r)continue;
        const rv=Math.hypot(c.vx-o.v.x,c.vz-o.v.z);if(rv<1.5||o.carp>o.t-.25)continue;o.carp=o.t;const s=Math.sign(lx)||1;o.v.set(c.vx*(.7+Math.random()*.4)+fz*s*rv*.18,1.5+rv*(.05+Math.random()*.10),c.vz*(.7+Math.random()*.4)-fx*s*rv*.18);o.w.set((Math.random()-.5)*rv,(Math.random()-.5)*rv,(Math.random()-.5)*rv).clampLength(0,28);o.uyku=0;
        if(E&&!c.net){const m=o.teker?.022:.006;c.vx-=(c.vx-o.v.x*.2)*m;c.vz-=(c.vz-o.v.z*.2)*m;if(o.teker&&rv>14)hasarVer(c,clamp(lx,-.95,.95),clamp(lz,-2.5,2.7),rv*.05,-fx,-fz,E);}}
      o.g.position.copy(o.p);o.g.quaternion.copy(o.q);
      const uz=me?Math.hypot(o.p.x-me.x,o.p.z-me.z):0;if(o.p.y<-30||(o.t>38&&uz>70)||o.t>150)sil(o);}
    if(canli>0){canli-=dt;for(let i=0;i<NS;i++){const s=S[i];if(s.l<=0)continue;s.l-=dt;if(s.l<=0){sm.setMatrixAt(i,zero);continue;}
        if(!s.yer){s.vy-=9.81*dt;const f=Math.exp(-dt*.7);s.vx*=f;s.vz*=f;s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;s.a+=s.w*dt;if(s.y<s.gy){s.y=s.gy;if(Math.abs(s.vy)<1.2&&Math.hypot(s.vx,s.vz)<1.5){s.yer=true;s.u.set(0,1,0);}s.vy=Math.abs(s.vy)*.32;s.vx*=.62;s.vz*=.62;s.w*=.6;}}
        const k=s.s*Math.min(1,s.l*.7);M.compose(v3.set(s.x,s.y+.015,s.z),q1.setFromAxisAngle(s.u,s.a),v2.set(k,k,k));sm.setMatrixAt(i,M);}sm.instanceMatrix.needsUpdate=true;}
  };
  const clear=()=>{while(L.length)sil(L[0]);S.forEach((s,i)=>{s.l=0;sm.setMatrixAt(i,zero);});sm.instanceMatrix.needsUpdate=true;};
  return{ekle,kirik,update,clear,L,kok};
}
