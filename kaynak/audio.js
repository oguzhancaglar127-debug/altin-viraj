// Tüm sesler kodla üretilir; ses dosyası yok.
export function buildAudio(){
  const AC=window.AudioContext||window.webkitAudioContext;let ac=null,o={ready:false,muted:false};
  const noise=(sec,f)=>{const b=ac.createBuffer(1,ac.sampleRate*sec,ac.sampleRate),d=b.getChannelData(0);let l=0;for(let i=0;i<d.length;i++){const w=Math.random()*2-1;l=f?l*f+w*(1-f):w;d[i]=l;}if(f){let m=0;for(const v of d)m=Math.max(m,Math.abs(v));for(let i=0;i<d.length;i++)d[i]/=m;}return b;};
  // bir V6 motor döngüsü: her ateşleme egzoz rezonanslarını uyarır
  const engineBuf=(rpm,form,rough,seed)=>{const sr=ac.sampleRate,fire=rpm/20,per=sr/fire,cyc=24,n=Math.round(per*6*cyc),b=ac.createBuffer(1,n,sr),d=b.getChannelData(0);let r=seed;const rnd=()=>(r=(r*16807)%2147483647)/2147483647;const cyl=[...Array(6)].map((_,i)=>.78+rnd()*.44+(i%2?.12:-.06));
    for(let k=0;k<6*cyc;k++){const st=k*per+(k%2?per*.035:0),amp=cyl[k%6]*(1-rough/2+rnd()*rough),ln=Math.min(n,Math.round(per*5));for(let i=0;i<ln;i++){const t=i/sr;let v=0;for(const[f,a,q]of form)v+=a*Math.exp(-t*q)*Math.sin(6.2832*f*t);v+=(rnd()-.5)*.55*Math.exp(-t*1500);d[(Math.round(st)+i)%n]+=v*amp;}}
    let m=0,mean=0;for(const v of d)mean+=v;mean/=n;for(let i=0;i<n;i++){d[i]-=mean;m=Math.max(m,Math.abs(d[i]));}for(let i=0;i<n;i++)d[i]=Math.tanh(d[i]/m*2.4)*.8;return b;};
  const loop=(buf,out,g=0)=>{const s=ac.createBufferSource();s.buffer=buf;s.loop=true;const v=ac.createGain();v.gain.value=g;s.connect(v).connect(out);s.start(0,Math.random()*buf.duration);return{s,g:v.gain,r:s.playbackRate};};
  const fil=(t,f,q=.7)=>{const b=ac.createBiquadFilter();b.type=t;b.frequency.value=f;b.Q.value=q;return b;};
  const set=(p,v,k=.03)=>p.setTargetAtTime(v,ac.currentTime,k);
  o.start=()=>{if(ac){ac.resume();return;}if(!AC)return;ac=new AC();
    const cmp=ac.createDynamicsCompressor();cmp.threshold.value=-14;cmp.ratio.value=5;const master=o.master=ac.createGain();master.gain.value=o.muted?0:.8;cmp.connect(master).connect(ac.destination);
    // galeri yankısı
    const ir=ac.createBuffer(2,ac.sampleRate*1.1,ac.sampleRate);for(let c=0;c<2;c++){const d=ir.getChannelData(c);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,3.2);}const cv=ac.createConvolver();cv.buffer=ir;const wet=ac.createGain();wet.gain.value=.05;cv.connect(wet).connect(cmp);o.wet=wet.gain;
    const bus=ac.createGain();bus.connect(cmp);bus.connect(cv);
    const lo=engineBuf(6000,[[170,1,130],[410,.7,220],[930,.35,420],[2100,.16,800]],.35,71),hi=engineBuf(10500,[[260,.8,160],[690,.9,280],[1500,.55,520],[3300,.30,1100],[5200,.12,1800]],.22,133);
    const lp=o.lp=fil('lowpass',3000,.9),pk=fil('peaking',1300,1.1);pk.gain.value=5;const low=fil('lowshelf',180);low.gain.value=5;lp.connect(pk).connect(low);const eg=o.eg=ac.createGain();eg.gain.value=0;{const lk=ac.createGain(),lo=ac.createOscillator(),lg=ac.createGain();lk.gain.value=1;lo.type='square';lo.frequency.value=17;lg.gain.value=0;lo.connect(lg).connect(lk.gain);lo.start();o.lim=lg.gain;low.connect(lk).connect(eg);eg.connect(bus);}
    o.e1=loop(lo,lp);o.e2=loop(hi,lp);
    const wh=ac.createOscillator();wh.type='sine';const wg=ac.createGain();wg.gain.value=0;wh.connect(wg).connect(bus);wh.start();o.wh=wh.frequency;o.whg=wg.gain;
    const nz=noise(2),nb=noise(2,.96);
    const wf=o.wf=fil('bandpass',700,.5);wf.connect(bus);o.wind=loop(nz,wf);
    const sf=o.sf=fil('bandpass',1150,5),s2=fil('bandpass',2300,6);sf.connect(bus);s2.connect(bus);o.sc=loop(nz,sf);o.sc2=loop(nz,s2);o.s2=s2;
    const kf=fil('lowpass',420);kf.connect(bus);o.kerb=loop(nb,kf);const kl=ac.createOscillator();kl.type='square';kl.frequency.value=30;o.kf=kl.frequency;const kd=ac.createGain();kd.gain.value=0;kl.connect(kd).connect(kf);kl.start();o.kg=kd.gain;
    const gf=fil('lowpass',900);gf.connect(bus);o.grs=loop(nz,gf);
    const cf=fil('bandpass',900,.6);cf.connect(cmp);o.crowd=loop(nb,cf);
    o.riv=[0,1,2].map(i=>{const f=fil('lowpass',1500),p=ac.createStereoPanner();f.connect(p).connect(bus);const l=loop(i%2?lo:hi,f);l.f=f;l.p=p.pan;l.base=i%2?6000:10500;return l;});
    const rf=fil('bandpass',2600,.35);rf.connect(cmp);o.rain=loop(nz,rf);
    o.nz=nz;o.bus=bus;o.ready=true;};
  o.mute=()=>{o.muted=!o.muted;if(ac)set(o.master.gain,o.muted?0:.8);return o.muted;};
  o.pause=p=>{if(ac)p?ac.suspend():ac.resume();};
  o.engine=(rpm,th,v,on,gal)=>{if(!o.ready)return;const k=Math.min(1,Math.max(0,(rpm-5200)/4200));set(o.e1.r,rpm/6000,.015);set(o.e2.r,rpm/10500,.015);set(o.e1.g,(1-k)*.9+.12,.03);set(o.e2.g,k*.85,.03);set(o.lp.frequency,900+th*6200+rpm*.18,.05);set(o.eg.gain,on?(.17+th*.27):0,.05);set(o.wh,rpm*.62,.03);set(o.whg,on?(.006+.012*th)*k:0);set(o.wind.g,Math.min(.22,v*v/8464*.22));set(o.wf.frequency,400+v*11);set(o.wet,gal?.55:.05,.12);};
  o.tyre=(slip,kerb,grass,v)=>{if(!o.ready)return;set(o.sc.g,slip*1.1,.04);set(o.sc2.g,slip*.45,.04);set(o.sf.frequency,900+slip*380+v*3,.05);set(o.s2.frequency,1900+slip*700,.05);set(o.kerb.g,kerb*.5,.02);set(o.kg,kerb*.5,.02);set(o.kf,Math.max(12,v*1.4),.02);set(o.grs.g,grass*.4,.04);};
  o.yagmur=v=>{if(o.ready)set(o.rain.g,v,.3);};
  // pit: bijon tabancası ve hız sınırlayıcının kesik sesi
  o.tabanca=(g=0)=>{if(!o.ready)return;const s=ac.createOscillator(),n=ac.createBufferSource(),t=ac.currentTime+g,f=fil('bandpass',1500,1.4),v=ac.createGain();s.type='sawtooth';s.frequency.setValueAtTime(170,t);s.frequency.exponentialRampToValueAtTime(620+Math.random()*160,t+.10);s.frequency.exponentialRampToValueAtTime(250,t+.36);n.buffer=o.nz;const nv=ac.createGain();nv.gain.value=.5;n.connect(nv).connect(f);s.connect(f);v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(.22,t+.02);v.gain.setValueAtTime(.22,t+.26);v.gain.exponentialRampToValueAtTime(.001,t+.40);f.connect(v).connect(o.bus);s.start(t);n.start(t,Math.random());s.stop(t+.42);n.stop(t+.42);};
  o.sinir=a=>{if(o.ready)set(o.lim,a?.34:0,.03);};
  o.parca=k=>{if(!o.ready)return;for(let i=0;i<3+k*4;i++){const s=ac.createBufferSource();s.buffer=o.nz;s.playbackRate.value=.7+Math.random()*1.2;const f=fil('bandpass',900+Math.random()*3800,5+Math.random()*7);s.connect(f);const t0=ac.currentTime+Math.random()*.5;s.start(t0,Math.random());const v=ac.createGain();v.gain.setValueAtTime(0,t0);v.gain.linearRampToValueAtTime(.35*k,t0+.002);v.gain.exponentialRampToValueAtTime(.001,t0+.05+Math.random()*.14);f.connect(v).connect(o.bus);s.stop(t0+.25);}};
  o.cr=v=>{if(o.ready)set(o.crowd.g,v,.2);};
  o.rival=(i,rpm,g,pan,dop)=>{if(!o.ready)return;const l=o.riv[i];set(l.r,rpm/l.base*dop,.04);set(l.g,g,.05);set(l.p,pan,.05);set(l.f.frequency,700+g*7000,.05);};
  const env=(node,a,d,g)=>{const v=ac.createGain(),t=ac.currentTime;v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g,t+a);v.gain.exponentialRampToValueAtTime(.0008,t+a+d);node.connect(v).connect(o.bus);return t+a+d;};
  o.beep=(f,d=.16,g=.22)=>{if(!o.ready)return;const s=ac.createOscillator();s.type='triangle';s.frequency.value=f;s.start();s.stop(env(s,.004,d,g));};
  o.shift=()=>{if(!o.ready)return;const s=ac.createBufferSource();s.buffer=o.nz;const f=fil('bandpass',620,1.2);s.connect(f);s.start(0,Math.random());s.stop(env(f,.002,.07,.45));};
  o.crash=k=>{if(!o.ready)return;const s=ac.createBufferSource();s.buffer=o.nz;s.playbackRate.value=.5;const f=fil('lowpass',500+k*2600);s.connect(f);s.start(0,Math.random());s.stop(env(f,.002,.18+k*.4,Math.min(1.2,.25+k)));const b=ac.createOscillator();b.frequency.value=70;b.frequency.exponentialRampToValueAtTime(28,ac.currentTime+.25);b.start();b.stop(env(b,.002,.25,.5+k*.4));};
  return o;
}
