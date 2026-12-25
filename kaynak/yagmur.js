// Yağmur: kamera çevresinde sarmalanan damla çizgileri; hız arttıkça karşıdan gelir.
import * as THREE from 'three';
export function buildYagmur(scene){
  const N=5200,P=new Float32Array(N*6),E=new Float32Array(N*2);for(let i=0;i<N;i++){const a=[Math.random(),Math.random(),Math.random()];P.set(a,i*6);P.set(a,i*6+3);E[i*2]=0;E[i*2+1]=1;}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('e',new THREE.BufferAttribute(E,1));
  const u={t:{value:0},cp:{value:new THREE.Vector3()},vr:{value:new THREE.Vector3(1.5,-11,.6)},of:{value:new THREE.Vector3()},k:{value:1}};
  const m=new THREE.LineSegments(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:u,vertexShader:`attribute float e;uniform vec3 cp,vr,of;varying float a;const vec3 B=vec3(34.,16.,34.);void main(){vec3 p=mod(position*B+of-cp+B*.5,B)-B*.5+cp;float d=length(p-cp);p+=vr*e*.026;a=(e>.5?.0:1.)*smoothstep(17.,7.,d)*smoothstep(.7,2.5,d);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,fragmentShader:`varying float a;uniform float k;void main(){gl_FragColor=vec4(.66,.72,.80,a*.34*k);}`}));m.frustumCulled=false;m.renderOrder=7;m.visible=false;scene.add(m);
  const off=new THREE.Vector3();
  return{m,update(dt,cam,vx,vz,g){m.visible=g>.01;if(!m.visible)return;g=Math.min(1,g);m.geometry.setDrawRange(0,Math.round(N*(.25+.75*g))*2);off.x+=1.5*dt;off.y-=11*dt;off.z+=.6*dt;off.x%=34;off.y%=16;off.z%=34;u.of.value.copy(off);u.cp.value.copy(cam.position);u.vr.value.set(1.5-vx*.55,-11,.6-vz*.55);u.k.value=g;}};
}
