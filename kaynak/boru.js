// Çizim hattı: HDR sahne (4x MSAA) + ortam gölgesi + güneş ışınları + ışıma + hareket bulanıklığı + renk
import * as THREE from 'three';
const VS='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const HASH='float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}';
export function makePipe(R){
  const mk=(d=false,s=0,o={})=>{const t=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,samples:s,depthBuffer:d,...o});return t;};
  const main=mk(true,4);main.depthTexture=new THREE.DepthTexture(4,4,THREE.UnsignedIntType);
  const ao=mk(),ao2=mk(),ray=mk(),mips=[0,1,2,3,4,5].map(()=>mk());
  const quad=new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3)).setAttribute('uv',new THREE.Float32BufferAttribute([0,0,2,0,0,2],2)));quad.frustumCulled=false;
  const qs=new THREE.Scene();qs.add(quad);const qc=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  const mat=(fs,u)=>new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:fs,uniforms:u,depthTest:false,depthWrite:false});
  const px={value:new THREE.Vector2()},fr={value:new THREE.Vector2()},nf={value:new THREE.Vector2(.25,7500)},pj={value:new THREE.Vector4()},D={value:main.depthTexture},sun={value:new THREE.Vector3()},tt={value:0},asp={value:1.6};
  const LIN='uniform sampler2D D;uniform vec2 nf;float lin(vec2 u){float z=texture2D(D,u).r;return nf.x*nf.y/(nf.y-z*(nf.y-nf.x));}';
  const mAO=mat(LIN+HASH+`varying vec2 vUv;uniform vec4 pj;uniform vec2 px,fr;uniform float t;
    vec3 P(vec2 u){u=(floor(u*fr-.25)+.5)/fr;float z=lin(u);return vec3((u*2.-1.)*pj.xy*z,-z);}
    void main(){vec3 p=P(vUv);float z=-p.z;if(z>170.){gl_FragColor=vec4(1.,z,0.,1.);return;}
      vec3 r=P(vUv+vec2(px.x,0.))-p,l=p-P(vUv-vec2(px.x,0.)),u=P(vUv+vec2(0.,px.y))-p,d=p-P(vUv-vec2(0.,px.y));
      vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(d.z)?u:d));
      float rad=mix(.75,2.4,smoothstep(8.,60.,z));vec2 sr=rad/(pj.xy*z)*.5;sr=min(sr,vec2(.11,.11*pj.x/pj.y));if(sr.y<px.y*1.5){gl_FragColor=vec4(1.,z,0.,1.);return;}
      float a=ign(gl_FragCoord.xy)*6.2832,o=0.;const int N=11;
      for(int i=0;i<N;i++){float k=(float(i)+.6)/float(N);a+=2.39996;vec2 su=vUv+vec2(cos(a),sin(a))*sr*k;if(su.x<0.||su.y<0.||su.x>1.||su.y>1.)continue;vec3 q=P(su)-p;float L=length(q);o+=max(0.,dot(q,n)/(L+.001)-.10-.0015*z)*smoothstep(rad*1.5,rad*.35,L);}
      gl_FragColor=vec4(clamp(1.-o/float(N)*2.7,0.,1.),z,0.,1.);}`,{D,nf,pj,px,fr,t:tt});
  const mBl=mat(`varying vec2 vUv;uniform sampler2D A;uniform vec2 px;void main(){vec2 c=texture2D(A,vUv).rg;float s=0.,w=0.;for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){vec2 q=texture2D(A,vUv+(vec2(x,y)+.5)*px).rg;float k=max(.0001,1.-abs(q.g-c.g)/(c.g*.03+.12));s+=q.r*k;w+=k;}gl_FragColor=vec4(s/w,c.g,0.,1.);}`,{A:{value:ao.texture},px});
  const mRay=mat(HASH+`varying vec2 vUv;uniform sampler2D S,D;uniform vec3 sun;uniform float asp;
    void main(){if(sun.z<=0.){gl_FragColor=vec4(0.);return;}vec2 d=(sun.xy-vUv);float L=length(d*vec2(asp,1.));d*=min(1.,.75/max(L,.001));float j=ign(gl_FragCoord.xy),o=0.,w=0.;
     for(int i=0;i<22;i++){float k=(float(i)+j)/22.;vec2 u=vUv+d*k;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;float g=1.-k*.55;w+=g;float sk=step(.99999,texture2D(D,u).r);vec2 e=(u-sun.xy)*vec2(asp,1.);o+=sk*g*exp(-dot(e,e)*7.);}
     o/=max(w,8.);gl_FragColor=vec4(vec3(o*exp(-L*1.35)*sun.z),1.);}`,{S:{value:main.texture},D,sun,asp});
  /* ıslak zeminde ekran uzayı yansıması: yalnız alfası 1'i aşan (ıslak) piksellerde çalışır */
  const up={value:new THREE.Vector3(0,1,0)},camW={value:new THREE.Matrix4()},ssr=mk(),dk={value:0};
  const mSsr=mat(LIN+HASH+`varying vec2 vUv;uniform sampler2D S;uniform vec4 pj;uniform vec3 up;uniform float t;uniform mat4 cw;
    float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
    void main(){float a=texture2D(S,vUv).a-1.;gl_FragColor=vec4(0.);if(a<.05)return;float z=lin(vUv);if(z>420.)return;vec3 p=vec3((vUv*2.-1.)*pj.xy*z,-z),v=normalize(p);
      vec3 wp=(cw*vec4(p,1.)).xyz;float ps=smoothstep(.45,1.,a);vec2 g=vec2(nn(wp.xz*3.1+t*.9)-.5,nn(wp.zx*3.7-t*.8+5.)-.5)*mix(.075,.016,ps)*smoothstep(160.,6.,z);
      vec3 n=normalize(up+(transpose(mat3(cw))*vec3(g.x,0.,g.y)));vec3 r=reflect(v,n);float f=.05+.95*pow(1.-clamp(dot(-v,n),0.,1.),4.);
      float st=max(.12,z*.022),j=ign(gl_FragCoord.xy+fract(t)*61.),k=st*(.4+j);vec2 hu=vec2(-1.);float pk=0.;
      for(int i=0;i<26;i++){vec3 q=p+r*k;if(q.z>-.3)break;vec2 u2=q.xy/(pj.xy*-q.z)*.5+.5;if(u2.x<0.||u2.x>1.||u2.y<0.||u2.y>1.)break;float d=-q.z-lin(u2);
        if(d>0.&&d<st*2.2+.25+k*.10){float lo=pk,hi=k;for(int b=0;b<5;b++){float m=(lo+hi)*.5;vec3 w=p+r*m;vec2 u3=w.xy/(pj.xy*-w.z)*.5+.5;if(-w.z-lin(u3)>0.){hi=m;hu=u3;}else lo=m;}if(hu.x<0.)hu=u2;break;}pk=k;st*=1.17;k+=st;}
      if(hu.x<0.)return;vec4 c=texture2D(S,hu);vec2 e=smoothstep(vec2(0.),vec2(.09),hu)*smoothstep(vec2(0.),vec2(.09),1.-hu);float al=clamp(f*(.35+.65*a)*1.25,0.,.92)*smoothstep(.05,.35,a)*e.x*e.y*smoothstep(420.,260.,z);gl_FragColor=vec4(min(c.rgb,vec3(9.))*al,al);}`,{S:{value:main.texture},D,nf,pj,up,t:tt,cw:camW});
  const src={value:null},tx={value:new THREE.Vector2()},first={value:0};
  const mDn=mat(`varying vec2 vUv;uniform sampler2D S;uniform vec2 tx;uniform float first;vec3 g(vec2 o){vec3 c=min(texture2D(S,vUv+o*tx).rgb,vec3(40.));if(first>.5){float l=max(c.r,max(c.g,c.b));c*=max(0.,l-1.15)/max(l,.001)/(1.+l*.05);}return c;}
     void main(){vec3 c=g(vec2(0.))*.25+(g(vec2(-1.))+g(vec2(1.))+g(vec2(-1.,1.))+g(vec2(1.,-1.)))*.1225+(g(vec2(-2.,0.))+g(vec2(2.,0.))+g(vec2(0.,2.))+g(vec2(0.,-2.)))*.065;gl_FragColor=vec4(c,1.);}`,{S:src,tx,first});
  const wt={value:1};const mUp=mat(`varying vec2 vUv;uniform sampler2D S;uniform vec2 tx;uniform float w;void main(){vec3 c=texture2D(S,vUv).rgb*.25;for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);c+=texture2D(S,vUv+o*tx).rgb*.0625;c+=texture2D(S,vUv+(i==0?vec2(1.,0.):i==1?vec2(-1.,0.):i==2?vec2(0.,1.):vec2(0.,-1.))*tx).rgb*.125;}gl_FragColor=vec4(c*w,1.);}`,{S:src,tx,w:wt});mUp.blending=THREE.CustomBlending;mUp.blendSrc=THREE.OneFactor;mUp.blendDst=THREE.OneFactor;mUp.transparent=true;
  const u={S:{value:main.texture},B:{value:mips[0].texture},A:{value:ao2.texture},Y:{value:ray.texture},X:{value:ssr.texture},wt:{value:0},ss:dk,dr:{value:0},isl:{value:0},px2:{value:new THREE.Vector2()},D,nf,sun,asp,t:tt,re:{value:new THREE.Matrix4()},mb:{value:0},fade:{value:1},hurt:{value:0},expo:{value:1},spd:{value:0},aoK:{value:1}};
  const mFin=mat(LIN+HASH+`varying vec2 vUv;uniform sampler2D S,B,A,Y,X;uniform vec2 px2;uniform float wt,ss,dr;uniform mat4 re;uniform float mb,fade,hurt,expo,t,asp,spd,aoK;uniform vec3 sun;
    vec3 aces(vec3 x){const mat3 A1=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),B1=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=A1*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(B1*x,0.,1.);}
    float disc(vec2 p,vec2 c,float r){return smoothstep(r,r*.82,length((p-c)*vec2(asp,1.)));}
    vec2 damla(vec2 uv){vec2 o=vec2(0.);for(int l=0;l<2;l++){float sc=l==0?9.:17.;vec2 g=uv*vec2(sc*asp,sc);float id0=floor(g.x);g.y+=t*(.10+.22*h21(vec2(id0,3.)))*(l==0?1.:.35)+h21(vec2(id0,9.))*7.;vec2 i=floor(g),q=fract(g)-.5;float h=h21(i+float(l)*31.);if(h<.62)continue;vec2 c=(vec2(h21(i+2.),h21(i+5.))-.5)*.5;vec2 d=(q-c)*vec2(1.,.8);float r=.09+.13*h21(i+8.),L=length(d);o-=d/r*smoothstep(r,r*.55,L)*.028*(l==0?1.:.6);}return o;}
    void main(){vec2 U=vUv;if(dr>0.)U=clamp(vUv+damla(vUv)*dr,.001,.999);float z=texture2D(D,U).r,Lz=nf.x*nf.y/(nf.y-z*(nf.y-nf.x));vec3 c;vec2 e0=U-.5;float e=length(e0*vec2(1.,.8));
      vec2 v=vec2(0.);float own=clamp(texture2D(S,U).a,0.,1.);if(mb>0.&&own>.02){vec4 q=re*vec4(U*2.-1.,z*2.-1.,1.);v=(U-(q.xy/q.w*.5+.5))*mb;float m=length(v);v*=min(m,.040)/max(m,1e-6);}
      float px=length(v)*1000.;
      if(px>1.2){float j=ign(gl_FragCoord.xy+fract(t)*77.)-.5,w=0.;c=vec3(0.);for(int i=0;i<9;i++){vec2 p=U+v*((float(i)+j)/8.-.5);vec4 q=texture2D(S,p);float k=step(.98,q.a);c+=min(q.rgb,vec3(20.))*k;w+=k;}vec3 c0=texture2D(S,U).rgb;c=w>0.?mix(c0,c/w,own):c0;}
      else{float ab=.0011*smoothstep(.28,.8,e)*(1.+spd);c.r=texture2D(S,U+e0*ab).r;c.g=texture2D(S,U).g;c.b=texture2D(S,U-e0*ab).b;vec3 n4=(min(texture2D(S,U+vec2(px2.x,0.)).rgb,vec3(6.))+min(texture2D(S,U-vec2(px2.x,0.)).rgb,vec3(6.))+min(texture2D(S,U+vec2(0.,px2.y)).rgb,vec3(6.))+min(texture2D(S,U-vec2(0.,px2.y)).rgb,vec3(6.)))*.25;vec3 df=clamp(c-n4,-.22,.22);c=max(c+df*.34,c*.6);}
      if(ss>0.){vec4 y=vec4(0.);float w=0.;for(int i=-3;i<=3;i++){float g=exp(-float(i*i)*.16);y+=texture2D(X,U+vec2(0.,float(i)*px2.y*2.6))*g;w+=g;}y=y/w*step(1.02,texture2D(S,U).a);c=c*(1.-y.a)+y.rgb*.96;}
      float ao=texture2D(A,U).r;float lm=dot(c,vec3(.3,.6,.1));ao=mix(ao,1.,smoothstep(.9,3.5,lm)*.75+(1.-aoK));c*=mix(vec3(ao*ao*.55+ao*.45),vec3(1.),vec3(.0,.03,.07)*(1.-ao));
      c+=texture2D(B,U).rgb*.16;
      float ry=texture2D(Y,U).r;c+=ry*vec3(1.25,.78,.42)*.62;
      if(sun.z>0.){float fl=texture2D(Y,clamp(sun.xy,0.,1.)).r*step(0.,sun.x)*step(sun.x,1.)*step(0.,sun.y)*step(sun.y,1.);vec2 s=sun.xy,m=vec2(.5)-s;vec2 q=(U-s)*vec2(asp,1.);float L=length(q),an=atan(q.y,q.x);
        c+=fl*vec3(1.,.66,.36)*(.07*pow(max(0.,sin(an*7.+1.)),20.)*exp(-L*4.)+.06*exp(-abs(q.y)*90.)*exp(-abs(q.x)*2.2));
        c+=fl*(vec3(.05,.026,.01)*disc(U,s+m*1.35,.045)+vec3(.008,.02,.024)*disc(U,s+m*1.62,.10)+vec3(.03,.018,.045)*disc(U,s+m*.62,.03));}
      c=aces(c*expo*(1.+.10*wt));c=pow(c,vec3(1./2.2));
      float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,1.16-.20*wt);c=mix(c,c*c*(3.-2.*c),.20);c+=mix(vec3(.004,.006,.020),vec3(.016,.004,-.018),smoothstep(0.,.9,l))*(1.-wt)+vec3(-.006,.0,.010)*wt;
      c*=1.-.32*pow(smoothstep(.34,.95,length(e0*vec2(1.05,1.))),1.6);c=mix(c,vec3(.75,.05,.02),hurt*smoothstep(.3,.8,e)*.45);
      c+=(h21(gl_FragCoord.xy+fract(t*7.)*91.)-.5)*.014;gl_FragColor=vec4(c*fade,1.);}`,u);
  const pass=(m,t)=>{quad.material=m;R.setRenderTarget(t);R.render(qs,qc);};
  const pv=new THREE.Matrix4(),cur=new THREE.Matrix4();let W=4,H=4,has=false;
  return{u,sun,tt,main,cut(){has=false;},
    setSize(w,h){W=Math.max(8,Math.floor(w));H=Math.max(8,Math.floor(h));main.setSize(W,H);const a=W>>1,b=H>>1;ao.setSize(a,b);ao2.setSize(a,b);px.value.set(1/a,1/b);fr.value.set(W,H);ray.setSize(W>>2,H>>2);ssr.setSize(a,b);u.px2.value.set(1/W,1/H);mips.forEach((m,i)=>m.setSize(Math.max(2,W>>(i+1)),Math.max(2,H>>(i+1))));asp.value=W/H;},
    samples(n){if(main.samples!==n){main.samples=n;main.dispose();}},
    render(scene,cam,dt){
      R.setRenderTarget(main);R.clear();R.render(scene,cam);const au=R.shadowMap.autoUpdate;R.shadowMap.autoUpdate=false;
      nf.value.set(cam.near,cam.far);pj.value.set(1/cam.projectionMatrix.elements[0],1/cam.projectionMatrix.elements[5],0,0);
      cur.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);if(has)u.re.value.copy(cur).invert().premultiply(pv);else u.re.value.identity();pv.copy(cur);has=true;
      if(dk.value>0){up.value.set(0,1,0).transformDirection(cam.matrixWorldInverse);camW.value.copy(cam.matrixWorld);pass(mSsr,ssr);}
      pass(mAO,ao);pass(mBl,ao2);pass(mRay,ray);
      for(let i=0;i<6;i++){const s=i?mips[i-1]:main;src.value=s.texture;tx.value.set(1/s.width,1/s.height);first.value=i?0:1;pass(mDn,mips[i]);}
      const ac=R.autoClear;R.autoClear=false;for(let i=5;i>0;i--){src.value=mips[i].texture;tx.value.set(1/mips[i].width,1/mips[i].height);wt.value=.9;pass(mUp,mips[i-1]);}R.autoClear=ac;
      pass(mFin,null);R.shadowMap.autoUpdate=au;}};
}
