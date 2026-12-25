import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Tamamı uydurma takımlar ve pilotlar
/* ad: arabanın adı (gövdede, arka kanatta ve sıralamada yazar), name: takım, drv: pilot. Hepsi uydurma. */
export const TEAMS=[
  {ad:'Duygu',  name:'Gönül Racing',      drv:'Mira Günışık',   no:'14', a:'#ff2e8f', b:'#fff0f7', c:'#5c0a3a', sp2:'peri balon', style:0},
  {ad:'Ateş',   name:'Kızılçukur Racing', drv:'Aras Kıvanç',    no:'56', a:'#d8210f', b:'#fff3e2', c:'#2a0d10', sp2:'kıvılcım',   style:1},
  {ad:'Poyraz', name:'Erciyes Motor',     drv:'Kaan Yücedağ',   no:'8',  a:'#0b8f8c', b:'#f6ead0', c:'#052a33', sp2:'turkuaz',    style:0},
  {ad:'Gece',   name:'Obsidyen Works',    drv:'Nova Karan',     no:'31', a:'#15161c', b:'#c9f23c', c:'#4b4f5e', sp2:'gecekuşu',   style:2},
  {ad:'Deniz',  name:'Irmak Aero',        drv:'Derin Alaca',    no:'27', a:'#eef2f6', b:'#2457ff', c:'#101a3d', sp2:'güvercin',   style:0},
  {ad:'Güneş',  name:'Günebakan GP',      drv:'Umut Sarıbey',   no:'73', a:'#f2a900', b:'#16181d', c:'#7a2b00', sp2:'sarı vadi',  style:2}];
export const IKINCI=[{ad:'Neşe',drv:'Ela Çağlayan',no:'22'},{ad:'Alev',drv:'Rüya Demirsoy',no:'65'},{ad:'Bora',drv:'Luka Marenzi',no:'13'},{ad:'Yıldız',drv:'Kaito Arashima',no:'80'},{ad:'Nehir',drv:'Lasse Fjordal',no:'37'},{ad:'Şafak',drv:'Mateo Solarez',no:'21'}];
/* menü rengi: gövde rengi koyuysa ikinci renk */
export const VURGU=['#ff2e8f','#e8321c','#0b8582','#c9f23c','#2f66f5','#f2a900'];
export const buyuk=s=>s.toLocaleUpperCase('tr');
const Z0=-2.6,Z1=3.0,YM=1.15,LEN=Z1-Z0;
const FONT='"Avenir Next Condensed","Altin Baslik","Arial Narrow","Roboto Condensed",Arial,sans-serif';

function livery(t,Q=1){
  const W=2048,H=1024,cv=document.createElement('canvas');cv.width=W*Q;cv.height=H*Q;const g=cv.getContext('2d');g.scale(Q,Q);
  for(let side=0;side<2;side++){
    const oy=side*H/2,hh=H/2;
    const X=z=>side?(z-Z0)/LEN*W:(Z1-z)/LEN*W, Y=y=>oy+(1-y/YM)*hh, dir=side?1:-1;
    g.save();g.beginPath();g.rect(0,oy,W,hh);g.clip();
    g.fillStyle=t.a;g.fillRect(0,oy,W,hh);
    const poly=(c,pts)=>{g.fillStyle=c;g.beginPath();pts.forEach((p,i)=>g[i?'lineTo':'moveTo'](X(p[0]),Y(p[1])));g.closePath();g.fill();};
    const curve=(c,p)=>{g.fillStyle=c;g.beginPath();g.moveTo(X(p[0][0]),Y(p[0][1]));for(let i=1;i+2<p.length+0;i+=3)g.bezierCurveTo(X(p[i][0]),Y(p[i][1]),X(p[i+1][0]),Y(p[i+1][1]),X(p[i+2][0]),Y(p[i+2][1]));g.closePath();g.fill();};
    if(t.style===0){
      curve(t.b,[[3,.0],[2,.42],[1.2,.36],[.4,.30],[-.3,.24],[-1,.5],[-2.6,.62],[-2.6,.4],[-1.4,.12],[-.4,.0]]);
      curve(t.c,[[3,-.05],[2,.30],[1.2,.26],[.4,.22],[-.3,.16],[-1,.36],[-2.6,.46],[-2.6,.3],[-1.4,.0],[-.4,-.1]]);
      poly(t.c,[[-1.55,1.05],[-1.0,1.05],[-1.5,.55],[-2.05,.55]]);poly(t.b,[[-1.62,1.05],[-1.7,1.05],[-2.2,.55],[-2.12,.55]]);
    }else if(t.style===1){
      poly(t.b,[[3,1.05],[2.1,1.05],[1.6,0],[3,0]]);poly(t.c,[[2.05,1.05],[1.95,1.05],[1.45,0],[1.55,0]]);
      curve(t.c,[[1.1,.0],[.6,.34],[-.2,.20],[-.9,.26],[-1.6,.34],[-2,.6],[-2.6,1.05],[-2.6,.5],[-2.6,.2],[-2.6,0]]);
      curve(t.b,[[1.0,-.02],[.6,.26],[-.2,.13],[-.9,.18],[-1.7,.26],[-2,.5],[-2.6,.9],[-2.6,.8],[-2.2,.2],[-1.6,0]]);
    }else{
      for(let i=0;i<9;i++)poly(t.b,[[-.75-i*.2,1.05],[-.75-i*.2-.13+i*.012,1.05],[-1.35-i*.2-.13+i*.012,0],[-1.35-i*.2,0]]);
      poly(t.b,[[3,.25],[2.2,.36],[1.0,.34],[.7,.30],[.7,.26],[1.0,.29],[2.2,.29],[3,.1]]);
      poly(t.c,[[3,.1],[2.2,.29],[1.0,.29],[.7,.0],[3,0]]);
    }
    // ince panel çizgileri
    g.strokeStyle='rgba(0,0,0,.28)';g.lineWidth=2;for(const z of [2.05,1.32,.62,-.42,-1.2]){g.beginPath();g.moveTo(X(z),oy);g.lineTo(X(z-.05),oy+hh);g.stroke();}
    const txt=(s,z,y,h,c,ol,wt=800,max=9)=>{g.save();g.translate(X(z),Y(y));g.font=`italic ${wt} ${h/YM*hh}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';
      const m=max/LEN*W;if(ol){g.lineJoin='round';g.strokeStyle=ol;g.lineWidth=9;g.strokeText(s,0,0,m);}g.fillStyle=c;g.fillText(s,0,0,m);g.restore();};
    const lt=lum(t.a)>.55, ink=lt?t.c:'#ffffff';
    txt(buyuk(t.ad),-.22,.40,.18,ink,lt?'rgba(255,255,255,.5)':t.c,900,1.25);
    txt(t.no,-.98,.66,.24,ink,t.c,900,.6);
    txt(t.sp2,1.05,.47,.12,ink,null,800,.6);
    txt(t.no,2.02,.33,.13,ink,t.c,900,.4);
    txt(t.sp2,-2.3,.80,.10,ink,null,800,.4);
    // renk numuneleri (kanatlar)
    const sw=[t.a,t.b,t.c];sw.forEach((c,i)=>{g.fillStyle=c;const a=X(Z0+LEN*i/3),b=X(Z0+LEN*(i+1)/3);g.fillRect(Math.min(a,b),oy,Math.abs(b-a),hh*.05);});
    g.restore();
  }
  const tx=new THREE.CanvasTexture(cv);tx.colorSpace=THREE.SRGBColorSpace;tx.anisotropy=8;return tx;
}
function lum(h){const n=parseInt(h.slice(1),16);return((n>>16)*.3+((n>>8)&255)*.59+(n&255)*.11)/255;}
const uvAt=(side,z,y)=>{const u=side>0?(Z1-z)/LEN:(z-Z0)/LEN, r=Math.min(.999,1-y/YM)*.5+(side>0?0:.5);return[u,1-r];};
const swatchUV=i=>uvAt(1,Z0+LEN*(i+.5)/3,YM*.985);

function resample(S,n){ // catmull-rom ara kesit
  const out=[],m=S.length;for(let i=0;i<=n;i++){const u=i/n*(m-1),k=Math.min(m-2,Math.floor(u)),f=u-k;
    const a=S[Math.max(0,k-1)],b=S[k],c=S[k+1],d=S[Math.min(m-1,k+2)];
    out.push(b.map((_,j)=>{const m1=(c[j]-a[j])/2,m2=(d[j]-b[j])/2,f2=f*f,f3=f2*f;return b[j]*(2*f3-3*f2+1)+m1*(f3-2*f2+f)+c[j]*(3*f2-2*f3)+m2*(f3-f2);}));}
  return out;
}
// kesit: [z, cx, yarımGenişlik, yAlt, yÜst, üs]
function loft(S,n=36,seg=14,mir=1,cap=true){
  const R=resample(S,n),parts=[];
  for(const side of[1,-1]){
    const P=[],UV=[],I=[];
    R.forEach(([z,cx,w,yb,yt,e])=>{w=Math.max(w,.002);const ym=(yb+yt)/2,h=Math.max((yt-yb)/2,.002);
      for(let j=0;j<=seg;j++){const a=-Math.PI/2+Math.PI*j/seg,c=Math.cos(a),s=Math.sin(a);
        const x=mir*cx+side*w*Math.pow(Math.max(0,c),2/e),y=ym+h*Math.sign(s)*Math.pow(Math.abs(s),2/e);
        P.push(x,y,z);const lookSide=cx?mir:side;UV.push(...uvAt(lookSide,z,y));}});
    const w=seg+1;for(let i=0;i<R.length-1;i++)for(let j=0;j<seg;j++){const a=i*w+j,b=a+1,c=a+w,d=c+1;side>0?I.push(a,c,b,b,c,d):I.push(a,b,c,b,d,c);}
    if(cap)for(const e of[0,R.length-1])for(let j=1;j<seg;j++){const o=e*w;((e===0)===(side>0))?I.push(o,o+j,o+j+1):I.push(o,o+j+1,o+j);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(UV,2));g.setIndex(I);
    // z azalan verildiği için yön kontrolü
    if(R[0][0]>R[R.length-1][0]){const ix=g.index.array;for(let i=0;i<ix.length;i+=3){const t=ix[i+1];ix[i+1]=ix[i+2];ix[i+2]=t;}}
    g.computeVertexNormals();
    const N=g.attributes.normal;for(let i=0;i<R.length;i++)for(const j of[0,seg]){const q=i*w+j,l=Math.hypot(N.getY(q),N.getZ(q))||1;N.setXYZ(q,0,N.getY(q)/l,N.getZ(q)/l);}
    parts.push(g.toNonIndexed());
  }
  return mergeGeometries(parts);
}
function wing(hs,fn,sw,nx=16,t0=-1,t1=1){ // fn(t:-1..1)->{y,z,c(kord),a(açı),th}
  const P=[],UV=[],I=[],ring=[[0,0],[.12,.55],[.35,1],[.7,.62],[1,0],[.7,-.05],[.35,-.12],[.12,-.2]],m=ring.length;
  for(let i=0;i<=nx;i++){const t=t0+(t1-t0)*i/nx,q=fn(t),ca=Math.cos(q.a),sa=Math.sin(q.a);
    for(const[u,v]of ring){const dz=-(u-.5)*q.c,dy=v*q.th;P.push(t*hs,q.y+dy*ca+(u-.5)*q.c*sa,q.z+dz*ca+dy*sa);UV.push(...swatchUV(sw));}}
  for(let i=0;i<nx;i++)for(let j=0;j<m;j++){const a=i*m+j,b=i*m+(j+1)%m,c=a+m,d=b+m;I.push(a,c,b,b,c,d);}
  for(const e of[0,nx])for(let j=1;j<m-1;j++){const o=e*m;e?I.push(o,o+j+1,o+j):I.push(o,o+j,o+j+1);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(UV,2));g.setIndex(I);g.computeVertexNormals();return g.toNonIndexed();
}
// kanat yüzeyine oturan yazı yaması (alt=1: arkadan görünen yüz)
function wingDecal(hs,fn,alt){const pr=alt?[[1,0],[.7,-.05],[.35,-.12],[.12,-.2]]:[[.12,.55],[.35,1],[.7,.62],[1,0]],P=[],U=[],I=[],nx=12;
  for(let i=0;i<=nx;i++){const t=(-1+2*i/nx)*.985,q=fn(t),ca=Math.cos(q.a),sa=Math.sin(q.a);for(const[u,v]of pr){const dz=-(u-.5)*q.c,dy=v*q.th+(alt?-.004:.004);P.push(t*hs,q.y+dy*ca+(u-.5)*q.c*sa,q.z+dz*ca+dy*sa);U.push(alt?(1-t)/2:(t+1)/2,(u-.12)/.88);}}
  for(let i=0;i<nx;i++)for(let j=0;j<3;j++){const a=i*4+j,b=a+1,c=a+4,d=c+1;I.push(a,c,b,b,c,d);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();return g;}
function wingText(t){const cv=document.createElement('canvas');cv.width=1024;cv.height=160;const g=cv.getContext('2d');g.fillStyle=t.b;g.fillRect(0,0,1024,160);g.fillStyle=t.a;for(const s of[0,1]){const x=s?884:0;g.beginPath();g.moveTo(x+(s?40:0),160);g.lineTo(x+(s?84:0),0);g.lineTo(x+140,0);g.lineTo(x+(s?140:96),160);g.fill();}
  g.font=`italic 900 132px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillStyle=lum(t.b)>.5?t.c:'#fff';if(t.style===2&&lum(t.c)>.25)g.fillStyle='#101114';g.fillText(buyuk(t.ad),512,86,700);const x=new THREE.CanvasTexture(cv);x.colorSpace=THREE.SRGBColorSpace;x.anisotropy=8;return x;}
export const REFL={uCube:{value:null}};
/* ezilme: araca özgü en çok 4 darbe noktası, köşe gölgelendiricisinde gövdeyi içeri iter */
const EZ=4;export const ezilme=()=>({uDn:{value:[...Array(EZ)].map(()=>new THREE.Vector4())},uDv:{value:[...Array(EZ)].map(()=>new THREE.Vector3())},n:0});
const EZV=`\nuniform vec4 uDn[${EZ}];uniform vec3 uDv[${EZ}];varying float vEz;varying vec3 vEp;float ezh(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}`;
const EZB=`\nvEz=0.;vEp=position;for(int i=0;i<${EZ};i++){if(uDn[i].w>0.){vec3 q=position-uDn[i].xyz;float k=exp(-dot(q,q)/(uDn[i].w*uDn[i].w));transformed+=uDv[i]*k*(.55+.9*ezh(floor(position*7.)));vEz+=k*min(1.,length(uDv[i])*5.);}}`;
const EZF=`\n{float n=fract(sin(dot(floor(vEp*38.),vec3(12.9898,78.233,37.719)))*43758.5453)*.5+fract(sin(dot(floor(vEp*vec3(9.,60.,11.)),vec3(3.98,8.23,7.19)))*3758.5453)*.5;float e=smoothstep(.25,.95,vEz*.9+(n-.5)*.7);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.018,.02)*(.6+n),e*.82);}`;
const ezUygula=(s,ez)=>{s.uniforms.uDn=ez.uDn;s.uniforms.uDv=ez.uDv;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>'+EZV).replace('#include <begin_vertex>','#include <begin_vertex>'+EZB);s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vEz;varying vec3 vEp;').replace('#include <roughnessmap_fragment>',EZF+'\n#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.85,clamp(vEz,0.,1.)*.7);');};
function reflect(m,ez){m.userData.k=ez?'pe':'pr0';m.onBeforeCompile=s=>{if(ez)ezUygula(s,ez);s.uniforms.uCube=REFL.uCube;s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform samplerCube uCube;').replace('#include <lights_fragment_maps>',`#include <lights_fragment_maps>
   #ifdef USE_CLEARCOAT
   {vec3 rr=inverseTransformDirection(reflect(-geometryViewDir,geometryClearcoatNormal),viewMatrix);clearcoatRadiance=min(textureLod(uCube,rr,.6).rgb,vec3(14.))*1.15${ez?'*(1.-.85*clamp(vEz,0.,1.))':''};}
   #endif`);};return m;}
function plate(pts,x,th,side){ // yan levha: [z,y] çokgen
  const s=new THREE.Shape(pts.map(p=>new THREE.Vector2(p[0],p[1])));const g=new THREE.ExtrudeGeometry(s,{depth:th,bevelEnabled:false});
  g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0,0,1),new THREE.Vector3(0,1,0),new THREE.Vector3(-1,0,0)));g.translate(x+th/2,0,0);
  const P=g.attributes.position,U=g.attributes.uv,N=g.attributes.normal;for(let i=0;i<P.count;i++){const nx=N.getX(i);U.setXY(i,...uvAt(Math.abs(nx)>.5?Math.sign(nx):side,P.getZ(i),P.getY(i)));}return g.index?g.toNonIndexed():g;
}
function solid(g,c,rough){g=g.index?g.toNonIndexed():g;const n=g.attributes.position.count,k=new THREE.Color(c),a=new Float32Array(n*3);for(let i=0;i<n;i++)a.set([k.r,k.g,k.b],i*3);
  for(const q of Object.keys(g.attributes))if(q!=='position'&&q!=='normal')g.deleteAttribute(q);g.setAttribute('color',new THREE.BufferAttribute(a,3));return g;}
function rod(a,b,r,flat=1){const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),d=B.clone().sub(A),g=new THREE.CylinderGeometry(r,r,d.length(),8,1);g.scale(1,1,1);
  if(flat!==1)g.scale(1,1,flat);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()));g.translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);return g;}
const box=(x,y,z,w,h,d,rx=0)=>{const g=new THREE.BoxGeometry(w,h,d);if(rx)g.rotateX(rx);g.translate(x,y,z);return g;};

const CARB='#0c0d10',CARB2='#17191e',GUN='#50555f';
const shared=[null,null];
/* q=0 ayrıntılı, q=1 uzaktan görünen hafif sürüm. Parçalar ayrı tutulur; sağlam araçta tek geometri çizilir. */
export const KOPAR=['fwL','fwR','nose','rw','podL','podR','mirL','mirR','flL','flR'];
function build(q=0){
  const PT={};let cur;const sec=n=>{cur=PT[n]??={B:[],D:[]};};const B={push:g=>cur.B.push(g)},D={push:g=>cur.D.push(g)};
  const LF=(S,n,sg,m,c)=>loft(S,q?Math.max(6,n>>2):n,q?6:sg,m,c),NX=n=>q?Math.max(4,n>>2):n,sd=(m,n)=>n+(m>0?'L':'R');
  sec('nose');
  B.push(LF([[2.86,0,.03,.17,.215,2],[2.80,0,.10,.14,.25,2.3],[2.5,0,.14,.14,.335,2.6],[2.02,0,.169,.188,.447,3]],22,14));
  if(!q){D.push(solid(rod([0,.335,2.45],[0,.385,2.45],.005),GUN));D.push(solid(rod([0,.385,2.45],[0,.385,2.56],.004),GUN));for(const m of[1,-1])D.push(solid(box(m*.135,.30,2.38,.05,.03,.10),CARB));}
  sec('body');
  // gövde
  B.push(LF([[2.02,0,.169,.188,.447,3],[1.5,0,.21,.20,.545,3.2],[1.0,0,.27,.17,.60,3.2],[.62,0,.32,.13,.635,3.4],[.3,0,.345,.11,.64,3.6],[-.1,0,.345,.10,.655,3.6],[-.5,0,.33,.10,.66,3.2],[-1.0,0,.29,.10,.58,2.8],[-1.6,0,.19,.12,.47,2.6],[-2.2,0,.10,.2,.40,2.4]],50,14));
  D.push(solid(box(0,.315,2.028,.30,.22,.02),'#1b1d22'));
  // motor kapağı ve hava girişi
  B.push(LF([[-.30,0,.135,.56,.965,2.6],[-.36,0,.15,.5,.985,2.6],[-.6,0,.165,.4,.975,2.4],[-1.0,0,.155,.35,.90,2.2],[-1.5,0,.115,.3,.76,2.1],[-2.0,0,.07,.3,.60,2],[-2.36,0,.035,.32,.48,2]],36,14));
  for(const s of[1,-1])B.push(plate([[-1.0,.86],[-1.95,.86],[-2.12,.80],[-2.1,.52],[-1.2,.7]],s*.006,.01,s));
  // yan podların altı: pod koparsa görünen radyatör, boru ve elektronik
  for(const m of[1,-1]){D.push(solid(box(m*.50,.34,.18,.30,.34,.09,-.5),'#3a3d44'));D.push(solid(box(m*.50,.35,.10,.26,.30,.02,-.5),'#8a8f98'));D.push(solid(box(m*.40,.26,-.55,.18,.20,.55),'#2a2c33'));
    if(!q){D.push(solid(rod([m*.42,.42,.02],[m*.36,.40,-.8],.035),'#6d727c'));D.push(solid(rod([m*.52,.22,.0],[m*.40,.2,-1.0],.028),'#b0662a'));D.push(solid(rod([m*.40,.40,-.3],[m*.30,.46,-1.2],.016),'#c42a1c'));D.push(solid(box(m*.42,.42,-.42,.14,.08,.22),'#c9a227'));}}
  D.push(solid(new THREE.SphereGeometry(1,q?8:16,q?5:10).scale(.105,.15,.03).translate(0,.80,-.315),'#020203'));
  if(!q)for(const m of[1,-1])for(let i=0;i<5;i++)D.push(solid(box(m*(.150-i*.008),.70-i*.018,-1.02-i*.10,.012,.05,.055,-.3),'#050506'));
  // yan podlar
  for(const m of[1,-1]){sec(sd(m,'pod'));
    B.push(LF([[.56,.545,.215,.30,.595,4.5],[.50,.55,.235,.27,.61,4.2],[.15,.555,.25,.20,.605,3.6],[-.3,.54,.25,.16,.57,3.2],[-.8,.47,.225,.13,.47,2.8],[-1.25,.36,.17,.12,.35,2.5],[-1.7,.26,.09,.12,.24,2.2]],36,14,m));
    D.push(solid(box(m*.55,.45,.565,.36,.20,.03),'#020203'));D.push(solid(box(m*.55,.335,.575,.40,.018,.05),CARB2));
    if(!q)for(let i=0;i<4;i++)D.push(solid(box(m*(.62-i*.012),.555-i*.010,-.10-i*.12,.16,.012,.045,.35),'#060607'));}
  sec('body');
  // taban, difüzör
  {const s=new THREE.Shape([[.36,1.12],[.62,.86],[.78,.62],[.80,.1],[.74,-.7],[.72,-1.15],[.50,-1.38],[.46,-2.05],[-.46,-2.05],[-.50,-1.38],[-.72,-1.15],[-.74,-.7],[-.80,.1],[-.78,.62],[-.62,.86],[-.36,1.12]].map(p=>new THREE.Vector2(p[0],-p[1])));
   const g=new THREE.ExtrudeGeometry(s,{depth:.035,bevelEnabled:!q,bevelSize:.01,bevelThickness:.01,bevelSegments:1});g.rotateX(-Math.PI/2);g.translate(0,.055,0);D.push(solid(g,CARB));
   D.push(solid(box(0,.042,-.2,.26,.02,2.4),'#4a3a26'));}
  for(const m of[1,-1]){sec(sd(m,'fl'));D.push(solid(box(m*.775,.12,-.25,.012,.09,1.3),CARB2));if(!q){for(let i=0;i<6;i++)D.push(solid(box(m*.79,.10+.0*i,.28-i*.2,.05,.012,.12,.18),CARB));}for(let i=0;i<4;i++)D.push(solid(box(m*(.36+i*.09),.17,.92-i*.06,.012,.17,.34),CARB2));}
  sec('body');
  D.push(solid(box(0,.21,-2.14,.92,.02,.42,.42),CARB));for(let i=-3;i<=3;i++)D.push(solid(box(i*.145,.19,-2.16,.014,.18,.40),CARB2));
  // kokpit
  D.push(solid(new THREE.CylinderGeometry(1,1,.02,q?10:28).scale(.235,1,.43).translate(0,.645,.12),'#040405'));
  {const g=new THREE.TorusGeometry(1,.13,q?5:10,q?14:32).rotateX(Math.PI/2);g.scale(.245,.30,.44);g.translate(0,.655,.12);D.push(solid(g,'#1a1c22'));}
  D.push(solid(box(0,.70,.42,.24,.09,.03,-.5),'#101114'));
  if(!q){D.push(solid(box(0,.80,-.23,.27,.17,.10,.12),'#17191f'));for(const m of[1,-1])D.push(solid(box(m*.155,.745,-.05,.055,.11,.30),'#1c1f26'));}
  // halo
  {const c=new THREE.CatmullRomCurve3([[-.26,.70,-.34],[-.275,.80,-.15],[-.25,.865,.1],[-.15,.885,.36],[0,.885,.45],[.15,.885,.36],[.25,.865,.1],[.275,.80,-.15],[.26,.70,-.34]].map(p=>new THREE.Vector3(...p)));
   D.push(solid(new THREE.TubeGeometry(c,q?12:48,.027,q?5:10),'#16181d'));D.push(solid(rod([0,.885,.45],[0,.61,.70],.024,.7),'#16181d'));}
  // aynalar
  for(const m of[1,-1]){sec(sd(m,'mir'));D.push(solid(rod([m*.30,.62,.5],[m*.52,.70,.55],.010),CARB2));B.push(LF([[.60,.55,.02,.69,.735,2.5],[.57,.55,.075,.675,.755,3],[.50,.55,.075,.675,.755,3]],4,8,m));D.push(solid(box(m*.55,.715,.496,.125,.06,.004),'#8fa6b8'));}
  sec('body');
  D.push(solid(box(0,1.015,-.42,.05,.07,.14),CARB));if(!q){D.push(solid(rod([0,.60,1.05],[0,.72,1.0],.005),GUN));for(const m of[1,-1])D.push(solid(rod([m*.06,.98,-.62],[m*.06,1.10,-.66],.004),GUN));}
  // ön kanat: sol ve sağ yarı ayrı kopar
  for(const m of[1,-1]){sec(sd(m,'fw'));
    const fw=(z,c,y,a,arc,sw)=>B.push(wing(.93,t=>{const k=Math.abs(t),e=Math.max(0,(k-.18)/.82);return{y:y+arc*Math.sin(e*2.4)*.6,z:z-.20*e*e,c:c*(1-.28*e),a:a*(.35+.65*Math.min(1,e*2)),th:.022};},sw,NX(14),m>0?0:-1,m>0?1:0));
    fw(2.76,.27,.095,.10,.02,2);fw(2.60,.17,.135,.38,.045,0);fw(2.485,.14,.185,.52,.055,0);fw(2.385,.12,.235,.62,.06,1);
    B.push(plate([[2.72,.06],[2.62,.20],[2.36,.31],[2.10,.31],[2.08,.06]],m*.935,.014,m));D.push(solid(box(m*.935,.06,2.40,.09,.012,.66),CARB));
    if(!q){for(const x of[.42,.68])D.push(solid(box(m*x,.17,2.50,.008,.10,.26),CARB2));D.push(solid(box(m*.96,.20,2.34,.05,.008,.34,.12),CARB));}
    D.push(solid(box(m*.095,.155,2.62,.016,.10,.20),CARB));}
  // arka kanat
  sec('rw');
  B.push(wing(.475,t=>({y:.80+.035*t*t,z:-2.28,c:.30,a:.22,th:.032}),2,NX(14)));B.push(wing(.475,t=>({y:.905+.02*t*t,z:-2.47,c:.19,a:.72,th:.024}),1,NX(14)));
  B.push(wing(.46,t=>({y:.46-.05*t*t+.05,z:-2.30,c:.17,a:.35,th:.02}),0,NX(10)));
  for(const m of[1,-1])B.push(plate([[-2.04,.74],[-2.10,.93],[-2.22,.985],[-2.56,.985],[-2.56,.62],[-2.42,.32],[-2.20,.32],[-2.14,.55]],m*.48,.016,m));
  for(const m of[1,-1])D.push(solid(rod([m*.05,.42,-2.15],[m*.05,.80,-2.30],.016,2.4),CARB2));
  if(!q){D.push(solid(box(0,.905,-2.40,.05,.06,.16),CARB2));for(const m of[1,-1])for(let i=0;i<3;i++)D.push(solid(box(m*.492,.40+i*.05,-2.36,.006,.012,.20),'#050506'));}
  sec('body');
  D.push(solid(new THREE.CylinderGeometry(.055,.065,.22,q?8:14,1,true).rotateX(Math.PI/2).translate(0,.43,-2.38),GUN));
  if(!q)for(const m of[1,-1])D.push(solid(new THREE.CylinderGeometry(.018,.02,.16,8,1,true).rotateX(Math.PI/2).translate(m*.085,.45,-2.34),GUN));
  // süspansiyon
  for(const m of[1,-1]){
    for(const[a,b]of[[[.19,.44,1.98],[.72,.45,1.75]],[[.22,.48,1.38],[.72,.45,1.70]],[[.18,.24,2.0],[.72,.24,1.75]],[[.24,.22,1.35],[.72,.24,1.70]],[[.23,.50,1.55],[.70,.25,1.72]],[[.20,.36,1.95],[.72,.34,1.87]],
      [[.18,.45,-1.45],[.62,.46,-1.72]],[[.14,.44,-2.0],[.62,.46,-1.80]],[[.18,.22,-1.35],[.62,.24,-1.72]],[[.12,.24,-2.05],[.62,.24,-1.80]],[[.10,.33,-1.75],[.62,.36,-1.75]]])
      D.push(solid(q?rod([m*a[0],a[1],a[2]],[m*b[0],b[1],b[2]],.017):rod([m*a[0],a[1],a[2]],[m*b[0],b[1],b[2]],.015,.55),CARB2));
    // fren kanalı ve poyra
    D.push(solid(new THREE.CylinderGeometry(.2,.2,.08,q?10:20).rotateZ(Math.PI/2).translate(m*.655,.36,1.72),CARB));
    D.push(solid(new THREE.CylinderGeometry(.21,.21,.08,q?10:20).rotateZ(Math.PI/2).translate(m*.565,.36,-1.75),CARB));
    D.push(solid(new THREE.CylinderGeometry(.035,.045,.16,8).rotateZ(Math.PI/2).translate(m*.76,.36,1.72),GUN));D.push(solid(new THREE.CylinderGeometry(.035,.045,.18,8).rotateZ(Math.PI/2).translate(m*.68,.36,-1.75),GUN));
  }
  // tekerler
  const wheel=(w,cl='#ffd21a')=>{const h=w/2,R=.36,parts=[],SG=q?14:40;
    const pr=[[.225,-h*.86],[.24,-h*.97],[.30,-h*1.0],[.335,-h*.95],[.352,-h*.84],[R,-h*.55],[R+.001,0],[R,h*.55],[.352,h*.84],[.335,h*.95],[.30,h*1.0],[.24,h*.97],[.225,h*.86]].map(p=>new THREE.Vector2(p[0],p[1]));
    parts.push(solid(new THREE.LatheGeometry(q?pr.filter((_,i)=>i%2===0):pr,SG).rotateZ(-Math.PI/2),'#0f0f11'));
    for(const s of[1,-1]){
      const ring=(r0,r1,c,o,a0=0,a1=Math.PI*2)=>{const g=new THREE.RingGeometry(r0,r1,SG,1,a0,a1);g.rotateY(s*Math.PI/2);g.translate(s*(h+o),0,0);parts.push(solid(g,c));};
      ring(.262,.280,cl,.004,.35,2.1);ring(.262,.280,cl,.004,.35+Math.PI,2.1);
      const dish=new THREE.LatheGeometry([[.0,.05],[.05,.055],[.07,.03],[.19,.0],[.222,.02],[.228,.0]].map(p=>new THREE.Vector2(p[0],p[1])),q?12:36);dish.rotateZ(-Math.PI/2);if(s<0)dish.rotateY(Math.PI);dish.translate(s*(h*.80),0,0);parts.push(solid(dish,'#23262d'));
      for(let k=0;k<(q?0:10);k++){const b=new THREE.BoxGeometry(.016,.15,.016);b.translate(0,.135,0);b.rotateX(k*Math.PI/5);b.translate(s*(h*.80+.016),0,0);parts.push(solid(b,k%5?'#8b919c':'#d8dde6'));}
      parts.push(solid(new THREE.CylinderGeometry(.028,.032,.05,6).rotateZ(Math.PI/2).translate(s*(h*.8+.05),0,0),s>0?'#c42020':'#2050c4'));
      const lip=new THREE.TorusGeometry(.224,.007,q?3:6,SG);lip.rotateY(Math.PI/2);lip.translate(s*h*.88,0,0);parts.push(solid(lip,'#aab0ba'));
    }
    const g=mergeGeometries(parts);g.setAttribute('aY',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(cl==='#ffd21a'?0:1),1));g.computeBoundingSphere();return g;};
  const fl=t=>({y:.905+.02*t*t,z:-2.47,c:.19,a:.72,th:.024});const decG=mergeGeometries([wingDecal(.475,fl,0),wingDecal(.475,fl,1)]);
  const br=[1,-1].map(s=>new THREE.RingGeometry(.075,.185,30).rotateY(s*Math.PI/2).translate(s*.095,0,0)),brG=mergeGeometries(br);
  const flG=new THREE.ConeGeometry(.055,.55,12,1,true).rotateX(-Math.PI/2).translate(0,.43,-2.74);
  const mg=a=>a.length?mergeGeometries(a):null,all=k=>mergeGeometries(Object.values(PT).flatMap(p=>p[k]));const parts={};if(!q)for(const n in PT)parts[n]={b:mg(PT[n].B),d:mg(PT[n].D)};
  if(q){const far={body:all('B')},yw=c=>{const f=wheel(.30,c),r=wheel(.40,c);return mergeGeometries([f.clone().translate(.82,.36,1.72),f.clone().translate(-.82,.36,1.72),r.clone().translate(.79,.36,-1.75),r.clone().translate(-.79,.36,-1.75)]);};far.dark=all('D');far.wh=yw('#ffd21a');far.whw=yw('#2f86ff');return shared[1]=far;}
  const bodyG=all('B'),darkG=all('D');
  // ışık/dolgu gölgesi dokusu
  const cv=document.createElement('canvas');cv.width=128;cv.height=256;const x=cv.getContext('2d');x.filter='blur(12px)';x.fillStyle='#000';x.fillRect(26,30,76,196);x.fillRect(16,60,96,26);x.fillRect(16,176,96,30);
  const ao=new THREE.CanvasTexture(cv);
  shared[0]={bodyG,darkG,parts,decG,brG,flG,fw:wheel(.30),rw:wheel(.40),fww:wheel(.30,'#2f86ff'),rww:wheel(.40,'#2f86ff'),ao,
    darkM:(ez=>{const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.40,metalness:.35});m.userData.k='dk';m.onBeforeCompile=s=>{ezUygula(s,ez);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>','#include <begin_vertex>\nvO=position;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vO;float cw;').replace('#include <color_fragment>',`#include <color_fragment>\n{vec2 p=vec2(vO.x+vO.y*.6,vO.z+vO.y*.6)*46.;float w=fwidth(p.x)+fwidth(p.y);vec2 i=floor(p);float k=mod(i.x+i.y,2.);vec2 f=fract(p);float t=mix(sin(f.x*3.14),sin(f.y*3.14),k);cw=mix(t,.62,clamp(w*1.3,0.,1.));diffuseColor.rgb*=.55+cw*1.0;}`).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(.58,.26,cw);');};return m;}),
    wheelM:(()=>{const m=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.62,metalness:.12});m.userData.k='wh';m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float aY;varying float uYas;varying vec3 vO;').replace('#include <begin_vertex>','#include <begin_vertex>\nvO=position;uYas=aY;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vO;float tr;varying float uYas;float h1(float n){return fract(sin(n*91.7)*4375.5);}').replace('#include <color_fragment>',`#include <color_fragment>\n{float R=length(vO.yz);tr=smoothstep(.340,.356,R);float g=h1(floor(vO.x*190.))*.6+h1(floor(vO.x*63.)+7.)*.4;float gr=smoothstep(.15,1.,g);float an=atan(vO.z,vO.y);float ch=smoothstep(.36,.46,abs(fract((an*2.8648+abs(vO.x)*9.))-.5))+smoothstep(.010,.004,abs(abs(vO.x)-.045));gr*=mix(1.,1.-.9*clamp(ch,0.,1.),uYas);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.040,.038,.037)*(.7+gr*.75),tr);
        float sd=smoothstep(.236,.24,R)*(1.-smoothstep(.335,.34,R));diffuseColor.rgb+=sd*.010*(1.+sin(R*900.)*.4);}`).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.78,tr);');};return m;})(),
    aoM:new THREE.MeshBasicMaterial({map:ao,color:0,transparent:true,opacity:.62,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}),
    aoG:new THREE.PlaneGeometry(2.7,6.6).rotateX(-Math.PI/2)};
}
// araç pikselleri alfaya 0 yazar; hareket bulanıklığı onları net bırakır
function maskMat(m){if(m.userData.mk||m.blending===THREE.AdditiveBlending||m.transparent)return;const f=m.onBeforeCompile,k=(m.userData.k||'')+f.toString()+m.type;m.userData.mk=1;m.userData.k=k+'mask';m.onBeforeCompile=(s,r)=>{f.call(m,s,r);s.fragmentShader=s.fragmentShader.replace('#include <dithering_fragment>','#include <dithering_fragment>\ngl_FragColor.a=0.;');};if(!m.isMeshStandardMaterial)m.customProgramCacheKey=()=>'mb'+k;}
export function makeCar(t,k=0){
  if(!shared[0]){build(0);build(1);}const S=shared[0],F=shared[1],tm=k?{...t,...IKINCI[t.i]}:t;
  const root=new THREE.Group(),body=new THREE.Group(),far=new THREE.Group();root.add(body,far);far.visible=false;const ez=ezilme();
  const paint=reflect(new THREE.MeshPhysicalMaterial({map:livery(tm,k?.5:1),roughness:.42,metalness:.12,clearcoat:1,clearcoatRoughness:.04,envMapIntensity:1.0,side:THREE.DoubleSide}),ez),dark=S.darkM(ez);
  const dec=new THREE.Mesh(S.decG,reflect(new THREE.MeshPhysicalMaterial({map:wingText(t),roughness:.4,clearcoat:1,clearcoatRoughness:.04,side:THREE.DoubleSide})));dec.receiveShadow=true;body.add(dec);
  const mk=(g,m,p=body)=>{const q=new THREE.Mesh(g,m);q.castShadow=q.receiveShadow=true;p.add(q);return q;};
  const whole=[mk(S.bodyG,paint),mk(S.darkG,dark)];mk(F.body,paint,far);mk(F.dark,dark,far);const farW=mk(F.wh,S.wheelM,far);farW.receiveShadow=false;
  // kask, eldiven, direksiyon
  const helm=new THREE.Group(),hc=k?t.a:t.b,hm=reflect(new THREE.MeshPhysicalMaterial({color:hc,roughness:.3,clearcoat:1,clearcoatRoughness:.05}));
  const h1=new THREE.Mesh(new THREE.SphereGeometry(.135,24,18),hm);h1.scale.set(.94,1.02,1.12);h1.castShadow=true;
  const h2=new THREE.Mesh(new THREE.SphereGeometry(.138,24,10,Math.PI*.12,Math.PI*.76,Math.PI*.36,Math.PI*.22),new THREE.MeshStandardMaterial({color:'#0a0d14',roughness:.08,metalness:.9}));h2.scale.copy(h1.scale);
  const h3=new THREE.Mesh(new THREE.TorusGeometry(.127,.013,8,30).rotateY(Math.PI/2),new THREE.MeshStandardMaterial({color:k?t.b:t.a,roughness:.4}));
  helm.add(h1,h2,h3);helm.position.set(0,.765,-.02);body.add(helm);
  const wheelS=new THREE.Group(),kol=new THREE.Mesh(S.kolG??=kolGeo(),S.kolM??=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.6}));wheelS.add(kol);wheelS.position.set(0,.735,.335);wheelS.rotation.x=.38;body.add(wheelS);
  const tcam=new THREE.Mesh(S.tcG??=solid(box(0,1.05,-.40,.20,.045,.09),'#ffffff'),new THREE.MeshStandardMaterial({color:k?'#0d0e11':'#e5c100',roughness:.5}));body.add(tcam);
  // arka lamba
  const lampM=new THREE.MeshBasicMaterial({color:new THREE.Color(.5,.01,.01)});
  const lamp=new THREE.Mesh(S.l1??=box(0,.34,-2.44,.09,.13,.02),lampM),lamp2=new THREE.Mesh(S.l2??=mergeGeometries([box(-.485,.72,-2.567,.02,.26,.01),box(.485,.72,-2.567,.02,.26,.01)]),lampM);root.add(lamp);body.add(lamp2);
  const add=o=>new THREE.MeshBasicMaterial({color:0,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,fog:false,...o});const heatM=add({}),flameM=add({side:THREE.DoubleSide});const flame=new THREE.Mesh(S.flG,flameM);flame.visible=false;body.add(flame);
  const wheels=[];
  for(const[x,z,f]of[[.82,1.72,1],[-.82,1.72,1],[.79,-1.75,0],[-.79,-1.75,0]]){const piv=new THREE.Group(),w=new THREE.Mesh(f?S.fw:S.rw,S.wheelM);w.castShadow=true;w.receiveShadow=true;piv.position.set(x,.36,z);piv.add(w);if(f){const h=new THREE.Mesh(S.brG,heatM);h.renderOrder=2;piv.add(h);}root.add(piv);wheels.push({piv,w,f,x,z});}
  const ao=new THREE.Mesh(S.aoG,S.aoM);ao.position.y=.03;ao.renderOrder=2;root.add(ao);
  root.traverse(o=>{if(o.material)maskMat(o.material);});
  /* parçalı görünüm: ilk kopmada tek geometri yerine parçalar çizilir */
  let P=null;const nb={};
  const o={root,body,far,ao,wheels,heatM,flame,flameM,lampM,helm,wheelS,paint,dark,ez,team:t,tm,
    parca(n){if(P)return P;P={};for(const q in S.parts){const a=[];if(S.parts[q].b)a.push(mk(S.parts[q].b,paint));if(S.parts[q].d)a.push(mk(S.parts[q].d,dark));P[q]=a;}whole.forEach(m=>m.visible=false);return P;},
    // kopan parçanın çizilecek malzemelerini döndürür
    kopar(n){if(n[0]==='w'){const w=wheels[+n[1]];w.piv.visible=false;return[[w.w.geometry,S.wheelM]];}
      const p=o.parca()[n];p.forEach(m=>m.visible=false);if(n==='rw'){dec.visible=lamp2.visible=false;}const r=p.map(m=>[m.geometry,m.material]);if(n==='rw')r.push([S.decG,dec.material]);return r;},
    ez1(x,y,z,vx,vy,vz,r){const i=ez.n++%EZ;ez.uDn.value[i].set(x,y,z,r);ez.uDv.value[i].set(vx,vy,vz);},
    onar(){if(P){for(const q in P)P[q].forEach(m=>body.remove(m));P=null;}whole.forEach(m=>m.visible=true);dec.visible=lamp2.visible=true;wheels.forEach(w=>w.piv.visible=true);ez.n=0;ez.uDn.value.forEach(v=>v.set(0,0,0,0));},
    lastik(w){wheels.forEach(q=>q.w.geometry=q.f?(w?S.fww:S.fw):(w?S.rww:S.rw));farW.geometry=w?F.whw:F.wh;},
    uzak(u){if(P)u=false;if(far.visible===u)return;far.visible=u;body.visible=!u;for(const q of wheels)q.w.visible=!u;}};
  return o;
}
function kolGeo(){const a=[];a.push(solid(box(0,0,0,.20,.10,.03),'#101217'));for(const m of[1,-1]){a.push(solid(box(m*.115,-.005,0,.035,.13,.045),'#1c1f26'));a.push(solid(new THREE.SphereGeometry(.043,10,8).scale(.8,1,1).translate(m*.12,.0,-.025),'#d9d4c8'));a.push(solid(rod([m*.12,-.02,-.05],[m*.17,-.12,-.26],.034),'#2a2d36'));}
  a.push(solid(box(0,.012,-.017,.105,.055,.004),'#1f7d9c'));for(const[x,y,c]of[[-.075,.03,'#e8431f'],[.075,.03,'#58e08a'],[-.075,-.02,'#ffc163'],[.075,-.02,'#4fb7ff'],[-.03,-.036,'#d79bff'],[.03,-.036,'#ffffff']])a.push(solid(box(x,y,-.018,.015,.015,.008),c));for(let i=0;i<9;i++)a.push(solid(box(-.05+i*.0125,.047,-.017,.008,.006,.004),i<4?'#58e08a':i<7?'#ff3a22':'#6aa8ff'));return mergeGeometries(a);}
TEAMS.forEach((t,i)=>t.i=i);
