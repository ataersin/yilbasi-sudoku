// Sudoku üretici: tek çözümlü bulmaca + gereken tekniğe göre zorluk.
const Sudoku=(()=>{
  const R=i=>i/9|0,C=i=>i%9,B=i=>(R(i)/3|0)*3+(C(i)/3|0);
  const units=[...Array(27)].map((_,u)=>[...Array(81).keys()].filter(i=>(u<9?R(i):u<18?C(i)+9:B(i)+18)===u));
  const peers=[...Array(81)].map((_,i)=>[...Array(81).keys()].filter(j=>j!==i&&(R(i)===R(j)||C(i)===C(j)||B(i)===B(j))));
  const bits=m=>{let n=0;while(m){m&=m-1;n++}return n};
  const mix=a=>{for(let i=a.length;i>1;){const j=Math.random()*i--|0;[a[i],a[j]]=[a[j],a[i]]}return a};
  // En fazla `max` çözüm sayar; ilk çözümü out'a yazar.
  function solve(g,max=2,out,rnd){
    g=g.slice();const r=Array(9).fill(0),c=Array(9).fill(0),b=Array(9).fill(0);let n=0;
    for(let i=0;i<81;i++)if(g[i]){const m=1<<g[i];if((r[R(i)]|c[C(i)]|b[B(i)])&m)return 0;r[R(i)]|=m;c[C(i)]|=m;b[B(i)]|=m}
    (function go(){
      let best=-1,bm=0,bn=10;
      for(let i=0;i<81;i++)if(!g[i]){const m=1022&~(r[R(i)]|c[C(i)]|b[B(i)]),k=bits(m);if(k<bn){bn=k;best=i;bm=m;if(k<2)break}}
      if(best<0){if(!n&&out)out.push(...g);n++;return}
      let ds=[1,2,3,4,5,6,7,8,9].filter(d=>bm>>d&1);if(rnd)mix(ds);
      const i=best;
      for(const d of ds){const m=1<<d;g[i]=d;r[R(i)]|=m;c[C(i)]|=m;b[B(i)]|=m;go();g[i]=0;r[R(i)]&=~m;c[C(i)]&=~m;b[B(i)]&=~m;if(n>=max)return}
    })();
    return n;
  }
  // 0: tekliler yeter, 1: ikili / kilitli aday gerekir, 2: daha zoru gerekir
  function grade(p){
    const g=p.slice(),c=Array(81).fill(1022);let lvl=0;
    const put=(i,d)=>{g[i]=d;c[i]=0;for(const j of peers[i])c[j]&=~(1<<d)};
    p.forEach((d,i)=>d&&put(i,d));
    for(;;){
      if(!g.includes(0))return lvl;
      let hit=false;
      for(let i=0;i<81;i++)if(!g[i]&&bits(c[i])===1){put(i,Math.log2(c[i]));hit=true}
      for(const u of units)for(let d=1;d<10;d++){const s=u.filter(i=>c[i]>>d&1);if(s.length===1){put(s[0],d);hit=true}}
      if(hit)continue;
      const cut=(l,m)=>{for(const i of l)if(c[i]&m){c[i]&=~m;hit=true}};
      for(const u of units){
        for(const i of u)if(bits(c[i])===2){const s=u.filter(j=>c[j]===c[i]);if(s.length===2)cut(u.filter(j=>!s.includes(j)),c[i])}
        for(let d=1;d<10;d++){const s=u.filter(i=>c[i]>>d&1);if(s.length>1&&s.length<4)for(const v of units)if(v!==u&&s.every(i=>v.includes(i)))cut(v.filter(i=>!s.includes(i)),1<<d)}
      }
      if(!hit)return 2;
      lvl=1;
    }
  }
  const LV=[[42,0],[33,0],[27,1],[22,2]];   // [ipucu sayısı alt sınırı, teknik düzeyi]
  function make(d){
    const [min,want]=LV[d],t0=Date.now();let best=null;
    do{
      const full=[];solve(Array(81).fill(0),1,full,true);
      const p=full.slice();let n=81;
      for(const i of mix([...Array(81).keys()])){
        if(n<=min)break;
        const v=p[i];p[i]=0;
        if(solve(p)>1||(want===0&&grade(p)>0))p[i]=v;else n--;
      }
      const g=grade(p),r={p,g,n};
      if(g===want&&(want||n===min))return p.join('');
      if(!best||Math.abs(g-want)<Math.abs(best.g-want))best=r;
    }while(Date.now()-t0<2500);
    return best.p.join('');
  }
  const solution=s=>{const o=[];solve([...s].map(Number),1,o);return o};
  return{make,solution,solve,grade,peers,R,C,B};
})();
if(typeof module!=='undefined')module.exports=Sudoku;
