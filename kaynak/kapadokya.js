// Kapadokya: tüf vadileri, peribacaları, kaya kale, taş evler, kaya tüneli ve sıcak hava balonları. Hepsi kodla üretilir.
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {clamp,lerp,sstep,rng,vnoise,fbm,canvas,ctex,SUN} from './util.js';

export const ZEMIN={SZ:1960,NG:300,OX:10,OZ:-40},KALE=[362,-152],ERCIYES=[2650,-1410];
const oluk=(x,z,w)=>1-Math.abs(vnoise(x/w,z/w)*2-1);
/* pistten uzaktaki arazi: bozkır, üstü düz masa dağları ve oluklu yamaçlar */
export function kir(x,z){
  const dogu=1-.9*sstep(430,640,x)*sstep(1700,1000,x);// doğuda güneş ve manzara için alçak vadi
  const m=fbm(x/430+3.1,z/430+8.7,3)+(oluk(x+900,z+300,36)-.5)*.034+(oluk(x,z,14)-.5)*.013;
  return 9+(fbm(x/210+40,z/210+11,3)-.42)*36+((oluk(x+77,z,58)-.5)*9+sstep(.525,.56,m)*30+sstep(.60,.635,m)*36+sstep(.68,.715,m)*44)*dogu;}
export function uzakY(x,z){const{SZ,OX,OZ}=ZEMIN,dx=x-OX,dz=z-OZ,r=Math.hypot(dx,dz),g=(dx*SUN.x+dz*SUN.z)/Math.max(r,1);
  let m=0,am=1,f=1/820,pv=1;for(let o=0;o<5;o++){const q=1-Math.abs(vnoise(x*f+3.1+o*7,z*f+9.2+o*3)*2-1);m+=q*q*am*pv;pv=q;am*=.42;f*=2.05;}
  let y=kir(x,z)*sstep(3300,1500,r)+m*lerp(270,120,sstep(.2,.95,g))*sstep(1150,2700,r);
  // yanlardaki sıradağlar düz tepeli
  y=Math.min(y,170+(y-170)*.35);
  {const e=Math.hypot(x-ERCIYES[0],z-ERCIYES[1]),a=Math.atan2(z-ERCIYES[1],x-ERCIYES[0]),k=Math.max(0,1-e/1500);y+=k**2.0*640*(.90+.20*oluk(a*900,e*.35,120))-26*Math.exp(-((e/85)**2));}
  y=lerp(-30,y,sstep(3870,3420,r));const ic=Math.min(SZ/2-Math.abs(dx),SZ/2-Math.abs(dz));return y-16*sstep(24,80,ic);}

/* ---------- tüf rengi: yükseklikle değişen krem, gül kurusu, sarı ve ak katmanlar ---------- */
export const TUF_GLSL=`
float kh(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float kn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(kh(i),kh(i+vec2(1.,0.)),f.x),mix(kh(i+vec2(0.,1.)),kh(i+vec2(1.,1.)),f.x),f.y);}
vec3 tufRenk(vec3 p){float a=kn(p.xz/95.),b=kn(p.xz/19.+p.y*.05);float y=p.y+a*18.+b*2.4;
  vec3 c=mix(vec3(.56,.435,.30),vec3(.52,.285,.195),smoothstep(.34,.72,kn(vec2(y/8.5,a*3.))));
  c=mix(c,vec3(.60,.41,.19),smoothstep(.52,.86,kn(vec2(y/12.+9.,a*2.)))*.65);
  c=mix(c,vec3(.70,.63,.53),smoothstep(.58,.88,kn(vec2(y/5.6+31.,a*2.)))*.65);
  return c*(.80+.32*kn(vec2(y/1.15,b*2.+4.)));}
vec3 kabart(vec3 n,vec3 q,float h){vec3 sx=dFdx(q),sy=dFdy(q),r1=cross(sy,n),r2=cross(n,sx);float d=dot(sx,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*n-g+n*1e-9);}`;

/* aB: x üst kaya payı (eksi değer: tünel içi, yola göre yükseklik), y koyuluk, z pencere sütunu, w sütun genişliği */
export function tufMat(uW,oran,tavan){const m=new THREE.MeshStandardMaterial({roughness:.95,metalness:0,side:THREE.DoubleSide});m.userData.k='tuf'+oran+'_'+tavan;
  m.onBeforeCompile=s=>{s.uniforms.uW=uW;
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aB;varying vec4 vB;varying vec3 vW;varying float vId,vS,vY;')
      .replace('#include <begin_vertex>',`#include <begin_vertex>\nvB=aB;vec4 wq=vec4(position,1.);vId=0.;vS=1.;
      #ifdef USE_INSTANCING
      wq=instanceMatrix*wq;vId=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233)))*43758.5453);vS=length(instanceMatrix[0].xyz);
      #endif
      vW=wq.xyz;vY=position.y*vS;`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uW;varying vec4 vB;varying vec3 vW;varying float vId,vS,vY;'+TUF_GLSL)
      .replace('#include <map_fragment>',`float kap=clamp(vB.x,0.,1.),delik=0.,yanik=0.,mz=length(vViewPosition);
       float akis=kn(vec2(vB.z*4.3,vW.y*.13))*.6+kn(vec2(vB.z*11.,vW.y*.31))*.4;vec3 tc=tufRenk(vW)*(.66+.56*akis);
       vec3 kc=mix(vec3(.070,.052,.044),vec3(.21,.150,.112),kn(vW.xz*1.3+vW.y*.8))*(.65+.7*kn(vW.xy*3.1+vW.z));
       diffuseColor.rgb=mix(tc,kc,kap);
       if(vB.w>0.&&kap<.5&&vId<${oran.toFixed(2)}&&mz<420.){float cw=vB.w*vS;vec2 g=vec2(vB.z,vY/3.5),i=floor(g),f=(fract(g)-.5)*vec2(cw,3.5);
         if(kh(i+floor(vId*97.))>.60&&vY>.2&&vY<${tavan.toFixed(1)}&&cw>1.7){float w=.36+.26*kh(i+11.);f-=(vec2(kh(i+3.),kh(i+7.))-.5)*vec2(max(0.,cw-2.4),.8);
           float d=f.y<.15?abs(f.x)-w:length(vec2(f.x,f.y-.15))-w;d=max(d,-.85-f.y);float aa=clamp(fwidth(vY)+fwidth(vB.z)*cw,.012,.6);delik=smoothstep(aa,-aa,d);float ce=smoothstep(.17+aa,.17-aa,d)-delik;
           diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.66,.56,.44),clamp(ce,0.,1.)*.55);yanik=step(.62,kh(i+5.));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.022,.016,.014),delik);}}
       diffuseColor.rgb*=vB.y*(1.-.32*uW);`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>\n{float hb=(kn(vec2(vB.z*5.,vW.y*.55))*.55+kn(vW.xz*.8+vW.y*.6)*.30+kn(vec2(vB.z*17.,vW.y*2.1))*.16)*.62*smoothstep(190.,30.,mz);normal=kabart(normal,-vViewPosition,hb);}`)
      .replace('#include <emissivemap_fragment>',`totalEmissiveRadiance+=vec3(2.3,1.12,.36)*delik*yanik*(.55+.45*kn(vW.xy*2.));
       if(vB.x<-.001){float ys=(fract(vB.z*5.2/14.)-.5)*14.,yh=-vB.x-3.1;totalEmissiveRadiance+=diffuseColor.rgb/max(vB.y,.2)*vec3(1.9,.98,.36)*exp(-(ys*ys/9.+yh*yh/5.));}`);};
  return m;}

/* döner yüzey: f(t,açı) -> [yarıçap, y, kayma x, kayma z] */
function donel(nu,nv,sutun,f,kap=0){const P=[],B=[],I=[];
  for(let i=0;i<=nv;i++)for(let j=0;j<=nu;j++){const t=i/nv,a=j/nu*Math.PI*2,[r,y,dx=0,dz=0]=f(t,j===nu?0:a);P.push(Math.cos(a)*r+dx,y,Math.sin(a)*r+dz);B.push(kap,kap?1:lerp(.62,1,sstep(0,.16,t)),j/nu*sutun,kap?0:Math.max(.01,r*6.2832/sutun));}
  for(let i=0;i<nv;i++)for(let j=0;j<nu;j++){const a=i*(nu+1)+j,b=a+1,c=a+nu+1,d=c+1;I.push(a,c,b,b,c,d);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('aB',new THREE.Float32BufferAttribute(B,4));g.setIndex(I);g.computeVertexNormals();
  // dikiş çizgisi görünmesin
  const N=g.attributes.normal;for(let i=0;i<=nv;i++){const a=i*(nu+1),b=a+nu,x=N.getX(a)+N.getX(b),y=N.getY(a)+N.getY(b),z=N.getZ(a)+N.getZ(b),l=Math.hypot(x,y,z)||1;N.setXYZ(a,x/l,y/l,z/l);N.setXYZ(b,x/l,y/l,z/l);}
  return g;}
const pur=(a,t,k,s)=>vnoise(Math.cos(a)*k+s,Math.sin(a)*k+t+s*1.7);
/* tek peribacası gövdesi ve üstündeki koyu bazalt şapka */
function govde(q,H,R,s,o={}){const nu=q?9:18,nv=q?6:12,ox=o.x||0,oz=o.z||0,eg=o.eg||0,uc=o.uc??.34,g=[];
  g.push(donel(nu,nv,o.sutun||5,(t,a)=>{const pr=o.sivri?Math.pow(Math.max(0,1-t),.80)*.97+.03:lerp(1,uc,Math.pow(t,.78))+.26*Math.exp(-t*8)-.05*Math.exp(-(((t-.93)/.06)**2));
    const k=1+(pur(a,t*2.2,1.5,s)-.5)*.34+(1-Math.abs(pur(a,t*.9,3.1,s+9)*2-1)-.5)*.20*(1-t*.5);return[R*pr*k,t*H-1.2,ox+t*t*eg+(pur(0,t*3,1,s+4)-.5)*R*.22*t,oz+(pur(0,t*3,1,s+14)-.5)*R*.22*t];}));
  if(!o.sivri){const r=R*uc,ex=ox+eg,ey=H*.965-1.2,ez=oz,h=(o.sh||R*1.05)*.82,tx=(vnoise(s,3)-.5)*.75,tz=(vnoise(s,8)-.5)*.75;
    g.push(donel(q?7:12,q?4:7,1,(t,a)=>{const pr=t<.13?lerp(.7,1.26,t/.13):t<.42?lerp(1.26,1.06,(t-.13)/.29):1.06*Math.pow(Math.max(0,1-(t-.42)/.58),.86)+.03,k=1+(pur(a,t*1.4,1.9,s+31)-.5)*.72,rr=r*pr*k;return[rr,ey+t*h*(1+(pur(a,0,1.2,s+40)-.5)*.35)+Math.cos(a)*rr*tx+Math.sin(a)*rr*tz,ex,ez];},1));}
  return mergeGeometries(g);}
/* beş ayrı biçim: [ayrıntılı, uzak, taban yarıçapı] */
export function bacalar(){const f=[
  q=>govde(q,13,4.3,1.3,{sh:4.4}),
  q=>govde(q,18,3.7,5.1,{eg:.7,uc:.36,sh:4.0,sutun:4}),
  q=>mergeGeometries([govde(q,9.5,5.6,8.2,{sivri:1,sutun:7}),govde(q,14.5,2.9,9.1,{x:1.9,z:.4,uc:.42,sh:3.2,sutun:4}),govde(q,12.6,2.6,12.7,{x:-1.7,z:1.6,uc:.44,sh:3.0,sutun:4}),govde(q,11.4,2.5,15.2,{x:-.6,z:-2.1,uc:.42,sh:2.7,sutun:4})]),
  q=>govde(q,12.5,6.2,19.4,{sivri:1,sutun:8}),
  q=>mergeGeometries([govde(q,11.5,7.4,23.8,{sivri:1,sutun:9}),govde(q,8,4.6,27.1,{x:6.2,z:2.4,sivri:1,sutun:6}),govde(q,15,3.5,29.6,{x:-3.4,z:-3.2,uc:.38,sh:3.6,sutun:4})])];
  return f.map((q,i)=>[q(0),q(1),[4.8,4.2,6,6.6,9.5][i]]);}
/* Uçhisar'a benzeyen kaya kale */
export function kaleGeo(){const kat=(R,H,s,x,z,nu,nv,n,ust)=>donel(nu,nv,n,(t,a)=>{const b=Math.min(1,t*1.06),pr=lerp(1,ust,Math.pow(b,.72))+.16*Math.exp(-t*7)-.07*(Math.floor(b*4.3)/4.3-b)*3;
    const k=1+(pur(a,t*1.6,1.7,s)-.5)*.62+(1-Math.abs(pur(a,t*.8,4.6,s+7)*2-1)-.5)*.26+(pur(a,t*7,3.2,s+2)-.5)*.14;const y=t>.955?1:t/.955;return[t>.955?R*pr*k*(1-(t-.955)/.045):R*pr*k,y*H*(1+(pur(a,0,1.1,s+3)-.5)*.42*y),x,z];});
  return mergeGeometries([kat(44,84,2.2,0,0,96,54,52,.30),kat(30,50,6.7,-38,18,64,34,34,.42),kat(26,40,11.4,34,-22,56,28,30,.40),kat(20,30,15.9,20,36,44,22,22,.45)]);}

/* kaya tüneli: içi oyma kemer, dışı oluklu kaya kütlesi */
export function tunelGeo(T,a,b){const{X,Y,Z,TX,TZ,WL,WR,ds}=T,nu=26,P=[],B=[],I=[],say=b-a;
  const koy=(i,d,h,u,x,y,z,w)=>{P.push(X[i]+TZ[i]*d+TX[i]*u,Y[i]+h,Z[i]-TX[i]*d+TZ[i]*u);B.push(x,y,z,w);};
  const olc=(i)=>{const l=WL[i]+.55,r=WR[i]+.55;return[(l-r)/2,(l+r)/2];},us=(c,k)=>Math.sign(c)*Math.abs(c)**k;
  const ic=(i,j)=>{const[m,h]=olc(i),t=j/nu*Math.PI,n=fbm(i*.21+3,j*.55+1,3);return[m+h*us(Math.cos(t),.5)*(1+n*.07),-.7+(7.3+n*1.7)*Math.sin(t)**.60];};
  const dis=(i,j)=>{const[m,h]=olc(i),t=j/nu*Math.PI,n=fbm(i*.055+30,j*.30+4,4),o=1-Math.abs(vnoise(i*.16,j*.9+9)*2-1);return[m+(h+9+n*13+o*4)*us(Math.cos(t),.62),-6+(17+n*15+o*4)*Math.sin(t)**.60];};
  const ag=(n,m,f,ters)=>{const o=P.length/3;for(let i=0;i<=n;i++)for(let j=0;j<=m;j++)f(i,j);for(let i=0;i<n;i++)for(let j=0;j<m;j++){const p=o+i*(m+1)+j,q=p+1,r=p+m+1,s=r+1;ters?I.push(p,q,r,q,s,r):I.push(p,r,q,q,r,s);}};
  ag(say,nu,(q,j)=>{const i=a+q,[d,h]=ic(i,j),k=Math.min(q,say-q)*ds;koy(i,d,h,0,-Math.max(.01,h+.01),lerp(.95,.26,sstep(0,26,k)),q*ds/5.2,0);});
  ag(say,nu,(q,j)=>{const i=a+q,[d,h]=dis(i,j);koy(i,d,h,0,0,1,q*ds/5.2,j<7||j>nu-7?5.2:0);},true);
  for(const[i,yo]of[[a,-1],[b,1]])ag(5,nu,(k,j)=>{const t=k/5,A=ic(i,j),D=dis(i,j),n=fbm(k*.7+i,j*.5,3);const d=lerp(A[0],D[0],t);koy(i,d,lerp(A[1],D[1],t),yo*(k&&k<5?.8+n*4.2-t*2:0),0,lerp(.72,1,sstep(0,.35,t)),d/4.6,t>.25?4.6:0);},yo>0);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('aB',new THREE.Float32BufferAttribute(B,4));g.setIndex(I);g.computeVertexNormals();return g;}

/* ---------- sıcak hava balonları: tek çizimde yüzlerce ---------- */
function balonDesen(){const N=4,S=256,[c,g]=canvas(N*S,N*S);
  const R=[['#e2331f','#ffd45c','#fff3e2'],['#ff2e8f','#ffffff','#ffc2de'],['#1f5bd8','#fff3e2','#ffc02e'],['#0b8f8c','#f6ead0','#f28a2e'],['#f2a900','#d8301c','#7a1f3a'],['#6a2fc9','#ffb4dc','#fff3e2'],['#d8301c','#1b2a63','#f6ead0'],['#2f9e4f','#ffe27a','#fff3e2']];
  for(let k=0;k<16;k++){const x=k%N*S,y=Math.floor(k/N)*S,[a,b,d]=R[k%8],t=(k*5+Math.floor(k/8)*3)%8;g.save();g.beginPath();g.rect(x,y,S,S);g.clip();g.translate(x,y);g.fillStyle=a;g.fillRect(0,0,S,S);const w=S/12;
    const dik=(cl,n,o=0)=>{g.fillStyle=cl;for(let i=0;i<n;i++)g.fillRect((i*2+o)*S/n/2,0,S/n/2,S);},kus=(cl,y0,h)=>{g.fillStyle=cl;g.fillRect(0,y0*S,S,h*S);};
    if(t===0){dik(b,6);}
    else if(t===1){dik(b,6);kus(d,.34,.09);kus(a,.43,.03);}
    else if(t===2){const cl=[b,d,a];for(let q=0;q<9;q++){g.fillStyle=cl[q%3];g.beginPath();g.moveTo(0,S*(.12+q*.085));for(let i=0;i<=12;i++)g.lineTo(i*w,S*(.12+q*.085)+(i%2?S*.07:0));for(let i=12;i>=0;i--)g.lineTo(i*w,S*(.205+q*.085)+(i%2?S*.07:0));g.fill();}}
    else if(t===3){for(let i=0;i<12;i++)for(let j=0;j<10;j++)if((i+j)%2){g.fillStyle=j<3?d:b;g.fillRect(i*w,j*S/10,w,S/10);}}
    else if(t===4){for(let i=-12;i<12;i++){g.fillStyle=i%2?b:a;g.beginPath();g.moveTo(i*w,0);g.lineTo((i+1)*w,0);g.lineTo((i+9)*w,S);g.lineTo((i+8)*w,S);g.fill();if(i<0){g.beginPath();}}for(let i=-24;i<12;i++){g.fillStyle=((i%2)+2)%2?b:a;g.beginPath();g.moveTo(i*w,0);g.lineTo((i+1)*w,0);g.lineTo((i+13)*w,S);g.lineTo((i+12)*w,S);g.fill();}}
    else if(t===5){kus(b,.10,.13);kus(d,.23,.05);kus(b,.46,.05);kus(d,.55,.12);kus(b,.76,.24);}
    else if(t===6){dik(b,3);dik(d,12);g.globalAlpha=.9;dik(a,6);g.globalAlpha=1;kus(d,.0,.08);kus(b,.62,.05);}
    else{const L=['#e2331f','#f28a2e','#ffd45c','#2f9e4f','#1f5bd8','#6a2fc9'];for(let i=0;i<12;i++){g.fillStyle=L[i%6];g.fillRect(i*w,0,w+1,S);}}
    // dikiş izleri
    g.fillStyle='rgba(0,0,0,.10)';for(let i=0;i<24;i++)g.fillRect(i*S/24,0,1.4,S);for(let j=1;j<14;j++)g.fillRect(0,j*S/14,S,1);g.restore();}
  const t=ctex(c,false);t.anisotropy=4;return t;}
export function balonlar(G,uT,uW,hAt,serbest){const R=9.6,zarfYap=(nu,nv)=>{const P=[],U=[],I=[];
  for(let i=0;i<=nv;i++)for(let j=0;j<=nu;j++){const t=i/nv,f=lerp(-1.16,Math.PI/2,t),a=j/nu*Math.PI*2,al=f<0?(f/-1.16)**2:0,r=R*Math.cos(f)*(1-.24*al)*(1+.022*Math.abs(Math.sin(a*12))),y=R*Math.sin(f)*(f<0?1.36:1.02);P.push(Math.cos(a)*r,y,Math.sin(a)*r);U.push(j/nu,1-t);}
  for(let i=0;i<nv;i++)for(let j=0;j<nu;j++){const a=i*(nu+1)+j,b=a+1,c=a+nu+1,d=c+1;I.push(a,c,b,b,c,d);}
  const zarf=new THREE.BufferGeometry();zarf.setAttribute('position',new THREE.Float32BufferAttribute(P,3));zarf.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));zarf.setIndex(I);zarf.computeVertexNormals();return zarf;};
  const kutu=(w,h,d,x,y,z)=>new THREE.BoxGeometry(w,h,d).translate(x,y,z),ip=[];for(const e of[1,-1])for(const f of[1,-1]){const g=new THREE.CylinderGeometry(.045,.045,4.9,4);g.rotateZ(-e*.20).rotateX(f*.20).translate(e*1.45,-14.0,f*1.45);ip.push(g);}
  const sepet=mergeGeometries([kutu(2.1,1.5,2.1,0,-17.1,0),kutu(2.3,.16,2.3,0,-16.35,0),kutu(.5,.7,.5,0,-14.9,0),...[[-.5,.4],[.5,.3],[.1,-.5]].map(([x,z])=>new THREE.SphereGeometry(.22,7,6).translate(x,-16.0,z)),...ip]);
  const ortak=`attribute vec3 aP;uniform float uT;vec3 suz(float p,float k){return vec3(sin(uT*.021+p*6.3)*26.+sin(uT*.05+p*21.)*5.,sin(uT*.047+p*11.)*7.,cos(uT*.018+p*9.7)*26.)*k;}`;
  const zm=new THREE.MeshStandardMaterial({map:balonDesen(),roughness:.62,side:THREE.DoubleSide});zm.userData.k='zarf';
  zm.onBeforeCompile=s=>{s.uniforms.uT=uT;s.uniforms.uW=uW;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying float vF,vT;varying vec3 vNw;'+ortak).replace('#include <uv_vertex>','#include <uv_vertex>\nvec2 ho=vec2(mod(aP.x,4.),3.-floor(aP.x/4.));vMapUv=(ho+vec2(uv.x,clamp(uv.y,.006,.994)))/4.;vT=1.-uv.y;vF=fract(uT*.071+aP.y*7.);vNw=mat3(instanceMatrix)*normal;').replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed+=suz(aP.y,aP.z);');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vF,vT;varying vec3 vNw;uniform float uW,uT;').replace('#include <emissivemap_fragment>',`{float al=smoothstep(.0,.01,vF)*smoothstep(.16,.11,vF)*(.8+.2*sin(uT*31.));float ar=max(0.,-dot(normalize(vNw),vec3(${SUN.x},${SUN.y},${SUN.z})))*(1.-uW);
      totalEmissiveRadiance+=diffuseColor.rgb*(vec3(1.1,.72,.42)*ar*.55+vec3(3.2,1.9,.85)*al*smoothstep(.75,.0,vT)+.05);}`);};
  const sm=new THREE.MeshStandardMaterial({color:'#6b4426',roughness:.9});sm.userData.k='sepet';sm.onBeforeCompile=s=>{s.uniforms.uT=uT;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+ortak).replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed+=suz(aP.y,aP.z);');};
  const r=rng(414),hava=[],yer=[],ucan=[];const ayri=(L,x,z,m,y,my)=>L.every(b=>Math.hypot(b[0]-x,b[2]-z)>m||Math.abs(b[1]-y)>my);
  // yakın gökyüzü, uzak gökyüzü
  for(let k=0;k<900&&hava.length<34;k++){const x=(r()-.5)*1250+20,z=(r()-.5)*900-20,y=Math.max(0,hAt(x,z))+44+Math.pow(r(),1.3)*120;if(ayri(hava,x,z,62,y,40)&&Math.hypot(x-KALE[0],z-KALE[1])>90)hava.push([x,y,z,.95+r()*.45,1]);}
  const yakinSay=hava.length;for(let k=0;k<1600&&hava.length<118;k++){const a=r()*6.283,q=620+Math.sqrt(r())*1450,x=Math.cos(a)*q,z=Math.sin(a)*q,y=95+Math.pow(r(),1.4)*330;if(ayri(hava,x,z,95,y,60))hava.push([x,y,z,1+r()*.5,1]);}
  for(let k=0;k<700&&yer.length<9;k++){const x=20+(r()-.5)*230,z=118+(r()-.5)*130;if(serbest(x,z,20)&&ayri(yer,x,z,27,0,1))yer.push([x,hAt(x,z)+17.7*1.1,z,1.1,0]);}
  for(const[L,golge,ince]of[[hava.slice(0,yakinSay),false,1],[hava.slice(yakinSay),false,0],[yer,true,1]]){const p=new Float32Array(L.length*3);const M=new THREE.Matrix4(),q=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0);
    L.forEach((b,k)=>{p.set([(k*7+(k>>4)*3)%16,r(),b[4]],k*3);});
    for(const[g0,m]of[[zarfYap(ince?48:24,ince?24:12),zm],[sepet,sm]]){const g=g0.clone();g.setAttribute('aP',new THREE.InstancedBufferAttribute(p,3));const im=new THREE.InstancedMesh(g,m,L.length);L.forEach((b,k)=>{q.setFromAxisAngle(up,k*1.7);im.setMatrixAt(k,M.compose(new THREE.Vector3(b[0],b[1],b[2]),q,new THREE.Vector3(b[3],b[3],b[3])));});im.castShadow=golge;im.receiveShadow=golge;im.frustumCulled=false;if(!ince)im.layers.set(1);G.add(im);if(!golge)ucan.push(im);}}
  return{sayi:hava.length+yer.length,ucan};}

/* ---------- taş evler ---------- */
export function evler(G,L){const[c,g]=canvas(512,512),[c2,ge]=canvas(512,512);g.fillStyle='#e6d3b4';g.fillRect(0,0,512,512);ge.fillStyle='#000';ge.fillRect(0,0,512,512);const r=rng(4);
  for(let y=0;y<16;y++)for(let x=-1;x<11;x++){const v=205+r()*40;g.fillStyle=`rgba(${v},${v*.88},${v*.70},.55)`;g.fillRect(x*50+(y%2)*25+1,y*32+1,48,30);}
  const kemer=(k,x,y,w,h)=>{k.beginPath();k.moveTo(x-w/2,y+h);k.lineTo(x-w/2,y+w/2);k.arc(x,y+w/2,w/2,Math.PI,0);k.lineTo(x+w/2,y+h);k.closePath();k.fill();};
  for(let y=0;y<2;y++){for(let x=0;x<3;x++){const X=x*170+86,Y0=y*256+62,kapi=y===1&&x===1,w=kapi?92:66,H=kapi?186:132;g.fillStyle='#b8986c';kemer(g,X,Y0-14,w+30,H+22);g.fillStyle='#2a1f19';kemer(g,X,Y0,w,H);g.strokeStyle=kapi?'#6d4526':['#2f6f73','#7a4a2c','#8c3a2a'][(x+y)%3];g.lineWidth=8;g.beginPath();g.moveTo(X,Y0+4);g.lineTo(X,Y0+H);g.moveTo(X-w/2,Y0+w/2+8);g.lineTo(X+w/2,Y0+w/2+8);g.stroke();if(!kapi){g.fillStyle='#cdb188';g.fillRect(X-w/2-14,Y0+H,w+28,13);}if(r()<.5){ge.fillStyle='#ffab4d';kemer(ge,X,Y0,w,H);}}
   g.fillStyle='#a98a60';g.fillRect(0,y*256,512,12);g.fillStyle='#d6bd96';g.fillRect(0,y*256+12,512,5);for(let x=0;x<13;x++){g.fillStyle='#5a4028';g.fillRect(x*42+12,y*256+18,13,10);}}
  const wm=new THREE.MeshStandardMaterial({map:ctex(c,false),emissiveMap:ctex(c2,false),emissive:'#fff',emissiveIntensity:1.5,roughness:.92}),rm=new THREE.MeshStandardMaterial({color:'#c9ab7f',roughness:.95});
  const wg=new THREE.BoxGeometry(1,1,1).translate(0,.5,0),wt=wg.clone();{const U=wt.attributes.uv;for(let i=0;i<U.count;i++)U.setY(i,.5+U.getY(i)*.5);}const rg=mergeGeometries([[1.06,.07,1.06,0,1.02,0],[1.06,.10,.05,0,1.07,.505],[1.06,.10,.05,0,1.07,-.505],[.05,.10,1.06,.505,1.07,0],[.05,.10,1.06,-.505,1.07,0]].map(([w,h,d,x,y,z])=>new THREE.BoxGeometry(w,h,d).translate(x,y,z)));
  const M=new THREE.Matrix4(),q=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0),A=[],B=[];
  for(const[x,h,z,s]of L){const a=Math.floor(r()*8)*.39,w=(7.5+r()*4)*s,H=(6+r()*1.6)*s,d=(6.5+r()*3)*s;A.push([x,h-1.6,z,a,w,H+1.6,d]);if(r()<.6)B.push([x+Math.cos(a)*w*.17,h+H-.1,z-Math.sin(a)*w*.17,a,w*.6,3.3*s,d*.72]);if(r()<.5)B.push([x-Math.cos(a)*w*.76,h-1.2,z+Math.sin(a)*w*.76,a,w*.6,H*.5+1.2,d*.8]);}
  for(const[E,g0]of[[A,wg],[B,wt]]){const a=new THREE.InstancedMesh(g0,wm,E.length),b=new THREE.InstancedMesh(rg,rm,E.length);E.forEach(([x,y,z,w0,w,H,d],k)=>{q.setFromAxisAngle(up,w0);M.compose(new THREE.Vector3(x,y,z),q,new THREE.Vector3(w,H,d));a.setMatrixAt(k,M);b.setMatrixAt(k,M);const v=.80+r()*.34,p=r();a.setColorAt(k,new THREE.Color(v,v*(.90+p*.08),v*(.78+p*.18)));b.setColorAt(k,new THREE.Color(v,v,v));});
    a.castShadow=b.castShadow=true;a.receiveShadow=true;a.frustumCulled=b.frustumCulled=false;G.add(a,b);}return A.length;}
