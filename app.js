{
const $=i=>document.getElementById(i),now=()=>Date.now();
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const DIFF=['Kolay','Orta','Zor','Uzman'],TURN=[[60,'1 dk'],[180,'3 dk'],[300,'5 dk']],AV=['Geyik','Penguen','Kardan adam','Kurabiye'];
const REV=3000,COUNT=4000,ICE=15000,STKT=3000;
const rnd=(a,b)=>(a+Math.random()*(b-a))*1000;
const store={get(k,d){try{return JSON.parse(localStorage.getItem('ys-'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('ys-'+k,JSON.stringify(v))}catch{}},del(k){try{localStorage.removeItem('ys-'+k)}catch{}}};
const mmss=ms=>{const s=Math.max(0,Math.ceil(ms/1000));return(s/60|0)+':'+String(s%60).padStart(2,'0')};
const face=(a,c='')=>`<svg class="${c}" aria-hidden="true"><use href="#a${a}"/></svg>`;
const rid=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b&31]).join('');

/* ---------- durum ---------- */
const me=store.get('me',{name:'',av:Math.random()*4|0,diff:1,snd:true,night:false});
const saveMe=()=>store.set('me',me);
let S=null;      // oturum: {code,role,id,solo,diff,turn,hid,G,want}
// G (oyun): {gid,p,diff,turn,st,b,notes,n,err,seq,dl,last,fast,revs,fin,quit,res}
let net=null,opp=null,oppAt=0,oppDl=0,oppK=0,sol=null,sel=-1,noteOn=false,rev=0,revSeen=new Set,lastRev='',peerSeq=0,view='home',backTo='home',joinAt=0,lastCount=9,wasOff=false,msgTill=0;
const total=()=>81;
const live=()=>S&&S.G&&!S.G.res;
const oppOn=()=>opp&&now()-oppAt<9000;
const oppIn=()=>opp&&S.G&&opp.gi===S.G.gid;

function show(v){view=v;if(v!=='game'){$('pick').hidden=true;$('stk').hidden=true}for(const s of ['home','lobby','game','end','stats'])$(s).hidden=s!==v;$('bBack').hidden=v==='home';$('bBack').textContent=v==='stats'?'Geri':'Çık';$('bChat').hidden=!S;if(!S)chatOpen(false);
  $('scene').style.opacity=v==='game'?.35:1;if(v==='home')$('net').textContent='';scrollTo(0,0)}
function say(t,c='',ms=3500){$('msg').textContent=t;$('msg').className=c;msgTill=now()+ms}
function ask(t,yes){$('dTxt').textContent=t;$('dlg').showModal();$('dYes').onclick=()=>{$('dlg').close();yes()};$('dNo').onclick=()=>$('dlg').close()}

/* ---------- ses ---------- */
let ac;const tone=(f,t=0,d=.15,type='sine')=>{if(!me.snd)return;try{ac??=new AudioContext;if(ac.state==='suspended')ac.resume();const o=ac.createOscillator(),g=ac.createGain(),s=ac.currentTime+t;o.type=type;o.frequency.value=f;g.gain.setValueAtTime(.12,s);g.gain.exponentialRampToValueAtTime(.001,s+d);o.connect(g).connect(ac.destination);o.start(s);o.stop(s+d)}catch{}};
const sfx={wind(){if(!me.snd)return;try{ac??=new AudioContext;if(ac.state==='suspended')ac.resume();const d=2.6,s=ac.currentTime,n=ac.createBuffer(1,ac.sampleRate*d,ac.sampleRate),x=n.getChannelData(0);for(let i=0;i<x.length;i++)x[i]=Math.random()*2-1;
    const src=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();src.buffer=n;f.type='bandpass';f.Q.value=6;f.frequency.setValueAtTime(300,s);f.frequency.exponentialRampToValueAtTime(1400,s+.9);f.frequency.exponentialRampToValueAtTime(500,s+1.700);f.frequency.exponentialRampToValueAtTime(1100,s+d);
    g.gain.setValueAtTime(.001,s);g.gain.exponentialRampToValueAtTime(.5,s+.5);g.gain.setValueAtTime(.5,s+1.900);g.gain.exponentialRampToValueAtTime(.001,s+d);src.connect(f).connect(g).connect(ac.destination);src.start(s);src.stop(s+d)}catch{}},
  line(){[784,988,1175,1568].forEach((f,i)=>tone(f,i*.08,.35,'triangle'));tone(2093,.32,.5)},
  ice(){[2093,1760,1397,1175].forEach((f,i)=>tone(f,i*.06,.4))},ok(){tone(1047);tone(1568,.08,.3)},bad(){tone(150,0,.25,'square');navigator.vibrate?.(120)},rev(){[880,740,622,523].forEach((f,i)=>tone(f,i*.09,.2,'triangle'));navigator.vibrate?.([80,60,80])},tick(){tone(660,0,.1)},
  win(){[659,659,659,0,659,659,659,0,659,784,523,587,659].forEach((f,i)=>f&&tone(f,i*.15,.22,'triangle'))},lose(){[523,466,392].forEach((f,i)=>tone(f,i*.2,.3))}};

/* ---------- oturum ---------- */
let lastSave=0;
const save=()=>{if(S&&!S.solo){S.at=now();lastSave=now();store.set('s-'+S.code+'-'+S.id,S)}};
function saved(code){try{for(const k of Object.keys(localStorage))if(k.startsWith('ys-s-')){const v=JSON.parse(localStorage[k]);
    if(now()-v.at>216e5){localStorage.removeItem(k);continue}
    let mine=false;try{mine=sessionStorage.getItem('ys-tab')===v.id}catch{}
    if(v.code===code&&(mine||now()-v.at>5000))return v}}catch{}return null}
function enter(s){
  S=s;S.chat??=[];S.cs??=0;S.cn??=0;unread=0;opp=null;oppAt=0;oppK=0;joinAt=now();rev=0;lastRev='';peerSeq=0;revSeen.clear();
  if(!S.solo){
    try{sessionStorage.setItem('ys-tab',S.id)}catch{}
    if(location.protocol.startsWith('http'))try{history.replaceState(null,'',link(S.code))}catch{}
    net=new Net(S.code,recv,up=>{netText();if(up)push()});
  }
  if(S.G){sol=Sudoku.solution(S.G.p);if(S.G.res)finishView();else openGame()}else openLobby();
  save();netText();
}
function link(code){const u=new URL(location.href);u.hash='';if(code)u.searchParams.set('oda',code);else u.searchParams.delete('oda');return u.href}
function leave(){
  if(S&&!S.solo){if(live())end('loss','quit');push({bye:1});store.del('s-'+S.code+'-'+S.id);const n=net;setTimeout(()=>n.close(),400)}
  net=null;S=null;opp=null;rev=0;$('cLog').replaceChildren();try{sessionStorage.removeItem('ys-tab')}catch{}try{history.replaceState(null,'',link(''))}catch{}
  setInvite('');show('home');
}
function netText(){
  if(!S)return;let t='';
  if(!S.solo){if(!net.up)t='Bağlanılıyor…';
    else if(view==='game'&&opp&&!oppOn())t=opp.name+' bağlantısı koptu, bekleniyor';
    else t='Oda '+S.code}
  else t='Alıştırma';
  if($('net').textContent!==t)$('net').textContent=t;
}

/* ---------- mesajlaşma: her mesaj tam durumdur, kaybolan mesaj sorun olmaz ---------- */
let k=0;
function push(x){
  if(!S||S.solo||!net)return;const G=S.G;k=Math.max(k+1,now());
  const m={id:S.id,k,r:S.role,name:me.name,av:me.av,w:S.want||'',rd:S.rd?1:0,c:S.chat.filter(c=>c.me).slice(-6).map(c=>[c.n,c.t]),...x};
  if(S.role==='h'){m.h=S.hid||'';m.d=S.diff;m.g=G?{gid:G.gid,p:G.p,d:G.diff}:null}
  if(G)Object.assign(m,{gi:G.gid,el:now()-G.st,b:G.b.join(''),n:G.n,e:G.err,f:G.fin||0,q:G.quit?1:0,z:G.zs||0,za:now()-(G.zt||0),y:G.ys||0,yw:G.yw||'',ya:now()-(G.yt||0),fs:G.fast||0,rv:G.revs,x:lastRev&&now()-rev<REV?lastRev:'',xa:now()-rev});
  net.send(m);
}
const num=(v,d=0)=>Number.isFinite(v)?v:d;
function recv(m){
  if(!S||!m||typeof m!=='object'||m.id===S.id||typeof m.id!=='string'||m.r===S.role&&!S.solo)return;
  if(S.role==='h'){
    if(!S.hid){if(m.bye)return;S.hid=m.id;S.cs=0;oppK=0;save();sfx.ok()}
    if(m.id!==S.hid){push();return}
  }else{
    if(S.hostId&&m.id!==S.hostId)return;
    if(m.h&&m.h!==S.id){const n=net;net=null;store.del('s-'+S.code+'-'+S.id);n.close();S=null;setInvite('');show('home');$('lead').textContent='Bu oda dolu. Yeni bir oda kurabilirsin.';return}
    if(S.hostId!==m.id)S.cs=0;
    S.hostId=m.id;
  }
  if(!(m.k>oppK))return;oppK=m.k;
  const first=!opp;
  opp={name:String(m.name||'Rakip').slice(0,14),av:[0,1,2,3].includes(m.av)?m.av:1,gi:String(m.gi||''),b:/^[0-9]{81}$/.test(m.b)?m.b:'0'.repeat(81),n:num(m.n),e:num(m.e),s:num(m.s),f:num(m.f),q:!!m.q,fs:num(m.fs),rv:num(m.rv),w:String(m.w||''),rd:!!m.rd,bye:!!m.bye};
  oppAt=now();
  if(Array.isArray(m.c))for(const c of m.c.slice(-6))if(Array.isArray(c)&&num(c[0])>S.cs&&typeof c[1]==='string'){S.cs=c[0];hear(c[1].slice(0,120))}
  if(S.role==='g'){
    S.diff=DIFF[m.d]?m.d:1;
    if(m.g&&/^[0-9]{81}$/.test(m.g.p)&&(!S.G||S.G.gid!==m.g.gid)){begin(m.g.p,DIFF[m.g.d]?m.g.d:1,String(m.g.gid),now()-num(m.el));return}
    if(!m.g&&S.G){if(live())end('draw','none');S.G=null;S.want='';openLobby()}
  }
  if(opp.bye){oppAt=0;
    if(live())end('win','quit');
    if(S.role==='h')S.hid='';else S.hostId='';
    if(view==='lobby')opp=null;save()}
  if(oppIn()){
    if(live()&&m.x&&num(m.xa)<REV)startRev(String(m.x),num(m.xa));
    if(live()&&num(m.z)>(S.G.zr||0)){S.G.zr=m.z;if(num(m.za,ICE)<ICE)freeze(ICE-num(m.za))}
    if(live()&&num(m.y)>(S.G.yr||0)){S.G.yr=m.y;if(num(m.ya,STKT)<STKT)gotSticker(String(m.yw),STKT-num(m.ya))}
    judge();
  }
  if(view==='lobby')drawLobby();
  if(view==='end')drawEnd();
  if(first)push();
  if(S.role==='h'&&S.G&&S.G.res&&S.want===S.G.gid&&opp.w===S.G.gid)startGame();
  if(S.role==='h'&&view==='lobby'&&!S.G&&S.rd&&opp.rd&&oppOn())kick();
}
function judge(){
  const G=S.G,o=oppIn()?opp:null;if(!G)return;
  if(G.res){ // aynı anda bitirme: gerçek süresi kısa olan kazanır
    if(o&&o.f&&G.fin&&G.why==='done'){const r=o.f<G.fin?'loss':o.f>G.fin?'win':'draw';if(r!==G.res){G.res=r;record();if(view==='end')drawEnd();save()}}
    return}
  if(o&&o.q)end('win','quit');
  else if(o&&o.f&&!G.fin)end('loss','done');
  else if(G.fin)end(o&&o.f&&o.f<G.fin?'loss':'win','done');
}

/* ---------- oyun ---------- */
let kicking=false;function kick(){if(kicking)return;kicking=true;$('bStart').disabled=true;$('bStart').textContent='Bulmaca hazırlanıyor…';setTimeout(()=>{kicking=false;if(S&&view==='lobby'&&!S.G)startGame()},30)}
function startGame(){begin(Sudoku.make(S.diff),S.diff,rid(8),now()+COUNT)}
function begin(p,diff,gid,st){
  const n0=[...p].filter(c=>c!=='0').length,b0=Math.max(st,now());
  S.G={gid,p,diff,st,b:Array(81).fill(0),notes:Array(81).fill(0),n:n0,err:0,last:st,fast:0,revs:0,rn:0,fin:0,quit:false,res:'',why:'',gAt:b0+rnd(60,150),rAt:b0+rnd(100,200)};
  S.want='';sol=Sudoku.solution(p);rev=0;lastRev='';peerSeq=0;revSeen.clear();sel=-1;lastCount=9;
  if(S.solo)bot.start();
  save();push();openGame();
}
function openGame(){show('game');$('stk').hidden=true;pickOpen(false);$('bQuit').hidden=false;drawKeys();drawLanes();drawBoard();say('');lock()}
let wl;async function lock(){try{if(live()&&!document.hidden)wl=await navigator.wakeLock?.request('screen')}catch{}}
const blocked=()=>!live()||now()<S.G.st||rev&&now()-rev<REV||now()<(S.G.ice||0);

function play(d){
  const G=S?.G;if(!G||blocked()||sel<0||+G.p[sel])return;
  if(noteOn){if(!G.b[sel]){G.notes[sel]^=1<<d;drawBoard();save()}return}
  if(G.b[sel]===d)return;
  // Doğru da yanlış da sessizce yazılır; kimse söylemez.
  const was=G.b[sel];G.b[sel]=d;G.notes[sel]=0;for(const j of Sudoku.peers[sel])G.notes[j]&=~(1<<d);
  if(sol[sel]!==d)G.err++;else{const t=now()-G.last;G.fast=G.fast?Math.min(G.fast,t):t;G.last=now()}
  if(!was&&full(sel))sfx.line();
  count();drawBoard();$('board').children[sel].classList.add('pop');drawKeys();save();push();judge();
}
// yeni dolan satır ya da sütun var mı
function full(i){const G=S.G,f=j=>+G.p[j]||G.b[j];let r=true,c=true;for(let k=0;k<9;k++){if(!f((i/9|0)*9+k))r=false;if(!f(k*9+i%9))c=false}return r||c}
function count(){const G=S.G;G.n=G.b.filter((v,i)=>v||+G.p[i]).length;
  if(!G.fin&&G.b.every((v,i)=>+G.p[i]||v===sol[i]))G.fin=now()-G.st;
  else if(G.n===81&&!G.fin)say('Tahta doldu ama bir yerde yanlış var. Bul bakalım!','rev',5000)}
// Dondurma ve çıkartma hakkı oyun sırasında ara sıra rastgele gelir.
function gift(){const G=S.G,t=now();if(t<G.gAt)return;G.gAt=t+rnd(90,200);
  const can=[!G.ch&&'ch',!G.sk&&'sk'].filter(Boolean);if(!can.length)return;
  const w=can[Math.random()*can.length|0];G[w]=1;tone(1175,0,.15);tone(1568,.12,.3);
  say(w==='ch'?'Sana dondurma hakkı geldi! İstediğin an rakibini dondur':'Sana çıkartma hakkı geldi! Rakibine bir sürpriz gönder','rev',4000);save()}
function stkBtn(){const G=S.G;return G.sk&&oppIn()&&oppOn()&&live()}
function pickOpen(on){$('pick').hidden=!on}
function sendSticker(w){const G=S?.G;pickOpen(false);if(!G||!STK[w]||!stkBtn())return;
  G.sk=0;G.ys=(G.ys||0)+1;G.yt=now();G.yw=w;tone(988,0,.15);tone(1319,.1,.2);say('Çıkartma gönderildi: '+STK[w].ad,'',3000);save();push()}
let stkTo=0;
function gotSticker(w,ms=STKT){const x=STK[w];if(!x)return;const E=$('stk');E.innerHTML=x.svg+'<p></p>';E.querySelector('p').textContent=(opp?.name||'Rakibin')+' sana çıkartma yolladı!';E.hidden=false;
  E.style.animation='none';E.offsetWidth;E.style.animation='';[784,988,1175,988].forEach((f,i)=>tone(f,i*.12,.15,'triangle'));navigator.vibrate?.([60,40,60]);clearTimeout(stkTo);stkTo=setTimeout(()=>E.hidden=true,ms)}
const oppIced=()=>now()-(S.G.zt||0)<ICE;
function throwIce(){const G=S?.G;if(!G||!G.ch||blocked()||!oppIn()||!oppOn()||oppIced())return;
  G.ch=0;G.zs=(G.zs||0)+1;G.zt=now();sfx.ice();say(opp.name+' dondu!','',3000);if(S.solo)bot.next+=ICEsave();push();lanes()}
function freeze(ms){const G=S.G;G.ice=now()+ms;sfx.wind();navigator.vibrate?.([200,80,200]);save()}
function startRev(key,age=0){
  if(revSeen.has(key))return;revSeen.add(key);
  lastRev=key;rev=now()-age;S.G.revs++;
  sfx.rev();drawBoard();$('bwrap').className='rev';say('','rev',REV);save();push();
}
// Reverse ara sıra rastgele açılır: o an önde olan kendi ekranını rakibiyle değiştirir.
function clocks(){
  const G=S.G,t=now();if(t<G.rAt)return;G.rAt=t+rnd(120,240);
  if(!oppIn()||G.fin||opp.f)return;
  if(G.n>opp.n)startRev(S.id+':'+(++G.rn));else if(S.solo&&opp.n>G.n)startRev('bot:'+(++G.rn));
}
const oppId=()=>S.role==='h'?S.hid:S.hostId;
function end(res,why){const G=S.G;G.res=res;G.why=why;G.el=G.fin||now()-G.st;S.want='';rev=0;record();save();push();(res==='win'?sfx.win:sfx.lose)();try{wl?.release()}catch{}finishView()}
function record(){
  const G=S.G,a=store.get('log',[]).filter(r=>r.g!==G.gid);
  a.push({g:G.gid,at:now(),vs:S.solo?'':opp?.name||'Rakip',solo:!!S.solo,d:G.diff,res:G.res,why:G.why,el:G.el,n:G.b.filter((v,i)=>v&&v===sol[i]).length,tot:[...G.p].filter(c=>c==='0').length,err:G.err,fast:G.fast,revs:G.revs,ices:G.zs||0,stk:G.ys||0});
  store.set('log',a.slice(-500));
}

/* ---------- alıştırma rakibi ---------- */
const bot={chat(){const s=S;setTimeout(()=>S===s&&hear([...EMO,...SAY][Math.random()*(EMO.length+SAY.length)|0]),900)},
  start(){const G=S.G;this.b=Array(81).fill(0);this.n=[...G.p].filter(c=>c!=='0').length;this.s=0;this.next=G.st+this.gap();this.o={gi:G.gid,f:0,fs:0};opp={name:'Kardan Bot',av:me.av===2?1:2,...this.view()};oppAt=now()},
  gap:()=>[14,20,28,38][S.G.diff]*1000*(.5+Math.random()),
  view(){return{gi:S.G.gid,b:this.b.join(''),n:this.n,e:0,s:this.s,f:this.f||0,q:false,fs:this.fs||0,rv:S.G.revs,w:''}},
  tick(){const G=S.G;oppAt=now();if(now()<this.next)return;
    const e=this.b.map((v,i)=>v||+G.p[i]?-1:i).filter(i=>i>=0);const i=e[Math.random()*e.length|0];this.b[i]=sol[i];this.n++;
    const g=this.next-(this.prev||G.st);this.fs=this.fs?Math.min(this.fs,g):g;this.prev=this.next;this.next=now()+this.gap();if(Math.random()<.05&&now()>(G.ice||0)){freeze(ICE)}if(Math.random()<.2)bot.chat();if(Math.random()<.05)gotSticker(Object.keys(STK)[Math.random()*3|0]);
    if(e.length===1)this.f=now()-G.st;Object.assign(opp,this.view());judge()}};

/* ---------- çizim ---------- */
for(let i=0;i<81;i++){const c=document.createElement('button');c.className='c';c.onclick=()=>{if(view==='game'&&!(rev&&now()-rev<REV)){sel=i;drawBoard()}};$('board').append(c)}
function drawBoard(){
  const G=S?.G;if(!G)return;const flip=rev&&now()-rev<REV,b=flip?(oppIn()?opp.b:'0'.repeat(81)):G.b;
  const hide=now()<G.st;
  [...$('board').children].forEach((c,i)=>{
    const g=+G.p[i],v=hide?0:g||+b[i];let k='c';
    if(g)k+=' given';else if(v)k+=' mine';
    if(!flip&&i===sel)k+=' sel';
    c.className=k;
    const nt=G.notes[i];
    if(v||flip||!nt||hide)c.textContent=v||'';else c.innerHTML='<small>'+[1,2,3,4,5,6,7,8,9].map(d=>`<span>${nt>>d&1?d:'&nbsp;'}</span>`).join('')+'</small>';
    c.setAttribute('aria-label',`Satır ${(i/9|0)+1}, sütun ${i%9+1}, ${v||'boş'}`);
  });
}
function drawKeys(){const G=S.G,cnt=Array(10).fill(9);for(let i=0;i<81;i++)cnt[+G.p[i]||G.b[i]]--;
  if(!$('keys').children.length)$('keys').innerHTML=[1,2,3,4,5,6,7,8,9].map(d=>`<button data-d="${d}"></button>`).join('');
  [...$('keys').children].forEach((x,i)=>{x.innerHTML=`${i+1}<small>${Math.max(0,cnt[i+1])}</small>`;x.setAttribute('aria-label',`${i+1}, kalan ${Math.max(0,cnt[i+1])}`)})}
function drawLanes(){$('lanes').innerHTML=['m','o'].map(k=>`<div class="lane" id="L${k}"><div class="track"><span></span><div class="av"></div><svg class="tr" aria-hidden="true"><use href="#tree"/></svg></div><b></b></div>`).join('');lanes()}
function lanes(){
  const G=S.G,T=total(),t=now();
  const one=(k,nm,av,n,off)=>{const L=$('L'+k),q=s=>L.querySelector(s);q('span').textContent=nm;const a=q('.av');if(a.dataset.a!==String(av)){a.dataset.a=av;a.innerHTML=`<svg width="36" height="36" aria-hidden="true"><use href="#a${av}"/></svg>`}a.style.setProperty('--p',n/T);q('b').textContent=n+'/'+T;L.classList.toggle('off',off);const z=(k==='m'?(G.ice||0):(G.zt||0)+ICE)-t;L.classList.toggle('frz',z>0);if(z>0)q('span').textContent='Dondu '+Math.ceil(z/1000)};
  const n0=[...G.p].filter(c=>c!=='0').length;
  one('m',(me.name||'Sen')+' (sen)',me.av,G.n,false);
  one('o',opp?.name||'Rakip',opp?.av??1,oppIn()?opp.n:n0,!oppOn());
}
function seg(id,items,cur,fn,dis){const f=$(id);let d=f.querySelector('div');if(!d){d=document.createElement('div');f.append(d)}
  const h=items.map(([v,l])=>`<button type="button" data-v="${v}" aria-pressed="${v===cur}" ${dis?'disabled':''}>${l}</button>`).join('');
  if(d.dataset.h!==h){d.dataset.h=h;d.innerHTML=h;for(const b of d.children)b.onclick=()=>fn(+b.dataset.v)}}
const diffs=DIFF.map((l,i)=>[i,l]);
function drawHome(){
  $('name').value=me.name;
  $('avs').querySelectorAll('button').forEach(b=>b.remove());
  AV.forEach((n,i)=>{const b=document.createElement('button');b.type='button';b.innerHTML=face(i);b.setAttribute('aria-label',n);b.setAttribute('aria-pressed',i===me.av);b.onclick=()=>{me.av=i;saveMe();[...$('avs').querySelectorAll('button')].forEach((x,j)=>x.setAttribute('aria-pressed',i===j))};$('avs').append(b)});
  const d=()=>seg('hDiff',diffs,me.diff,v=>{me.diff=v;saveMe();d()});d();
  looks();
}
function openLobby(){if(view!=='lobby')S.rd=false;show('lobby');drawLobby();push()}
function drawLobby(){
  const h=S.role==='h';$('share').hidden=!h||!!opp;$('lTitle').textContent=h?(opp?'Rakibin geldi!':'Oda hazır'):(opp?'Odadasın':'Ev sahibi aranıyor');
  $('lCode').textContent=S.code;
  const web=location.protocol.startsWith('http');
  $('bWa').href='https://wa.me/?text='+encodeURIComponent('Sudoku yarışına var mısın? '+(web?link(S.code):'Oda kodu: '+S.code));$('bCopy').textContent=web?'Linki kopyala':'Kodu kopyala';
  const html=`<div>${face(me.av)}${esc(me.name||'Sen')}</div><div class="${opp?'':'wait'}">${face(opp?opp.av:1)}${opp?esc(opp.name):'Bekleniyor…'}</div>`;
  if($('duo').dataset.h!==html){$('duo').dataset.h=html;$('duo').innerHTML=html}
  seg('lDiff',diffs,S.diff,v=>{S.diff=me.diff=v;saveMe();save();push();drawLobby()},!h);
  const b=$('bStart'),o=opp&&oppOn();b.disabled=!o||S.rd||kicking;
  if(!kicking)b.textContent=!opp?(h?'Rakip bekleniyor':now()-joinAt>12000?'Oda bulunamadı. Ev sahibi oyunu açsın':'Bağlanılıyor…'):!o?opp.name+' çevrimdışı':S.rd?'Hazırsın, rakip bekleniyor…':'Kuralları okudum, hazırım';
  $('rdy').textContent=!opp?'':(S.rd?'✅ Sen hazırsın':'⏳ Sen henüz onaylamadın')+' · '+(opp.rd?'✅ '+opp.name+' hazır':'⏳ '+opp.name+' kuralları okuyor');
}
function finishView(){show('end');drawEnd()}
function drawEnd(){
  const G=S.G,o=oppIn()?opp:null,on=opp?.name||'Rakibin';if(!G)return;
  $('eTitle').textContent={win:'Kazandın!',loss:'Bu tur gitti',draw:G.why==='none'?'Oyun yarım kaldı':'Berabere!'}[G.res];
  $('eSub').textContent=G.why==='quit'?(G.res==='win'?on+' yarıştan çekildi.':'Yarıştan çekildin.'):G.why==='none'?'Bu oyun galibiyete sayılmadı.':G.res==='win'?'Ağaca ilk sen vardın.':G.res==='loss'?on+' ağaca önce vardı.':'Aynı anda bitirdiniz.';
  const s=v=>v?(v/1000).toFixed(1).replace('.',',')+' sn':'–';
  const rows=[['Dolu hücre',G.n+'/81',o?o.n+'/81':'–'],['Yanlış deneme',G.err,o?o.e:'–'],['En hızlı sayı',s(G.fast),o?s(o.fs):'–']];
  $('eTab').innerHTML=`<tr><th>${DIFF[G.diff]}<br>${mmss(G.el)}</th><th>${face(me.av)}${esc(me.name||'Sen')}</th><th>${face(opp?.av??1)}${esc(on)}</th></tr>`+rows.map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')+`<tr><td>Reverse</td><td colspan="2">${G.revs} kez açıldı</td></tr><tr><td>Rakibini dondurma</td><td colspan="2">${G.zs||0} kez</td></tr><tr><td>Çıkartma gönderme</td><td colspan="2">${G.ys||0} kez</td></tr>`;
  const w=S.want===G.gid,gone=!S.solo&&!oppOn();
  $('bAgain').disabled=w||gone;$('bAgain').textContent=gone?'Rakip odada değil':w?on+' bekleniyor…':opp?.w===G.gid?on+' rövanş istiyor. Kabul et':'Rövanş';
  $('bLobby').hidden=S.role!=='h';$('bLobby').textContent=S.solo?'Ana ekran':'Zorluğu değiştir';
}
function drawStats(){
  const all=store.get('log',[]),a=all.filter(r=>!r.solo&&r.why!=='none'),W=a.filter(r=>r.res==='win');
  if(!all.length){$('sBody').innerHTML='<p>Henüz yarış yok. İlk yarışını bitirince galibiyetlerin, en iyi sürelerin ve rakiplerin burada görünür.</p>';return}
  let best=0,c=0;for(const r of a){c=r.res==='win'?c+1:0;best=Math.max(best,c)}
  const sum=(l,f)=>l.reduce((x,r)=>x+f(r),0),N=sum(all,r=>r.n),E=sum(all,r=>r.err);
  const done=all.filter(r=>r.n===r.tot),vs={};for(const r of a){const v=vs[r.vs]??=[0,0];if(r.res==='win')v[0]++;else if(r.res==='loss')v[1]++}
  const kp=[[a.length,'yarış'],[W.length,'galibiyet'],[a.length?'%'+Math.round(W.length/a.length*100):'–','kazanma'],[c,'güncel seri'],[best,'en uzun seri'],[N+E?'%'+Math.round(N/(N+E)*100):'–','isabet'],[N,'bulunan sayı'],[N?Math.round(sum(all,r=>r.el)/N/1000)+' sn':'–','sayı başına'],[sum(a,r=>r.revs),'reverse']];
  $('sBody').innerHTML='<div class="kpi">'+kp.map(([v,l])=>`<div><b>${v}</b>${l}</div>`).join('')+'</div>'
  +'<h2>En iyi süreler</h2><table>'+DIFF.map((d,i)=>{const t=done.filter(r=>r.d===i).map(r=>r.el);return`<tr><td>${d}</td><td>${t.length?mmss(Math.min(...t)):'–'}</td></tr>`}).join('')+'</table>'
  +(a.length?'<h2>Rakiplere karşı</h2><table>'+Object.entries(vs).map(([n,v])=>`<tr><td>${esc(n)}</td><td>${v[0]} – ${v[1]}</td></tr>`).join('')+'</table>':'')
  +'<h2>Son oyunlar</h2><table>'+all.slice(-10).reverse().map(r=>`<tr><td>${new Date(r.at).toLocaleDateString('tr-TR',{day:'numeric',month:'short'})}, ${r.solo?'alıştırma':esc(r.vs)}</td><td>${DIFF[r.d]}</td><td>${mmss(r.el)}</td><td>${{win:'Kazandın',loss:'Kaybettin',draw:r.why==='none'?'Yarım':'Berabere'}[r.res]}</td></tr>`).join('')+'</table><p style="font-size:14px">İstatistikler bu cihazda saklanır.</p>';
}

/* ---------- görünüm ve sohbet ---------- */
const ICO={moon:'M20 14.500A8.500 8.500 0 019.500 4a8.500 8.500 0 1010.500 10.500z',sun:'M12 7a5 5 0 100 10 5 5 0 000-10zM11 1h2v4h-2zM11 19h2v4h-2zM1 11h4v2H1zM19 11h4v2h-4zM4 5.400L5.400 4l2.800 2.800-1.400 1.400zM15.800 17.200l1.400-1.400L20 18.600 18.600 20zM4 18.600l2.800-2.800 1.400 1.400L5.400 20zM15.800 6.800L18.600 4 20 5.400l-2.800 2.800z',on:'M3 9v6h4l5 5V4L7 9zM15 8q3 4 0 8l1.500 1.300q4.500-5.300 0-10.600zM18 5l1.500-1.300q7 8.300 0 16.600L18 19q5.500-7 0-14z',off:'M3 9v6h4l5 5V4L7 9zM15 9.400L16.400 8l2.600 2.600L21.600 8 23 9.400 20.400 12l2.600 2.600-1.400 1.400-2.600-2.600-2.600 2.600-1.400-1.400 2.600-2.600z'};
const ico=(id,p,l)=>{$(id).innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICO[p]}"/></svg>`;$(id).setAttribute('aria-label',l);$(id).title=l};
function looks(){document.documentElement.classList.toggle('night',!!me.night);document.querySelector('[name=theme-color]').content=me.night?'#0e1636':'#a8182f';
  ico('bNight',me.night?'sun':'moon',me.night?'Gündüz moduna geç':'Gece moduna geç');ico('bSnd',me.snd?'on':'off',me.snd?'Sesi kapat':'Sesi aç')}
const BAB=':babun:',EMO=['😂','😭','😡','🤣','🤬','😜','😏',BAB,'🙈','🐒','🤡','🥱','😱','😎','🤪','😴','❤️','😍','😘','🥰','💘','💋','🌹','💐','🌸','🌷','🎅','🎄','🎁','🥶','🔥','👏'];
const SAY=['Ohh canıma değsin!','Uyudun mu?','Babun gibi oynuyorsun '+BAB,'Ağlama, az kaldı 😭','Üşüdün mü? 🥶','Şans işte 😏','Kaplumbağa mısın?','Rövanş isterim 😡','Helal olsun 👏','Seni seviyorum ❤️','Bu çiçek sana 🌹'];
let unread=0;
function rich(el,t){t.split(BAB).forEach((s,i)=>{if(i){const g=document.createElementNS('http://www.w3.org/2000/svg','svg'),u=document.createElementNS(g.namespaceURI,'use');g.setAttribute('class','bb');g.setAttribute('role','img');g.setAttribute('aria-label','babun');u.setAttribute('href','#babun');g.append(u);el.append(g)}if(s)el.append(s)});return el}
const chatOn=()=>!$('chat').hidden;
function bubble(c){const p=document.createElement('p');p.className=(c.me?'me':'')+(EMO.includes(c.t)?' big':'');rich(p,c.t);$('cLog').append(p);while($('cLog').children.length>80)$('cLog').firstChild.remove();$('cLog').scrollTop=1e6}
function chatOpen(v){$('chat').hidden=!v;$('bChat').setAttribute('aria-expanded',v);if(v){unread=0;$('cLog').replaceChildren();if(S.chat.length)S.chat.forEach(bubble);$('toast').replaceChildren()}badge()}
function badge(){$('cN').hidden=!unread;$('cN').textContent=unread}
function fly(t){for(let i=0;i<5;i++){const d=document.createElement('div');d.className='fly';d.style.cssText=`left:${8+Math.random()*74}%;--x:${Math.random()*120-60}px;--r:${Math.random()*80-40}deg;animation-delay:${i*.12}s`;rich(d,t);document.body.append(d);setTimeout(()=>d.remove(),3400)}}
function keep(c){S.chat.push(c);S.chat=S.chat.slice(-60);if(chatOn())bubble(c);save()}
function hear(t){keep({t});tone(784,0,.1);tone(988,.09,.15);if(EMO.includes(t))fly(t);
  if(!chatOn()){unread++;badge();const p=document.createElement('p');p.append((opp?.name||'Rakip')+': ');rich(p,t);$('toast').append(p);while($('toast').children.length>2)$('toast').firstChild.remove();setTimeout(()=>p.remove(),4000)}}
let lastSay=0;
function tell(t){t=t.trim().slice(0,120);if(!S||!t||now()-lastSay<350)return false;lastSay=now();S.cn=Math.max(S.cn+1,now());keep({t,me:1,n:S.cn});if(EMO.includes(t))fly(t);push();if(S.solo)bot.chat();return true}
for(const [id,l] of [['cSay',SAY],['cEmo',EMO]])for(const t of l){const b=document.createElement('button');b.type='button';rich(b,t);b.onclick=()=>tell(t);$(id).append(b)}
$('bChat').onclick=()=>chatOpen(!chatOn());$('cX').onclick=()=>chatOpen(false);
$('cF').onsubmit=e=>{e.preventDefault();if(tell($('cIn').value))$('cIn').value=''};

/* ---------- döngü ---------- */
let lastPush=0,hadRev=false;
function tick(){
  if(!S)return;const t=now();
  if(!S.solo&&t-lastPush>1500){lastPush=t;push();if(view==='lobby')drawLobby();if(view==='end')drawEnd();
    if(S.role==='h'&&view==='lobby'&&opp&&t-oppAt>60000){opp=null;S.hid='';drawLobby()}}
  if(t-lastSave>2000)save();
  netText();
  if(!live())return;
  const G=S.G,O=$('over'),cd=G.st-t;
  if(cd>0){const c=Math.ceil(cd/1000);O.hidden=false;if(c!==lastCount){lastCount=c;O.innerHTML=c>3?'Hazır ol!':`<b>${c}</b>`;sfx.tick()}lanes();return}
  if(!O.hidden){O.hidden=true;drawBoard();tone(1047,0,.4)}
  if(S.solo)bot.tick();
  if(!live())return;
  const inRev=rev&&t-rev<REV;
  if(!inRev){clocks();gift()}
  if(inRev)$('msg').textContent=`REVERSE! ${opp?.name||'Rakip'} ekranındasın: ${Math.ceil((REV-(t-rev))/1000)}`;
  else if(hadRev){$('bwrap').className='back';rev=0;drawBoard();say('Kendi ekranına döndün.')}
  hadRev=!!inRev;
  const il=(G.ice||0)-t,iced=il>0&&!inRev,I=$('ice');I.hidden=!iced;if(iced){const h=`Dondun!<b>${Math.ceil(il/1000)}</b>`;if(I.dataset.h!==h){I.dataset.h=h;I.innerHTML=h}}
  const F=$('bFrz'),can=G.ch&&oppIn()&&oppOn()&&!oppIced();F.disabled=!can;F.classList.toggle('rdy',!!can);const ft=G.ch?'Dondur!':'Dondur';if(F.textContent!==ft)F.textContent=ft;
  const K=$('bStk'),kc=stkBtn();K.disabled=!kc;K.classList.toggle('rdy',!!kc);const kt=G.sk?'Çıkartma!':'Çıkartma';if(K.textContent!==kt)K.textContent=kt;if(!kc&&!$('pick').hidden)pickOpen(false);$('keys').classList.toggle('ice',iced);
  if(!inRev){if(iced){$('msg').className='';$('msg').textContent=(opp?.name||'Rakibin')+' seni dondurdu!'}
    else if(t>msgTill){$('msg').className='';$('msg').textContent=!oppIn()?'':G.n===opp.n?'Başa baş gidiyorsunuz':G.n>opp.n?`${G.n-opp.n} hücre öndesin`:`${opp.n-G.n} hücre geridesin`}}
  lanes();
}
setInterval(tick,200);

/* ---------- olaylar ---------- */
const named=()=>{me.name=$('name').value.trim().slice(0,14);if(!me.name){$('name').focus();$('lead').textContent='Önce adını yaz ki rakibin seni tanısın.';return false}saveMe();return true};
let invite='';
function setInvite(c){invite=c;$('invBox').hidden=!c;$('newBox').hidden=!!c;$('lead').textContent=c?'Bir yarışa davet edildin! Adını yaz, yarışçını seç.':'Aynı bulmaca, iki ekran. Ağaca ilk varan kazanır.'}
const join=c=>enter({code:c,role:'g',id:rid(10),diff:1,want:''});
$('bNew').onclick=()=>named()&&enter({code:rid(5),role:'h',id:rid(10),diff:me.diff,hid:'',want:''});
$('fJoin').onsubmit=e=>{e.preventDefault();const c=$('code').value.trim().toLocaleUpperCase('en').replace(/[^A-Z0-9]/g,'');if(c.length!==5){$('lead').textContent='Oda kodu 5 karakter olmalı.';$('code').focus();return}if(named())join(c)};
$('bInv').onclick=()=>named()&&join(invite);
$('bNoInv').onclick=()=>{try{history.replaceState(null,'',link(''))}catch{}setInvite('')};
$('bSolo').onclick=()=>{me.name=$('name').value.trim().slice(0,14);saveMe();S={solo:true,role:'h',id:'me',code:'',diff:me.diff,chat:[],cs:0,cn:0};unread=0;netText();bot.f=0;bot.prev=0;bot.fs=0;startGame()};
const openStats=()=>{backTo=view;drawStats();show('stats')};$('bStats').onclick=$('bES').onclick=openStats;
$('bBack').onclick=()=>{if(view==='stats'){show(backTo);if(backTo==='end')drawEnd()}else if(live()&&!S.solo)ask('Yarıştan çıkarsan bu tur rakibine yazılır. Çıkılsın mı?',leave);else leave()};
$('bQuit').onclick=()=>live()&&ask('Pes ediyor musun?',()=>{if(live()){S.G.quit=true;end('loss','quit')}});
$('bStart').onclick=()=>{if(!S||!opp||!oppOn())return;S.rd=true;save();push();drawLobby();if(S.role==='h'&&opp.rd)kick()};
$('bAgain').onclick=()=>{if(S.solo){bot.f=0;bot.prev=0;bot.fs=0;startGame();return}S.want=S.G.gid;push();drawEnd();if(S.role==='h'&&opp?.w===S.G.gid)setTimeout(startGame,30)};
$('bLobby').onclick=()=>{if(S.solo){leave();return}S.G=null;S.want='';save();push();openLobby()};
$('bCopy').onclick=async()=>{const w=location.protocol.startsWith('http');try{await navigator.clipboard.writeText(w?link(S.code):S.code);$('bCopy').textContent='Kopyalandı'}catch{$('bCopy').textContent='Kopyalanamadı, kodu söyle'}};
$('bSnd').onclick=()=>{me.snd=!me.snd;saveMe();looks()};$('bNight').onclick=()=>{me.night=!me.night;saveMe();looks()};$('bFrz').onclick=throwIce;$('bStk').onclick=()=>stkBtn()&&pickOpen($('pick').hidden);$('pX').onclick=()=>pickOpen(false);
for(const w in STK){const b=document.createElement('button');b.type='button';b.innerHTML=STK[w].svg+'<span></span>';b.lastChild.textContent=STK[w].ad;b.onclick=()=>sendSticker(w);$('pick').querySelector('div').append(b)}
$('keys').onclick=e=>{const b=e.target.closest('button');if(b)play(+b.dataset.d)};
const setNote=()=>{noteOn=!noteOn;$('bNote').setAttribute('aria-pressed',noteOn);$('bNote').textContent=noteOn?'Not açık':'Not'};
const delNote=()=>{const G=S?.G;if(blocked()||sel<0||+G.p[sel])return;if(G.b[sel]){G.b[sel]=0;count();drawKeys();push()}else G.notes[sel]=0;drawBoard();save()};
$('bNote').onclick=setNote;$('bDel').onclick=delNote;
addEventListener('keydown',e=>{if(view!=='game'||$('dlg').open||e.ctrlKey||e.metaKey||e.target.closest('#chat'))return;
  const m={ArrowUp:-9,ArrowDown:9,ArrowLeft:-1,ArrowRight:1}[e.key];
  if(m){e.preventDefault();if(rev&&now()-rev<REV)return;sel=sel<0?40:(sel+m+81)%81;drawBoard();$('board').children[sel].focus({preventScroll:true})}
  else if(e.key>='1'&&e.key<='9')play(+e.key);else if(e.key==='n'||e.key==='N')setNote();else if(e.key==='Backspace'||e.key==='Delete')delNote()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){lock();push()}});
addEventListener('pagehide',save);

/* ---------- manzara ---------- */
{const pine=(x,y,s,c)=>`<g transform="translate(${x} ${y}) scale(${s})"><rect x="-4" y="-8" width="8" height="12" fill="#5b2a18"/><path d="M0-92l24 34H13l19 28H20l20 26h-80l20-26h-12l19-28h-11z" fill="${c}"/><path d="M0-92l24 34q-10 6-20-2-12 8-28 2zM13-58" fill="#fff"/><path d="M-32-30l6-9q12 8 26 1 14 6 26-1l6 9q-12 5-20-1-12 7-24 1-10 5-20 0z" fill="#fff" opacity=".9"/></g>`;
const house=(x,y,s,w,r)=>`<g transform="translate(${x} ${y}) scale(${s})"><rect x="26" y="-104" width="16" height="34" fill="#6d1a24"/><path d="M22-108h24v9H22z" fill="#fff"/><rect x="-48" y="-58" width="96" height="60" fill="${w}"/><rect x="20" y="-58" width="28" height="60" fill="#0002"/><path d="M-60-54L0-106l60 52z" fill="${r}"/><path d="M-62-50L0-108l62 58q-8 8-15 0-8 9-16 0-8 9-16 0-7 8-15 0-8 9-16 0-8 9-16 0-8 9-16 0-8 7-14 0L0-92z" fill="#fff"/><rect x="-10" y="-30" width="20" height="32" rx="10" fill="#6d1a24"/><g fill="#ffd84d"><rect x="-38" y="-36" width="18" height="18" rx="3"/><rect x="21" y="-36" width="18" height="18" rx="3"/></g><path d="M-29-36v18M-38-27h18M30-36v18M21-27h18" stroke="${r}" stroke-width="2.500"/></g>`;
const row=(a,f)=>a.map(v=>f(...v)).join('');
$('scene').innerHTML=`<g class="stars" fill="#fff">${[...Array(40)].map((_,i)=>`<circle cx="${i*197%1200}" cy="${i*83%420-300}" r="${1+i%3*.7}"/>`).join('')}</g>`+`<circle cx="930" cy="80" r="52" fill="#ffe9d1"/><circle cx="912" cy="68" r="9" fill="#f3cfb0"/><circle cx="948" cy="98" r="13" fill="#f3cfb0"/>
<path d="M0 250Q180 130 380 230T760 200T1200 220V460H0z" fill="var(--h1)"/><path d="M0 310Q220 210 470 290T900 260T1200 300V460H0z" fill="var(--h2)"/>`
+row([[70,300,.8],[150,285,1],[420,290,.9],[520,300,.7],[690,290,1],[1010,285,.8],[1090,290,1.1]],(x,y,s)=>pine(x,y,s,'#1c7c5a'))
+`<path d="M0 350Q260 270 560 335T1200 320V460H0z" fill="var(--h3)"/>`
+house(300,352,1.1,'#f6c9a0','#8a1628')+house(600,362,1.250,'#f9ddb5','#0c6245')+house(850,350,1,'#f6c9a0','#8a1628')
+row([[205,360,1.300],[450,362,1.1],[735,366,1.300],[985,358,1.400],[40,372,1.500],[1160,366,1.600]],(x,y,s)=>pine(x,y,s,'#0d6b4a'))
+`<path d="M0 400Q300 335 640 385T1200 370V460H0z" fill="var(--h4)"/><use href="#a2" x="480" y="352" width="66" height="66"/><use href="#a1" x="670" y="358" width="54" height="54"/><use href="#a0" x="395" y="364" width="50" height="50"/>`;
$('snow').innerHTML=[...Array(36)].map((_,i)=>{const s=4+i%5*1.6;return`<i style="left:${(i*37)%100}%;width:${s}px;height:${s}px;animation-duration:${9+i%7*2}s;animation-delay:-${i*1.300}s"></i>`}).join('')}

drawHome();
{const c=(new URLSearchParams(location.search).get('oda')||'').toUpperCase();
if(/^[A-Z0-9]{5}$/.test(c)){const s=saved(c);if(s&&me.name)enter(s);else setInvite(c)}}
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
}
