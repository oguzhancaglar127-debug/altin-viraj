import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {clamp,lerp,sstep,rng,vnoise,fbm,canvas,ctex,pix,normalFrom,FONT,SKY_GLSL,SUN} from './util.js';
import {HW} from './track.js';

// güneşe doğru ısınan hava perspektifi
export const HAVA={uW:{value:0},uT:{value:0}};
export const FAR={uFS:{value:null},uFM:{value:new THREE.Matrix4()}};
export function patchFog(){const C=THREE.ShaderChunk;
  C.shadowmap_pars_fragment+=`\n#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  uniform sampler2D uFS;uniform mat4 uFM;
  float fsC(vec2 u,float z){return step(z,texture2D(uFS,u).r);}
  float farShadow(vec4 c){vec2 e=abs(c.xy/c.w-.5);float k=smoothstep(.44,.495,max(e.x,e.y));if(k<=0.)return 1.;vec3 p=(uFM*c).xyz;if(p.x<.002||p.x>.998||p.y<.002||p.y>.998)return 1.;
    vec2 t=1./vec2(4096.,2048.);float z=p.z,s=0.;vec2 g=fract(p.xy/t-.5);vec2 b=(floor(p.xy/t-.5)+.5)*t;
    s+=mix(mix(fsC(b,z),fsC(b+vec2(t.x,0.),z),g.x),mix(fsC(b+vec2(0.,t.y),z),fsC(b+t,z),g.x),g.y)*2.;s+=fsC(p.xy+t*vec2(1.6,.6),z)+fsC(p.xy+t*vec2(-.6,1.6),z)+fsC(p.xy+t*vec2(-1.6,-.6),z)+fsC(p.xy+t*vec2(.6,-1.6),z);
    return mix(1.,s/6.,k);}\n#endif\n`;
  C.lights_fragment_begin=C.lights_fragment_begin.replace('directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;','directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;\n directLight.color *= receiveShadow ? farShadow( vDirectionalShadowCoord[ i ] ) : 1.0;');
  C.fog_pars_vertex=`#ifdef USE_FOG\nvarying float vFogDepth;varying vec3 vFogW;\n#endif`;
  C.fog_vertex=`#ifdef USE_FOG\nvFogDepth=-mvPosition.z;vFogW=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;\n#endif`;
  C.fog_pars_fragment=`#ifdef USE_FOG\nuniform vec3 fogColor;varying float vFogDepth;varying vec3 vFogW;uniform float fogDensity;\n#endif`;
  C.fog_fragment=`#ifdef USE_FOG\n{float s=max(dot(normalize(vFogW),vec3(${SUN.x},${SUN.y},${SUN.z})),0.);float f=1.-exp(-vFogDepth*fogDensity);vec3 fc=mix(fogColor,vec3(1.05,.66,.40),pow(s,3.)*.85*step(fogDensity,.0008));gl_FragColor.rgb=mix(gl_FragColor.rgb,fc,f);}\n#endif`;
}
let hk=0;const seen=new WeakSet(),keys=new Map();
export function hookMats(root){root.traverse(o=>{for(const m of[].concat(o.material||[])){if(!m.isMeshStandardMaterial||seen.has(m))continue;seen.add(m);const f=m.onBeforeCompile,src=(m.userData.k||'')+f.toString();if(!keys.has(src))keys.set(src,'h'+hk++);const key=keys.get(src);
  m.onBeforeCompile=(s,q)=>{f.call(m,s,q);s.uniforms.uFS=FAR.uFS;s.uniforms.uFM=FAR.uFM;};m.customProgramCacheKey=()=>key;m.needsUpdate=true;}});}
const C3=c=>new THREE.Color(c);
function paint(g,c){g=g.index?g.toNonIndexed():g;const k=C3(c),n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++){a[i*3]=k.r;a[i*3+1]=k.g;a[i*3+2]=k.b;}
  for(const q of Object.keys(g.attributes))if(q!=='position'&&q!=='normal')g.deleteAttribute(q);g.setAttribute('color',new THREE.BufferAttribute(a,3));return g;}
const bx=(w,h,d,x=0,y=0,z=0)=>new THREE.BoxGeometry(w,h,d).translate(x,y,z);
const cy=(r0,r1,h,x=0,y=0,z=0,s=10)=>new THREE.CylinderGeometry(r0,r1,h,s).translate(x,y,z);

export const SPONS=[['KIVILCIM','#e8431f','#fff3e2'],['MERCANTA','#0d8f86','#f4d03a'],['VOLTERA9','#15161c','#c9f23c'],['KUTUPSAL','#f4f7fa','#2457ff'],['ALTIGEN','#5b21c9','#ffd1ea'],['KEHRİBARİ','#f2a900','#16181d'],['orbita','#1b1230','#ff7a4d'],['MERCAN KOYU','#fff3e2','#0a3a4a']];

export function buildWorld(renderer,scene,T){
  let sea;const R=rng(56),out={},G=new THREE.Group();scene.add(G);const uT={value:0};
  const {n,ds,X,Y,Z,TX,TZ,WL,WR,K}=T;
  const pos=(i,d,h=0)=>{i=((i%n)+n)%n;return[X[i]+TZ[i]*d,Y[i]+h,Z[i]-TX[i]*d];};
  /* ---------- gökyüzü ---------- */
  const cubeRT=new THREE.WebGLCubeRenderTarget(1024,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});
  const skS=new THREE.Scene(),skU={wt:{value:0}},skC=new THREE.CubeCamera(1,200,cubeRT);{const s=skS;s.add(new THREE.Mesh(new THREE.SphereGeometry(100,48,32),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:skU,
    vertexShader:`varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:SKY_GLSL+`varying vec3 d;uniform float wt;
    float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<7;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
    void main(){vec3 v=normalize(d);vec3 c=skyGrad(vec3(v.x,max(v.y,0.),v.z));float sd=max(dot(v,SUN),0.);
      if(v.y>0.){vec2 p=v.xz/(v.y+.09);
        float warp=fb(p*.6+7.);float a=fb(p*vec2(.55,1.15)+warp*1.3);float b=fb(p*vec2(.55,1.15)+warp*1.3+SUN.xz*.16);
        float cov=smoothstep(.50,.80,a);float lit=clamp((a-b)*4.2+.45,0.,1.);
        vec3 dark=mix(vec3(.36,.33,.44),vec3(.62,.40,.36),pow(sd,2.)),br=mix(vec3(1.05,.74,.60),vec3(1.9,1.15,.62),pow(sd,3.));
        c=mix(c,mix(dark,br,lit),cov*.86*smoothstep(.015,.14,v.y));
        float ci=smoothstep(.45,.95,fb(p*vec2(.22,1.6)+20.));c=mix(c,vec3(1.15,.80,.66),ci*.34*smoothstep(.08,.4,v.y));
        c+=vec3(60.,42.,24.)*smoothstep(.99965,.99985,dot(v,SUN))*(1.-cov*.7);
      }else c=mix(c,vec3(.10,.095,.075),smoothstep(0.,-.12,v.y));
      if(wt>0.){float y=max(v.y,0.);vec2 p=v.xz/(y+.16);float wq=fb(p*.5+3.);float a=fb(p*vec2(.7,1.1)+wq*1.6),b=fb(p*vec2(1.7,2.3)+wq*2.4+9.);float k=smoothstep(.25,.75,a*.7+b*.3);vec3 g=mix(vec3(.215,.235,.27),vec3(.56,.60,.65),k)*(1.-.30*smoothstep(.1,.9,y));g=mix(vec3(.56,.60,.64),g,smoothstep(.0,.22,y));g+=vec3(.16,.13,.09)*pow(sd,6.);if(v.y<0.)g=mix(g,vec3(.12,.125,.12),smoothstep(0.,-.12,v.y));c=mix(c,g,wt);}
      gl_FragColor=vec4(c,1.);}`})));
   }
  const pmg=new THREE.PMREMGenerator(renderer),envs=[];const gok=w=>{skU.wt.value=w;skC.update(renderer,skS);scene.environment=envs[w]??=pmg.fromCubemap(cubeRT.texture).texture;scene.environmentIntensity=w?1.05:1.25;};
  scene.background=cubeRT.texture;gok(0);
  scene.fog=new THREE.FogExp2(new THREE.Color(.60,.53,.58),.00036);
  const sun=new THREE.DirectionalLight(new THREE.Color(1,.74,.47),6.2);sun.castShadow=true;sun.shadow.mapSize.set(3072,3072);const sc=sun.shadow.camera;sc.left=-85;sc.right=85;sc.top=85;sc.bottom=-85;sc.near=10;sc.far=520;sun.shadow.bias=-.0004;sun.shadow.normalBias=.06;sun.shadow.radius=2.2;
  scene.add(sun,sun.target);
  out.golge=a=>{sun.shadow.intensity=a?1:0;sun.shadow.autoUpdate=a;};
  out.setHava=w=>{HAVA.uW.value=w;gok(w);sun.intensity=w?.55:6.2;sun.color.setRGB(...(w?[.86,.93,1]:[1,.74,.47]));scene.fog.color.setRGB(...(w?[.50,.535,.575]:[.60,.53,.58]));scene.fog.density=w?.0021:.00036;out.hava=w;};
  const sX=new THREE.Vector3(),sY=new THREE.Vector3(),sq=new THREE.Vector3();{const m=new THREE.Matrix4().lookAt(SUN,new THREE.Vector3(),new THREE.Vector3(0,1,0));m.extractBasis(sX,sY,new THREE.Vector3());}
  out.shadowAt=(p)=>{const q=170/3072,a=Math.round(p.dot(sX)/q)*q,b=Math.round(p.dot(sY)/q)*q,c=p.dot(SUN);sq.set(0,0,0).addScaledVector(sX,a).addScaledVector(sY,b).addScaledVector(SUN,c);sun.target.position.copy(sq);sun.position.copy(sq).addScaledVector(SUN,260);sun.target.updateMatrixWorld();sun.updateMatrixWorld();sun.shadow.updateMatrices(sun);if(FS)FAR.uFM.value.copy(sun.shadow.matrix).invert().premultiply(FS);};let FS=null;
  /* ---------- dokular ---------- */
  const spk=rng(3);
  const asH=new Float32Array(512*512).map(()=>spk());
  const asphalt=pix(512,(x,y)=>{const g=asH[y*512+x],f=fbm(x/32,y/32,4,16),v=74+f*30+(g>.90?34*(g-.9)*10*.6:0)-(g<.12?18:0)+(g-.5)*12;const q=v*1.12+4;return[q*1.02,q,q*.985];});
  const asN=normalFrom(512,(x,y)=>asH[y*512+x]*.5+fbm(x/4,y/4,2,128)*.8,1.1);
  const grass=(()=>{const N=512,[c,g]=canvas(N,N);g.fillStyle='#4a5a26';g.fillRect(0,0,N,N);const r=rng(9);for(let i=0;i<26000;i++){const x=r()*N,y=r()*N,l=5+r()*12,a=r()*6.28,q=r();g.strokeStyle=`hsla(${66+r()*30},${32+r()*26}%,${15+q*q*27}%,.75)`;g.lineWidth=1+r();for(const ox of[0,-N,N])for(const oy of[0,-N,N]){if(x+ox<-20||x+ox>N+20||y+oy<-20||y+oy>N+20)continue;g.beginPath();g.moveTo(x+ox,y+oy);g.lineTo(x+ox+Math.cos(a)*l,y+oy+Math.sin(a)*l);g.stroke();}}return ctex(c);})();
  const gravelT=pix(512,(x,y)=>{let m=9,id=0;const p=48,s=512/48,cx=Math.floor(x/s),cz=Math.floor(y/s);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const i=((cx+a)%p+p)%p,j=((cz+b)%p+p)%p,k=asH[i*97+j*1531],l=asH[i*811+j*193+77];const d=Math.hypot((cx+a+k)*s-x,(cz+b+l)*s-y);if(d<m){m=d;id=k;}}const v=clamp(1.15-m/9,.25,1)*(.7+id*.5);return[200*v,178*v,142*v];});
  const conc=pix(256,(x,y)=>{const v=150+fbm(x/16,y/16,5,16)*70;return[v,v*.975,v*.94];});
  /* ---------- şerit üretici ---------- */
  function strip(cols,opt={}){ // cols:[{d:i=>lat,h:i=>yük,a?:i=>karışım}]
    const i0=opt.i0??0,i1=opt.i1??n,m=cols.length,P=[],U=[],A=[],I=[],cnt=i1-i0;
    for(let q=0;q<=cnt;q++){const i=(i0+q)%n;let v=0;cols.forEach((c,j)=>{const d=c.d(i),h=c.h?c.h(i,q,cnt):0;P.push(...pos(i,d,h));const s=(i0+q)*ds;
      U.push(opt.uv?opt.uv(s,j,d,h):d,opt.uv2?opt.uv2(s,j,d,h):s);A.push(c.a?c.a(i):0);});}
    for(let q=0;q<cnt;q++)for(let j=0;j<m-1;j++){const a=q*m+j,b=a+1,c=a+m,d=c+1;opt.flip?I.push(a,c,b,b,c,d):I.push(a,b,c,b,d,c);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setAttribute('aMix',new THREE.Float32BufferAttribute(A,1));g.setIndex(I);g.computeVertexNormals();return g;}
  /* ---------- asfalt ---------- */
  {const cols=[-HW-.05,-3.3,0,3.3,HW+.05].map(d=>({d:()=>d,h:()=>0,a:i=>T.LINE[i]}));
   const g=strip(cols,{flip:true});
   {const V=T.speedProfile(.95,24),B=new Float32Array((n+1)*5);let q=0;const e=new Float32Array(n);for(let i=n*2;i>0;i--){const k=i%n,d=Math.max(0,(V[(k-1+n)%n]**2-V[k]**2)/(2*ds));q=Math.max(sstep(7,20,d),q*.955);e[k]=q;}let a=0;for(let i=0;i<n*2;i++){const k=i%n;const d=(V[(k+1)%n]**2-V[k]**2)/(2*ds);a=Math.max(sstep(5,11,d)*.0+Math.min(1,Math.abs(T.LK[k])*32),a*.96);e[k]=Math.max(e[k],a*.75);}for(let i=0;i<=n;i++)for(let j=0;j<5;j++)B[i*5+j]=e[i%n];g.setAttribute('aBrk',new THREE.BufferAttribute(B,1));}
   const m=new THREE.MeshStandardMaterial({map:asphalt,normalMap:asN,normalScale:new THREE.Vector2(.55,.55),roughness:.8,metalness:0});
   m.onBeforeCompile=s=>{s.uniforms.uW=HAVA.uW;s.uniforms.uT=HAVA.uT;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float aMix;attribute float aBrk;varying float vB;varying float vL;varying vec2 vR;').replace('#include <uv_vertex>','#include <uv_vertex>\nvL=aMix;vB=aBrk;vR=uv;vMapUv=uv/3.1;vNormalMapUv=uv/3.1;');
     s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying float vL;varying float vB;varying vec2 vR;
       float hh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
       float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
       float groove,wtR;uniform float uW,uT;
       vec2 halka(vec2 p,float t){vec2 i=floor(p),f=fract(p)-.5;float h=hh(i),h2=hh(i+17.);vec2 o=(vec2(h,h2)-.5)*.55;float a=fract(t*1.5+h*7.3),d=length(f-o),r=a*.42;float w=smoothstep(.05,.0,abs(d-r))*(1.-a);return(f-o)/max(d,.001)*w;}`)
     .replace('#include <map_fragment>',`#include <map_fragment>
       float lat=vR.x,ss=vR.y;float big=nn(vec2(lat*.25,ss*.05))*.6+nn(vec2(lat*.9,ss*.21))*.4;
       groove=exp(-pow((lat-vL)/2.0,2.))*.75+(exp(-pow((lat-vL-.8)/.28,2.))+exp(-pow((lat-vL+.8)/.28,2.)))*.35;groove*=.6+.6*nn(vec2(lat*3.,ss*.03));
       diffuseColor.rgb*=.76+big*.50;
       vec2 pc=vec2(floor(lat/3.3+.5),floor(ss/23.));float pr=hh(pc+3.);vec2 pf=vec2(fract(lat/3.3+.5),fract(ss/23.));float pw=smoothstep(.0,.01,pf.y-.12)*smoothstep(.0,.01,.55+pr*.3-pf.y)*step(.86,pr);diffuseColor.rgb*=mix(1.,.70+.18*hh(pc),pw);
       float pe=(1.-smoothstep(.0,.012,abs(pf.y-.12))+1.-smoothstep(.0,.012,abs(pf.y-.55-pr*.3)))*step(.86,pr);
       float cr=smoothstep(.035,.0,abs(nn(vec2(lat*.55+7.,ss*.11))-.5))*smoothstep(.45,.75,nn(vec2(ss*.021,lat*.1+3.)));diffuseColor.rgb*=1.-.5*clamp(cr+pe,0.,1.);
       float sk=0.;for(int k=0;k<4;k++){float fk=float(k);float o=(hh(vec2(fk,floor(ss/61.+fk*.37)))-.5)*2.6;float w0=lat-vL-o-sin(ss*.05+fk*2.)*.18;sk+=(smoothstep(.20,.12,abs(w0-.8))+smoothstep(.20,.12,abs(w0+.8)))*smoothstep(.45,.8,nn(vec2(ss*.045+fk*9.,fk)))*(.65+.35*nn(vec2(lat*14.,ss*.4)));}
       diffuseColor.rgb*=1.-.62*clamp(sk*vB*.75,0.,1.);
       diffuseColor.rgb*=1.-(.30+.28*vB)*clamp(groove,0.,1.);
       float jn=smoothstep(.05,.0,abs(lat-.02))*.35+smoothstep(.06,.0,abs(fract(ss/97.)-.5)*97.)*.45;diffuseColor.rgb*=1.-jn;
       float aa=fwidth(lat)*.8+.004;float ed=smoothstep(.10+aa,.10-aa,abs(abs(lat)-${(HW-.22).toFixed(2)}));float wear=.72+.28*nn(vec2(lat*9.,ss*2.));
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.85,.80)*wear,ed);
       // yakın mesafe taneciği ve çizgi dışı lastik kırıntısı
       {float fd=fwidth(lat)+fwidth(ss);float yk=smoothstep(.05,.004,fd);float gr=hh(floor(vR*vec2(95.,95.)));diffuseColor.rgb*=1.+yk*(gr-.5)*.42;float mb=smoothstep(2.6,4.2,abs(lat-vL))*smoothstep(6.6,5.2,abs(lat))*step(.955,hh(floor(vR*vec2(21.,17.))))*smoothstep(.12,.02,fd);diffuseColor.rgb*=1.-.55*mb;}
       wtR=0.;if(uW>0.){float su=nn(vec2(lat*.35+3.,ss*.035))*.55+nn(vec2(lat*1.1,ss*.16+8.))*.45;float gol=smoothstep(.50,.66,su+.10*smoothstep(4.,6.4,abs(lat))-.10*clamp(groove,0.,1.));wtR=mix(.50,1.,gol)*uW;diffuseColor.rgb*=mix(1.,mix(.46,.34,gol),uW);}`)
     .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(.86,.52,clamp(groove,0.,1.));roughnessFactor-=ed*.15;roughnessFactor=mix(roughnessFactor,.30-.22*smoothstep(.5,1.,wtR),uW);').replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>\n if(uW>0.){vec3 dz=nonPerturbedNormal;normal=normalize(mix(normal,dz,.45+.5*smoothstep(.5,1.,wtR)));float uz=length(vViewPosition);if(uz<34.){vec2 q=vR*2.6;vec2 r=halka(q,uT)+halka(q*1.7+4.3,uT+.37);normal=normalize(normal+(viewMatrix*vec4(r.x,0.,r.y,0.)).xyz*.30*smoothstep(34.,8.,uz)*wtR);}}`).replace('#include <dithering_fragment>','#include <dithering_fragment>\ngl_FragColor.a=1.+wtR;');};
   const r=new THREE.Mesh(g,m);r.receiveShadow=true;G.add(r);}
  /* ---------- kerbler ---------- */
  const runs=(A)=>{const o=[];let i=0;while(A[i])i++;for(let q=0;q<n;){const a=i+q;if(!A[a%n]){q++;continue;}let e=q;while(e<n&&A[(i+e)%n])e++;if(e-q>5)o.push([a,i+e]);q=e;}return o;};
  {const gs=[];for(const[A,s]of[[T.KL,1],[T.KR,-1]])for(const[a,b]of runs(A)){
     const tp=(q,c)=>Math.min(1,q/5,(c-q)/5);
     gs.push(strip([[HW-.12,.005],[HW+.05,.035],[HW+.75,.075],[HW+1.25,.06],[HW+1.42,-.05]].map(([d,h])=>({d:()=>s*d,h:(i,q,c)=>h>0?.006+(h-.006)*tp(q,c):h})),{i0:a,i1:b,flip:s<0?false:true}));}
   for(const g of gs){const N=g.attributes.normal;for(let i=0;i<N.count;i++)if(N.getY(i)<0)N.setXYZ(i,-N.getX(i),-N.getY(i),-N.getZ(i));}
   const m=new THREE.MeshStandardMaterial({roughness:.55,side:THREE.DoubleSide,color:'#fff'});
   m.onBeforeCompile=s=>{s.uniforms.uW=HAVA.uW;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vR;').replace('#include <uv_vertex>','#include <uv_vertex>\nvR=uv;');
     s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.18,uW);diffuseColor.rgb*=1.-.35*uW;').replace('#include <dithering_fragment>','#include <dithering_fragment>\ngl_FragColor.a=1.+.55*uW;').replace('#include <common>','#include <common>\nvarying vec2 vR;uniform float uW;').replace('#include <map_fragment>',`float q=fract(vR.y/3.);float w=fwidth(vR.y/3.);float st=smoothstep(0.,w,q)*(1.-smoothstep(.5,.5+w,q));
       float rib=.86+.14*sin(vR.y*16.);float sc=smoothstep(${(HW+.5).toFixed(2)},${(HW).toFixed(2)},abs(vR.x))*.35;
       diffuseColor.rgb=mix(vec3(.80,.78,.73),vec3(.66,.035,.025),st)*mix(rib,.9,clamp(w*8.,0.,1.))*(1.-sc);`);};
   const r=new THREE.Mesh(mergeGeometries(gs),m);r.receiveShadow=true;G.add(r);}
  {const gs=[];for(const[A,s]of[[T.PL,1],[T.PR,-1]])for(const[a,b]of runs(A))gs.push(strip([{d:()=>s*(HW+1.2),h:()=>.0},{d:(i)=>s*(HW+4.0),h:()=>.004}],{i0:a,i1:b,flip:s>0}));
   const m=new THREE.MeshStandardMaterial({map:asphalt,roughness:.7});m.userData.k='pr';m.onBeforeCompile=s=>{s.uniforms.uW=HAVA.uW;s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.2,uW);diffuseColor.rgb*=1.-.4*uW;').replace('#include <dithering_fragment>','#include <dithering_fragment>\ngl_FragColor.a=1.+.6*uW;').replace('#include <common>','#include <common>\nuniform float uW;');s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vR;').replace('#include <uv_vertex>','#include <uv_vertex>\nvR=uv;vMapUv=uv/2.7;');
     s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vR;').replace('#include <map_fragment>',`vec3 tx=texture2D(map,vMapUv).rgb;float q=(vR.y+abs(vR.x)*1.4)/7.,w=fwidth(q);float st=smoothstep(.62-w,.62+w,abs(fract(q)*2.-1.));float ed=smoothstep(${(HW+3.82).toFixed(2)},${(HW+3.86).toFixed(2)},abs(vR.x));
       vec3 c=mix(vec3(.012,.26,.27),vec3(.80,.74,.62),max(st,ed));float wr=smoothstep(.12,.05,dot(tx,vec3(.33)));diffuseColor.rgb=c*(.55+tx*3.4)*(1.-.35*wr);`);};
   const o=new THREE.Mesh(mergeGeometries(gs),m);o.receiveShadow=true;G.add(o);}
  /* ---------- arazi yüksekliği ---------- */
  const SZ=1960,NG=300,OX=10,OZ=-40,HG=new Float32Array((NG+1)*(NG+1)),DG=new Float32Array((NG+1)*(NG+1)),MG=new Float32Array((NG+1)*(NG+1));
  for(let j=0;j<=NG;j++)for(let i=0;i<=NG;i++){const x=OX+(i/NG-.5)*SZ,z=OZ+(j/NG-.5)*SZ;let b=1e18,bi=0,sw=0,sh=0;
    for(let k=0;k<n;k+=5){const d=(X[k]-x)**2+(Z[k]-z)**2;if(d<b){b=d;bi=k;}const w=1/(d*d+20);sw+=w;sh+=w*Y[k];}
    for(let q=-4;q<=4;q++){const k=(bi+q+n)%n,d=(X[k]-x)**2+(Z[k]-z)**2;if(d<b){b=d;bi=k;}}
    const D=Math.sqrt(b),side=(x-X[bi])*TZ[bi]-(z-Z[bi])*TX[bi]>0,W=side?WL[bi]:WR[bi],Th=sh/sw;
    const nz=fbm(x/90+20,z/90+20,3)-.5,c=Math.min(404-z+nz*50,640-34*sstep(60,-20,z)*sstep(-330,-240,z)-x+nz*30),sf=sstep(-24,14,c);
    const rg=1-Math.abs(fbm(x/330+3,z/330+8,5)*2-1);
    const A=10+95*sstep(-230,-760,z)+75*sstep(-420,-900,x);
    let H=Th+sstep(35,280,D)*A*(rg*1.1-.12)+sstep(22,90,D)*(fbm(x/70,z/70,4)-.42)*13;
    H+=20*Math.exp(-(((x-498)/36)**2+((z+150)/62)**2))*sstep(13,34,D);
    H=lerp(-9,H,sf);const t=sstep(W+4,W+(x>520&&!side?26:46),D);H=lerp(Y[bi]*.7+Th*.3-.75,H,t);
    const k=j*(NG+1)+i;HG[k]=H;DG[k]=D;MG[k]=sstep(4.2,2.2,H);}
  const smp=(A,x,z)=>{const u=clamp(((x-OX)/SZ+.5)*NG,0,NG-.001),v=clamp(((z-OZ)/SZ+.5)*NG,0,NG-.001),i=Math.floor(u),j=Math.floor(v),f=u-i,g=v-j,w=NG+1;return lerp(lerp(A[j*w+i],A[j*w+i+1],f),lerp(A[(j+1)*w+i],A[(j+1)*w+i+1],f),g);};
  const hAt=(x,z)=>smp(HG,x,z),dAt=(x,z)=>smp(DG,x,z);out.hAt=hAt;
  const groundMat=(stripe)=>{const m=new THREE.MeshStandardMaterial({map:grass,roughness:.96,metalness:0});m.userData.k=stripe?'v':'t';
    m.onBeforeCompile=s=>{s.uniforms.gT={value:gravelT};s.uniforms.uW=HAVA.uW;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float aMix;varying float vL;varying vec3 vW;varying vec2 vR;varying float vNy;').replace('#include <uv_vertex>','#include <uv_vertex>\nvL=aMix;vW=position;vR=uv;vNy=normal.y;vMapUv=position.xz/3.7;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying float vL;varying vec3 vW;varying vec2 vR;varying float vNy;uniform sampler2D gT;uniform float uW;
        float hh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
        float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <map_fragment>',`vec3 a=texture2D(map,vMapUv).rgb,b2=texture2D(map,vMapUv*.217+.3).rgb;vec3 gc=a*(.45+b2*5.2)*vec3(1.10,.96,.86);
        float m1=nn(vW.xz*.013),m2=nn(vW.xz*.061+9.),m3=nn(vW.xz*.4);
        gc=mix(gc,gc*vec3(1.75,1.35,.85),smoothstep(.35,.85,m1*.6+m2*.4)*.75);gc*=.82+m3*.36;
        ${stripe?'gc*=1.+.20*(smoothstep(.46,.54,abs(fract(vR.y/18.)*2.-1.))-.5);':''}
        vec3 gv=texture2D(gT,vW.xz*.42).rgb;gv=mix(gv,texture2D(gT,vW.xz*.09).rgb,.35)*(.85+.3*m2);
        ${stripe?'gv*=.90+.10*sin(abs(vR.x)*9.+m2*6.);':'gv=mix(gv*vec3(1.05,.98,.85),vec3(.70,.55,.38),.45);'}
        float mx=smoothstep(.40,.60,vL+(m3-.5)*.30);
        ${stripe?'':'float rk=smoothstep(.86,.70,vNy+(m2-.5)*.16);vec3 rc=mix(vec3(.30,.25,.20),vec3(.52,.43,.34),nn(vec2(vW.x+vW.z,vW.y*2.2)*.35))*(.7+.6*nn(vW.xz*1.3+vW.y));gc=mix(gc,rc,rk);'}
        diffuseColor.rgb*=mix(gc,gv,mx)*(1.-.30*uW);`);};
    return m;};
  {const g=new THREE.PlaneGeometry(SZ,SZ,NG,NG).rotateX(-Math.PI/2).translate(OX,0,OZ);const P=g.attributes.position;for(let k=0;k<P.count;k++)P.setY(k,HG[k]);g.setAttribute('aMix',new THREE.BufferAttribute(MG,1));g.computeVertexNormals();
   const m=new THREE.Mesh(g,groundMat(false));m.receiveShadow=true;G.add(m);}
  // pist kenarı çim + çakıl kaçış alanı
  {const gs=[];for(const s of[1,-1]){const W=s>0?WL:WR,GR=s>0?T.GL:T.GR;const c=[];
     for(const f of[0,.12,.3,.55,.8,1])c.push({d:i=>s*(HW-.1+f*(W[i]-HW+.4)),h:()=>-.012,a:i=>{const d=f*(W[i]-HW);return GR[i]*sstep(1.6,2.6,d)*(W[i]>HW+7?1:.0);}});
     c.push({d:i=>s*(W[i]+6),h:()=>-.12},{d:i=>s*(W[i]+13),h:()=>-3.2});
     gs.push(strip(c,{flip:s>0}));}
   const g=mergeGeometries(gs);const N=g.attributes.normal;for(let i=0;i<N.count;i++)if(N.getY(i)<0)N.setXYZ(i,-N.getX(i),-N.getY(i),-N.getZ(i));
   const m=groundMat(true);m.side=THREE.DoubleSide;const r=new THREE.Mesh(g,m);r.receiveShadow=true;G.add(r);}
  /* ---------- uzak dağlar ---------- */
  {const P=[],I=[],Cc=[],na=640,nr=58,H=[];for(let j=0;j<=nr;j++)for(let i=0;i<=na;i++){const a=i/na*Math.PI*2,r=880+Math.pow(j/nr,1.25)*3000,x=Math.cos(a)*r+OX,z=Math.sin(a)*r+OZ;
     const land=Math.max(sstep(-150,-900,z),sstep(-250,-950,x)*sstep(900,100,z));let m=0,am=1,fq=1/760,pv=1;for(let o=0;o<6;o++){const q=1-Math.abs(vnoise(x*fq+3.1+o*7,z*fq+9.2+o*3)*2-1);m+=q*q*am*pv;pv=q;am*=.43;fq*=2.05;}
     let isl=0;for(const[ix,iz,ih,ir]of[[2500,1050,230,520],[3050,-250,300,640],[1500,2350,240,560],[2900,520,130,330],[-400,2700,210,520]])isl=Math.max(isl,ih*Math.exp(-(((x-ix)/ir)**2+((z-iz)/(ir*.6))**2)*1.6)*(.45+.65*m));
     const y=-25+(land*(50+m*430*sstep(850,2500,r)))*sstep(3860,3200,r)+isl*1.25+land*sstep(900,1300,r)*sstep(3860,3200,r)*((.5-Math.abs(vnoise(x/150+5,z/150+8)-.5)*2)*62+(.5-Math.abs(vnoise(x/64+2,z/64+4)-.5)*2)*26);H.push(y);P.push(x,y,z);const rk=sstep(150,330,y+m*70),f=.75+vnoise(x/45,z/45)*.5;Cc.push(lerp(.060,.33,rk)*f,lerp(.095,.27,rk)*f,lerp(.040,.22,rk)*f);}
   for(let j=0;j<nr;j++)for(let i=0;i<na;i++){const a=j*(na+1)+i,b=a+1,c=a+na+1,d=c+1;if(H[a]<-20&&H[b]<-20&&H[c]<-20&&H[d]<-20)continue;I.push(a,b,c,b,d,c);}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(Cc,3));g.setIndex(I);g.computeVertexNormals();const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,side:THREE.DoubleSide});m.userData.k='dag';
   m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vO;varying float vS;').replace('#include <begin_vertex>','#include <begin_vertex>\nvO=position;vS=abs(normal.y);');
     s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 vO;varying float vS;float dh(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
      float dn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(dh(i),dh(i+vec2(1.,0.)),f.x),mix(dh(i+vec2(0.,1.)),dh(i+vec2(1.,1.)),f.x),f.y);}`).replace('#include <color_fragment>',`#include <color_fragment>
      {float a=dn(vO.xz/70.),b=dn(vO.xz/21.+vO.y*.05),c=dn(vO.xz/7.5);float rock=smoothstep(.93,.72,vS+(a-.5)*.22)*.8+smoothstep(190.,420.,vO.y+(a-.5)*160.)*.7;rock=clamp(rock,0.,1.);
       float st=dn(vec2(vO.y/9.+a*3.,b*2.));vec3 rk=mix(vec3(.13,.105,.09),vec3(.40,.33,.275),st*.55+b*.45)*(.75+c*.5);
       vec3 fo=mix(vec3(.020,.045,.018),vec3(.085,.125,.045),smoothstep(.25,.8,b*.6+c*.4))*(.7+a*.6);diffuseColor.rgb=mix(fo,rk,rock);}`);};
   G.add(new THREE.Mesh(g,m));}
  /* ---------- deniz ---------- */
  {const hd=new Uint8Array(HG.length);for(let i=0;i<HG.length;i++)hd[i]=clamp((HG[i]+9)/12,0,1)*255;const ht=new THREE.DataTexture(hd,NG+1,NG+1,THREE.RedFormat);ht.minFilter=ht.magFilter=THREE.LinearFilter;ht.unpackAlignment=1;ht.needsUpdate=true;
   const wn=normalFrom(256,(x,y)=>fbm(x/32,y/32,5,8)*7,1.6);
   const m=new THREE.ShaderMaterial({uniforms:{uW:HAVA.uW,t:uT,nT:{value:wn},hT:{value:ht},sky:{value:cubeRT.texture},fc:{value:scene.fog.color}},
     vertexShader:`varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
     fragmentShader:SKY_GLSL+`varying vec3 w;uniform float t,uW;uniform sampler2D nT;uniform samplerCube sky;uniform sampler2D hT;uniform vec3 fc;
      void main(){vec3 v=w-cameraPosition;float D=length(v);v/=D;vec2 p=w.xz;
       vec3 a=texture2D(nT,p/23.+t*vec2(.018,.011)).xyz+texture2D(nT,p.yx/61.-t*vec2(.009,.013)).xyz+texture2D(nT,p/7.3+t*vec2(-.03,.04)).xyz*.6-1.3;
       float k=mix(.55,.13,smoothstep(60.,1600.,D));vec3 N=normalize(vec3(a.x*k,1.,a.y*k));
       float f=.03+.97*pow(1.-max(dot(-v,N),0.),5.);vec3 r=reflect(v,N);r.y=abs(r.y)+.01;
       vec3 c=mix(vec3(.012,.085,.11),vec3(.02,.16,.17),clamp(a.x+.5,0.,1.))*(1.-.35*uW);vec2 hu=(p-vec2(10.,-40.))/1960.+.5;float hh=(hu.x>.003&&hu.x<.997&&hu.y>.003&&hu.y<.997)?texture2D(hT,hu).r*12.-9.:-9.;float sh=smoothstep(-8.5,-.3,hh);c=mix(c,vec3(.05,.42,.38),sh*sh*.85);
       c=mix(c,textureLod(sky,r,2.5).rgb,clamp(f,0.,.88)*(1.-.35*sh));
       float fo=smoothstep(-2.6,-.1,hh+a.x*1.2);float wv=sin(hh*4.2+t*1.1+a.y*5.);fo*=smoothstep(.25,.95,wv*.6+a.x*.9+fo*.75);c=mix(c,vec3(1.05,.92,.80),clamp(fo,0.,1.)*.85);
       float cap=smoothstep(.62,.80,a.x+a.y*.4)*smoothstep(900.,150.,D);c=mix(c,vec3(.95,.86,.78),cap*.5);
       vec3 h=normalize(SUN-v);c+=(1.-uW)*vec3(1.,.62,.30)*(pow(max(dot(N,h),0.),900.)*46.+pow(max(dot(N,h),0.),120.)*1.0);
       float s=max(dot(v,SUN),0.);c=mix(c,mix(fc,vec3(1.05,.66,.40),pow(s,3.)*.85*(1.-uW)),1.-exp(-D*mix(.00030,.0019,uW)));gl_FragColor=vec4(c,1.);}`});
   sea=new THREE.Mesh(new THREE.CircleGeometry(6500,64).rotateX(-Math.PI/2),m);G.add(sea);}

  /* ---------- statik yapı toplayıcı ---------- */
  const ST=[],EM=[];const add=(g,c,M)=>{g=paint(g,c);if(M)g.applyMatrix4(M);ST.push(g);};const glow=(g,c,k,M)=>{g=paint(g,'#fff');const q=C3(c).multiplyScalar(k),a=g.attributes.color;for(let i=0;i<a.count;i++)a.setXYZ(i,q.r,q.g,q.b);if(M)g.applyMatrix4(M);EM.push(g);};
  const frame=(i,d,h=0,side=1)=>{ // yerel +X pist boyunca, +Z piste bakar
    const p=pos(i,d,h);i=((i%n)+n)%n;const m=new THREE.Matrix4();const f=new THREE.Vector3(TX[i],0,TZ[i]),l=new THREE.Vector3(TZ[i],0,-TX[i]);
    if(side>0)m.makeBasis(f.clone(),new THREE.Vector3(0,1,0),l.clone().negate());else m.makeBasis(f.clone().negate(),new THREE.Vector3(0,1,0),l);m.setPosition(...p);return m;};
  const signs=[];
  const sign=(w,h,draw,M,k=1)=>{const[c,g]=canvas(1024,Math.max(32,Math.round(1024*h/w)));draw(g,c.width,c.height);const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:ctex(c,false),roughness:.6,emissive:'#fff',emissiveMap:null,emissiveIntensity:0}));if(k>1){m.material.emissiveMap=m.material.map;m.material.emissiveIntensity=k-1;}m.applyMatrix4(M);G.add(m);signs.push(m);return m;};
  const text=(g,s,x,y,h,c,mw,it=true)=>{g.font=`${it?'italic ':''}900 ${h}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillStyle=c;g.fillText(s,x,y,mw);};
  /* bariyer + reklam panoları */
  {const[c,g]=canvas(4096,128);SPONS.forEach(([s,b,f],i)=>{g.fillStyle=b;g.fillRect(i*512,0,512,128);g.fillStyle=f;g.globalAlpha=.9;g.beginPath();g.moveTo(i*512,128);g.lineTo(i*512+34,0);g.lineTo(i*512+52,0);g.lineTo(i*512+18,128);g.fill();g.globalAlpha=1;text(g,s,i*512+272,68,92,f,420);g.fillStyle='rgba(0,0,0,.35)';g.fillRect(i*512+509,0,3,128);});
   const bt=ctex(c);const m=new THREE.MeshStandardMaterial({map:bt,roughness:.5});m.userData.k='led';m.onBeforeCompile=s=>{s.uniforms.uT=uT;s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uT;float led;').replace('#include <map_fragment>',`float sq=abs(vMapUv.x)*56.;led=1.-step(236.,sq)*step(sq,${(T.L-330).toFixed(1)});vec2 lu=vMapUv;
       if(led>.5){float r=uT*.055;lu.x+=floor(r)*.125*3.+smoothstep(.78,1.,fract(r))*.375;}vec4 tc=textureGrad(map,lu,dFdx(vMapUv),dFdy(vMapUv));diffuseColor.rgb*=tc.rgb;
       if(led>.5){vec2 g=vMapUv*vec2(56.*22.,26.);float w=fwidth(g.y)+fwidth(g.x);vec2 k=abs(fract(g)-.5);float dt=mix(1.,smoothstep(.52,.30,max(k.x,k.y))*1.35,smoothstep(1.,.25,w));diffuseColor.rgb*=dt;}`)
      .replace('#include <emissivemap_fragment>','if(led>.5){totalEmissiveRadiance+=diffuseColor.rgb*1.05;diffuseColor.rgb*=.25;}');};
   const cm=new THREE.MeshStandardMaterial({map:conc,roughness:.9});
   for(const s of[1,-1]){const W=s>0?WL:WR;
     const a=strip([{d:i=>s*W[i],h:()=>.04},{d:i=>s*(W[i]),h:()=>1.02}],{flip:s<0,uv:(q)=>s*q/56*1,uv2:(q,j)=>j});
     const b=strip([{d:i=>s*(W[i]-.02),h:()=>-.1},{d:i=>s*(W[i]-.02),h:()=>.10},{d:i=>s*W[i],h:()=>.10}],{flip:s<0,uv:q=>q/3,uv2:(q,j)=>j*.1});
     const t=strip([{d:i=>s*W[i],h:()=>1.02},{d:i=>s*(W[i]-.03),h:()=>1.09},{d:i=>s*(W[i]+.3),h:()=>1.09},{d:i=>s*(W[i]+.3),h:()=>-.4}],{flip:s<0,uv:q=>q/3,uv2:(q,j)=>j*.2});
     for(const[g,mt]of[[a,m],[b,cm],[t,cm]]){const o=new THREE.Mesh(g,mt);o.castShadow=mt===cm;o.receiveShadow=true;mt.side=THREE.DoubleSide;G.add(o);}}}
  /* lastik bariyer */
  {const L=[];for(const s of[1,-1]){const W=s>0?WL:WR,GR=s>0?T.GL:T.GR;let acc=0;for(let i=0;i<n;i++){if(GR[i]<.6||W[i]<HW+8)continue;for(let q=0;q<3;q++)L.push([i+q/3,s*(W[i]-.42),Math.floor(i/4)%2]);}}
   const pr=[[.20,0]];for(let k=0;k<4;k++)pr.push([.27,.02+k*.285],[.325,.15+k*.285],[.27,.27+k*.285]);pr.push([.17,1.14]);const g=new THREE.LatheGeometry(pr.map(p=>new THREE.Vector2(...p)),7);
   const tm=new THREE.MeshStandardMaterial({roughness:.8}),M=new THREE.Matrix4(),mp=new Map();for(const l of L){const k=Math.floor(l[0]/36)+(l[1]>0?'l':'r');(mp.get(k)||mp.set(k,[]).get(k)).push(l);}
   for(const A of mp.values()){const im=new THREE.InstancedMesh(g,tm,A.length);A.forEach(([i,d,c],k)=>{const a=Math.floor(i),f=i-a,p=pos(a,d),q=pos(a+1,d);M.makeTranslation(lerp(p[0],q[0],f),lerp(p[1],q[1],f),lerp(p[2],q[2],f));im.setMatrixAt(k,M);im.setColorAt(k,C3(c?'#c22a1c':'#d9d5cb'));});im.receiveShadow=true;im.computeBoundingSphere();G.add(im);}}
  /* tel örgü */
  {const[c,g]=canvas(128,128);g.strokeStyle='rgba(205,210,216,.95)';g.lineWidth=3;for(let i=-1;i<5;i++){g.beginPath();g.moveTo(i*32,0);g.lineTo(i*32+128,128);g.stroke();g.beginPath();g.moveTo(i*32+128,0);g.lineTo(i*32,128);g.stroke();}
   const ft=ctex(c),fm=new THREE.MeshStandardMaterial({map:ft,transparent:true,side:THREE.DoubleSide,roughness:.5,metalness:.4,depthWrite:false,opacity:.75});const posts=[];
   for(const s of[1,-1]){const W=s>0?WL:WR,GR=s>0?T.GL:T.GR,A=new Uint8Array(n);for(let i=0;i<n;i++){const sst=i*ds;A[i]=(GR[i]>.4||(s<0&&(sst<230||sst>T.L-330)))?1:0;}
     for(const[a,b]of runs(A)){const m=new THREE.Mesh(strip([{d:i=>s*(W[i]+.15),h:()=>1.05},{d:i=>s*(W[i]+.15),h:()=>3.5},{d:i=>s*(W[i]-.35),h:()=>4.1}],{i0:a,i1:b,uv:q=>q*1.6,uv2:(q,j)=>[0,4,5.2][j]}),fm);m.renderOrder=3;G.add(m);for(let i=a;i<b;i+=2)posts.push([i,s]);}}
   const pg=mergeGeometries([cy(.045,.055,2.6,0,2.25,0,6),bx(.05,.05,.8,0,3.8,.22).rotateX(0)]),im=new THREE.InstancedMesh(pg,new THREE.MeshStandardMaterial({color:'#7d838c',metalness:.6,roughness:.45}),posts.length);posts.forEach(([i,s],k)=>{const j=i%n;im.setMatrixAt(k,frame(i,s*((s>0?WL:WR)[j]+.18),0,s));});im.castShadow=true;im.frustumCulled=false;G.add(im);}

  /* ---------- tribün ve seyirci ---------- */
  const seats=[];
  const stand=(i,side,off,len,rows,roof)=>{const M=frame(i,side*off,0,side),h0=1.7,rise=.52,dep=.82,H=h0+rows*rise,Dp=rows*dep;
    for(let r=0;r<rows;r++){add(bx(len,rise,dep*(rows-r),0,h0+r*rise-rise/2,-(r*dep)-dep*(rows-r)/2),r%2?'#a9a59b':'#b8b3a7',M);}
    add(bx(len,h0,Dp,0,h0/2-.4,-Dp/2),'#7b7f83',M);for(const e of[-1,1]){const S=SPONS[Math.floor(R()*8)];sign(Dp-1.5,H*.52,(g,w,h)=>{g.fillStyle=S[1];g.fillRect(0,0,w,h);g.fillStyle=S[2];g.globalAlpha=.14;g.beginPath();g.arc(w*.85,h*.15,h*.7,0,7);g.fill();g.globalAlpha=1;text(g,S[0],w/2,h*.54,h*.34,S[2],w*.86);},M.clone().multiply(new THREE.Matrix4().makeTranslation(e*(len/2+.26),H*.52,-Dp/2)).multiply(new THREE.Matrix4().makeRotationY(e*Math.PI/2)));}add(bx(len+.2,1.0,.12,0,h0+.2,.1),side>0?'#0a3a4a':'#c23a1e',M);
    for(const e of[-1,1])add(bx(.25,H+1,Dp+.4,e*(len/2+.1),(H+1)/2-.4,-Dp/2),'#8d8f8e',M);add(bx(len,H+(roof?4.4:1.2),.25,0,(H+(roof?4.4:1.2))/2,-Dp-.1),'#7f858b',M);
    if(roof){const g=bx(len+2,.28,Dp+3.4,0,0,0).rotateX(-.09).translate(0,H+4.1,-Dp/2+1);add(g,'#eceae4',M);add(bx(len+2,.55,.2,0,H+4.42,1.65+1),'#e8431f',M);
      for(let x=-len/2+4;x<=len/2;x+=(len-8)/Math.max(1,Math.round((len-8)/12))){add(cy(.12,.12,H+4,x,(H+4)/2,-Dp+.5),'#dcdad2',M);add(cy(.07,.07,Math.hypot(Dp,4),0,0,0,6).rotateX(1.05).translate(x,H+2.4,-Dp/2),'#dcdad2',M);glow(bx(3,.06,.3,x,H+3.75,-Dp/2),'#ffe2b0',2.2,M);}}
    const nx=Math.floor(len/.58);for(let r=0;r<rows;r++)for(let q=0;q<nx;q++){if(R()<.14)continue;if(Math.abs((q/nx*len)%14-7)<.6)continue;const p=new THREE.Vector3(-len/2+.5+q*.58+R()*.14,h0+r*rise,-(r*dep)-.42+R()*.1).applyMatrix4(M);seats.push([p,M]);}
  };
  const I=s=>Math.round((((s%T.L)+T.L)%T.L)/ds);
  for(const s of[-215,-139,-63,13,89,165])stand(I(s),-1,WR[I(s)]+5.2,70,14,true);
  const at=(x,z)=>{let b=1e9,k=0;for(let i=0;i<n;i++){const d=(X[i]-x)**2+(Z[i]-z)**2;if(d<b){b=d;k=i;}}return k;};out.at=at;
  {const a=at(138,-14);for(const q of[-9,9])stand(a+q,1,WL[a]+4.5,20,11,false);}
  {const a=at(428,262);stand(a-16,-1,WR[a]+5,26,12,true);stand(a-2,-1,WR[a]+7,24,12,true);}
  {const a=at(-222,-70);stand(a-2,1,WL[a]+6,30,10,false);}
  {const a=at(-510,190);stand(a,-1,WR[a]+7,38,12,true);}
  {const[c,g]=canvas(512,128);const cl=['#e8431f','#fff3e2','#0d8f86','#2457ff','#f2a900','#16181d','#d7d7dc','#ff7ac2'],sk=['#e0ac86','#b97a56','#8a5636','#f0c6a4'];for(let i=0;i<8;i++){const x=i*64+32;g.fillStyle=cl[i];g.beginPath();g.roundRect(x-17,56,34,72,12);g.fill();
     g.strokeStyle=i%3?cl[i]:sk[i%4];g.lineWidth=10;g.lineCap='round';if(i%3===0){g.beginPath();g.moveTo(x-14,66);g.lineTo(x-24,26);g.moveTo(x+14,66);g.lineTo(x+24,22);g.stroke();}else{g.beginPath();g.moveTo(x-15,68);g.lineTo(x-20,100);g.moveTo(x+15,68);g.lineTo(x+20,100);g.stroke();}
     g.fillStyle=sk[i%4];g.beginPath();g.arc(x,38,13,0,7);g.fill();g.fillStyle=i%2?'#2a1c14':cl[(i+3)%8];g.beginPath();g.arc(x,34,13.5,Math.PI,0);g.fill();}
   const ct=ctex(c,false);const g0=new THREE.PlaneGeometry(.62,1.24).translate(0,.55,0);const im=new THREE.InstancedMesh(g0,null,seats.length),av=new Float32Array(seats.length*2),q=new THREE.Quaternion(),s1=new THREE.Vector3(),pp=new THREE.Vector3(),M=new THREE.Matrix4();
   seats.forEach(([p,m],k)=>{m.decompose(pp,q,s1);const s=.88+R()*.22;M.compose(p,q,s1.set(s,s,s));im.setMatrixAt(k,M);av[k*2]=Math.floor(R()*8);av[k*2+1]=R();const v=.65+R()*.45;im.setColorAt(k,new THREE.Color(v,v,v));});g0.setAttribute('aV',new THREE.InstancedBufferAttribute(av,2));
   const m=new THREE.MeshStandardMaterial({map:ct,alphaTest:.5,roughness:1,side:THREE.DoubleSide});m.onBeforeCompile=s=>{s.uniforms.uT=uT;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aV;uniform float uT;varying float vF;varying vec2 vP;').replace('#include <uv_vertex>','#include <uv_vertex>\nvMapUv=vec2((uv.x+aV.x)/8.,uv.y);vP=uv;vF=step(.9993,fract(sin(floor(uT*8.+aV.y*8.)*.137+aV.y*917.)*43758.5));').replace('#include <begin_vertex>','vec3 transformed=position;transformed.y+=pow(max(0.,sin(uT*(3.+aV.y*3.)+aV.y*40.)),3.)*.16*step(.45,aV.y);transformed.x+=sin(uT*2.+aV.y*60.)*.03;');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vF;varying vec2 vP;').replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=vF*vec3(26.,28.,32.)*smoothstep(.16,.02,length((vP-vec2(.5,.66))*vec2(1.,2.)));');};
   im.material=m;im.frustumCulled=false;im.receiveShadow=true;G.add(im);out.crowd=seats.length;}

  /* ---------- pit binası ---------- */
  {const i=I(-20),M=frame(i,0,0,1),W0=WL[i];const f=(g,c)=>add(g,c,M);const L=280;
   f(bx(L+50,.12,18,0,-.03,-(W0+9.5)),'#56585c');for(let k=0;k<2;k++)f(bx(L+50,.02,.16,0,.045,-(W0+4+k*4)),k?'#d8c23a':'#dedbd0');
   // pit duvarı istasyonları
   for(let k=0;k<6;k++){const x=-100+k*40;f(bx(6,.12,2.2,x,3.0,-(W0+1.6)),'#e9e7e0');for(const e of[-2.7,2.7])f(bx(.12,3,.12,x+e,1.5,-(W0+2.4)),'#3b4048');f(bx(5.4,1,.8,x,1.0,-(W0+1.5)),['#e8431f','#0d8f86','#15161c','#eef2f6','#5b21c9','#f2a900'][k]);for(let q=0;q<4;q++)glow(bx(1.0,.6,.05,x-1.95+q*1.3,1.95,-(W0+1.5)),['#3fd0ff','#7dffa1','#ffd36b','#ff8f6b'][q],1.4,M);}
   const z0=-(W0+15);
   f(bx(L,4.6,15,0,2.3,z0-7.5-.6),'#2b3038');f(bx(L+3,.5,18,0,4.85,z0-7.2),'#efede7');f(bx(L,3.6,13,0,6.9,z0-8.4),'#1c2a36');f(bx(L+3,.45,17,0,8.95,z0-7.6),'#efede7');f(bx(L*.7,3.2,10,0,10.7,z0-9.4),'#1c2a36');f(bx(L*.7+4,.5,15,0,12.6,z0-8.2),'#f4f2ec');
   for(let x=-L/2+3.5;x<L/2;x+=7){const k=Math.floor((x+L/2)/7);f(bx(.6,4.6,.8,x+3.5,2.3,z0-.3),'#dedbd2');f(bx(5.9,.75,.25,x,3.95,z0-.55),['#e8431f','#0d8f86','#15161c','#dfe5ec','#5b21c9','#f2a900'][Math.floor(k/6.7)%6]);
     f(bx(1.8,.8,2.2,x-1.4,.4,z0-.2),['#c0281a','#222','#ddd'][k%3]);f(bx(.12,3.6,.14,x+3.5,6.9,z0-1.8),'#c9c6bd');
     f(bx(6.6,.05,.05,x,6.1+.0,z0+.9),'#e8e8e8');f(bx(.04,1,.04,x,5.6,z0+.9),'#e8e8e8');}
   // garaj içleri ve cam cephe
   {const tc=['#e8431f','#0d8f86','#8fae22','#2457ff','#7a3fe0','#f2a900'],nm=['TULPARIS','SOLENZA','OBSIDRA','NORVIKA','MERIDYAN','VANTORA'],q=rng(12),BW=512,BH=300,[c,g]=canvas(BW*6,BH);
    const man=(x,y,h,col)=>{g.fillStyle=col;g.beginPath();g.roundRect(x-h*.13,y-h*.80,h*.26,h*.44,h*.06);g.fill();g.fillStyle='#14151a';g.fillRect(x-h*.11,y-h*.38,h*.09,h*.38);g.fillRect(x+h*.02,y-h*.38,h*.09,h*.38);g.fillStyle=col;g.beginPath();g.arc(x,y-h*.90,h*.085,0,7);g.fill();g.strokeStyle=col;g.lineWidth=h*.07;g.lineCap='round';g.beginPath();g.moveTo(x-h*.12,y-h*.74);g.lineTo(x-h*.19,y-h*.5);g.moveTo(x+h*.12,y-h*.74);g.lineTo(x+h*(q()<.4?.3:.18),y-h*(q()<.4?.66:.48));g.stroke();};
    for(let k=0;k<6;k++){const X=k*BW;g.save();g.beginPath();g.rect(X,0,BW,BH);g.clip();const bw=[X+110,X+402,58,214];
      const poly=(cl,p)=>{g.fillStyle=cl;g.beginPath();p.forEach((a,i)=>g[i?'lineTo':'moveTo'](a[0],a[1]));g.closePath();g.fill();};
      poly('#d9d6cf',[[bw[0],bw[2]],[bw[1],bw[2]],[bw[1],bw[3]],[bw[0],bw[3]]]);poly(tc[k],[[bw[0],bw[2]+16],[bw[1],bw[2]+16],[bw[1],bw[2]+74],[bw[0],bw[2]+74]]);text(g,nm[k],X+256,bw[2]+46,48,'#fff',270);
      poly('#a9a7a2',[[X,0],[bw[0],bw[2]],[bw[0],bw[3]],[X,BH]]);poly('#96948f',[[X+BW,0],[bw[1],bw[2]],[bw[1],bw[3]],[X+BW,BH]]);poly('#2d2f35',[[X,0],[X+BW,0],[bw[1],bw[2]],[bw[0],bw[2]]]);poly('#74767b',[[X,BH],[X+BW,BH],[bw[1],bw[3]],[bw[0],bw[3]]]);
      poly('rgba(255,255,255,.16)',[[X+170,BH],[X+342,BH],[X+310,bw[3]],[X+202,bw[3]]]);
      for(const e of[[60,200,130,214],[312,452,298,382]])poly('#fffaf0',[[X+e[0],10],[X+e[1],10],[X+e[3],48],[X+e[2],48]]);
      poly(tc[k],[[X,BH*.52],[bw[0],bw[2]+80],[bw[0],bw[2]+94],[X,BH*.60]]);poly(tc[k],[[X+BW,BH*.52],[bw[1],bw[2]+80],[bw[1],bw[2]+94],[X+BW,BH*.60]]);
      g.fillStyle='#23262d';g.fillRect(bw[0]+6,bw[3]-60,76,60);g.fillRect(bw[1]-82,bw[3]-60,76,60);for(let i=0;i<4;i++){g.fillStyle=['#4fd2ff','#8dffb0','#ffd36b','#ff8f6b'][i];g.fillRect(bw[0]+12+(i%2)*34,bw[3]-54+Math.floor(i/2)*22,28,16);g.fillStyle='#5d626d';g.fillRect(bw[1]-78,bw[3]-54+i*13,68,3);}
      for(let i=0;i<5;i++){g.fillStyle='#0d0d0f';g.beginPath();g.ellipse(X+34+i*3,BH-26-i*30,26-i*2,15,0,0,7);g.fill();g.strokeStyle='#ffd21a';g.lineWidth=2.5;g.stroke();}
      man(X+150+q()*30,BH-34,104,tc[k]);man(X+340+q()*40,BH-28,112,tc[k]);man(X+232+q()*50,BH-62,84,tc[k]);if(q()<.7)man(X+430,BH-12,128,'#2a2c33');
      const v=g.createLinearGradient(0,0,0,BH);v.addColorStop(0,'rgba(0,0,0,.05)');v.addColorStop(1,'rgba(10,8,14,.38)');g.fillStyle=v;g.fillRect(X,0,BW,BH);g.restore();}
    const gs=[];for(let x=-L/2+3.5;x<L/2;x+=7){const k=Math.floor((x+L/2)/7),t=Math.floor(k/6.7)%6,p=new THREE.PlaneGeometry(5.9,3.5).translate(x,1.8,z0-.57),U=p.attributes.uv;for(let i=0;i<4;i++)U.setX(i,(t+U.getX(i)*.998+.001)/6);gs.push(p);}
    const gm=new THREE.Mesh(mergeGeometries(gs),new THREE.MeshStandardMaterial({color:'#222',roughness:.8,emissive:'#fff',emissiveMap:ctex(c,false),emissiveIntensity:1.0}));gm.applyMatrix4(M);G.add(gm);
    const W2=2048,[c2,h]=canvas(W2,256);for(let k=0;k<8;k++){const X=k*256,li=[1,.75,.35,1,.6,.15,.9,.5][k];const gr=h.createLinearGradient(0,0,0,256);gr.addColorStop(0,`rgb(${120*li+6},${86*li+6},${48*li+8})`);gr.addColorStop(.6,`rgb(${70*li+4},${46*li+5},${26*li+8})`);gr.addColorStop(1,`rgb(${28*li+3},${20*li+4},${16*li+6})`);h.fillStyle=gr;h.fillRect(X,0,256,256);
      h.fillStyle=`rgba(255,226,170,${li})`;for(let i=0;i<4;i++){h.beginPath();h.ellipse(X+36+i*62,22+(i%2)*9,15,3.5,0,0,7);h.fill();}h.fillStyle=`rgba(255,190,120,${li*.35})`;h.fillRect(X+20,60,70,84);h.fillStyle=`rgba(20,30,40,${.5})`;h.fillRect(X+120,56,96,52);h.fillStyle=`rgba(90,190,220,${li*.7})`;h.fillRect(X+126,61,84,42);
      for(let i=0;i<5;i++){const x=X+18+q()*220,H=88+q()*26;h.fillStyle=`rgba(12,9,14,${.75+q()*.25})`;h.beginPath();h.arc(x,256-H,9,0,7);h.fill();h.beginPath();h.roundRect(x-15,256-H+11,30,H,9);h.fill();}
      h.fillStyle='#0a0c10';h.fillRect(X,0,5,256);h.fillRect(X+127,0,3,256);h.fillRect(X,176,256,3);}
    const gt=ctex(c2),gl=(w,hh,y,z)=>{const p=new THREE.PlaneGeometry(w,hh).translate(0,y,z),U=p.attributes.uv;for(let i=0;i<4;i++)U.setX(i,U.getX(i)*w/56);return p;};
    const fm=new THREE.Mesh(mergeGeometries([gl(L,3.2,6.75,z0-1.86),gl(L*.7,3.1,10.75,z0-4.36)]),new THREE.MeshStandardMaterial({color:'#5a6a78',roughness:.10,metalness:.9,envMapIntensity:.8,emissive:'#fff',emissiveMap:gt,emissiveIntensity:1.5}));fm.applyMatrix4(M);G.add(fm);
    // tribün altı ve pit yolu ekibi
    const cr=[];for(let k=0;k<60;k++){const x=-L/2+R()*L,z=z0+.8+R()*2.4;cr.push([x,z]);}for(const[x,z]of cr){const k=Math.floor((x+L/2)/7/6.7)%6;f(bx(.42,.62,.26,x,1.15,z),tc[k]);f(bx(.16,.85,.2,x-.11,.43,z),'#1a1c22');f(bx(.16,.85,.2,x+.11,.43,z),'#1a1c22');f(new THREE.SphereGeometry(.14,8,6).translate(x,1.62,z),R()<.5?tc[k]:'#c99470');f(bx(.12,.6,.14,x-.28,1.12,z+.06).rotateX(0),tc[k]);f(bx(.12,.6,.14,x+.28,1.12,z+.06),tc[k]);}}
   // kule
   f(bx(13,24,13,L/2+10,12,z0-9),'#e9e6dd');f(bx(15,5,15,L/2+10,24,z0-9),'#17222d');glow(bx(15.1,1.1,15.1,L/2+10,24.2,z0-9),'#ffc27a',.9,M);f(bx(17,.6,17,L/2+10,26.8,z0-9),'#f4f2ec');f(cy(.12,.2,10,L/2+10,32,z0-9),'#ddd');
   sign(11,11,(g,w,h)=>{g.fillStyle='#e8431f';g.fillRect(0,0,w,h);text(g,'MERCAN',w/2,h*.36,230,'#fff3e2',w*.85);text(g,'KOYU',w/2,h*.62,260,'#fff3e2',w*.8);g.fillStyle='#f2a900';g.fillRect(w*.12,h*.80,w*.76,24);},M.clone().multiply(new THREE.Matrix4().makeTranslation(L/2+10,14.5,z0-2.44)),1.25);
   sign(90,2.6,(g,w,h)=>{g.fillStyle='#0a2a38';g.fillRect(0,0,w,h);text(g,'MERCAN KOYU ULUSLARARASI PİSTİ',w/2,h*.55,h*.8,'#fff3e2',w*.9);},M.clone().multiply(new THREE.Matrix4().makeTranslation(0,14.2,z0-.8)),1.3);}
  /* ---------- start kapısı ---------- */
  const lamps=[];
  const gantry=(i,txt,bg,fg,start)=>{const M=frame(i,0,0,1).multiply(new THREE.Matrix4().makeRotationY(-Math.PI/2));// +Z gelen sürücüye bakar
    const a=WL[i%n]+.9,b=WR[i%n]+.9,w=a+b,c=(b-a)/2;const mir=-1;
    for(const x of[-a,b])for(const z of[-.8,.8])add(cy(.13,.13,8.4,x,4.2,z),'#c9ccd1',M);for(const x of[-a,b])for(let y=1;y<8;y+=1.2)add(bx(.08,.08,1.6,x,y,0),'#c9ccd1',M);
    add(bx(w+.6,2.1,1.7,c,8.2,0),bg,M);add(bx(w+.6,.12,2.0,c,9.3,0),'#e6e4dd',M);add(bx(w+.6,.12,2.0,c,7.1,0),'#e6e4dd',M);
    for(const r of[0,Math.PI])sign(w,1.9,(g,W,H)=>{g.fillStyle=bg;g.fillRect(0,0,W,H);for(let k=0;k<4;k++){g.fillStyle=k%2?fg:'#f2a900';for(const e of[0,1]){const x=e?W-k*26-40:k*26+10;g.beginPath();g.moveTo(x,H);g.lineTo(x+18,0);g.lineTo(x+32,0);g.lineTo(x+14,H);g.fill();}}text(g,txt,W/2,H*.55,H*.78,fg,W*.74);},M.clone().multiply(new THREE.Matrix4().makeTranslation(c,8.2,0)).multiply(new THREE.Matrix4().makeRotationY(r)).multiply(new THREE.Matrix4().makeTranslation(0,0,.87)),1.35);
    if(start){add(bx(8.6,1.5,.3,0,6.1,.5),'#0b0c0f',M);for(let k=0;k<5;k++){const mt=new THREE.MeshBasicMaterial({color:'#1a0303'});for(const y of[5.75,6.42]){const o=new THREE.Mesh(new THREE.CylinderGeometry(.25,.25,.1,20).rotateX(Math.PI/2).translate(-3.2+k*1.6,y,.68),mt);o.applyMatrix4(M);G.add(o);}lamps.push(mt);}}
  };
  const gan=(s,...a)=>gantry(I(s),...a);gan(3,'MERCAN KOYU GP','#0a2a38','#fff3e2',true);gan(1905,'VOLTERA9','#15161c','#c9f23c');gan(2690,'KIVILCIM','#e8431f','#fff3e2');gan(1290,'orbita','#1b1230','#ff7a4d');
  out.setLights=(k,green)=>lamps.forEach((m,i)=>m.color.setRGB(...(i<k?[9,.18,.08]:[.06,.008,.006])));out.setLights(0);
  /* yol boyası: start çizgisi ve gridler */
  {const dec=(i,d,w,l,draw)=>{const[c,g]=canvas(256,Math.max(16,Math.round(256*l/w)));draw(g,c.width,c.height);const m=new THREE.Mesh(new THREE.PlaneGeometry(w,l).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({map:ctex(c,false),transparent:true,roughness:.7,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,depthWrite:false}));m.applyMatrix4(frame(i,d,.012,1).multiply(new THREE.Matrix4().makeRotationY(-Math.PI/2)));m.receiveShadow=true;m.renderOrder=1;G.add(m);};
   dec(0,0,HW*2-.5,1.4,(g,w,h)=>{const q=h/2;for(let y=0;y<2;y++)for(let x=0;x<w/q;x++){g.fillStyle=(x+y)%2?'#e8e5dc':'#101114';g.fillRect(x*q,y*q,q+1,q+1);}});
   out.grid=[];for(let k=0;k<12;k++){const s=-10-k*8,d=k%2?-2.9:2.9;out.grid.push({s,d});dec(I(s+1.2),d,2.8,4.2,(g,w,h)=>{g.strokeStyle='#e8e5dc';g.lineWidth=18;g.beginPath();g.moveTo(12,h*.42);g.lineTo(12,12);g.lineTo(w-12,12);g.lineTo(w-12,h*.42);g.stroke();});}}
  /* ---------- sahil galerisi (yarı açık tünel) ---------- */
  {let a=at(530,-62),b=at(566,-218);out.gal=[a*ds,b*ds];const h=6.4,cm=new THREE.MeshStandardMaterial({map:conc,roughness:.88,side:THREE.DoubleSide,color:'#d8d2c6'});
   const o=strip([{d:i=>WL[i]+.35,h:()=>-.5},{d:i=>WL[i]+.35,h:()=>h-1.2},{d:i=>WL[i]-.9,h:()=>h},{d:i=>-WR[i]-.9,h:()=>h},{d:i=>-WR[i]-.9,h:()=>h+1.3},{d:i=>-WR[i]-1.3,h:()=>h+1.3},{d:i=>-WR[i]-1.3,h:()=>h+.7},{d:i=>WL[i]+1.6,h:()=>h+.9},{d:i=>WL[i]+3,h:()=>-1}],{i0:a,i1:b,uv:q=>q/5,uv2:(q,j)=>[0,1.4,1.7,5,5.3,5.4,5.5,9,10][j]});
   const g=o.toNonIndexed();g.computeVertexNormals();const m=new THREE.Mesh(g,cm);m.castShadow=m.receiveShadow=true;G.add(m);
   for(let i=a;i<=b;i+=4){const M=frame(i,-WR[i]-.7,0,-1);add(bx(.8,h+.1,.7,0,h/2,0),'#b7b0a2',M);add(bx(1.5,.5,1.0,0,h-.2,0),'#b7b0a2',M);
     if(i<b){const L=frame(i+2,WL[i]-1.4,h-.75,1);glow(bx(2.6,.10,.22,0,0,0),'#ffb45e',5,L);const Q=frame(i+2,-1,h-.04,1);glow(bx(2.2,.06,.3,0,0,0),'#ffd9a0',3.2,Q);}}
   for(const i of[a,b]){const M=frame(i,0,0,1).multiply(new THREE.Matrix4().makeRotationY(i===a?-Math.PI/2:Math.PI/2));const l=i===a?WL[i]:WR[i],r=i===a?WR[i]:WL[i];add(bx(l+r+4,1.5,.8,(r-l)/2,h+.65,0),'#cfc8ba',M);if(i===a)sign(12,1.1,(g,w,h)=>{g.fillStyle='#0a2a38';g.fillRect(0,0,w,h);text(g,'SAHİL GALERİSİ',w/2,h*.56,h*.85,'#ffd9a0',w*.9);},M.clone().multiply(new THREE.Matrix4().makeTranslation(0,h+.7,.42)),1.8);}}
  /* fren tabelaları, reklam panoları, direkler */
  {const V=T.speedProfile(1,26);for(let i=0;i<n;i++){const p=V[(i-1+n)%n],q=V[i];if(!(V[(i+n-28)%n]-V[i]>16&&V[(i+8)%n]>=q-.4&&p>q+.0))continue;const s=K[i]>0?-1:1;[50,100,150].forEach(m=>{const j=(i-Math.round((m+18)/ds)+n)%n,W=s>0?WL:WR,M=frame(j,s*(W[j]-1.1),0,1).multiply(new THREE.Matrix4().makeRotationY(-Math.PI/2));add(bx(.06,1.2,.06,0,.6,0),'#444',M);add(bx(1.1,1.3,.08,0,1.75,0),'#fff',M);
       sign(1,1.2,(g,w,h)=>{g.fillStyle='#f6f4ee';g.fillRect(0,0,w,h);text(g,''+m,w/2,h*.40,430,'#111',w*.9,false);g.fillStyle='#e8431f';for(let b=0;b<m/50;b++)g.fillRect(w*.1,h*(.70+b*.09),w*.8,h*.055);},M.clone().multiply(new THREE.Matrix4().makeTranslation(0,1.75,.05)));});i+=20;}
   let k=0;for(let s=330;s<T.L-300;s+=128){const i=I(s);if(s>out.gal[0]-40&&s<out.gal[1]+40)continue;const sd=K[i]>0?-1:1,W=(sd>0?WL:WR)[i];const [t,b,f]=SPONS[k++%8];const M=frame(i,sd*(W+5.5),0,sd);for(const x of[-4,4])add(bx(.3,4,.3,x,2,0),'#50565f',M);add(bx(12.4,3.6,.4,0,4.8,0),'#2a2f36',M);
     sign(12,3.2,(g,w,h)=>{g.fillStyle=b;g.fillRect(0,0,w,h);g.fillStyle=f;g.globalAlpha=.16;g.beginPath();g.arc(w*.9,h*.1,h*1.1,0,7);g.fill();g.globalAlpha=1;text(g,t,w/2,h*.54,h*.62,f,w*.88);},M.clone().multiply(new THREE.Matrix4().makeTranslation(0,4.8,.23)),1.15);}
   for(let s=60;s<T.L;s+=147){if(s>out.gal[0]-30&&s<out.gal[1]+30)continue;const i=I(s),sd=K[i]>0?1:-1;const W=(sd>0?WL:WR)[i];const M=frame(i,sd*(W+(s<240||s>T.L-300?(sd<0?21:12):3)),0,sd);add(cy(.16,.3,19,0,9.5,0),'#8b9097',M);const g=bx(3.6,1.7,.3,0,0,0).rotateX(.45).translate(0,19.2,.3);add(g,'#3a3f47',M);for(let q=0;q<8;q++)glow(bx(.62,.55,.05,-1.25+(q%4)*.83,(q>3?.38:-.38),.18).rotateX(.45).translate(0,19.2,.3),'#fff0d0',5,M);}}
  /* ---------- bayraklar ---------- */
  {const L=[];for(let s=-250;s<220;s+=17){if(s>106&&s<152)continue;const i=I(s);L.push([i,WL[i]+1.8+ (s>-165&&s<125?13.2:0),(s>-165&&s<125)?9:0]);}const g=new THREE.PlaneGeometry(2.6,1.5,12,4).translate(1.3,6.6,0),im=new THREE.InstancedMesh(g,null,L.length),m=new THREE.MeshStandardMaterial({side:THREE.DoubleSide,roughness:.8});
   m.onBeforeCompile=s=>{s.uniforms.uT=uT;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float uT;').replace('#include <begin_vertex>','vec3 transformed=position;float ph=instanceMatrix[3].x*.7;transformed.z+=sin(position.x*2.6-uT*7.+ph)*.16*position.x;transformed.y+=sin(position.x*1.8-uT*5.+ph)*.06*position.x-.05*position.x*position.x*.5;');};im.material=m;
   L.forEach(([i,d,h],k)=>{const M=frame(i,d,h,1);im.setMatrixAt(k,M);im.setColorAt(k,C3(['#e8431f','#0d8f86','#f2a900','#2457ff','#5b21c9','#fff3e2'][k%6]));add(cy(.04,.06,7.6,0,3.8,0,6),'#d8d8d8',M);});im.frustumCulled=false;G.add(im);}

  /* ---------- bitki örtüsü ---------- */
  const leaf=(hue,seed,needle)=>{const[c,g]=canvas(256,256),r=rng(seed);for(let i=0;i<(needle?1500:420);i++){const a=r()*6.28,q=Math.sqrt(r())*104,x=128+Math.cos(a)*q,y=128+Math.sin(a)*q,l=(needle?16:11)+r()*14,b=r()*6.28;g.strokeStyle=`hsl(${hue+r()*26-13},${28+r()*24}%,${13+r()*r()*30}%)`;g.lineWidth=needle?2.1:8;g.lineCap='round';g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(b)*l,y+Math.sin(b)*l);g.stroke();}const t=ctex(c,false);t.anisotropy=4;return t;};
  const cards=(blobs,r)=>{const P=[],N=[],U=[],Ix=[],C=[],v=new THREE.Vector3(),a=new THREE.Vector3(),b=new THREE.Vector3();for(const[cx,cyy,cz,rx,ry,rz,cnt,sz]of blobs)for(let k=0;k<cnt;k++){const y=1-2*(k+.5)/cnt,q=Math.sqrt(1-y*y),t=k*2.39996+r()*.5;v.set(Math.cos(t)*q,y,Math.sin(t)*q);const px=cx+v.x*rx*.78,py=cyy+v.y*ry*.78,pz=cz+v.z*rz*.78;
      a.set(r()-.5,r()-.5,r()-.5).cross(v).normalize();b.crossVectors(v,a).normalize();b.addScaledVector(v,(r()-.5)*1.2).normalize();const o=P.length/3,s=sz*(.8+r()*.5);for(const[e,f]of[[-1,-1],[1,-1],[1,1],[-1,1]]){P.push(px+(a.x*e+b.x*f)*s*.5,py+(a.y*e+b.y*f)*s*.5,pz+(a.z*e+b.z*f)*s*.5);N.push(v.x,v.y*.8+.25,v.z);U.push(e*.5+.5,f*.5+.5);const ao=.50+.50*clamp(y*.6+.6,0,1);C.push(ao,ao,ao);}Ix.push(o,o+1,o+2,o,o+2,o+3);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(Ix);return g;};
  const leafMat=t=>{const m=new THREE.MeshStandardMaterial({map:t,alphaTest:.42,alphaToCoverage:true,side:THREE.DoubleSide,vertexColors:true,roughness:.9});
    m.onBeforeCompile=s=>{s.uniforms.uT=uT;s.uniforms.uW=HAVA.uW;s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uW;');s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float uT;').replace('#include <begin_vertex>','vec3 transformed=position;\n#ifdef USE_INSTANCING\nfloat ph=instanceMatrix[3].x*.3+instanceMatrix[3].z*.2;transformed.x+=sin(uT*1.3+ph+position.y*.4)*.012*position.y;\n#endif');
      s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
      // arkadan güneş geçirgenliği
      .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>\n{vec3 L=normalize((viewMatrix*vec4(${SUN.x},${SUN.y},${SUN.z},0.)).xyz);float b=pow(max(dot(normalize(-vViewPosition),L),0.),2.);reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.6,1.2,.45)*b*.9*(1.-uW);}`);};return m;};
  const trunkM=new THREE.MeshStandardMaterial({color:'#5a4030',roughness:.95});
  const near=[];const chunk=(list,geos,far,cs=190)=>{const mp=new Map();for(const t of list){const k=Math.floor(t[0]/cs)+','+Math.floor(t[2]/cs);(mp.get(k)||mp.set(k,[]).get(k)).push(t);}
    const M=new THREE.Matrix4(),q=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0),p=new THREE.Vector3(),s=new THREE.Vector3();for(const a of mp.values())for(const[g,m,sh]of geos){const im=new THREE.InstancedMesh(g,m,a.length);a.forEach((t,k)=>{q.setFromAxisAngle(up,t[4]);M.compose(p.set(t[0],t[1],t[2]),q,s.set(t[3],t[3]*(t[6]||1),t[3]));im.setMatrixAt(k,M);const v=t[5];im.setColorAt(k,new THREE.Color(v*1.05,v,v*.92));});im.castShadow=sh;im.receiveShadow=true;im.computeBoundingSphere();G.add(im);if(far)near.push([im,far]);}};
  {const pine=[],cyp=[],palm=[],bush=[];const ok=(x,z,m)=>{const d=dAt(x,z);if(d<m)return false;if(z<297&&z>240&&x>-190&&x<230)return false;if(z>300&&z<345&&x>-280&&x<250)return false;return true;};
   for(let k=0;k<9000;k++){const x=OX+(R()-.5)*1500,z=OZ+(R()-.5)*1300,h=hAt(x,z);if(h<5||!ok(x,z,33))continue;const c=fbm(x/120+50,z/120+9,3),D=dAt(x,z);if(R()>sstep(.42,.66,c)*(D<120?1:.55))continue;const t=[x,h-.3,z,.8+R()*.65,R()*6.28,.75+R()*.5];(vnoise(x/60,z/60+40)>.62?cyp:pine).push(t);if(pine.length>1150)break;}
   for(let k=0;k<340;k++){const i=Math.floor(R()*n),s=R()<.5?1:-1,W=(s>0?WL:WR)[i],q=i*ds;if(q<260||q>T.L-330||(q>out.gal[0]-20&&q<out.gal[1]+20))continue;const[x,,z]=pos(i,s*(W+9+R()*16));if(!ok(x,z,24))continue;const h=hAt(x,z);if(h<1.5)continue;(R()<.33?cyp:pine).push([x,h-.3,z,.7+R()*.5,R()*6.28,.8+R()*.4]);}
   for(let q=-540;q<640;q+=13){const z=372+vnoise(q*.05,3)*16,x=q+R()*6,h=hAt(x,z);if(h>1&&dAt(x,z)>32)palm.push([x,h-.2,z,.85+R()*.4,R()*6.28,1]);}for(let q=0;q<60;q++){const x=596+R()*36,z=-260+R()*560,h=hAt(x,z);if(h>1.4&&dAt(x,z)>26)palm.push([x,h-.2,z,.8+R()*.5,R()*6.28,1]);}
   for(let k=0;k<2600;k++){const i=Math.floor(R()*n),s=R()<.5?1:-1,W=(s>0?WL:WR)[i];const[x,,z]=pos(i,s*(W+7+R()*R()*60));if(!ok(x,z,22)||(i*ds>out.gal[0]-20&&i*ds<out.gal[1]+20))continue;const h=hAt(x,z);if(h<2)continue;bush.push([x,h-.15,z,.5+R()*1.1,R()*6.28,.7+R()*.6]);}
   const r=rng(77),tr=new THREE.CatmullRomCurve3([[0,-1,0],[.15,2,.1],[-.1,4.4,.2],[.1,7,0]].map(p=>new THREE.Vector3(...p)));
   const pg=cards([[0,7.7,0,3.0,1.15,3.0,30,2.7],[1.9,7.2,.8,1.7,.8,1.7,13,2.1],[-1.8,7.3,-.6,1.7,.8,1.7,13,2.1],[.3,7.1,-2,1.6,.7,1.6,11,2.0],[-.4,7.0,2.0,1.5,.7,1.5,11,2.0]],r);
   chunk(pine,[[pg,leafMat(leaf(88,5,true)),true],[new THREE.TubeGeometry(tr,8,.2,6),trunkM,true]]);
   chunk(cyp,[[cards([[0,5,0,1.0,4.6,1.0,52,1.7],[0,2.2,0,1.15,1.9,1.15,16,1.7]],r),leafMat(leaf(100,6,true)),true]]);
   chunk(bush,[[cards([[0,.5,0,1.0,.75,1.0,16,1.25]],r),leafMat(leaf(76,8,false)),false]]);
   // palmiye
   {const[c,g]=canvas(256,64);for(let i=0;i<70;i++){const x=6+i*3.5,l=28*Math.sin(Math.min(1,.15+i/70)*3.0)+4;g.strokeStyle=`hsl(${78+r()*20},38%,${20+r()*20}%)`;g.lineWidth=2.4;for(const s of[-1,1]){g.beginPath();g.moveTo(x,32);g.lineTo(x+13,32+s*l);g.stroke();}}g.strokeStyle='#7c7a3c';g.lineWidth=4;g.beginPath();g.moveTo(0,32);g.lineTo(250,32);g.stroke();
    const fr=[];for(let k=0;k<15;k++){const g=new THREE.PlaneGeometry(3.6,1.15,7,2).rotateX(-Math.PI/2).translate(1.8,0,0),P=g.attributes.position,e=.75-(k%3)*.5;for(let i=0;i<P.count;i++){const x=P.getX(i);P.setY(i,x*e-.17*x*x-Math.abs(P.getZ(i))*.45);}g.rotateY(k*2.4);g.translate(.35,7.4,0);const cn=new Float32Array(P.count*3).fill(1);g.setAttribute('color',new THREE.BufferAttribute(cn,3));g.computeVertexNormals();fr.push(g);}
    const tc=new THREE.CatmullRomCurve3([[0,-1,0],[.05,2.5,0],[.2,5,0],[.35,7.4,0]].map(p=>new THREE.Vector3(...p)));chunk(palm,[[mergeGeometries(fr),leafMat(ctex(c,false)),true],[new THREE.TubeGeometry(tc,8,.17,7),new THREE.MeshStandardMaterial({color:'#86705a',roughness:.95}),true]]);}
   out.trees=pine.length+cyp.length;
   // çim tutamları
   {const[c,g]=canvas(256,64);for(let i=0;i<150;i++){const x=6+r()*244,h=.35+r()*.65;const gr=g.createLinearGradient(0,64,0,64-60*h),hu=62+r()*26,sa=30+r()*18,l=26+r()*16;gr.addColorStop(0,`hsl(${hu+12},${sa}%,${l*.42}%)`);gr.addColorStop(1,`hsl(${hu-6},${sa}%,${l*1.25}%)`);g.strokeStyle=gr;g.lineWidth=1.2+r()*1.6;g.beginPath();g.moveTo(x,64);g.quadraticCurveTo(x+r()*6-3,40,x+(r()-.5)*30,64-60*h);g.stroke();}
    const p=new THREE.PlaneGeometry(1.15,.21).translate(0,.085,0),g2=mergeGeometries([p,p.clone().rotateY(1.57)]);const N=g2.attributes.normal;for(let i=0;i<N.count;i++)N.setXYZ(i,0,1,0);g2.setAttribute('color',new THREE.BufferAttribute(new Float32Array(N.count*3).fill(1),3));
    const L=[];for(let k=0;k<105000;k++){const i=Math.floor(R()*n),s=R()<.5?1:-1,W=(s>0?WL:WR)[i],GR=(s>0?T.GL:T.GR)[i];if(GR>.1&&W>HW+7)continue;const kb=(s>0?T.KL:T.KR)[i];const lo=HW+(kb?2.0:.75),d=lo+R()*(W-lo-.6),p=pos(i,s*d);const f=vnoise(p[0]*.061+9,p[2]*.061+9);L.push([p[0]+(R()-.5)*.5,p[1]-.03,p[2]+(R()-.5)*.5,.55+R()*.75,R()*6.28,.62+f*.5+R()*.18]);}
    const gm=leafMat(ctex(c,false));gm.alphaTest=.3;chunk(L,[[g2,gm,false]],105,64);}
   // uzak orman
   {const[c,g]=canvas(256,256);const q=rng(21);g.strokeStyle='#3a2a1e';g.lineWidth=9;g.beginPath();g.moveTo(128,256);g.quadraticCurveTo(120,190,130,110);g.stroke();for(let i=0;i<1500;i++){const a=q()*6.28,m=Math.sqrt(q()),b=Math.floor(q()*4),x=[128,82,176,128][b]+Math.cos(a)*m*[66,46,46,52][b],y=[92,112,108,66][b]+Math.sin(a)*m*[36,26,26,28][b],l=34-(y-40)*.22+q()*8;g.strokeStyle=`hsl(${84+q()*20},${30+q()*16}%,${clamp(l,9,40)}%)`;g.lineWidth=3;const e=q()*6.28;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(e)*13,y+Math.sin(e)*13);g.stroke();}
    const p=new THREE.PlaneGeometry(9.5,9.5).translate(0,4.6,0),g2=mergeGeometries([p,p.clone().rotateY(Math.PI/2)]);const N=g2.attributes.normal;for(let i=0;i<N.count;i++)N.setXYZ(i,0,.9,.3);g2.setAttribute('color',new THREE.BufferAttribute(new Float32Array(N.count*3).fill(1),3));
    const L=[];for(let k=0;k<30000&&L.length<5200;k++){const x=OX+(R()-.5)*1900,z=OZ+(R()-.5)*1900,D=dAt(x,z);if(D<120)continue;const h=hAt(x,z);if(h<7)continue;if(R()>sstep(.36,.62,fbm(x/150+50,z/150+9,3))*.9+.05)continue;L.push([x,h-.3,z,.75+R()*.75,R()*6.28,.7+R()*.55]);}
    chunk(L,[[g2,leafMat(ctex(c,false)),false]],0,300);out.forest=L.length;}
  }
  /* ---------- kasaba ---------- */
  {const L=[];for(let k=0;k<16000&&L.length<330;k++){const x=OX+(R()-.5)*1700,z=OZ+(R()-.5)*1650,D=dAt(x,z);if(D<62||D>420)continue;const h=hAt(x,z);if(h<9)continue;const c=vnoise(x/150+70,z/150+31);if(c<.60)continue;const e=6,sl=Math.hypot(hAt(x+e,z)-hAt(x-e,z),hAt(x,z+e)-hAt(x,z-e))/(2*e);if(sl>.55)continue;if(L.some(q=>(q[0]-x)**2+(q[2]-z)**2<230))continue;L.push([x,h,z]);}
   const[c,g]=canvas(256,256),[c2,ge]=canvas(256,256);g.fillStyle='#f2e8d8';g.fillRect(0,0,256,256);ge.fillStyle='#000';ge.fillRect(0,0,256,256);const r=rng(4);for(let y=0;y<3;y++)for(let x=0;x<4;x++){const X0=x*64+18,Y0=y*85+22;g.fillStyle='#35414c';g.fillRect(X0,Y0,28,42);g.fillStyle=['#3f6f73','#7a4a32','#50617a'][y%3];g.fillRect(X0-11,Y0,10,42);g.fillRect(X0+29,Y0,10,42);if(r()<.45){ge.fillStyle='#ffb45a';ge.fillRect(X0,Y0,28,42);}}
   const wm=new THREE.MeshStandardMaterial({map:ctex(c,false),emissiveMap:ctex(c2,false),emissive:'#fff',emissiveIntensity:1.3,roughness:.9}),rm=new THREE.MeshStandardMaterial({color:'#b4552f',roughness:.9});
   const wg=new THREE.BoxGeometry(1,1,1).translate(0,.5,0),rg=new THREE.ConeGeometry(.80,.34,4).rotateY(Math.PI/4).translate(0,1.17,0);const a=new THREE.InstancedMesh(wg,wm,L.length),b=new THREE.InstancedMesh(rg,rm,L.length),M=new THREE.Matrix4(),q=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0);
   L.forEach(([x,h,z],k)=>{const w=8+R()*7,H=7+R()*8,d=8+R()*5;q.setFromAxisAngle(up,Math.round(R()*8)*.39);M.compose(new THREE.Vector3(x,h-2.5,z),q,new THREE.Vector3(w,H,d));a.setMatrixAt(k,M);b.setMatrixAt(k,M);a.setColorAt(k,C3(['#fff','#f6dcb8','#f0c9a4','#e9e4da','#f3b89a'][Math.floor(R()*5)]));const v=.8+R()*.4;b.setColorAt(k,new THREE.Color(v,v,v));});a.castShadow=b.castShadow=true;a.receiveShadow=true;a.frustumCulled=b.frustumCulled=false;G.add(a,b);out.houses=L.length;}
  /* ---------- deniz feneri, yatlar, balonlar ---------- */
  {const x=596,z=318,h=Math.max(1,hAt(x,z)),M=new THREE.Matrix4().makeTranslation(x,h-1,z);for(let k=0;k<6;k++)add(cy(3.1-k*.28-.28,3.1-k*.28,4.2,0,2.1+k*4.2,0,24),k%2?'#c22a1c':'#f1ede3',M);add(cy(2.3,2.3,.4,0,25.6,0,24),'#333',M);glow(cy(1.1,1.1,2.2,0,26.9,0,16),'#ffe0a0',6,M);add(cy(.1,1.7,1.4,0,28.7,0,20),'#c22a1c',M);}
  {const hull=(()=>{const s=new THREE.Shape();s.moveTo(-5,-1.4);s.lineTo(2.5,-1.4);s.quadraticCurveTo(5.4,-.8,7,0);s.quadraticCurveTo(5.4,.8,2.5,1.4);s.lineTo(-5,1.4);const g=new THREE.ExtrudeGeometry(s,{depth:1.5,bevelEnabled:false}).rotateX(-Math.PI/2).translate(0,-.2,0);return g;})();
   for(let k=0;k<22;k++){const x=k<14?-450+R()*1050:720+R()*600,z=k<14?470+R()*520:-450+R()*700,s=.8+R()*.8+(k%7===0?2:0),M=new THREE.Matrix4().makeRotationY(R()*6.28).scale(new THREE.Vector3(s,s,s)).setPosition(x,-.1,z);add(hull.clone(),k%5?'#f4f1ea':'#12283a',M);
     if(k%7===0){add(bx(7,1.4,2.2,-1,2,0),'#fbf9f4',M);add(bx(4.5,1.2,1.8,-1.4,3.2,0),'#fbf9f4',M);add(bx(6.4,.5,2.24,-1,2.2,0),'#1a2a36',M);}else{add(bx(3,.7,1.6,-1.5,1.6,0),'#e9e4d8',M);add(cy(.05,.07,12,.6,7,0,6),'#ddd',M);const t=new THREE.BufferGeometry();t.setAttribute('position',new THREE.Float32BufferAttribute([.5,12.6,0,.5,2,0,-4.4,2,.5, .5,12.6,0,-4.4,2,.5,.5,2,0, .8,12,0,6.4,1.6,-.3,.8,2,0, .8,12,0,.8,2,0,6.4,1.6,-.3],3));t.computeVertexNormals();add(t,k%3?'#fdf6e8':'#e8683f',M);}}}
  const bal=[];for(const[x,y,z,c1,c2]of[[120,150,-520,'#e8431f','#ffd58a'],[-330,125,-60,'#0d8f86','#fff3e2'],[640,170,-420,'#5b21c9','#ff9ed2'],[330,190,60,'#f2a900','#fff3e2'],[760,120,520,'#e8431f','#fff3e2']]){const g=new THREE.SphereGeometry(11,32,20),P=g.attributes.position,cl=new Float32Array(P.count*3),a=C3(c1),b=C3(c2);for(let i=0;i<P.count;i++){const yy=P.getY(i);if(yy<0){const k=1-Math.pow(-yy/11,2)*.55;P.setX(i,P.getX(i)*k);P.setZ(i,P.getZ(i)*k);P.setY(i,yy*1.35);}const q=Math.floor((i%33)/2)%2?a:b;cl.set([q.r,q.g,q.b],i*3);}g.setAttribute('color',new THREE.BufferAttribute(cl,3));g.computeVertexNormals();
     const k=new THREE.Group(),m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7,emissive:c1,emissiveIntensity:.10}));const bs=new THREE.Mesh(bx(2.2,1.8,2.2,0,-20.5,0),trunkM);k.add(m,bs);for(const[e,f]of[[1,1],[1,-1],[-1,1],[-1,-1]]){k.add(new THREE.Mesh(cy(.04,.04,5.6,e*1.4,-17,f*1.4,4),trunkM));}k.position.set(x,y,z);G.add(k);bal.push(k);}
  const stM=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.62});stM.userData.k='st';stM.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;varying vec3 vNw;').replace('#include <begin_vertex>','#include <begin_vertex>\nvW=position;vNw=normal;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vW;varying vec3 vNw;float hh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}`)
     .replace('#include <color_fragment>',`#include <color_fragment>\n{float up=abs(vNw.y);float h=dot(vW.xz,abs(vNw.x)>abs(vNw.z)?vec2(0.,1.):vec2(1.,0.));vec2 q=up>.6?vW.xz:vec2(h,vW.y);float n1=nn(q*.6)*.6+nn(q*2.7)*.4;float st=nn(vec2(h*3.1,vW.y*.22))*(1.-up);float w=fwidth(q.x)+fwidth(q.y);float sm=max(smoothstep(.02+w,.0,abs(fract(q.x/3.)-.5)*3.),smoothstep(.02+w,.0,abs(fract(q.y/2.4)-.5)*2.4))*smoothstep(.5,.05,w);diffuseColor.rgb*=(.80+n1*.34)*(1.-.22*st)*(1.-.30*sm);}`);};
  /* birleştir */
  {const m=new THREE.Mesh(mergeGeometries(ST),stM);m.castShadow=m.receiveShadow=true;m.frustumCulled=false;G.add(m);G.add(new THREE.Mesh(mergeGeometries(EM),new THREE.MeshBasicMaterial({vertexColors:true})));}
  out.update=(t,cp)=>{uT.value=t;HAVA.uT.value=t%100;for(const[m,f]of near){const c=m.boundingSphere;m.visible=!out.noTuft&&c.center.distanceTo(cp)<f+c.radius;}bal.forEach((b,i)=>{b.position.y+=Math.sin(t*.3+i*2)*.004;b.rotation.y=t*.03+i;});};
  out.bakeFar=(hide)=>{const old=hide.filter(o=>o.visible);old.forEach(o=>o.visible=false);sea.visible=false;for(const[m]of near)m.visible=false;
    const cam=new THREE.OrthographicCamera(-760,760,330,-330,10,3000),c=new THREE.Vector3(20,12,-20);cam.position.copy(c).addScaledVector(SUN,1500);cam.up.set(0,1,0);cam.lookAt(c);cam.updateMatrixWorld();
    const rt=new THREE.WebGLRenderTarget(4096,2048,{depthBuffer:true});rt.depthTexture=new THREE.DepthTexture(4096,2048,THREE.UnsignedIntType);rt.depthTexture.minFilter=rt.depthTexture.magFilter=THREE.NearestFilter;
    const bg=scene.background;scene.background=null;scene.overrideMaterial=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,fog:false});const au=renderer.shadowMap.autoUpdate;renderer.shadowMap.autoUpdate=false;renderer.setRenderTarget(rt);renderer.clear();renderer.render(scene,cam);renderer.setRenderTarget(null);scene.overrideMaterial=null;scene.background=bg;renderer.shadowMap.autoUpdate=au;
    FS=new THREE.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5-.00055,0,0,0,1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);FAR.uFS.value=rt.depthTexture;old.forEach(o=>o.visible=true);sea.visible=true;};
  out.skyTex=cubeRT.texture;out.sea=sea;out.SPONS=SPONS;
  G.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh){o.updateMatrix();o.matrixAutoUpdate=false;}});bal.forEach(b=>b.matrixAutoUpdate=true);
  return out;
}
