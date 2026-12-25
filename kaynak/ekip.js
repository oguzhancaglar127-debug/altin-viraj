// Pit ekipleri: araç yaklaşınca kutuya çıkar, lastikleri değiştirir, geri çekilir. Yalnız görüntü; zamanı c.pitD verir.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {clamp,lerp,sstep} from './util.js';
const boya=(g,c)=>{g=g.index?g.toNonIndexed():g;const k=new THREE.Color(c),n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)a.set([k.r,k.g,k.b],i*3);g.deleteAttribute('uv');g.setAttribute('color',new THREE.BufferAttribute(a,3));return g;};
const bx=(w,h,d,x,y,z,c,rx=0,rz=0)=>boya(new THREE.BoxGeometry(w,h,d).rotateX(rx).rotateZ(rz).translate(x,y,z),c);
const BEZ='#ffffff',KOL='#b9b9b9',KOYU='#17191e',ELD='#26292f',V=a=>new THREE.Vector3(...a);
const kap=(r,a,b,c)=>{a=V(a);b=V(b);const d=b.clone().sub(a),l=d.length(),g=new THREE.CapsuleGeometry(r,l,3,9);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.divideScalar(l)));const o=a.add(b).multiplyScalar(.5);return boya(g.translate(o.x,o.y,o.z),c);};
const govde=(rx,y,z)=>[boya(new THREE.LatheGeometry([[.0,0],[.165,.0],[.172,.10],[.192,.30],[.205,.46],[.165,.57],[.075,.63],[.0,.64]].map(p=>new THREE.Vector2(...p)),14).scale(1.08,1,.70).rotateX(rx).translate(0,y,z),BEZ),boya(new THREE.CylinderGeometry(.176,.176,.05,14).scale(1.08,1,.72).translate(0,.05,0).rotateX(rx).translate(0,y,z),KOYU)];
const kask=(y,z,rx=0)=>[boya(new THREE.SphereGeometry(.146,16,12).scale(.96,1.06,1.08).translate(0,y,z),BEZ),boya(new THREE.SphereGeometry(.150,14,5,Math.PI*.16,Math.PI*.68,Math.PI*.37,Math.PI*.20).scale(.97,1.06,1.09).rotateX(rx).translate(0,y,z),'#0b0d12')];
/* +z'ye bakan insan. ayakta ve çömelik; renk takım rengiyle çarpılır */
export const ayakta=()=>mergeGeometries([...[-1,1].flatMap(m=>[kap(.082,[m*.10,.48,.015],[m*.095,.80,0],KOYU),kap(.066,[m*.115,.12,-.01],[m*.10,.46,.02],KOYU),kap(.052,[m*.12,.055,-.03],[m*.13,.05,.13],'#0c0c0e'),kap(.056,[m*.235,1.34,0],[m*.285,1.10,.02],BEZ),kap(.047,[m*.285,1.08,.03],[m*.235,.90,.17],KOL),boya(new THREE.SphereGeometry(.056,8,6).translate(m*.225,.86,.20),ELD)]),...govde(0,.82,0),...kask(1.62,.01)]);
const comelik=()=>mergeGeometries([kap(.082,[-.10,.46,-.04],[-.15,.49,.30],KOYU),kap(.064,[-.15,.46,.33],[-.14,.12,.27],KOYU),kap(.05,[-.14,.05,.22],[-.145,.05,.38],'#0c0c0e'),kap(.082,[.10,.46,-.04],[.14,.14,.12],KOYU),kap(.064,[.14,.10,.08],[.13,.09,-.28],KOYU),kap(.05,[.13,.07,-.33],[.13,.16,-.40],'#0c0c0e'),...[-1,1].flatMap(m=>[kap(.056,[m*.225,.93,.19],[m*.26,.70,.32],BEZ),kap(.047,[m*.255,.69,.35],[m*.13,.62,.58],KOL),boya(new THREE.SphereGeometry(.056,8,6).translate(m*.12,.61,.62),ELD)]),...govde(.42,.44,-.05),...kask(1.17,.30,.25)]);
const tabanca=()=>mergeGeometries([boya(new THREE.CylinderGeometry(.045,.055,.30,8).rotateX(Math.PI/2),'#c8ccd4'),bx(.05,.18,.07,0,-.11,-.06,'#e8431f')]);
const lastik=h=>{const pr=[[.20,-h*.8],[.30,-h],[.345,-h*.85],[.36,-h*.4],[.36,h*.4],[.345,h*.85],[.30,h],[.20,h*.8]].map(p=>new THREE.Vector2(...p)),a=[boya(new THREE.LatheGeometry(pr,20).rotateZ(-Math.PI/2),'#131316')];for(const s of[1,-1]){a.push(boya(new THREE.RingGeometry(.255,.288,20).rotateY(s*Math.PI/2).translate(s*(h+.004),0,0),'#ffffff'));a.push(boya(new THREE.CircleGeometry(.215,16).rotateY(s*Math.PI/2).translate(s*h*.78,0,0),'#3a3e46'));}return mergeGeometries(a);};
const kriko=()=>mergeGeometries([bx(.55,.08,.5,0,.16,0,'#d8210f'),bx(.09,.09,1.5,0,.34,.80,'#2a2d33',-.30),bx(.5,.06,.06,0,.60,1.52,'#2a2d33'),bx(.07,.14,.14,-.26,.07,0,'#111'),bx(.07,.14,.14,.26,.07,0,'#111')]);
/* görevler: araç ekseninde yer (x sol, z ileri), baktığı yön, duruş */
const TEK=[[.82,1.72],[-.82,1.72],[.79,-1.75],[-.79,-1.75]],G=[];
TEK.forEach(([x,z],i)=>{const s=Math.sign(x);G.push({g:'silah',i,x:s*1.62,z,y:-s*Math.PI/2,c:1},{g:'sok',i,x:s*1.72,z:z+.86,y:-s*(Math.PI/2+.35),c:0},{g:'tak',i,x:s*1.78,z:z-.86,y:-s*(Math.PI/2-.35),c:0});});
G.push({g:'on',x:0,z:4.55,y:Math.PI,c:0},{g:'arka',x:0,z:-4.35,y:0,c:0},{g:'yan',x:1.45,z:.15,y:-Math.PI/2,c:0},{g:'yan',x:-1.45,z:.15,y:Math.PI/2,c:0});
const N=G.length,TAK=6;
export function buildEkip(scene,T,renk){
  const kok=new THREE.Group();scene.add(kok);const mt=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.78});mt.userData.k='ek';
  const im=(g,n)=>{const m=new THREE.InstancedMesh(g,mt,n);m.castShadow=m.receiveShadow=true;m.frustumCulled=false;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);const c=new THREE.Color('#fff');for(let i=0;i<n;i++)m.setColorAt(i,c);kok.add(m);return m;};
  const A=im(ayakta(),TAK*N),C=im(comelik(),TAK*N),S=im(tabanca(),TAK*4),L=im(lastik(.155),TAK*8),K=im(kriko(),TAK*2);
  const isik=new THREE.InstancedMesh(new THREE.BoxGeometry(.78,.44,.05),new THREE.MeshBasicMaterial(),TAK);isik.frustumCulled=false;kok.add(isik);
  const yer=T.pit.kutu.map((u,k)=>{const p=T.at(u,{});return{u,x:p.x+p.tz*T.pit.kutuD,z:p.z-p.tx*T.pit.kutuD,y:p.y+.01,yaw:Math.atan2(p.tx,p.tz),k:0,su:-9,renk:new THREE.Color(renk[k]),las:0,son:0};});
  yer.forEach((t,k)=>{for(let i=0;i<N;i++){A.setColorAt(k*N+i,t.renk);C.setColorAt(k*N+i,t.renk);}});
  const M=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),v=new THREE.Vector3(),b=new THREE.Vector3(1,1,1),sifir=new THREE.Matrix4().makeScale(0,0,0),sari=new THREE.Color('#ffd21a'),mavi=new THREE.Color('#2f86ff');
  const koy=(m,i,t,x,y,z,yaw,olc=1,roll=0)=>{const s=Math.sin(t.yaw),c=Math.cos(t.yaw);v.set(t.x+c*x+s*z,t.y+y,t.z-s*x+c*z);q.setFromEuler(e.set(0,t.yaw+yaw,roll));b.setScalar(olc);m.setMatrixAt(i,M.compose(v,q,b));};
  let kurulu=false;
  /* cars: bu yarışın araçları; pitD ve s her araçta (uzaktakiler ve tekrar dahil) dolu */
  function update(cars,dt,cam,saat){
    const yakin=Math.hypot(cam.position.x-yer[2].x,cam.position.z-yer[2].z)<620;kok.visible=yakin;if(!yakin&&kurulu)return;kurulu=true;
    yer.forEach((t,k)=>{let ar=null,ser=null;for(const c of cars){if(c.id%6!==k||c.gizli||!(c.pitD>-2))continue;const g=t.u-T.u(c.s);if(c.pitD>=0)ser=c;else if(g>-.5&&g<125&&(!ar||g<ar.g))ar={c,g};}
      const is=ser?ser.pitD:-1;t.bek=ser?1.4:Math.max(0,(t.bek||0)-dt);t.k=clamp(t.k+(ser||ar?dt/1.25*(ser?3:1):t.bek>0?0:-dt/1.7),0,1);const cek=sstep(1.35,1.95,ser?is:t.son);if(ser){t.son=is;t.las=ser.las;if(is<.95)t.eski=ser.las;}else if(t.k<=0)t.son=0;const s=ser?is:t.son,krk=ser?sstep(.12,.36,is)*.1:0;
      G.forEach((g,i)=>{const n=k*N+i,ev={x:3.1+(i%3)*.55,z:(i-N/2)*.62},fz=clamp(t.k*1.45-(i%5)*.11,0,1),f=fz*fz*(3-2*fz);
        let x=lerp(ev.x,g.x,f),z=lerp(ev.z,g.z,f),yaw=f>.02&&f<.98?Math.atan2(g.x-ev.x,g.z-ev.z)+(ser||ar?0:Math.PI):f>=.98?g.y:-Math.PI/2,cm=f>.98&&g.c,zp=f>.02&&f<.98?Math.abs(Math.sin(saat*11+i*1.7))*.07:0;
        if(f>.98&&g.g==='sok'){const h=sstep(.40,.60,s)*(1-sstep(.75,1.05,s));x-=Math.sign(g.x)*h*.38;z-=h*.62;cm=s>.42&&s<.80;}
        if(f>.98&&g.g==='tak'){const h=sstep(.82,1.05,s)*(1-sstep(1.45,1.75,s));x-=Math.sign(g.x)*h*.40;z+=h*.62;cm=s>.90&&s<1.45;}
        if(g.g==='on'){x+=cek*2.5*f;if(f>.98&&cek>.02&&cek<.98)yaw=Math.PI/2;}if(f>.98&&(g.g==='on'||g.g==='arka')&&ser)cm=is>.05&&is<.5;
        koy(cm?C:A,n,t,x,zp,z,yaw);(cm?A:C).setMatrixAt(n,sifir);
        if(g.g==='silah'){const calis=ser&&(is<.42||is>1.28&&is<1.85)?1:0;koy(S,k*4+g.i,t,x-Math.sign(g.x)*(cm?.62-calis*-.0:.25),cm?.40+Math.sin(saat*90)*.006*calis:.85,z,g.y,f>.5?1:0);}
        // eski ve yeni lastik
        if(g.g==='sok'){const w=TEK[g.i],sx=Math.sign(w[0]);if(s>.45&&f>.02){const h=sstep(.45,.98,s),ex=lerp(w[0],x+(f>.98?-sx*.05:0),h),ez=lerp(w[1],z-(f>.98?.30:0),h);koy(L,k*8+g.i,t,ex,.36+krk*(1-h)+Math.sin(h*3.14)*.22+(f<.98?.35:0),ez,0,1);L.setColorAt(k*8+g.i,t.eski?mavi:sari);}else L.setMatrixAt(k*8+g.i,sifir);}
        if(g.g==='tak'){const w=TEK[g.i],sx=Math.sign(w[0]);if(s<1.30&&f>.02&&(ser||ar)){const h=sstep(.82,1.28,s),y=ser&&is>=.95?t.las:(ser?.pit??ar?.c.pit)?.las??(ser||ar.c).pitYeni??1;koy(L,k*8+4+g.i,t,lerp(x-sx*.18,w[0],h),.36+krk*h+(1-h)*.30,lerp(z+.18,w[1],h),0,1);L.setColorAt(k*8+4+g.i,y?mavi:sari);}else L.setMatrixAt(k*8+4+g.i,sifir);}});
      koy(K,k*2,t,cek*2.5*t.k,0,lerp(6.4,3.02,t.k),0,t.k>.05?1:0);koy(K,k*2+1,t,0,0,lerp(-6.2,-2.78,t.k),Math.PI,t.k>.05?1:0);
      const s0=Math.sin(t.yaw),c0=Math.cos(t.yaw);v.set(t.x-c0*.9+s0*3.51,t.y+3.22,t.z+s0*.9+c0*3.51);q.setFromEuler(e.set(0,t.yaw+Math.PI,0));b.setScalar(1);isik.setMatrixAt(k,M.compose(v,q,b));
      const ye=!ser&&t.son>0&&t.k>.35;isik.setColorAt(k,isikR.setRGB(...(ser?[7,.25,.1]:ye?[.2,6,.9]:[.05,.05,.05])));});
    for(const m of[A,C,S,L,K,isik]){m.instanceMatrix.needsUpdate=true;}L.instanceColor.needsUpdate=true;isik.instanceColor.needsUpdate=true;}
  const isikR=new THREE.Color();
  return{kok,update,yer};
}
