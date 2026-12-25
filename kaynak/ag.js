// Arkadaşlarla yarış: davet kodlu oda. Oyuncular PeerJS ile doğrudan birbirine bağlanır, oyunun kendi sunucusu yoktur.
// Odayı kuran "ev sahibi"dir: botları o sürer, herkesin konumunu ötekilere o dağıtır.
import {Peer} from 'peerjs';
import {PARCA} from './carpisma.js';
import {havaPlan,planMi} from './hava.js';
export const EN_COK=6,ARAC=12; // en çok oyuncu, pistteki en çok araç
// yalnız adres bulma sunucuları; aktarma (TURN) yok, çok katı ağlarda bağlantı kurulamaz
const PEER={debug:0,config:{iceServers:[{urls:['stun:stun.l.google.com:19302','stun:stun1.l.google.com:19302','stun:stun.cloudflare.com:3478']}]}};
const ON='altin-viraj-2-',HARF='ABCDEFGHJKMNPQRSTUVWXYZ23456789',KOPUK=9000; // karışan harfler (I, L, O, 0, 1) yok
export const temizAd=s=>String(s??'').normalize('NFC').replace(/[^\p{L}\p{N} _.-]/gu,'').replace(/\s+/g,' ').trim().slice(0,12);
export const temizKod=s=>{s=String(s??'');const m=s.match(/oda=([a-z0-9]+)/i);return(m?m[1]:s).toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,5);};
const karistir=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const sayi=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const takimMi=t=>Number.isInteger(t)&&t>=0&&t<EN_COK,aracMi=t=>Number.isInteger(t)&&t>=0&&t<ARAC;
// durum dizisinin içeriği: uzak.js
export const durumMu=s=>Array.isArray(s)&&s.length===14&&s.every(v=>sayi(v,-1e5,1e5));
const uclu=v=>Array.isArray(v)&&v.length===3&&v.every(q=>sayi(q,-500,500));
// darbe (d), parça kopması (p), onarım (o), lastik değişimi (l): yalnız tanınan alanlar alınır
export const olayAl=r=>{if(!r||typeof r!=='object'||!aracMi(r.ci))return null;if(r.k==='o')return{k:'o',ci:r.ci};if(r.k==='l')return{k:'l',ci:r.ci,v:r.v?1:0};
  const al=ks=>{const o={k:r.k,ci:r.ci};for(const k of ks){if(!sayi(r[k],-1e5,1e5))return null;o[k]=r[k];}return o;};
  if(r.k==='d')return al(['x','y','z','lx','lz','dv','nl','nf','vx','vz']);
  if(r.k==='p'&&PARCA.includes(r.p)&&Number.isInteger(r.idx)&&uclu(r.v)&&uclu(r.w)){const o=al(['yaw','x','y','z','idx']);return o&&{...o,p:r.p,v:r.v,w:r.w};}return null;};
const AYAR={diff:[0,1,2],tur:[3,5,10],hava:[0,1,2],hasar:[0,1,2]};
export const ayarAl=a=>{const o={diff:1,tur:3,hava:0,hasar:2};for(const k in AYAR)if(AYAR[k].includes(a?.[k]))o[k]=a[k];return o;};
const bittiAl=m=>aracMi(m.id)&&sayi(m.sure,0,1e5)?{id:m.id,sure:m.sure,iyi:sayi(m.iyi,0,1e5)?m.iyi:null,eksik:sayi(m.eksik,0,99)?m.eksik|0:0}:null;

export function agKur(el){
  const A={rol:null,yid:0,kod:'',ben:0,oyuncular:[],bot:4,ayar:ayarAl()};
  let peer=null,hat=new Map(),ev=null,sira=1,son=0,yno=0;
  const ver=(c,m)=>{try{if(c&&c.open)c.send(m);}catch(e){/* hat kapanıyor */}};
  const herkese=(m,haric)=>{for(const[no,h]of hat)if(no!==haric)ver(h.c,m);};
  const kisi=no=>A.oyuncular.find(o=>o.no===no);
  A.kisi=kisi;A.ev=()=>A.rol==='ev';A.enBot=()=>ARAC-A.oyuncular.length;A.botSay=()=>Math.min(A.bot,A.enBot());
  const bosTakim=t=>{const dolu=new Set(A.oyuncular.map(o=>o.takim));if(takimMi(t)&&!dolu.has(t))return t;for(let i=0;i<EN_COK;i++)if(!dolu.has(i))return i;return 0;};
  const tekAd=ad=>{ad=temizAd(ad)||'Oyuncu';let y=ad,i=2;while(A.oyuncular.some(o=>o.ad===y))y=ad.slice(0,10)+' '+i++;return y;};
  const yay=()=>{for(const[no,h]of hat)ver(h.c,{t:'oda',sen:no,oyuncular:A.oyuncular,bot:A.botSay(),ayar:A.ayar});el.oda();};
  A.yay=()=>{if(A.ev())yay();};

  const ac=id=>new Promise((ok,red)=>{const p=id?new Peer(id,PEER):new Peer(PEER);let bitti=false;const z=setTimeout(()=>son(new Error('zaman')),12000);
    const son=h=>{if(bitti)return;bitti=true;clearTimeout(z);if(h){p.destroy();red(h);}else ok(p);};p.on('open',()=>son());p.on('error',son);
    p.on('disconnected',()=>{if(bitti&&!p.destroyed)setTimeout(()=>{try{if(!p.destroyed&&p.disconnected)p.reconnect();}catch(e){/* yeniden denenir */}},1500);});});

  /* ---------- ev sahibi ---------- */
  A.kur=async(ad,takim)=>{A.cik();let kod;for(let i=0;;i++){kod=Array.from(crypto.getRandomValues(new Uint32Array(5)),v=>HARF[v%HARF.length]).join('');try{peer=await ac(ON+kod);break;}catch(e){if(e.type!=='unavailable-id'||i>3)throw e;}}
    Object.assign(A,{rol:'ev',kod,ben:0,oyuncular:[{no:0,ad:temizAd(ad)||'Oyuncu',takim,yarista:false}]});sira=1;
    peer.on('connection',c=>{c.on('data',m=>evAl(c,m));c.on('close',()=>dus(c));c.on('error',()=>dus(c));setTimeout(()=>{if(!c.no)c.close();},15000);});el.oda();};
  const dus=c=>{const o=kisi(c.no);if(!c.no||!o||hat.get(c.no)?.c!==c)return;hat.delete(c.no);A.oyuncular=A.oyuncular.filter(x=>x!==o);herkese({t:'cikti',ad:o.ad});el.cikti(o);yay();};
  const evAl=(c,m)=>{if(!m||typeof m!=='object')return;
    if(m.t==='merhaba'&&!c.no){if(A.oyuncular.length>=EN_COK){ver(c,{t:'red'});setTimeout(()=>c.close(),800);return;}
      c.no=sira++;hat.set(c.no,{c,son:performance.now(),rtt:80});const o={no:c.no,ad:tekAd(m.ad),takim:bosTakim(m.takim),yarista:false};A.oyuncular.push(o);el.geldi(o);yay();return;}
    const h=hat.get(c.no),o=kisi(c.no);if(!h||!o)return;h.son=performance.now();
    if(m.t==='q'&&sayi(m.z,0,1e12)){h.rtt+=(Math.min(1500,performance.now()-m.z)-h.rtt)*.3;}
    else if(m.t==='takim'){if(!o.yarista&&takimMi(m.takim)&&!A.oyuncular.some(x=>x.takim===m.takim)){o.takim=m.takim;}yay();}
    else if(m.y!==A.yid&&['d','olay','bitti'].includes(m.t))return; // önceki yarıştan kalan mesaj
    else if(m.t==='d'){if(o.yarista&&durumMu(m.s))el.durum(o.takim,m.s);}
    else if(m.t==='olay'){const r=olayAl(m.r);if(r&&o.yarista&&r.ci===o.takim){herkese({t:'olay',y:A.yid,r},c.no);el.olay(r);}}
    else if(m.t==='bitti'){const b=bittiAl(m);if(b&&o.yarista&&b.id===o.takim){herkese({t:'bitti',y:A.yid,...b},c.no);el.bitti(b);}}
    else if(m.t==='lobi'){if(o.yarista){o.yarista=false;yay();}}
    else if(m.t==='cik'){dus(c);c.close();}};
  A.basla=()=>{if(!A.ev())return;const kisiler=A.oyuncular,dolu=kisiler.map(o=>o.takim),bos=karistir([...Array(ARAC).keys()].filter(t=>!dolu.includes(t))).slice(0,A.botSay());
    const y={id:++yno,grid:karistir([...dolu,...bos]),kim:kisiler.map(o=>({no:o.no,ad:o.ad,takim:o.takim})),son:.7+Math.random()*1.1,ayar:ayarAl(A.ayar)};y.plan=havaPlan(y.ayar.hava,y.ayar.tur); // yağmurun saati herkeste aynı
    for(const o of kisiler)o.yarista=true;yay();
    const uzun=Math.max(0,...[...hat.values()].map(h=>h.rtt/2));for(const h of hat.values())ver(h.c,{t:'basla',y,bekle:uzun-h.rtt/2});setTimeout(()=>{if(A.ev()){A.yid=y.id;el.basla(y);}},uzun);}; // herkeste aynı anda başlasın

  /* ---------- konuk ---------- */
  A.katil=async(kod,ad,takim)=>{A.cik();const p=peer=await ac();await new Promise((ok,red)=>{let bitti=false;const son_=h=>{if(bitti)return;bitti=true;clearTimeout(z);h?red(h):ok();},z=setTimeout(()=>son_(new Error('zaman')),15000);
      p.on('error',e=>son_(e));const c=p.connect(ON+kod,{reliable:true,serialization:'json'});ev={c,son:performance.now()};
      c.on('open',()=>ver(c,{t:'merhaba',ad,takim}));c.on('error',e=>son_(e));c.on('close',()=>{son_(new Error('kapandi'));kopar(c);});
      c.on('data',m=>{if(!m||typeof m!=='object'||ev?.c!==c)return;ev.son=performance.now();if(m.t==='red')son_(new Error('dolu'));if(m.t==='oda'&&!A.rol){A.rol='konuk';A.kod=kod;}konukAl(m);if(m.t==='oda')son_();});}).catch(e=>{A.cik();throw e;});};
  const kopar=c=>{if(A.rol!=='konuk'||ev?.c!==c)return;A.cik();el.koptu();};
  const konukAl=m=>{if(A.rol!=='konuk')return;
    if(m.t==='p'){ver(ev.c,{t:'q',z:m.z});if(m.y===A.yid&&sayi(m.r,-60,1e5)&&sayi(m.g,0,2000))el.saat(m.r+m.g/2000);}
    else if(m.t==='oda'&&Array.isArray(m.oyuncular)){A.ben=m.sen;A.oyuncular=m.oyuncular.slice(0,EN_COK).filter(o=>o&&takimMi(o.takim)&&Number.isInteger(o.no)).map(o=>({no:o.no,ad:temizAd(o.ad)||'Oyuncu',takim:o.takim,yarista:!!o.yarista}));A.bot=sayi(m.bot,0,ARAC)?m.bot|0:0;A.ayar=ayarAl(m.ayar);el.oda();}
    else if(m.t==='basla'){const y=m.y;if(!y||!Array.isArray(y.grid)||!y.grid.length||!y.grid.every(aracMi)||new Set(y.grid).size!==y.grid.length||!Array.isArray(y.kim))return;
      const kim=y.kim.filter(o=>o&&takimMi(o.takim)&&y.grid.includes(o.takim)).map(o=>({no:o.no,ad:temizAd(o.ad)||'Oyuncu',takim:o.takim}));if(!kim.some(o=>o.no===A.ben))return;
      setTimeout(()=>{if(!A.rol)return;A.yid=y.id;const ayar=ayarAl(y.ayar);el.basla({grid:y.grid,kim,son:sayi(y.son,.2,4)?y.son:1,ayar,plan:planMi(y.plan)?y.plan:havaPlan(ayar.hava,ayar.tur)});},sayi(m.bekle,0,2000)?m.bekle:0);}
    else if(m.y!==A.yid&&['d','olay','bitti'].includes(m.t))return;
    else if(m.t==='d'&&Array.isArray(m.h)){for(const q of m.h)if(Array.isArray(q)&&aracMi(q[0])&&durumMu(q[1]))el.durum(q[0],q[1]);}
    else if(m.t==='olay'){const r=olayAl(m.r);if(r)el.olay(r);}
    else if(m.t==='bitti'){const b=bittiAl(m);if(b)el.bitti(b);}
    else if(m.t==='cikti')el.cikti({ad:temizAd(m.ad)||'Oyuncu'});
    else if(m.t==='evlobi')el.evLobi();};

  /* ---------- ortak ---------- */
  A.takim=t=>{const o=kisi(A.ben);if(!o||o.yarista||A.oyuncular.some(x=>x.takim===t))return;if(A.ev()){o.takim=t;yay();}else ver(ev?.c,{t:'takim',takim:t});};
  const cogalt=m=>{m.y=A.yid;A.ev()?herkese(m):ver(ev?.c,m);};
  A.bittim=b=>cogalt({t:'bitti',...b});A.olay=r=>cogalt({t:'olay',r});
  A.lobi=()=>{const o=kisi(A.ben);if(o)o.yarista=false;if(A.ev()){for(const q of A.oyuncular)q.yarista=false;herkese({t:'evlobi'});yay();}else ver(ev?.c,{t:'lobi'});};
  // durumlar: [[araç, dizi], …]; ev sahibi herkesinkini, konuk yalnız kendininkini yollar
  A.yolla=l=>{if(A.ev()){for(const[no,h]of hat){const o=kisi(no);if(o?.yarista&&(h.c.dataChannel?.bufferedAmount||0)<20000)ver(h.c,{t:'d',y:A.yid,h:l.filter(q=>q[0]!==o.takim)});}}else if(l[0])ver(ev?.c,{t:'d',y:A.yid,s:l[0][1]});};
  A.nabiz=()=>{const z=performance.now();if(z-son<1000||!A.rol)return;son=z;if(A.ev()){for(const h of[...hat.values()]){if(z-h.son>KOPUK){dus(h.c);h.c.close();}else ver(h.c,{t:'p',z:performance.now(),y:A.yid,r:el.yarisSaati(),g:h.rtt});}}else if(ev&&z-ev.son>KOPUK)kopar(ev.c);};
  A.cik=()=>{if(A.rol==='konuk')ver(ev?.c,{t:'cik'});const p=peer;peer=null;ev=null;hat=new Map();Object.assign(A,{rol:null,kod:'',ben:0,oyuncular:[]});if(p)setTimeout(()=>p.destroy(),120);};
  addEventListener('pagehide',()=>{if(A.rol==='konuk')ver(ev?.c,{t:'cik'});peer?.destroy();});
  return A;
}
