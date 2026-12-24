import * as THREE from 'three';
import {SKY_GLSL} from './util.js';
export function buildFx(scene){
  /* lastik izi */
  const NQ=7200,P=new Float32Array(NQ*12),A=new Float32Array(NQ*4),I=new Uint32Array(NQ*6);for(let i=0;i<NQ;i++)I.set([i*4,i*4+1,i*4+2,i*4+1,i*4+3,i*4+2],i*6);
  const g=new THREE.BufferGeometry(),pa=new THREE.BufferAttribute(P,3).setUsage(THREE.DynamicDrawUsage),aa=new THREE.BufferAttribute(A,1).setUsage(THREE.DynamicDrawUsage);g.setAttribute('position',pa);g.setAttribute('a',aa);g.setIndex(new THREE.BufferAttribute(I,1));
  const sk=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,vertexShader:'attribute float a;varying float v;void main(){v=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying float v;void main(){gl_FragColor=vec4(.012,.011,.012,v);}'}));sk.frustumCulled=false;sk.renderOrder=1;scene.add(sk);
  let q=0;const last=new Map();
  const skid=(id,x,y,z,nx,nz,w,al)=>{const l=last.get(id);if(al<=.02){last.delete(id);return;}const c=[x+nx*w,y,z+nz*w,x-nx*w,y,z-nz*w];
    if(l){const d=(l.x-x)**2+(l.z-z)**2;if(d<.16)return;if(d<30){const o=q*12;P.set(l.c,o);P.set(c,o+6);A.set([l.al,l.al,al,al],q*4);pa.addUpdateRange(o,12);aa.addUpdateRange(q*4,4);pa.needsUpdate=aa.needsUpdate=true;q=(q+1)%NQ;}}
    last.set(id,{x,z,c,al});};
  /* duman ve toz */
  const N=2600,pp=new Float32Array(N*3),pc=new Float32Array(N*4),ps=new Float32Array(N*2),S=[];for(let i=0;i<N;i++)S.push({l:0});
  const pg=new THREE.BufferGeometry();const B=[['position',pp,3],['c',pc,4],['s',ps,2]].map(([k,a,n])=>{const b=new THREE.BufferAttribute(a,n).setUsage(THREE.DynamicDrawUsage);pg.setAttribute(k,b);return b;});
  const pm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{h:{value:900}},vertexShader:'attribute vec4 c;attribute vec2 s;varying vec4 vc;varying float r;uniform float h;void main(){vc=c;r=s.y;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(520.,s.x*h*projectionMatrix[1][1]*.5/max(.1,-m.z));vc.a*=smoothstep(.6,3.,-m.z);}',
    fragmentShader:`varying vec4 vc;varying float r;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){vec2 p=gl_PointCoord-.5;float c=cos(r),s=sin(r);vec2 q=mat2(c,s,-s,c)*p;float k=n(q*5.+r*9.)*.6+n(q*11.+r*5.)*.4;float a=smoothstep(.5,.08,length(p)+(.5-k)*.24)*vc.a;if(a<.004)discard;float l=.75+.5*smoothstep(-.4,.4,-p.y+p.x*.5)+(k-.5)*.5;gl_FragColor=vec4(vc.rgb*l,a);}`});
  const pts=new THREE.Points(pg,pm);pts.frustumCulled=false;pts.renderOrder=5;scene.add(pts);let pi=0;
  const puff=(x,y,z,vx,vy,vz,size,grow,life,c,a)=>{const s=S[pi];pi=(pi+1)%N;Object.assign(s,{x,y,z,vx,vy,vz,size,grow,life,l:life,c,a,r:Math.random()*6.28});};
  /* kıvılcım */
  const M=700,lp=new Float32Array(M*6),lc=new Float32Array(M*6),K=[];for(let i=0;i<M;i++)K.push({l:0});const lg=new THREE.BufferGeometry(),l1=new THREE.BufferAttribute(lp,3).setUsage(THREE.DynamicDrawUsage),l2=new THREE.BufferAttribute(lc,3).setUsage(THREE.DynamicDrawUsage);lg.setAttribute('position',l1);lg.setAttribute('color',l2);
  const ls=new THREE.LineSegments(lg,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));ls.frustumCulled=false;ls.renderOrder=6;scene.add(ls);let ki=0;
  const spark=(x,y,z,vx,vy,vz)=>{const s=K[ki];ki=(ki+1)%M;const l=.25+Math.random()*.5;Object.assign(s,{x,y,z,vx,vy,vz,l,life:l,g:y});};
  const update=(dt,h)=>{pm.uniforms.h.value=h;for(let i=0;i<N;i++){const s=S[i];if(s.l>0){s.l-=dt;const f=Math.exp(-dt*1.8);s.vx*=f;s.vz*=f;s.vy=s.vy*f+dt*.25;s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;s.size+=s.grow*dt;const k=Math.max(0,s.l/s.life);pp[i*3]=s.x;pp[i*3+1]=s.y;pp[i*3+2]=s.z;pc[i*4]=s.c[0];pc[i*4+1]=s.c[1];pc[i*4+2]=s.c[2];pc[i*4+3]=s.a*k*Math.min(1,(1-k)*9);ps[i*2]=s.size;ps[i*2+1]=s.r+(1-k)*.8;}else{pc[i*4+3]=0;ps[i*2]=0;}}B.forEach(b=>b.needsUpdate=true);
    for(let i=0;i<M;i++){const s=K[i],o=i*6;if(s.l>0){s.l-=dt;s.vy-=9.8*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;if(s.y<s.g-.0){s.y=s.g;s.vy*=-.4;}const k=Math.max(0,s.l/s.life),t=.018;lp.set([s.x,s.y,s.z,s.x-s.vx*t,s.y-s.vy*t,s.z-s.vz*t],o);lc.set([14*k,6*k*k,1.5*k*k,8*k,2.2*k*k,.3*k],o);}else{lp.fill(0,o,o+6);lc.fill(0,o,o+6);}}l1.needsUpdate=l2.needsUpdate=true;};
  const clear=()=>{A.fill(0);aa.needsUpdate=true;last.clear();S.forEach(s=>s.l=0);K.forEach(s=>s.l=0);};
  return{skid,puff,spark,update,clear};
}
