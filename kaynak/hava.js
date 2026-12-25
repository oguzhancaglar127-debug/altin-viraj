// Hava: bulut, yağmur ve yolun ıslaklığı. Yalnız yarış saatine bağlıdır; aynı planı alan her bilgisayarda ve tekrarda aynı çıkar.
const kis=(x,a,b)=>x<a?a:x>b?b:x,yum=(a,b,x)=>{const t=kis((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const HEP=1e7;
/* plan: [[yağmurun başladığı an, bittiği an], …] saniye. tip 0: açık, 1: baştan yağmurlu, 2: yarış ortasında başlar */
export function havaPlan(tip,tur,rnd=Math.random){
  if(tip===0)return[];if(tip===1)return[[-HEP,HEP]];
  if(!isFinite(tur)){const p=[];for(let t=45+rnd()*30;t<7200;){const b=t+130+rnd()*60;p.push([t,b]);t=b+130+rnd()*60;}return p;} // serbest sürüş: yağar, diner, yeniden yağar
  const sure=tur*64,bas=sure*(.24+rnd()*.20);
  // uzun yarışta yağmur bazen diner, yol kurur, ikinci pit gerekir
  return[[bas,tur>=10&&rnd()<.6?bas+sure*(.28+rnd()*.12):HEP]];
}
/* t anındaki hava. bulut: göğün kapanması, yagis: yağan yağmur, su: yolun ıslaklığı, kala: yağmura kalan süre */
export function havaAn(plan,t,o={}){let bulut=0,yagis=0,su=0,kala=Infinity;
  for(const[a,b]of plan){if(a>t)kala=Math.min(kala,a-t);bulut=Math.max(bulut,yum(a-22,a+18,t)*(1-yum(b-4,b+45,t)));yagis=Math.max(yagis,yum(a,a+20,t)*(1-yum(b-14,b,t)));su=Math.max(su,yum(a+2,a+78,t)*(1-yum(b,b+105,t)));}
  o.bulut=bulut;o.yagis=yagis;o.su=su;o.kala=kala;return o;}
export const planMi=p=>Array.isArray(p)&&p.length<60&&p.every(q=>Array.isArray(q)&&q.length===2&&q.every(v=>Number.isFinite(v)&&Math.abs(v)<=HEP)&&q[0]<q[1]);

/* lastik: 0 kuru, 1 yağmur. Asfaltta kuru lastiğin kuru yoldaki tutunmasına oran */
export const KURU=0,ISLAK=1;
export function lastikTut(las,su){return las?.875-.145*su:1-.50*yum(.04,.92,su);}
/* bu ıslaklıkta hangisi hızlı */
export const dogruLastik=su=>lastikTut(ISLAK,su)>lastikTut(KURU,su)?ISLAK:KURU;
