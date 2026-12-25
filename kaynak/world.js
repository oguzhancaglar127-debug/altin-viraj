import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {clamp,lerp,sstep,rng,vnoise,fbm,canvas,ctex,pix,normalFrom,FONT,SKY_GLSL,SUN} from './util.js';
import {HW} from './track.js';
import {ZEMIN,KALE,kir,uzakY,TUF_GLSL,tufMat,bacalar,kaleGeo,tunelGeo,balonlar,evler} from './kapadokya.js';
import {ayakta} from './ekip.js';

// güneşe doğru ısınan hava perspektifi
// uW: yol ıslaklığı, uB: bulut, uY: yağan yağmur, uK: kuruyan yarış çizgisi
export const HAVA={uW:{value:0},uT:{value:0},uB:{value:0},uY:{value:0},uK:{value:0}};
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

export const PIST='Peri Vadisi';
export const SPONS=[['KIVILCIM','#d8301c','#fff3e2'],['PERİ BALON','#ff2e8f','#ffffff'],['GECEKUŞU','#15161c','#c9f23c'],['GÜVERCİN','#f4f7fa','#2457ff'],['ÇÖMLEK','#a8472a','#ffe9cf'],['SARI VADİ','#f2a900','#16181d'],['turkuaz','#0b7f7c','#f6ead0'],['PERİ VADİSİ','#fff3e2','#7a2f22']];

export function buildWorld(renderer,scene,T){
  const R=rng(56),out={},G=new THREE.Group();scene.add(G);const uT={value:0};
  const {n,ds,X,Y,Z,TX,TZ,WL,WR,K,WL0,PIT,pit}=T;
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
  /* gök iki uç arasında doğrusal karışır; çevre ışığı da aynı oranla iki hazır haritadan karıştırılır */
  const pmg=new THREE.PMREMGenerator(renderer),uc=[0,1].map(w=>{const rt=new THREE.WebGLCubeRenderTarget(512,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});skU.wt.value=w;new THREE.CubeCamera(1,200,rt).update(renderer,skS);const e=pmg.fromCubemap(rt.texture);rt.dispose();return e;});
  const env=new THREE.WebGLRenderTarget(uc[0].width,uc[0].height,{type:THREE.HalfFloatType,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false,depthBuffer:false,colorSpace:THREE.LinearSRGBColorSpace});env.texture.mapping=THREE.CubeUVReflectionMapping;scene.environment=env.texture;
  const kM=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{a:{value:uc[0].texture},b:{value:uc[1].texture},k:{value:0}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 u;uniform sampler2D a,b;uniform float k;void main(){gl_FragColor=mix(texture2D(a,u),texture2D(b,u),k);}'}),kS=new THREE.Scene(),kC=new THREE.OrthographicCamera(-1,1,1,-1,0,1);{const q=new THREE.Mesh(new THREE.PlaneGeometry(2,2),kM);q.frustumCulled=false;kS.add(q);}
  const yuzW=[-1,-1,-1,-1,-1,-1];let envW=-1,yuz=0;
  const gok=(w,tam)=>{const rt=renderer.getRenderTarget();
    if(Math.abs(envW-w)>.004||tam&&envW!==w||w%1===0&&envW!==w){envW=kM.uniforms.k.value=w;renderer.setRenderTarget(env);renderer.render(kS,kC);}
    skU.wt.value=w;for(let q=0;q<6;q++){yuz=(yuz+1)%6;if(yuzW[yuz]===w||!tam&&w%1!==0&&Math.abs(yuzW[yuz]-w)<.004)continue;yuzW[yuz]=w;renderer.setRenderTarget(cubeRT,yuz);renderer.render(skS,skC.children[yuz]);if(!tam)break;} // yarışta karede tek yüz
    renderer.setRenderTarget(rt);scene.environmentIntensity=lerp(1.25,1.05,w);};
  scene.background=cubeRT.texture;skC.coordinateSystem=renderer.coordinateSystem;skC.updateCoordinateSystem();gok(0,true);
  scene.fog=new THREE.FogExp2(new THREE.Color(.66,.53,.52),.00034);
  const sun=new THREE.DirectionalLight(new THREE.Color(1,.74,.47),6.2);sun.castShadow=true;sun.shadow.mapSize.set(3072,3072);const sc=sun.shadow.camera;sc.left=-85;sc.right=85;sc.top=85;sc.bottom=-85;sc.near=10;sc.far=520;sun.shadow.bias=-.0004;sun.shadow.normalBias=.06;sun.shadow.radius=2.2;
  scene.add(sun,sun.target);
  // h: hava.js'ten gelen an. tam: gökyüzünü tek seferde çiz (yarış başı, tekrar)
  out.setHava=(h,tam)=>{const w=h.bulut,k=(a,b,t=w)=>a+(b-a)*t;HAVA.uW.value=h.su;HAVA.uB.value=w;HAVA.uY.value=h.yagis;HAVA.uK.value=(1-h.yagis)*(1-h.su);gok(w,tam);sun.intensity=k(6.2,.55);sun.color.setRGB(k(1,.86),k(.74,.93),k(.47,1));scene.fog.color.setRGB(k(.66,.50),k(.53,.535),k(.52,.575));scene.fog.density=k(.00034,.0021,w*.35+h.yagis*.65);sun.shadow.intensity=1-w;sun.shadow.autoUpdate=w<.98;};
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
   m.onBeforeCompile=s=>{for(const q of['uW','uT','uY','uK'])s.uniforms[q]=HAVA[q];s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float aMix;attribute float aBrk;varying float vB;varying float vL;varying vec2 vR;').replace('#include <uv_vertex>','#include <uv_vertex>\nvL=aMix;vB=aBrk;vR=uv;vMapUv=uv/3.1;vNormalMapUv=uv/3.1;');
     s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying float vL;varying float vB;varying vec2 vR;
       float hh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
       float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
       float groove,wtR;uniform float uW,uT,uY,uK;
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
       wtR=0.;if(uW>0.){float su=nn(vec2(lat*.35+3.,ss*.035))*.55+nn(vec2(lat*1.1,ss*.16+8.))*.45;float gc=clamp(groove,0.,1.);float gol=smoothstep(.50,.66,su+.10*smoothstep(4.,6.4,abs(lat))-.10*gc-.20*(1.-uW));float sw=uW*(1.-.80*uK*smoothstep(.15,.65,gc));wtR=mix(.50,1.,gol)*sw;diffuseColor.rgb*=mix(1.,mix(.46,.34,gol),sw);}`)
     .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(.86,.52,clamp(groove,0.,1.));roughnessFactor-=ed*.15;roughnessFactor=mix(roughnessFactor,.30-.22*smoothstep(.5,1.,wtR),min(uW,wtR*2.));').replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>\n if(uW>0.){vec3 dz=nonPerturbedNormal;normal=normalize(mix(normal,dz,(.45+.5*smoothstep(.5,1.,wtR))*min(1.,wtR*2.)));float uz=length(vViewPosition);if(uz<34.&&uY>.01){vec2 q=vR*2.6;vec2 r=halka(q,uT)+halka(q*1.7+4.3,uT+.37);normal=normalize(normal+(viewMatrix*vec4(r.x,0.,r.y,0.)).xyz*.30*smoothstep(34.,8.,uz)*wtR*uY);}}`).replace('#include <dithering_fragment>','#include <dithering_fragment>\ngl_FragColor.a=1.+wtR;');};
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
  /* ---------- pit yolu zemini ---------- */
  // PA: ağızların pist dizisindeki yerleri. p: girişin son açık adımı, n: pit duvarının ilki, x: pit duvarının sonu
  const PA={i:u=>Math.round((u<0?u+T.L:u)/ds)};PA.n=PA.i(pit.burun);while(PIT[PA.n])PA.n++;while(!PIT[PA.n-1])PA.n--;PA.p=PA.n-1;PA.x=PA.i(pit.burun2);while(PIT[PA.x])PA.x--;while(!PIT[PA.x+1])PA.x++;
  {const ic=i=>PIT[i]?HW-.05:WL0[i]+.28,cols=[0,.2,.4,.6,.8,1].map(f=>({d:i=>{const u=T.u(i*ds),a=ic(i);return a+(Math.max(a,pit.dis(u,WL0[i]))+.25-a)*f;},h:i=>f?.008:PIT[i]?-.002:.008}));
   const g=strip(cols,{i0:PA.i(pit.agiz)-3,i1:n+PA.i(pit.agiz2)+2,flip:true,uv2:s=>s-T.L});
   const m=new THREE.MeshStandardMaterial({map:asphalt,normalMap:asN,normalScale:new THREE.Vector2(.45,.45),roughness:.82});m.userData.k='pl';
   m.onBeforeCompile=s=>{s.uniforms.uW=HAVA.uW;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vR;').replace('#include <uv_vertex>','#include <uv_vertex>\nvR=uv;vMapUv=uv/3.1;vNormalMapUv=uv/3.1;');
     s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
       varying vec2 vR;uniform float uW;float wtP;
       float hh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
       float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
       float bant(float x,float w){float a=fwidth(x)*.8+.004;return smoothstep(w+a,w-a,abs(x));}`)
     .replace('#include <map_fragment>',`#include <map_fragment>
       float lat=vR.x,u=vR.y,big=nn(vec2(lat*.3,u*.06))*.6+nn(vec2(lat*1.1,u*.24))*.4;diffuseColor.rgb*=.92+big*.46;
       float yol=u<0.?16.*smoothstep(-390.,-225.,u):mix(16.,4.8,smoothstep(138.,232.,u));
       diffuseColor.rgb*=1.-.34*exp(-pow((lat-yol)/1.3,2.))*(.6+.4*nn(vec2(lat*4.,u*.05)));
       float kutu=u+136.6;kutu=abs(kutu-46.9*clamp(floor(kutu/46.9+.5),0.,5.));diffuseColor.rgb*=1.-.40*exp(-pow((lat-20.6)/1.1,2.))*smoothstep(9.,3.,kutu)*(.5+.5*nn(vec2(lat*6.,u*.5)));
       float wear=.74+.26*nn(vec2(lat*7.,u*1.6)),ln=max(bant(lat-yol+2.5,.08),bant(lat-yol-2.5,.08));
       float ta=step(${(HW+.55).toFixed(2)},lat)*smoothstep(.0,.05,yol-2.95-lat)*step(lat,10.7)*(1.-step(-236.,u)*step(u,151.));float hq=(u*(u<0.?-1.:1.)+lat*1.5)/4.2,hw=fwidth(hq);
       ln=max(ln,ta*smoothstep(.30+hw,.30-hw,abs(fract(hq)-.5)*1.35));
       float ser=step(13.5,lat)*step(lat,18.5);ln=max(ln,ser*max(bant(u+${(-pit.lim0).toFixed(1)},.16),bant(u-${pit.lim1.toFixed(1)},.16)));
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.83,.78)*wear,ln*.94);
       wtP=0.;if(uW>0.){float gol=smoothstep(.52+.3*(1.-uW),.70+.3*(1.-uW),nn(vec2(lat*.4+9.,u*.05))*.6+nn(vec2(lat*1.3,u*.2))*.4);wtP=mix(.45,1.,gol)*uW;diffuseColor.rgb*=mix(1.,mix(.52,.38,gol),uW);}`)
     .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor-ln*.18,.30-.2*smoothstep(.5,1.,wtP),uW);').replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n if(uW>0.)normal=normalize(mix(normal,nonPerturbedNormal,(.45+.5*smoothstep(.5,1.,wtP))*min(1.,uW*2.)));').replace('#include <dithering_fragment>','#include <dithering_fragment>\ngl_FragColor.a=1.+wtP;');};
   const r=new THREE.Mesh(g,m);r.receiveShadow=true;G.add(r);}
  /* ---------- arazi yüksekliği ---------- */
  const {SZ,NG,OX,OZ}=ZEMIN,BG=new Float32Array((NG+1)*(NG+1)),HG=new Float32Array((NG+1)*(NG+1)),DG=new Float32Array((NG+1)*(NG+1)),MG=new Float32Array((NG+1)*(NG+1));
  for(let j=0;j<=NG;j++)for(let i=0;i<=NG;i++){const x=OX+(i/NG-.5)*SZ,z=OZ+(j/NG-.5)*SZ;let b=1e18,bi=0,sw=0,sh=0;
    for(let k=0;k<n;k+=5){const d=(X[k]-x)**2+(Z[k]-z)**2;if(d<b){b=d;bi=k;}const w=1/(d*d+20);sw+=w;sh+=w*Y[k];}
    for(let q=-4;q<=4;q++){const k=(bi+q+n)%n,d=(X[k]-x)**2+(Z[k]-z)**2;if(d<b){b=d;bi=k;}}
    const D=Math.sqrt(b),side=(x-X[bi])*TZ[bi]-(z-Z[bi])*TX[bi]>0,W=side?WL0[bi]:WR[bi],Th=sh/sw;
    let H=lerp(Th+sstep(22,90,D)*(fbm(x/70,z/70,4)-.42)*13,kir(x,z),sstep(45,250,D));
    H+=21*Math.exp(-(((D-32)/26)**2)-(((z+140)/70)**2))*(x>470?1:0)+20*Math.exp(-(((x-KALE[0])/95)**2+((z-KALE[1])/90)**2));
    const t=sstep(W+4,W+(x>470&&z<-40&&z>-240?22:46),D);H=lerp(Y[bi]*.7+Th*.3-.75,H,t);
    const k=j*(NG+1)+i;HG[k]=H;DG[k]=D;BG[k]=D-W;MG[k]=0;}
  const smp=(A,x,z)=>{const u=clamp(((x-OX)/SZ+.5)*NG,0,NG-.001),v=clamp(((z-OZ)/SZ+.5)*NG,0,NG-.001),i=Math.floor(u),j=Math.floor(v),f=u-i,g=v-j,w=NG+1;return lerp(lerp(A[j*w+i],A[j*w+i+1],f),lerp(A[(j+1)*w+i],A[(j+1)*w+i+1],f),g);};
  const hAt=(x,z)=>smp(HG,x,z),dAt=(x,z)=>smp(DG,x,z),pay=(x,z)=>smp(BG,x,z);out.hAt=hAt;
  const groundMat=(stripe)=>{const m=new THREE.MeshStandardMaterial({map:grass,roughness:.96,metalness:0});m.userData.k=stripe?'v':'t';
    m.onBeforeCompile=s=>{s.uniforms.gT={value:gravelT};s.uniforms.uW=HAVA.uW;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float aMix;varying float vL;varying vec3 vW;varying vec2 vR;varying float vNy;').replace('#include <uv_vertex>','#include <uv_vertex>\nvL=aMix;vW=position;vR=uv;vNy=normal.y;vMapUv=position.xz/3.7;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying float vL;varying vec3 vW;varying vec2 vR;varying float vNy;uniform sampler2D gT;uniform float uW;${TUF_GLSL}
        float hh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
        float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <map_fragment>',`vec3 a=texture2D(map,vMapUv).rgb,b2=texture2D(map,vMapUv*.217+.3).rgb;vec3 gc=a*(.45+b2*5.2)*vec3(1.10,.96,.86);
        float m1=nn(vW.xz*.013),m2=nn(vW.xz*.061+9.),m3=nn(vW.xz*.4);
        gc=mix(gc,gc*vec3(1.75,1.35,.85),smoothstep(.35,.85,m1*.6+m2*.4)*.75);gc*=.82+m3*.36;
        ${stripe?'gc*=vec3(1.18,1.04,.82);':`{float ku=dot(gc,vec3(.4,.5,.1));vec3 bz=ku*vec3(2.35,1.75,.88);gc=mix(gc,bz,.30+.62*smoothstep(.30,.70,m1*.7+m2*.3));vec3 tp=mix(vec3(.40,.29,.18),vec3(.52,.42,.30),m3)*(.72+b2.g*3.2);gc=mix(gc,tp,smoothstep(.52,.80,m2*.55+nn(vW.xz*.021+30.)*.45)*.85);}`}
        ${stripe?'gc*=1.+.20*(smoothstep(.46,.54,abs(fract(vR.y/18.)*2.-1.))-.5);':''}
        vec3 gv=texture2D(gT,vW.xz*.42).rgb;gv=mix(gv,texture2D(gT,vW.xz*.09).rgb,.35)*(.85+.3*m2);
        ${stripe?'gv*=.90+.10*sin(abs(vR.x)*9.+m2*6.);':'gv=mix(gv*vec3(1.05,.98,.85),vec3(.70,.55,.38),.45);'}
        float mx=smoothstep(.40,.60,vL+(m3-.5)*.30);
        ${stripe?'':'float rk=smoothstep(.93,.80,vNy+(m2-.5)*.12);if(rk>.004){float yt=dot(vW.xz,vec2(.8,.6));vec3 rc=tufRenk(vW)*(.62+.40*nn(vec2(yt*.30,vW.y*.035))+.26*nn(vec2(yt*1.1+vW.z*.4,vW.y*.12)));gc=mix(gc,rc,rk);}float kar=smoothstep(270.,360.,vW.y+(nn(vW.xz*.012)-.5)*170.+(nn(vW.xz*.05)-.5)*60.);gc=mix(gc,vec3(.80,.80,.84),kar);'}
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
  /* ---------- uzak plato, masa dağları ve Erciyes ---------- */
  {const P=[],I=[],na=640,nr=60;for(let j=0;j<=nr;j++)for(let i=0;i<=na;i++){const a=i/na*Math.PI*2,r=880+Math.pow(j/nr,1.25)*3000,x=Math.cos(a)*r+OX,z=Math.sin(a)*r+OZ;P.push(x,uzakY(x,z),z);}
   for(let j=0;j<nr;j++)for(let i=0;i<na;i++){const a=j*(na+1)+i,b=a+1,c=a+na+1,d=c+1;I.push(a,b,c,b,d,c);}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(P.length/3*2),2));g.setAttribute('aMix',new THREE.Float32BufferAttribute(new Float32Array(P.length/3),1));g.setIndex(I);g.computeVertexNormals();
   const m=groundMat(false);m.side=THREE.DoubleSide;G.add(new THREE.Mesh(g,m));
   G.add(new THREE.Mesh(new THREE.CircleGeometry(6500,48).rotateX(-Math.PI/2).translate(0,-14,0),new THREE.MeshStandardMaterial({color:'#8a6a4c',roughness:1})));}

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
   // solda dört parça: pist boyunca, pit duvarı, girişin ve çıkışın dış duvarı (binaya bağlanır)
   const dis=i=>pit.dis(T.u(i*ds),WL0[i]);
   for(const[s,w,i0,i1]of[[-1,i=>WR[i],0,n],[1,i=>WL[i],PA.x+1,PA.p],[1,i=>WL[i],PA.n,n+PA.x],[1,dis,PA.p,PA.i(-160.5)],[1,dis,PA.i(121),PA.x+1]]){const o={flip:s<0,i0,i1};
     const a=strip([{d:i=>s*w(i),h:()=>.04},{d:i=>s*w(i),h:()=>1.02}],{...o,uv:(q)=>s*q/56*1,uv2:(q,j)=>j});
     const b=strip([{d:i=>s*(w(i)-.02),h:()=>-.1},{d:i=>s*(w(i)-.02),h:()=>.10},{d:i=>s*w(i),h:()=>.10}],{...o,uv:q=>q/3,uv2:(q,j)=>j*.1});
     const t=strip([{d:i=>s*w(i),h:()=>1.02},{d:i=>s*(w(i)-.03),h:()=>1.09},{d:i=>s*(w(i)+.3),h:()=>1.09},{d:i=>s*(w(i)+.3),h:()=>-.4}],{...o,uv:q=>q/3,uv2:(q,j)=>j*.2});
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
  const seats=[],engel=[];
  const stand=(i,side,off,len,rows,roof)=>{const M=frame(i,side*off,0,side),h0=1.7,rise=.52,dep=.82,H=h0+rows*rise,Dp=rows*dep;{const e=new THREE.Vector3(0,0,-Dp/2).applyMatrix4(M);engel.push([e.x,e.z,len/2+7]);}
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
   
   // pit duvarı istasyonları
   for(let k=0;k<6;k++){const x=-100+k*40;f(bx(6,.12,2.2,x,3.0,-(W0+1.6)),'#e9e7e0');for(const e of[-2.7,2.7])f(bx(.12,3,.12,x+e,1.5,-(W0+2.4)),'#3b4048');f(bx(5.4,1,.8,x,1.0,-(W0+1.5)),['#ff2e8f','#d8210f','#0b8f8c','#15161c','#dfe5ec','#f2a900'][k]);for(let q=0;q<4;q++)glow(bx(1.0,.6,.05,x-1.95+q*1.3,1.95,-(W0+1.5)),['#3fd0ff','#7dffa1','#ffd36b','#ff8f6b'][q],1.4,M);}
   const z0=-(W0+15);
   f(bx(L,4.6,15,0,2.3,z0-7.5-.6),'#2b3038');f(bx(L+3,.5,18,0,4.85,z0-7.2),'#efede7');f(bx(L,3.6,13,0,6.9,z0-8.4),'#1c2a36');f(bx(L+3,.45,17,0,8.95,z0-7.6),'#efede7');f(bx(L*.7,3.2,10,0,10.7,z0-9.4),'#1c2a36');f(bx(L*.7+4,.5,15,0,12.6,z0-8.2),'#f4f2ec');
   for(let x=-L/2+3.5;x<L/2;x+=7){const k=Math.floor((x+L/2)/7);f(bx(.6,4.6,.8,x+3.5,2.3,z0-.3),'#dedbd2');f(bx(5.9,.75,.25,x,3.95,z0-.55),['#ff2e8f','#d8210f','#0b8f8c','#15161c','#dfe5ec','#f2a900'][Math.floor(k/6.7)%6]);
     f(bx(1.8,.8,2.2,x-1.4,.4,z0-.2),['#c0281a','#222','#ddd'][k%3]);f(bx(.12,3.6,.14,x+3.5,6.9,z0-1.8),'#c9c6bd');
     f(bx(6.6,.05,.05,x,6.1+.0,z0+.9),'#e8e8e8');f(bx(.04,1,.04,x,5.6,z0+.9),'#e8e8e8');}
   // garaj içleri ve cam cephe
   {const tc=['#ff2e8f','#d8210f','#0b8f8c','#8fae22','#2457ff','#f2a900'],nm=['GÖNÜL','KIZILÇUKUR','ERCİYES','OBSİDYEN','IRMAK','GÜNEBAKAN'],q=rng(12),BW=512,BH=300,[c,g]=canvas(BW*6,BH);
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
    const insan=ayakta(),cr=[];for(let k=0;k<60;k++){const x=-L/2+R()*L,z=z0+.5+R()*1.5;cr.push([x,z,R()]);}for(const[x,z,q]of cr){if(pit.kutu.some(b=>Math.abs(b+20-x)<7))continue;const k=Math.floor((x+L/2)/7/6.7)%6,g=insan.clone().rotateY((q-.5)*2.4).translate(x,0,z),a=g.attributes.color,C=C3(tc[k]);for(let i=0;i<a.count;i++)a.setXYZ(i,a.getX(i)*C.r,a.getY(i)*C.g,a.getZ(i)*C.b);ST.push(g.applyMatrix4(M));}}
   // kule
   f(bx(13,24,13,L/2+10,12,z0-9),'#e9e6dd');f(bx(15,5,15,L/2+10,24,z0-9),'#17222d');glow(bx(15.1,1.1,15.1,L/2+10,24.2,z0-9),'#ffc27a',.9,M);f(bx(17,.6,17,L/2+10,26.8,z0-9),'#f4f2ec');f(cy(.12,.2,10,L/2+10,32,z0-9),'#ddd');
   sign(11,11,(g,w,h)=>{g.fillStyle='#8c2f24';g.fillRect(0,0,w,h);text(g,'PERİ',w/2,h*.36,270,'#fff3e2',w*.85);text(g,'VADİSİ',w/2,h*.62,260,'#fff3e2',w*.8);g.fillStyle='#f2a900';g.fillRect(w*.12,h*.80,w*.76,24);},M.clone().multiply(new THREE.Matrix4().makeTranslation(L/2+10,14.5,z0-2.44)),1.25);
   sign(90,2.6,(g,w,h)=>{g.fillStyle='#3a1420';g.fillRect(0,0,w,h);text(g,'PERİ VADİSİ PİSTİ   KAPADOKYA',w/2,h*.55,h*.8,'#fff3e2',w*.9);},M.clone().multiply(new THREE.Matrix4().makeTranslation(0,14.2,z0-.8)),1.3);}
  /* ---------- start kapısı ---------- */
  const lamps=[];
  const gantry=(i,txt,bg,fg,start)=>{const M=frame(i,0,0,1).multiply(new THREE.Matrix4().makeRotationY(-Math.PI/2));// +Z gelen sürücüye bakar
    const a=WL[i%n]+.9,b=WR[i%n]+.9,w=a+b,c=(b-a)/2;const mir=-1;
    for(const x of[-a,b])for(const z of[-.8,.8])add(cy(.13,.13,8.4,x,4.2,z),'#c9ccd1',M);for(const x of[-a,b])for(let y=1;y<8;y+=1.2)add(bx(.08,.08,1.6,x,y,0),'#c9ccd1',M);
    add(bx(w+.6,2.1,1.7,c,8.2,0),bg,M);add(bx(w+.6,.12,2.0,c,9.3,0),'#e6e4dd',M);add(bx(w+.6,.12,2.0,c,7.1,0),'#e6e4dd',M);
    for(const r of[0,Math.PI])sign(w,1.9,(g,W,H)=>{g.fillStyle=bg;g.fillRect(0,0,W,H);for(let k=0;k<4;k++){g.fillStyle=k%2?fg:'#f2a900';for(const e of[0,1]){const x=e?W-k*26-40:k*26+10;g.beginPath();g.moveTo(x,H);g.lineTo(x+18,0);g.lineTo(x+32,0);g.lineTo(x+14,H);g.fill();}}text(g,txt,W/2,H*.55,H*.78,fg,W*.74);},M.clone().multiply(new THREE.Matrix4().makeTranslation(c,8.2,0)).multiply(new THREE.Matrix4().makeRotationY(r)).multiply(new THREE.Matrix4().makeTranslation(0,0,.87)),1.35);
    if(start){add(bx(8.6,1.5,.3,0,6.1,.5),'#0b0c0f',M);for(let k=0;k<5;k++){const mt=new THREE.MeshBasicMaterial({color:'#1a0303'});for(const y of[5.75,6.42]){const o=new THREE.Mesh(new THREE.CylinderGeometry(.25,.25,.1,20).rotateX(Math.PI/2).translate(-3.2+k*1.6,y,.68),mt);o.applyMatrix4(M);G.add(o);}lamps.push(mt);}}
  };
  const gan=(s,...a)=>gantry(I(s),...a);gan(3,'PERİ VADİSİ GP','#3a1420','#fff3e2',true);gan(1905,'GECEKUŞU','#15161c','#c9f23c');gan(2690,'PERİ BALON','#ff2e8f','#ffffff');gan(1290,'KIVILCIM','#d8301c','#fff3e2');
  out.setLights=(k,green)=>lamps.forEach((m,i)=>m.color.setRGB(...(i<k?[9,.18,.08]:[.06,.008,.006])));out.setLights(0);
  /* yol boyası: start çizgisi ve gridler */
  const zem=[];let dec;
  {dec=(i,d,w,l,draw)=>{const[c,g]=canvas(256,Math.max(16,Math.round(256*l/w)));draw(g,c.width,c.height);const m=new THREE.Mesh(new THREE.PlaneGeometry(w,l).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({map:ctex(c,false),transparent:true,roughness:.7,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,depthWrite:false}));m.applyMatrix4(frame(i,d,.012,1).multiply(new THREE.Matrix4().makeRotationY(-Math.PI/2)));m.receiveShadow=true;m.renderOrder=1;G.add(m);};
   dec(0,0,HW*2-.5,1.4,(g,w,h)=>{const q=h/2;for(let y=0;y<2;y++)for(let x=0;x<w/q;x++){g.fillStyle=(x+y)%2?'#e8e5dc':'#101114';g.fillRect(x*q,y*q,q+1,q+1);}});
   out.grid=[];for(let k=0;k<12;k++){const s=-10-k*8,d=k%2?-2.9:2.9;out.grid.push({s,d});dec(I(s+1.2),d,2.8,4.2,(g,w,h)=>{g.strokeStyle='#e8e5dc';g.lineWidth=18;g.beginPath();g.moveTo(12,h*.42);g.lineTo(12,12);g.lineTo(w-12,12);g.lineTo(w-12,h*.42);g.stroke();});}}
  /* ---------- pit işaretleri ---------- */
  {const TK=[['#ff2e8f','#fff','DUYGU','GÖNÜL'],['#d8210f','#fff','ATEŞ','KIZILÇUKUR'],['#0b8f8c','#fff','POYRAZ','ERCİYES'],['#15161c','#c9f23c','GECE','OBSİDYEN'],['#dfe5ec','#2457ff','DENİZ','IRMAK'],['#f2a900','#16181d','GÜNEŞ','GÜNEBAKAN']];
   const yaka=(u,d)=>frame(PA.i(u),d,0,1).multiply(new THREE.Matrix4().makeRotationY(-Math.PI/2)); // +Z gelen sürücüye bakar
   // pit duvarının iki ucu: çizgili darbe yastığı
   for(const[u,e]of[[pit.burun,1],[pit.burun2,-1]]){const M=yaka(u,WL0[PA.i(u)]+.15);for(let k=0;k<3;k++)for(let y=0;y<4;y++)add(cy(.40,.40,.29,0,.15+y*.29,e*(.35+k*.72),14),(y+k)%2?'#16181d':'#f2b400',M);add(bx(.95,.10,2.5,0,1.24,e*1.0),'#efe9dc',M);}
   const pano=(u,d,w,h,y,ciz,k=1.25)=>{const M=yaka(u,d);for(const x of[-w*.38,w*.38])add(bx(.1,y+h*.4,.1,x,(y+h*.4)/2,-.08),'#4a4f57',M);add(bx(w+.16,h+.16,.08,0,y,-.05),'#1b1d22',M);sign(w,h,ciz,M.clone().multiply(new THREE.Matrix4().makeTranslation(0,y,.02)),k);};
   const pitPano=(g,w,h)=>{g.fillStyle='#1458c8';g.fillRect(0,0,w,h);text(g,'PİT',w*.62,h*.55,h*.86,'#fff',w*.62,false);g.strokeStyle='#fff';g.lineWidth=h*.12;g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(w*.30,h*.74);g.lineTo(w*.12,h*.42);g.moveTo(w*.10,h*.66);g.lineTo(w*.12,h*.40);g.lineTo(w*.27,h*.42);g.stroke();};
   pano(-440,WL0[PA.i(-440)]+1.7,4.6,1.9,2.6,pitPano);pano(-338,WL0[PA.i(-338)]+2.6,4.6,1.9,2.9,pitPano);
   const hiz=(g,w,h)=>{g.fillStyle='#f6f4ee';g.fillRect(0,0,w,h);g.strokeStyle='#d8210f';g.lineWidth=w*.11;g.beginPath();g.arc(w/2,h/2,w*.40,0,7);g.stroke();text(g,'100',w/2,h*.53,w*.36,'#14151a',w*.6,false);};
   pano(pit.lim0,WL0[PA.i(pit.lim0)]+1.3,1.5,1.5,2.4,hiz);pano(pit.lim0-1,22.6,1.5,1.5,2.4,hiz);
   // kutular: takım renginde çerçeve ve ad, üstünde ışıklı kol
   pit.kutu.forEach((b,k)=>{const[c,y,ad]=TK[k];zem.push([PA.i(b),pit.kutuD,3.3,9.4,(g,w,h)=>{g.strokeStyle=c;g.lineWidth=15;g.strokeRect(12,12,w-24,h-24);g.strokeStyle='#e8e5dc';g.lineWidth=7;g.strokeRect(25,25,w-50,h-50);const q=h/9.4,o=h/2;for(const z of[1.72,-1.75])for(const e of[-1,1]){g.fillStyle='#e8e5dc';g.fillRect(w/2+e*w*.36-(e>0?0:w*.10),o-z*q-3,w*.10,6);}
       g.save();g.translate(w/2,h*.915);g.fillStyle=c;g.fillRect(-w*.36,-h*.05,w*.72,h*.10);text(g,ad,0,h*.006,h*.082,y,w*.66,false);g.restore();}]);
     const M=frame(PA.i(b+3.7),0,0,1);add(bx(.16,.16,8.2,0,3.5,-(pit.kutuD+2.0)),'#3b4048',M);add(bx(.3,.62,.96,0,3.22,-(pit.kutuD-.9)),'#0e1014',M);add(bx(.34,.5,8.0,0,3.78,-(pit.kutuD+2.0)),c,M);});}
  /* ---------- kaya tüneli ---------- */
  {const a=at(530,-62),b=at(566,-218),h=7;out.gal=[a*ds,b*ds];const m=new THREE.Mesh(tunelGeo(T,a,b),tufMat(HAVA.uW,.62,99));m.castShadow=m.receiveShadow=true;G.add(m);
   for(let i=a+3;i<b-1;i+=7)for(const e of[1,-1]){const L=frame(i,e*((e>0?WL:WR)[i]-.35),3.2,e);add(bx(.5,.9,.4,0,0,0),'#3a2a20',L);glow(bx(.34,.6,.46,0,0,.05),'#ffa648',7,L);}
   {const M=frame(a,0,0,1).multiply(new THREE.Matrix4().makeRotationY(-Math.PI/2));for(const x of[-6.6,6.6])add(bx(.22,8.6,.22,x,4.3,4.6),'#4a372a',M);add(bx(13.6,1.7,.3,0,h+1.2,4.6),'#4a372a',M);sign(13,1.4,(g,w,h)=>{g.fillStyle='#3a1420';g.fillRect(0,0,w,h);text(g,'KAYA TÜNELİ',w/2,h*.56,h*.85,'#ffd9a0',w*.9);},M.clone().multiply(new THREE.Matrix4().makeTranslation(0,h+1.2,4.78)),1.6);}}
  for(const z of zem)dec(...z);
  /* fren tabelaları, reklam panoları, direkler */
  {const V=T.speedProfile(1,26);for(let i=0;i<n;i++){const p=V[(i-1+n)%n],q=V[i];if(!(V[(i+n-28)%n]-V[i]>16&&V[(i+8)%n]>=q-.4&&p>q+.0))continue;const s=K[i]>0?-1:1;[50,100,150].forEach(m=>{const j=(i-Math.round((m+18)/ds)+n)%n,W=s>0?WL:WR,M=frame(j,s*(W[j]-1.1),0,1).multiply(new THREE.Matrix4().makeRotationY(-Math.PI/2));add(bx(.06,1.2,.06,0,.6,0),'#444',M);add(bx(1.1,1.3,.08,0,1.75,0),'#fff',M);
       sign(1,1.2,(g,w,h)=>{g.fillStyle='#f6f4ee';g.fillRect(0,0,w,h);text(g,''+m,w/2,h*.40,430,'#111',w*.9,false);g.fillStyle='#e8431f';for(let b=0;b<m/50;b++)g.fillRect(w*.1,h*(.70+b*.09),w*.8,h*.055);},M.clone().multiply(new THREE.Matrix4().makeTranslation(0,1.75,.05)));});i+=20;}
   let k=0;for(let s=330;s<T.L-300;s+=128){const i=I(s);if(s>out.gal[0]-40&&s<out.gal[1]+40)continue;const sd=K[i]>0?-1:1,W=(sd>0?WL:WR)[i];const [t,b,f]=SPONS[k++%8];const M=frame(i,sd*(W+5.5),0,sd);for(const x of[-4,4])add(bx(.3,4,.3,x,2,0),'#50565f',M);add(bx(12.4,3.6,.4,0,4.8,0),'#2a2f36',M);
     sign(12,3.2,(g,w,h)=>{g.fillStyle=b;g.fillRect(0,0,w,h);g.fillStyle=f;g.globalAlpha=.16;g.beginPath();g.arc(w*.9,h*.1,h*1.1,0,7);g.fill();g.globalAlpha=1;text(g,t,w/2,h*.54,h*.62,f,w*.88);},M.clone().multiply(new THREE.Matrix4().makeTranslation(0,4.8,.23)),1.15);}
   for(let s=60;s<T.L;s+=147){if(s>out.gal[0]-30&&s<out.gal[1]+30)continue;const i=I(s),pu=T.u(s),sd=pu>pit.agiz-10&&pu<pit.agiz2+10?-1:K[i]>0?1:-1;const W=(sd>0?WL:WR)[i];const M=frame(i,sd*(W+(s<240||s>T.L-300?(sd<0?21:12):3)),0,sd);add(cy(.16,.3,19,0,9.5,0),'#8b9097',M);const g=bx(3.6,1.7,.3,0,0,0).rotateX(.45).translate(0,19.2,.3);add(g,'#3a3f47',M);for(let q=0;q<8;q++)glow(bx(.62,.55,.05,-1.25+(q%4)*.83,(q>3?.38:-.38),.18).rotateX(.45).translate(0,19.2,.3),'#fff0d0',5,M);}}
  /* ---------- bayraklar ---------- */
  {const L=[];for(let s=-250;s<220;s+=17){if(s>106&&s<152)continue;const i=I(s);const b=s>-165&&s<125;L.push([i,b?WL[i]+15:s>pit.agiz&&s<pit.agiz2?pit.dis(s,WL0[i])+1.8:WL[i]+1.8,b?9:0]);}const g=new THREE.PlaneGeometry(2.6,1.5,12,4).translate(1.3,6.6,0),im=new THREE.InstancedMesh(g,null,L.length),m=new THREE.MeshStandardMaterial({side:THREE.DoubleSide,roughness:.8});
   m.onBeforeCompile=s=>{s.uniforms.uT=uT;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float uT;').replace('#include <begin_vertex>','vec3 transformed=position;float ph=instanceMatrix[3].x*.7;transformed.z+=sin(position.x*2.6-uT*7.+ph)*.16*position.x;transformed.y+=sin(position.x*1.8-uT*5.+ph)*.06*position.x-.05*position.x*position.x*.5;');};im.material=m;
   L.forEach(([i,d,h],k)=>{const M=frame(i,d,h,1);im.setMatrixAt(k,M);im.setColorAt(k,C3(['#ff2e8f','#0b8f8c','#f2a900','#2457ff','#d8210f','#fff3e2'][k%6]));add(cy(.04,.06,7.6,0,3.8,0,6),'#d8d8d8',M);});im.frustumCulled=false;G.add(im);}

  /* ---------- kaya kale, peribacaları, evlerin yerleri ---------- */
  const egim=(x,z,e=5)=>Math.hypot(hAt(x+e,z)-hAt(x-e,z),hAt(x,z+e)-hAt(x,z-e))/(2*e);
  const dolu=[[KALE[0],KALE[1],62],[40,268,1]],ev=[];const bos=(x,z,r,m)=>pay(x,z)>r+m&&!(z>232&&z<352&&x>-285&&x<255)&&!engel.some(q=>(q[0]-x)**2+(q[1]-z)**2<(q[2]+r)**2)&&!dolu.some(q=>(q[0]-x)**2+(q[1]-z)**2<(q[2]+r)**2);
  {const m=new THREE.Mesh(kaleGeo(),tufMat(HAVA.uW,.6,74));m.position.set(KALE[0],hAt(...KALE)-7,KALE[1]);m.updateMatrix();m.geometry.applyMatrix4(m.matrix);m.position.set(0,0,0);m.castShadow=m.receiveShadow=true;G.add(m);}
  {const B=bacalar(),yakin=B.map(()=>[]),uzak=B.map(()=>[]),r=rng(907);let say=0;const balonYeri=(x,z)=>Math.hypot(x-20,z-118)<112;
   const dik=(x,z,k,s,m)=>{const rr=B[k][2]*s*.72;if(balonYeri(x,z)||!bos(x,z,rr,m))return false;dolu.push([x,z,rr]);const D=pay(x,z),t=[x,hAt(x,z)-.4,z,s,r()*6.28,.86+r()*.26,.85+r()*.4];(D<62?yakin:uzak)[k].push(t);say++;return true;};
   // vadiler: sık kümeler
   for(const[cx,cz,cr,n,b]of[[-345,150,105,64,1.1],[-120,-150,95,52,1.05],[-395,-120,120,52,1.2],[640,-60,120,46,1.15],[600,190,120,44,1.1],[250,-420,150,44,1.2],[-600,260,110,36,1.2],[330,60,85,34,.95],[-120,-440,130,36,1.2],[60,-130,60,20,.95],[-330,420,150,34,1.15],[230,440,150,34,1.1]])for(let q=0,o=0;q<n*9&&o<n;q++){const a=r()*6.283,d=Math.sqrt(r())*cr,k=Math.floor(r()*5);if(dik(cx+Math.cos(a)*d,cz+Math.sin(a)*d,k,b*(.55+r()*r()*1.25),7))o++;}
   // pist boyu tek tük
   for(let q=0;q<430&&say<700;q++){const i=Math.floor(r()*n),s=r()<.5?1:-1,W=(s>0?WL:WR)[i],[x,,z]=pos(i,s*(W+12+r()*r()*90));if(i*ds>out.gal[0]-25&&i*ds<out.gal[1]+25)continue;dik(x,z,Math.floor(r()*5),.5+r()*r()*1.15,8);}
   // uzak vadiler
   for(let q=0,o=0;q<9000&&o<520;q++){const x=OX+(r()-.5)*1880,z=OZ+(r()-.5)*1880;if(dAt(x,z)<210||fbm(x/130+7,z/130+3,3)<.56)continue;if(dik(x,z,Math.floor(r()*5),.8+r()*1.5,9))o++;}
   const cm=tufMat(HAVA.uW,.42,9.5);out.baca=say;out.dik=[yakin,uzak];
   out.bacaKur=chunk=>B.forEach(([a,b],k)=>{if(yakin[k].length)chunk(yakin[k],[[a,cm,true]],0,340);if(uzak[k].length)chunk(uzak[k],[[b,cm,true]],0,480,1);});}
  {for(let k=0;k<9000&&ev.length<190;k++){const koy=k%3,x=koy?KALE[0]+(R()-.5)*300:OX+(R()-.5)*1500,z=koy?KALE[1]+(R()-.5)*290:OZ+(R()-.5)*1300;if(!koy&&vnoise(x/140+70,z/140+31)<.70)continue;if(egim(x,z)>.75||!bos(x,z,5.5,16))continue;const s=.8+R()*.45;dolu.push([x,z,6.2*s]);ev.push([x,hAt(x,z),z,s]);}}
  /* ---------- bitki örtüsü ---------- */
  const leaf=(hue,seed,needle)=>{const[c,g]=canvas(256,256),r=rng(seed);for(let i=0;i<(needle?1500:420);i++){const a=r()*6.28,q=Math.sqrt(r())*104,x=128+Math.cos(a)*q,y=128+Math.sin(a)*q,l=(needle?16:11)+r()*14,b=r()*6.28;g.strokeStyle=`hsl(${hue+r()*26-13},${28+r()*24}%,${13+r()*r()*30}%)`;g.lineWidth=needle?2.1:8;g.lineCap='round';g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(b)*l,y+Math.sin(b)*l);g.stroke();}const t=ctex(c,false);t.anisotropy=4;return t;};
  const cards=(blobs,r)=>{const P=[],N=[],U=[],Ix=[],C=[],v=new THREE.Vector3(),a=new THREE.Vector3(),b=new THREE.Vector3();for(const[cx,cyy,cz,rx,ry,rz,cnt,sz]of blobs)for(let k=0;k<cnt;k++){const y=1-2*(k+.5)/cnt,q=Math.sqrt(1-y*y),t=k*2.39996+r()*.5;v.set(Math.cos(t)*q,y,Math.sin(t)*q);const px=cx+v.x*rx*.78,py=cyy+v.y*ry*.78,pz=cz+v.z*rz*.78;
      a.set(r()-.5,r()-.5,r()-.5).cross(v).normalize();b.crossVectors(v,a).normalize();b.addScaledVector(v,(r()-.5)*1.2).normalize();const o=P.length/3,s=sz*(.8+r()*.5);for(const[e,f]of[[-1,-1],[1,-1],[1,1],[-1,1]]){P.push(px+(a.x*e+b.x*f)*s*.5,py+(a.y*e+b.y*f)*s*.5,pz+(a.z*e+b.z*f)*s*.5);N.push(v.x,v.y*.8+.25,v.z);U.push(e*.5+.5,f*.5+.5);const ao=.50+.50*clamp(y*.6+.6,0,1);C.push(ao,ao,ao);}Ix.push(o,o+1,o+2,o,o+2,o+3);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(Ix);return g;};
  const leafMat=t=>{const m=new THREE.MeshStandardMaterial({map:t,alphaTest:.42,alphaToCoverage:true,side:THREE.DoubleSide,vertexColors:true,roughness:.9});
    m.onBeforeCompile=s=>{s.uniforms.uT=uT;s.uniforms.uW=HAVA.uB;s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uW;');s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float uT;').replace('#include <begin_vertex>','vec3 transformed=position;\n#ifdef USE_INSTANCING\nfloat ph=instanceMatrix[3].x*.3+instanceMatrix[3].z*.2;transformed.x+=sin(uT*1.3+ph+position.y*.4)*.012*position.y;\n#endif');
      s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
      // arkadan güneş geçirgenliği
      .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>\n{vec3 L=normalize((viewMatrix*vec4(${SUN.x},${SUN.y},${SUN.z},0.)).xyz);float b=pow(max(dot(normalize(-vViewPosition),L),0.),2.);reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.6,1.2,.45)*b*.9*(1.-uW);}`);};return m;};
  const trunkM=new THREE.MeshStandardMaterial({color:'#5a4030',roughness:.95});
  /* far>0: uzaktayken gizlenir; ince=1: araç yansımasında çizilmez (katman 1) */
  const near=[];const chunk=(list,geos,far,cs=190,ince=0)=>{const mp=new Map();for(const t of list){const k=Math.floor(t[0]/cs)+','+Math.floor(t[2]/cs);(mp.get(k)||mp.set(k,[]).get(k)).push(t);}
    const M=new THREE.Matrix4(),q=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0),p=new THREE.Vector3(),s=new THREE.Vector3();for(const a of mp.values())for(const[g,m,sh]of geos){const im=new THREE.InstancedMesh(g,m,a.length);a.forEach((t,k)=>{q.setFromAxisAngle(up,t[4]);M.compose(p.set(t[0],t[1],t[2]),q,s.set(t[3],t[3]*(t[6]||1),t[3]));im.setMatrixAt(k,M);const v=t[5];im.setColorAt(k,new THREE.Color(v*1.05,v,v*.92));});im.castShadow=sh;im.receiveShadow=true;im.computeBoundingSphere();if(ince)im.layers.set(1);G.add(im);if(far)near.push([im,far]);}};
  out.bacaKur(chunk);
  {const pine=[],cyp=[],bush=[];const ok=(x,z,m)=>{const d=dAt(x,z);if(d<m||dolu.some(q=>(q[0]-x)**2+(q[1]-z)**2<q[2]*q[2]))return false;if(z<297&&z>240&&x>-190&&x<230)return false;if(z>300&&z<345&&x>-280&&x<250)return false;return true;};
   for(let k=0;k<5200;k++){const x=OX+(R()-.5)*1500,z=OZ+(R()-.5)*1300,h=hAt(x,z);if(R()>.55||egim(x,z)>.32||!ok(x,z,33))continue;const c=fbm(x/120+50,z/120+9,3),D=dAt(x,z);if(R()>sstep(.48,.66,c)*(D<120?1:.5))continue;const t=[x,h-.3,z,.8+R()*.65,R()*6.28,.75+R()*.5];(vnoise(x/60,z/60+40)>.62?cyp:pine).push(t);if(pine.length>430)break;}
   for(let k=0;k<340;k++){const i=Math.floor(R()*n),s=R()<.5?1:-1,W=(s>0?WL:WR)[i],q=i*ds;if(q<260||q>T.L-330||(q>out.gal[0]-20&&q<out.gal[1]+20))continue;const[x,,z]=pos(i,s*(W+9+R()*16));if(!ok(x,z,24))continue;if(R()<.4)continue;const h=hAt(x,z);(R()<.45?cyp:pine).push([x,h-.3,z,.7+R()*.5,R()*6.28,.8+R()*.4]);}
   for(let k=0;k<2600;k++){const i=Math.floor(R()*n),s=R()<.5?1:-1,W=(s>0?WL:WR)[i];const[x,,z]=pos(i,s*(W+7+R()*R()*60));if(!ok(x,z,22)||(i*ds>out.gal[0]-20&&i*ds<out.gal[1]+20))continue;bush.push([x,hAt(x,z)-.15,z,.4+R()*.95,R()*6.28,.75+R()*.6]);}
   const r=rng(77),tr=new THREE.CatmullRomCurve3([[0,-1,0],[.12,1.2,.1],[-.08,2.5,.15],[.08,3.9,0]].map(p=>new THREE.Vector3(...p)));
   const pg=cards([[0,4.3,0,2.3,1.7,2.3,34,2.0],[1.3,3.6,.6,1.4,1.1,1.4,14,1.6],[-1.2,3.7,-.5,1.4,1.1,1.4,14,1.6],[.2,3.3,-1.4,1.3,1.0,1.3,11,1.5]],r);
   chunk(pine,[[pg,leafMat(leaf(76,5,true)),true],[new THREE.TubeGeometry(tr,8,.2,6),trunkM,true]],0,340);
   chunk(cyp,[[cards([[0,7.6,0,.95,6.8,.95,64,1.7],[0,3.6,0,1.1,2.6,1.1,18,1.7]],r),leafMat(leaf(70,6,true)),true]],0,340);
   chunk(bush,[[cards([[0,.5,0,1.0,.75,1.0,16,1.25]],r),leafMat(leaf(62,8,false)),false]],0,340,1);
   out.trees=pine.length+cyp.length;
   // çim tutamları
   {const[c,g]=canvas(256,64);for(let i=0;i<150;i++){const x=6+r()*244,h=.35+r()*.65;const gr=g.createLinearGradient(0,64,0,64-60*h),hu=48+r()*30,sa=32+r()*18,l=28+r()*17;gr.addColorStop(0,`hsl(${hu+12},${sa}%,${l*.42}%)`);gr.addColorStop(1,`hsl(${hu-6},${sa}%,${l*1.25}%)`);g.strokeStyle=gr;g.lineWidth=1.2+r()*1.6;g.beginPath();g.moveTo(x,64);g.quadraticCurveTo(x+r()*6-3,40,x+(r()-.5)*30,64-60*h);g.stroke();}
    const p=new THREE.PlaneGeometry(1.15,.21).translate(0,.085,0),g2=mergeGeometries([p,p.clone().rotateY(1.57)]);const N=g2.attributes.normal;for(let i=0;i<N.count;i++)N.setXYZ(i,0,1,0);g2.setAttribute('color',new THREE.BufferAttribute(new Float32Array(N.count*3).fill(1),3));
    const L=[];for(let k=0;k<105000;k++){const i=Math.floor(R()*n),s=R()<.5?1:-1,W=(s>0?WL0:WR)[i],GR=(s>0?T.GL:T.GR)[i];if(GR>.1&&W>HW+7)continue;const kb=(s>0?T.KL:T.KR)[i];const lo=HW+(kb?2.0:.75),d=lo+R()*(W-lo-.6),p=pos(i,s*d);const f=vnoise(p[0]*.061+9,p[2]*.061+9),r4=[R(),R(),R(),R(),R()];if(s>0&&PIT[i])continue;L.push([p[0]+(r4[0]-.5)*.5,p[1]-.03,p[2]+(r4[1]-.5)*.5,.55+r4[2]*.75,r4[3]*6.28,.62+f*.5+r4[4]*.18]);}
    const gm=leafMat(ctex(c,false));gm.alphaTest=.3;chunk(L,[[g2,gm,false]],105,64,1);}
   // uzak orman
   {const[c,g]=canvas(256,256);const q=rng(21);g.strokeStyle='#3a2a1e';g.lineWidth=9;g.beginPath();g.moveTo(128,256);g.quadraticCurveTo(120,190,130,110);g.stroke();for(let i=0;i<1500;i++){const a=q()*6.28,m=Math.sqrt(q()),b=Math.floor(q()*4),x=[128,82,176,128][b]+Math.cos(a)*m*[66,46,46,52][b],y=[92,112,108,66][b]+Math.sin(a)*m*[36,26,26,28][b],l=34-(y-40)*.22+q()*8;g.strokeStyle=`hsl(${66+q()*22},${28+q()*16}%,${clamp(l,9,40)}%)`;g.lineWidth=3;const e=q()*6.28;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(e)*13,y+Math.sin(e)*13);g.stroke();}
    const p=new THREE.PlaneGeometry(9.5,9.5).translate(0,4.6,0),g2=mergeGeometries([p,p.clone().rotateY(Math.PI/2)]);const N=g2.attributes.normal;for(let i=0;i<N.count;i++)N.setXYZ(i,0,.9,.3);g2.setAttribute('color',new THREE.BufferAttribute(new Float32Array(N.count*3).fill(1),3));
    const L=[];for(let k=0;k<16000&&L.length<1500;k++){const x=OX+(R()-.5)*1900,z=OZ+(R()-.5)*1900,D=dAt(x,z);if(D<120||egim(x,z)>.30)continue;const h=hAt(x,z);if(R()>sstep(.46,.66,fbm(x/150+50,z/150+9,3))*.9+.03)continue;L.push([x,h-.3,z,.45+R()*.6,R()*6.28,.7+R()*.55]);}
    chunk(L,[[g2,leafMat(ctex(c,false)),false]],0,300,1);out.forest=L.length;}
  }
  /* ---------- taş evler ve balonlar ---------- */
  out.houses=evler(G,ev);const bal=balonlar(G,uT,HAVA.uB,hAt,(x,z,m)=>pay(x,z)>m&&!dolu.some(q=>(q[0]-x)**2+(q[1]-z)**2<(q[2]+8)**2));out.balon=bal.sayi;
  const stM=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.62});stM.userData.k='st';stM.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;varying vec3 vNw;').replace('#include <begin_vertex>','#include <begin_vertex>\nvW=position;vNw=normal;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vW;varying vec3 vNw;float hh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}`)
     .replace('#include <color_fragment>',`#include <color_fragment>\n{float up=abs(vNw.y);float h=dot(vW.xz,abs(vNw.x)>abs(vNw.z)?vec2(0.,1.):vec2(1.,0.));vec2 q=up>.6?vW.xz:vec2(h,vW.y);float n1=nn(q*.6)*.6+nn(q*2.7)*.4;float st=nn(vec2(h*3.1,vW.y*.22))*(1.-up);float w=fwidth(q.x)+fwidth(q.y);float sm=max(smoothstep(.02+w,.0,abs(fract(q.x/3.)-.5)*3.),smoothstep(.02+w,.0,abs(fract(q.y/2.4)-.5)*2.4))*smoothstep(.5,.05,w);diffuseColor.rgb*=(.80+n1*.34)*(1.-.22*st)*(1.-.30*sm);}`);};
  /* birleştir */
  {const m=new THREE.Mesh(mergeGeometries(ST),stM);m.castShadow=m.receiveShadow=true;m.frustumCulled=false;G.add(m);G.add(new THREE.Mesh(mergeGeometries(EM),new THREE.MeshBasicMaterial({vertexColors:true})));}
  out.update=(t,cp)=>{uT.value=t;HAVA.uT.value=t%100;for(const[m,f]of near){const c=m.boundingSphere;m.visible=!out.noTuft&&c.center.distanceTo(cp)<f+c.radius;}};
  out.bakeFar=(hide)=>{const old=[...hide,...bal.ucan].filter(o=>o.visible);old.forEach(o=>o.visible=false);for(const[m]of near)m.visible=false;
    const cam=new THREE.OrthographicCamera(-760,760,330,-330,10,3000),c=new THREE.Vector3(20,12,-20);cam.position.copy(c).addScaledVector(SUN,1500);cam.layers.enable(1);cam.up.set(0,1,0);cam.lookAt(c);cam.updateMatrixWorld();
    const rt=new THREE.WebGLRenderTarget(4096,2048,{depthBuffer:true});rt.depthTexture=new THREE.DepthTexture(4096,2048,THREE.UnsignedIntType);rt.depthTexture.minFilter=rt.depthTexture.magFilter=THREE.NearestFilter;
    const bg=scene.background;scene.background=null;scene.overrideMaterial=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,fog:false});const au=renderer.shadowMap.autoUpdate;renderer.shadowMap.autoUpdate=false;renderer.setRenderTarget(rt);renderer.clear();renderer.render(scene,cam);renderer.setRenderTarget(null);scene.overrideMaterial=null;scene.background=bg;renderer.shadowMap.autoUpdate=au;
    FS=new THREE.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5-.00055,0,0,0,1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);FAR.uFS.value=rt.depthTexture;old.forEach(o=>o.visible=true);};
  out.skyTex=cubeRT.texture;out.SPONS=SPONS;
  G.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh){o.updateMatrix();o.matrixAutoUpdate=false;}});
  return out;
}
