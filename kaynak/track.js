// Pist geometrisi: saf matematik, three.js'e bağlı değil.
// Koordinatlar metre; x sağ, z güney, y yukarı. Sürüş yönü saat yönünün tersi.
const CP = [ // x, z, y
  [40,300,5],[160,300,5],[290,300,5],
  [385,298,5],[428,268,5.6],[424,222,7],[384,192,9],[366,150,11.5],[392,98,15],[440,48,18],[500,-20,18.5],
  [556,-110,15],[566,-210,13],[508,-292,15],[395,-318,20],[290,-280,24],
  [225,-205,23],[193,-120,19],[172,-50,15],[138,-14,13],[104,-42,12.5],[88,-120,12],[50,-215,13],[-25,-300,17],
  [-150,-345,23],[-258,-318,28],[-300,-232,29],[-252,-150,25],[-222,-70,20],
  [-270,-4,16],[-370,8,13],[-465,45,10],[-520,125,8],[-505,215,6],[-440,278,5.2],[-350,299,5],[-210,300,5],[-80,300,5]
];
export const HW = 6.6; // yarım pist genişliği
const DS = 2;

function crSpline(P, per) {
  const n = P.length, out = [];
  for (let i = 0; i < n; i++) {
    const p0 = P[(i+n-1)%n], p1 = P[i], p2 = P[(i+1)%n], p3 = P[(i+2)%n];
    const d = (a,b)=>Math.pow(Math.hypot(a[0]-b[0],a[1]-b[1]),.5);
    const t0=0,t1=t0+d(p0,p1),t2=t1+d(p1,p2),t3=t2+d(p2,p3);
    for (let k=0;k<per;k++){
      const t=t1+(t2-t1)*k/per, r=[];
      for (let c=0;c<3;c++){
        const A1=(t1-t)/(t1-t0)*p0[c]+(t-t0)/(t1-t0)*p1[c];
        const A2=(t2-t)/(t2-t1)*p1[c]+(t-t1)/(t2-t1)*p2[c];
        const A3=(t3-t)/(t3-t2)*p2[c]+(t-t2)/(t3-t2)*p3[c];
        const B1=(t2-t)/(t2-t0)*A1+(t-t0)/(t2-t0)*A2;
        const B2=(t3-t)/(t3-t1)*A2+(t-t1)/(t3-t1)*A3;
        r.push((t2-t)/(t2-t1)*B1+(t-t1)/(t2-t1)*B2);
      }
      out.push(r);
    }
  }
  return out;
}
function smoothLoop(a, w, it=1){
  const n=a.length; let s=Float64Array.from(a);
  for(let q=0;q<it;q++){ const o=new Float64Array(n);
    let sum=0; for(let k=-w;k<=w;k++) sum+=s[(k+n)%n];
    for(let i=0;i<n;i++){ o[i]=sum/(2*w+1); sum+=s[(i+w+1)%n]-s[(i-w+n)%n]; }
    s=o; }
  return s;
}
export function buildTrack(){
  const raw=crSpline(CP,40), m=raw.length;
  const cum=[0]; for(let i=1;i<=m;i++){const a=raw[i-1],b=raw[i%m];cum.push(cum[i-1]+Math.hypot(a[0]-b[0],a[1]-b[1]));}
  const L0=cum[m], n=Math.round(L0/DS);
  let X=new Float64Array(n),Z=new Float64Array(n),Y=new Float64Array(n); let j=0;
  for(let i=0;i<n;i++){const s=i*L0/n; while(cum[j+1]<s)j++; const f=(s-cum[j])/(cum[j+1]-cum[j]),a=raw[j],b=raw[(j+1)%m];
    X[i]=a[0]+(b[0]-a[0])*f;Z[i]=a[1]+(b[1]-a[1])*f;Y[i]=a[2]+(b[2]-a[2])*f;}
  X=smoothLoop(X,5,2);Z=smoothLoop(Z,5,2);Y=smoothLoop(Y,20,3);
  let L=0; for(let i=0;i<n;i++){const k=(i+1)%n;L+=Math.hypot(X[k]-X[i],Z[k]-Z[i]);}
  const ds=L/n;
  const TX=new Float64Array(n),TZ=new Float64Array(n),K=new Float64Array(n),SL=new Float64Array(n);
  for(let i=0;i<n;i++){const a=(i+n-1)%n,b=(i+1)%n;const dx=X[b]-X[a],dz=Z[b]-Z[a],l=Math.hypot(dx,dz);TX[i]=dx/l;TZ[i]=dz/l;SL[i]=(Y[b]-Y[a])/l;}
  for(let i=0;i<n;i++){const a=(i+n-1)%n,b=(i+1)%n;
    // sol = (tz,-tx); pozitif eğrilik = sola dönüş
    K[i]=((TX[b]-TX[a])*TZ[i]+(TZ[b]-TZ[a])*-TX[i])/(2*ds);}
  const Ks=smoothLoop(K,3,2);
  // bariyer mesafeleri (sol/sağ)
  let WL=new Float64Array(n),WR=new Float64Array(n);
  for(let i=0;i<n;i++){ let kmax=0,kin=0; for(let q=-45;q<=20;q++){const k=Ks[(i+q+n)%n]; if(Math.abs(k)>Math.abs(kmax))kmax=k;}
    const r=Math.min(1,Math.abs(kmax)/.016), base=HW+4.2;
    WL[i]=base+(kmax<0?r*13:r*4); WR[i]=base+(kmax>0?r*13:r*4);
  }
  WL=smoothLoop(WL,12,2);WR=smoothLoop(WR,12,2);
  for(let i=0;i<n;i++){let kl=0,kr=0;for(let q=-6;q<=6;q++){const k=Ks[(i+q+n)%n];kl=Math.max(kl,k);kr=Math.max(kr,-k);}
    if(kl>0)WL[i]=Math.min(WL[i],.72/kl); if(kr>0)WR[i]=Math.min(WR[i],.72/kr);}
  WL=smoothLoop(WL,4,1);WR=smoothLoop(WR,4,1);
  /* pit yolu: start düzlüğünün solunda. u, start çizgisine göre konum (metre, çizgiden önce eksi).
     Giriş ve çıkış ağzında sol bariyer dışa açılır; arada pist duvarı pit duvarı olur. */
  const WL0=WL.slice(),PIT=new Uint8Array(n),ys=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
  const pit={gir:-400,gec:-325,agiz:-345,burun:-235,lim0:-188,lim1:126,burun2:150,agiz2:246,cik:232,serit:16,genis:21,kutuD:20.6,hiz:27.8,kutu:[0,1,2,3,4,5].map(k=>-136.6+46.9*k)};
  const uu=i=>{const s=i*ds;return s>L/2?s-L:s;};
  // pit yolunun dış kenarı; bina önünde garaj hizası
  pit.dis=(u,w)=>u<pit.burun?w+(pit.genis-w)*ys(pit.agiz,-272,u):u>pit.burun2?w+(pit.genis-w)*(1-ys(178,pit.agiz2,u)):pit.genis+4.9*ys(-215,-163,u)*(1-ys(123,146,u));
  for(let i=0;i<n;i++){const u=uu(i);if(u>pit.agiz&&u<pit.burun||u>pit.burun2&&u<pit.agiz2){PIT[i]=1;WL[i]=pit.dis(u,WL0[i]);}}
  const T={n,L,ds,X,Y,Z,TX,TZ,K:Ks,SL,WL,WR,WL0,PIT,pit,HW};
  T.u=s=>{s=((s%L)+L)%L;return s>L/2?s-L:s;};
  T.idx=s=>((Math.floor(s/ds)%n)+n)%n;
  T.at=(s,o={})=>{ let u=s/ds; u=((u%n)+n)%n; const i=Math.floor(u)%n,k=(i+1)%n,f=u-Math.floor(u),l=(A)=>A[i]+(A[k]-A[i])*f;
    o.x=l(X);o.y=l(Y);o.z=l(Z);o.tx=l(TX);o.tz=l(TZ);const q=Math.hypot(o.tx,o.tz);o.tx/=q;o.tz/=q;o.k=l(Ks);o.slope=l(SL);o.wl=l(WL);o.wr=l(WR);o.line=T.LINE?l(T.LINE):0;o.i=i;return o;};
  // yanal konum: + sol
  T.project=(x,z,hint,o={})=>{ let best=1e18,bi=0; const range=hint==null?n:26;
    for(let q=0;q<(hint==null?n:2*range+1);q++){const i=hint==null?q:((hint-range+q)%n+n)%n;const d=(X[i]-x)**2+(Z[i]-z)**2;if(d<best){best=d;bi=i;}}
    let dx=x-X[bi],dz=z-Z[bi]; const al=dx*TX[bi]+dz*TZ[bi];
    const s=((bi*ds+al)%L+L)%L; T.at(s,o); o.s=s; o.d=(x-o.x)*o.tz-(z-o.z)*o.tx; o.i=bi; return o;};
  // ideal çizgi: en küçük eğrilik gevşetmesi
  { const st=5,c=Math.floor(n/st),lim=HW-1.35; let d=new Float64Array(c);
    const px=i=>X[i*st]+TZ[i*st]*d[i], pz=i=>Z[i*st]-TX[i*st]*d[i];
    for(let it=0;it<6000;it++)for(let i=0;i<c;i++){const a=(i+c-2)%c,b=(i+c-1)%c,e=(i+1)%c,f=(i+2)%c;
      const gx=(-px(a)+4*px(b)+4*px(e)-px(f))/6,gz=(-pz(a)+4*pz(b)+4*pz(e)-pz(f))/6;
      const nd=(gx-X[i*st])*TZ[i*st]-(gz-Z[i*st])*TX[i*st]; d[i]=Math.max(-lim,Math.min(lim,d[i]+(nd-d[i])*.9));}
    let F=new Float64Array(n);for(let i=0;i<n;i++){const u=i/st%c,a=Math.floor(u)%c;F[i]=d[a]+(d[(a+1)%c]-d[a])*(u-Math.floor(u));}
    T.LINE=smoothLoop(F,4,2);
    // çizgi eğriliği
    const LX=new Float64Array(n),LZ=new Float64Array(n);for(let i=0;i<n;i++){LX[i]=X[i]+TZ[i]*T.LINE[i];LZ[i]=Z[i]-TX[i]*T.LINE[i];}
    const LK=new Float64Array(n),w=4;for(let i=0;i<n;i++){const a=(i+n-w)%n,b=(i+w)%n;const ax=LX[i]-LX[a],az=LZ[i]-LZ[a],bx=LX[b]-LX[i],bz=LZ[b]-LZ[i];
      const cr=ax*bz-az*bx,la=Math.hypot(ax,az),lb=Math.hypot(bx,bz),lc=Math.hypot(LX[b]-LX[a],LZ[b]-LZ[a]);LK[i]=-2*cr/(la*lb*lc);}
    T.LK=smoothLoop(LK,3,1);
  }
  /* zemin bölgeleri: kerb, boyalı kaçış, çakıl (sol/sağ) */
  T.KL=new Uint8Array(n);T.KR=new Uint8Array(n);T.GL=new Float32Array(n);T.GR=new Float32Array(n);T.PL=new Uint8Array(n);T.PR=new Uint8Array(n);
  const ss=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
  for(let i=0;i<n;i++){let l=0,r=0,gl=0,gr=0;for(let q=-9;q<=9;q++){const k=Ks[(i+q+n)%n];if(k>.0062)l=1;if(k<-.0062)r=1;}
    for(let q=-22;q<=4;q++){const k=Ks[(i+q+n)%n];if(k>.009)r=1;if(k<-.009)l=1;}
    for(let q=-34;q<=6;q++){const k=Ks[(i+q+n)%n];gr=Math.max(gr,ss(.007,.012,k));gl=Math.max(gl,ss(.007,.012,-k));}
    T.KL[i]=l;T.KR[i]=r;T.GL[i]=gl;T.GR[i]=gr;}
  for(let i=0;i<n;i++){T.PL[i]=T.GL[i]>.6&&WL[i]>HW+8?1:0;T.PR[i]=T.GR[i]>.6&&WR[i]>HW+8?1:0;}
  /* düşey eğrilik: tepede hafifleme, çukurda bastırma */
  {const c=new Float64Array(n);for(let i=0;i<n;i++)c[i]=(SL[(i+3)%n]-SL[(i-3+n)%n])/(6*ds);T.VC=smoothLoop(c,6,2);}
  T.speedProfile=(g,brk)=>{const V=new Float64Array(n);for(let i=0;i<n;i++){const k=Math.abs(T.LK[i])/g;V[i]=k<=.0040?92:Math.min(92,Math.sqrt(16/(k-.0038)),Math.sqrt(42/k));}
    for(let p=0;p<2;p++)for(let i=n-1;i>=0;i--){const v=V[(i+1)%n];V[i]=Math.min(V[i],Math.sqrt(v*v+2*(brk+.0035*v*v)*ds));}
    return V;};
  /* fizikten gelen tutunma ile hız profili. lat=A+B·v², fren=C+D·v² */
  T.limitProfile=({A,B,C,D,vmax=94})=>{const V=new Float64Array(n),k=i=>Math.abs(T.LK[i]);
    for(let i=0;i<n;i++){const q=k(i)-B;V[i]=q<=1e-5?vmax:Math.min(vmax,Math.sqrt(A/q));}
    for(let p=0;p<2;p++)for(let i=n-1;i>=0;i--){const v=V[(i+1)%n],u=Math.min(1,v*v*k(i)/(A+B*v*v)),b=(C+D*v*v)*Math.sqrt(Math.max(.04,1-u*u*.92));V[i]=Math.min(V[i],Math.sqrt(v*v+2*b*ds));}
    return V;};
  return T;
}
