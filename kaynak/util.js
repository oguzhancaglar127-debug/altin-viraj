import * as THREE from 'three';
export const clamp=(x,a,b)=>x<a?a:x>b?b:x, lerp=(a,b,t)=>a+(b-a)*t, sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
export function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const h2=(x,y)=>{let n=Math.imul(x,374761393)+Math.imul(y,668265263);n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296;};
export function vnoise(x,y,per){const xi=Math.floor(x),yi=Math.floor(y),f=x-xi,g=y-yi,u=f*f*(3-2*f),v=g*g*(3-2*g),w=per?q=>((q%per)+per)%per:q=>q;
  const a=h2(w(xi),w(yi)),b=h2(w(xi+1),w(yi)),c=h2(w(xi),w(yi+1)),d=h2(w(xi+1),w(yi+1));return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;}
export function fbm(x,y,o=4,per){let s=0,a=.5,t=0;for(let i=0;i<o;i++){s+=a*vnoise(x,y,per);t+=a;x*=2;y*=2;if(per)per*=2;a*=.5;}return s/t;}
export function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d')];}
export function ctex(c,rep=true,srgb=true,an=8){const t=new THREE.CanvasTexture(c);if(rep)t.wrapS=t.wrapT=THREE.RepeatWrapping;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=an;return t;}
// f(x,y)->[r,g,b] 0..255
export function pix(n,f,srgb=true){const[c,g]=canvas(n,n),d=g.createImageData(n,n);let k=0;for(let y=0;y<n;y++)for(let x=0;x<n;x++){const q=f(x,y);d.data[k++]=q[0];d.data[k++]=q[1];d.data[k++]=q[2];d.data[k++]=255;}g.putImageData(d,0,0);return ctex(c,true,srgb);}
export function normalFrom(n,hf,s){const H=new Float32Array(n*n);for(let y=0;y<n;y++)for(let x=0;x<n;x++)H[y*n+x]=hf(x,y);const at=(x,y)=>H[((y+n)%n)*n+(x+n)%n];
  return pix(n,(x,y)=>{const dx=(at(x-1,y)-at(x+1,y))*s,dy=(at(x,y-1)-at(x,y+1))*s,l=Math.hypot(dx,dy,1);return[(dx/l*.5+.5)*255,(-dy/l*.5+.5)*255,(1/l*.5+.5)*255];},false);}
export const FONT='"Avenir Next Condensed","Altin Baslik","Arial Narrow","Roboto Condensed",Arial,sans-serif';
export const SKY_GLSL=`
const vec3 SUN=vec3(0.9302,0.3351,0.1500);
vec3 skyGrad(vec3 d){
  float s=max(dot(d,SUN),0.),h=clamp(d.y,0.,1.);
  vec3 zen=vec3(.085,.20,.46),mid=vec3(.38,.44,.62),hor=mix(vec3(.76,.51,.52),vec3(1.14,.67,.38),pow(s*.5+.5*(dot(d,SUN)*.5+.5),2.2));
  vec3 c=mix(hor,mid,smoothstep(0.,.26,h));c=mix(c,zen,smoothstep(.16,.85,h));
  c+=vec3(1.,.55,.22)*(pow(s,7.)*.28+pow(s,48.)*.55)+vec3(1.,.8,.55)*pow(s,420.)*1.6;
  return c;}
`;
export const SUN=new THREE.Vector3(0.9302,0.3351,0.1500);
