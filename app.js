{
const $=i=>document.getElementById(i),now=()=>Date.now();
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const DIFF=['Kolay','Orta','Zor','Uzman'],TURN=[[60,'1 dk'],[180,'3 dk'],[300,'5 dk']],AV=['Geyik','Penguen','Kardan adam','Kurabiye'];
const REV=3000,COUNT=4000,ICE=5000;
const store={get(k,d){try{return JSON.parse(localStorage.getItem('ys-'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('ys-'+k,JSON.stringify(v))}catch{}},del(k){try{localStorage.removeItem('ys-'+k)}catch{}}};
const mmss=ms=>{const s=Math.max(0,Math.ceil(ms/1000));return(s/60|0)+':'+String(s%60).padStart(2,'0')};
const face=(a,c='')=>`<svg class="${c}" aria-hidden="true"><use href="#a${a}"/></svg>`;
const rid=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b&31]).join('');

/* ---------- durum ---------- */
const me=store.get('me',{name:'',av:Math.random()*4|0,diff:1,snd:true});
const saveMe=()=>store.set('me',me);
let S=null;      // oturum: {code,role,id,solo,diff,turn,hid,G,want}
// G (oyun): {gid,p,diff,turn,st,b,notes,n,err,seq,dl,last,fast,revs,fin,quit,res}
let net=null,opp=null,oppAt=0,oppDl=0,oppK=0,sol=null,sel=-1,noteOn=false,ice=0,rev=0,revSeen=new Set,lastRev='',peerSeq=0,view='home',backTo='home',joinAt=0,lastCount=9,wasOff=false,msgTill=0;
const total=()=>[...S.G.p].filter(c=>c==='0').length;
const live=()=>S&&S.G&&!S.G.res;
const oppOn=()=>opp&&now()-oppAt<9000;
const oppIn=()=>opp&&S.G&&opp.gi===S.G.gid;

function show(v){view=v;for(const s of ['home','lobby','game','end','stats'])$(s).hidden=s!==v;$('bBack').hidden=v==='home';$('bBack').textContent=v==='stats'?'Geri':'Çık';
  $('scene').style.opacity=v==='game'?.35:1;if(v==='home')$('net').textContent='';scrollTo(0,0)}
function say(t,c='',ms=3500){$('msg').textContent=t;$('msg').className=c;msgTill=now()+ms}
function ask(t,yes){$('dTxt').textContent=t;$('dlg').showModal();$('dYes').onclick=()=>{$('dlg').close();yes()};$('dNo').onclick=()=>$('dlg').close()}

/* ---------- ses ---------- */
let ac;const tone=(f,t=0,d=.15,type='sine')=>{if(!me.snd)return;try{ac??=new AudioContext;if(ac.state==='suspended')ac.resume();const o=ac.createOscillator(),g=ac.createGain(),s=ac.currentTime+t;o.type=type;o.frequency.value=f;g.gain.setValueAtTime(.12,s);g.gain.exponentialRampToValueAtTime(.001,s+d);o.connect(g).connect(ac.destination);o.start(s);o.stop(s+d)}catch{}};
const sfx={ok(){tone(1047);tone(1568,.08,.3)},bad(){tone(150,0,.25,'square');navigator.vibrate?.(120)},rev(){[880,740,622,523].forEach((f,i)=>tone(f,i*.09,.2,'triangle'));navigator.vibrate?.([80,60,80])},tick(){tone(660,0,.1)},
  win(){[659,659,659,0,659,659,659,0,659,784,523,587,659].forEach((f,i)=>f&&tone(f,i*.15,.22,'triangle'))},lose(){[523,466,392].forEach((f,i)=>tone(f,i*.2,.3))}};

/* ---------- oturum ---------- */
let lastSave=0;
const save=()=>{if(S&&!S.solo){S.at=now();lastSave=now();store.set('s-'+S.code+'-'+S.id,S)}};
function saved(code){try{for(const k of Object.keys(localStorage))if(k.startsWith('ys-s-')){const v=JSON.parse(localStorage[k]);
    if(now()-v.at>216e5){localStorage.removeItem(k);continue}
    let mine=false;try{mine=sessionStorage.getItem('ys-tab')===v.id}catch{}
    if(v.code===code&&(mine||now()-v.at>5000))return v}}catch{}return null}
function enter(s){
  S=s;opp=null;oppAt=0;oppK=0;joinAt=now();rev=0;lastRev='';peerSeq=0;revSeen.clear();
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
  net=null;S=null;opp=null;rev=0;try{sessionStorage.removeItem('ys-tab')}catch{}try{history.replaceState(null,'',link(''))}catch{}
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
  const m={id:S.id,k,r:S.role,name:me.name,av:me.av,w:S.want||'',ps:peerSeq,...x};
  if(S.role==='h'){m.h=S.hid||'';m.d=S.diff;m.t=S.turn;m.g=G?{gid:G.gid,p:G.p,d:G.diff,t:G.turn}:null}
  if(G)Object.assign(m,{gi:G.gid,el:now()-G.st,b:G.b.join(''),n:G.n,e:G.err,s:G.seq,l:G.dl-now(),f:G.fin||0,q:G.quit?1:0,fs:G.fast||0,rv:G.revs,x:lastRev&&now()-rev<REV?lastRev:'',xa:now()-rev});
  net.send(m);
}
const num=(v,d=0)=>Number.isFinite(v)?v:d;
function recv(m){
  if(!S||!m||typeof m!=='object'||m.id===S.id||typeof m.id!=='string'||m.r===S.role&&!S.solo)return;
  if(S.role==='h'){
    if(!S.hid){if(m.bye)return;S.hid=m.id;oppK=0;save();sfx.ok()}
    if(m.id!==S.hid){push();return}
  }else{
    if(S.hostId&&m.id!==S.hostId)return;
    if(m.h&&m.h!==S.id){const n=net;net=null;store.del('s-'+S.code+'-'+S.id);n.close();S=null;setInvite('');show('home');$('lead').textContent='Bu oda dolu. Yeni bir oda kurabilirsin.';return}
    S.hostId=m.id;
  }
  if(!(m.k>oppK))return;oppK=m.k;
  const first=!opp;
  opp={name:String(m.name||'Rakip').slice(0,14),av:[0,1,2,3].includes(m.av)?m.av:1,gi:String(m.gi||''),b:/^[0-9]{81}$/.test(m.b)?m.b:'0'.repeat(81),n:num(m.n),e:num(m.e),s:num(m.s),f:num(m.f),q:!!m.q,fs:num(m.fs),rv:num(m.rv),w:String(m.w||''),bye:!!m.bye};
  oppAt=now();
  if(S.role==='g'){
    S.diff=DIFF[m.d]?m.d:1;S.turn=num(m.t,300);
    if(m.g&&/^[0-9]{81}$/.test(m.g.p)&&(!S.G||S.G.gid!==m.g.gid)){begin(m.g.p,DIFF[m.g.d]?m.g.d:1,num(m.g.t,300),String(m.g.gid),now()-num(m.el));return}
    if(!m.g&&S.G){if(live())end('draw','none');S.G=null;S.want='';openLobby()}
  }
  if(opp.bye){oppAt=0;
    if(live())end('win','quit');
    if(S.role==='h')S.hid='';else S.hostId='';
    if(view==='lobby')opp=null;save()}
  if(oppIn()){
    oppDl=now()+num(m.l);peerSeq=Math.max(peerSeq,opp.s);
    const G=S.G;
    if(live()&&num(m.ps)>G.seq){G.seq=m.ps;G.dl=now()+G.turn*1000}
    if(live()&&m.x&&num(m.xa)<REV)startRev(String(m.x),num(m.xa));
    judge();
  }
  if(view==='lobby')drawLobby();
  if(view==='end')drawEnd();
  if(first)push();
  if(S.role==='h'&&S.G&&S.G.res&&S.want===S.G.gid&&opp.w===S.G.gid)startGame();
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
function startGame(){begin(Sudoku.make(S.diff),S.diff,S.turn,rid(8),now()+COUNT)}
function begin(p,diff,turn,gid,st){
  S.G={gid,p,diff,turn,st,b:Array(81).fill(0),notes:Array(81).fill(0),n:0,err:0,seq:0,dl:Math.max(st,now())+turn*1000,last:st,fast:0,revs:0,fin:0,quit:false,res:'',why:''};
  S.want='';sol=Sudoku.solution(p);ice=0;rev=0;lastRev='';peerSeq=0;revSeen.clear();sel=-1;lastCount=9;
  if(S.solo)bot.start();
  save();push();openGame();
}
function openGame(){show('game');$('bQuit').hidden=false;drawKeys();drawLanes();drawBoard();say('');lock()}
let wl;async function lock(){try{if(live()&&!document.hidden)wl=await navigator.wakeLock?.request('screen')}catch{}}
const blocked=()=>!live()||now()<S.G.st||rev&&now()-rev<REV||now()<ice;

function play(d){
  const G=S?.G;if(!G||blocked()||sel<0||G.b[sel]||+G.p[sel])return;
  if(noteOn){G.notes[sel]^=1<<d;drawBoard();save();return}
  if(sol[sel]!==d){
    G.err++;ice=now()+ICE;sfx.bad();drawBoard();const c=$('board').children[sel];c.textContent=d;c.classList.add('bad');setTimeout(()=>view==='game'&&drawBoard(),700);say('Yanlış! Buz tuttun…','',ICE);save();push();return}
  const t=now()-G.last;G.b[sel]=d;G.n++;G.notes[sel]=0;for(const j of Sudoku.peers[sel])G.notes[j]&=~(1<<d);
  G.fast=G.fast?Math.min(G.fast,t):t;G.last=now();G.seq++;G.dl=now()+G.turn*1000;
  if(G.n===total())G.fin=now()-G.st;
  sfx.ok();drawBoard();$('board').children[sel].classList.add('pop');drawKeys();save();push();judge();
}
function startRev(key,age=0){
  if(revSeen.has(key))return;revSeen.add(key);
  const [who,s]=key.split(':');lastRev=key;rev=now()-age;S.G.revs++;
  if(who===S.id&&+s>=S.G.seq){S.G.seq=+s+1;S.G.dl=now()+S.G.turn*1000}
  if(who!==S.id){peerSeq=Math.max(peerSeq,+s+1);oppDl=now()+S.G.turn*1000}
  sfx.rev();drawBoard();$('bwrap').className='rev';say('','rev',REV);save();push();
}
function clocks(){
  const G=S.G,t=now();
  if(t>=G.dl){
    if(oppIn()&&G.n>opp.n)startRev(S.id+':'+G.seq);
    else{G.seq++;G.dl=t+G.turn*1000;say(oppIn()&&G.n<opp.n?'Süren doldu, yeniden başladı. Geridesin, hızlan!':'Süren doldu. Önde olan yok, reverse açılmadı.','',5000);save();push()}
  }
  // Rakip önde ama telefonu uyuyorsa reverse'ü onun adına bu taraf başlatır.
  if(oppIn()&&!opp.f&&t>oppDl+4000){const s=Math.max(peerSeq,opp.s);
    if(opp.n>G.n)startRev((S.solo?'bot':oppId())+':'+s);else{peerSeq=s+1;oppDl=t+G.turn*1000}}
}
const oppId=()=>S.role==='h'?S.hid:S.hostId;
function end(res,why){const G=S.G;G.res=res;G.why=why;G.el=G.fin||now()-G.st;S.want='';rev=0;record();save();push();(res==='win'?sfx.win:sfx.lose)();try{wl?.release()}catch{}finishView()}
function record(){
  const G=S.G,a=store.get('log',[]).filter(r=>r.g!==G.gid);
  a.push({g:G.gid,at:now(),vs:S.solo?'':opp?.name||'Rakip',solo:!!S.solo,d:G.diff,res:G.res,why:G.why,el:G.el,n:G.n,tot:total(),err:G.err,fast:G.fast,revs:G.revs});
  store.set('log',a.slice(-500));
}

/* ---------- alıştırma rakibi ---------- */
const bot={start(){const G=S.G;this.b=Array(81).fill(0);this.n=0;this.s=0;this.dl=G.dl;this.next=G.st+this.gap();this.o={gi:G.gid,f:0,fs:0};opp={name:'Kardan Bot',av:me.av===2?1:2,...this.view()};oppDl=G.dl;oppAt=now()},
  gap:()=>[14,20,28,38][S.G.diff]*1000*(.5+Math.random()),
  view(){return{gi:S.G.gid,b:this.b.join(''),n:this.n,e:0,s:this.s,f:this.f||0,q:false,fs:this.fs||0,rv:S.G.revs,w:''}},
  tick(){const G=S.G;oppAt=now();if(now()<this.next)return;
    const e=this.b.map((v,i)=>v||+G.p[i]?-1:i).filter(i=>i>=0);const i=e[Math.random()*e.length|0];this.b[i]=sol[i];this.n++;this.s=peerSeq+1;peerSeq=this.s;
    const g=this.next-(this.prev||G.st);this.fs=this.fs?Math.min(this.fs,g):g;this.prev=this.next;this.next=now()+this.gap();oppDl=now()+G.turn*1000;
    if(e.length===1)this.f=now()-G.st;Object.assign(opp,this.view());judge()}};

/* ---------- çizim ---------- */
for(let i=0;i<81;i++){const c=document.createElement('button');c.className='c';c.onclick=()=>{if(view==='game'&&!(rev&&now()-rev<REV)){sel=i;drawBoard()}};$('board').append(c)}
function drawBoard(){
  const G=S?.G;if(!G)return;const flip=rev&&now()-rev<REV,b=flip?(oppIn()?opp.b:'0'.repeat(81)):G.b;
  const sv=!flip&&sel>=0?(+G.p[sel]||G.b[sel]):0,hide=now()<G.st;
  [...$('board').children].forEach((c,i)=>{
    const g=+G.p[i],v=hide?0:g||+b[i];let k='c';
    if(i/9%3>=2&&i<72)k+=' b';if(g)k+=' given';else if(v)k+=' mine';
    if(!flip&&sel>=0){if(i===sel)k+=' sel';else if(sv&&v===sv)k+=' same';else if(Sudoku.peers[sel].includes(i))k+=' peer'}
    c.className=k;
    const nt=G.notes[i];
    if(v||flip||!nt||hide)c.textContent=v||'';else c.innerHTML='<small>'+[1,2,3,4,5,6,7,8,9].map(d=>`<span>${nt>>d&1?d:'&nbsp;'}</span>`).join('')+'</small>';
    c.setAttribute('aria-label',`Satır ${(i/9|0)+1}, sütun ${i%9+1}, ${v||'boş'}`);
  });
}
function drawKeys(){const G=S.G,cnt=Array(10).fill(9);for(let i=0;i<81;i++)cnt[+G.p[i]||G.b[i]]--;
  if(!$('keys').children.length)$('keys').innerHTML=[1,2,3,4,5,6,7,8,9].map(d=>`<button data-d="${d}"></button>`).join('');
  [...$('keys').children].forEach((x,i)=>{x.innerHTML=`${i+1}<small>${cnt[i+1]}</small>`;x.disabled=!cnt[i+1];x.setAttribute('aria-label',`${i+1}, kalan ${cnt[i+1]}`)})}
function drawLanes(){$('lanes').innerHTML=['m','o'].map(k=>`<div class="lane" id="L${k}"><div class="track"><span></span><div class="av"></div><svg class="tr" aria-hidden="true"><use href="#tree"/></svg></div><b></b><time></time></div>`).join('');lanes()}
function lanes(){
  const G=S.G,T=total(),t=now();
  const one=(k,nm,av,n,left,off)=>{const L=$('L'+k),q=s=>L.querySelector(s);q('span').textContent=nm;const a=q('.av');if(a.dataset.a!==String(av)){a.dataset.a=av;a.innerHTML=`<svg width="36" height="36" aria-hidden="true"><use href="#a${av}"/></svg>`}a.style.setProperty('--p',n/T);q('b').textContent=n+'/'+T;q('time').textContent=mmss(left);q('time').classList.toggle('low',left<3e4);L.classList.toggle('off',off)};
  const cap=v=>Math.min(v,G.turn*1000);
  one('m',(me.name||'Sen')+' (sen)',me.av,G.n,cap(G.dl-t),false);
  one('o',opp?.name||'Rakip',opp?.av??1,oppIn()?opp.n:0,cap(oppIn()?oppDl-t:G.turn*1000),!oppOn());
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
  $('bSnd').textContent=me.snd?'Ses açık':'Ses kapalı';$('bSnd').setAttribute('aria-pressed',me.snd);
}
function openLobby(){show('lobby');drawLobby()}
function drawLobby(){
  const h=S.role==='h';$('share').hidden=!h||!!opp;$('lTitle').textContent=h?(opp?'Rakibin geldi!':'Oda hazır'):(opp?'Odadasın':'Ev sahibi aranıyor');
  $('lCode').textContent=S.code;
  const web=location.protocol.startsWith('http');
  $('bWa').href='https://wa.me/?text='+encodeURIComponent('Sudoku yarışına var mısın? '+(web?link(S.code):'Oda kodu: '+S.code));$('bCopy').textContent=web?'Linki kopyala':'Kodu kopyala';
  const html=`<div>${face(me.av)}${esc(me.name||'Sen')}</div><div class="${opp?'':'wait'}">${face(opp?opp.av:1)}${opp?esc(opp.name):'Bekleniyor…'}</div>`;
  if($('duo').dataset.h!==html){$('duo').dataset.h=html;$('duo').innerHTML=html}
  seg('lDiff',diffs,S.diff,v=>{S.diff=me.diff=v;saveMe();save();push();drawLobby()},!h);
  seg('lTurn',TURN,S.turn,v=>{S.turn=v;save();push();drawLobby()},!h);
  const b=$('bStart');b.disabled=!h||!oppOn();
  b.textContent=h?(!opp?'Rakip bekleniyor':oppOn()?'Yarışı başlat':opp.name+' çevrimdışı'):opp?'Ev sahibi başlatacak':now()-joinAt>12000?'Oda bulunamadı. Ev sahibi oyunu açsın':'Bağlanılıyor…';
}
function finishView(){show('end');drawEnd()}
function drawEnd(){
  const G=S.G,o=oppIn()?opp:null,on=opp?.name||'Rakibin';if(!G)return;
  $('eTitle').textContent={win:'Kazandın!',loss:'Bu tur gitti',draw:G.why==='none'?'Oyun yarım kaldı':'Berabere!'}[G.res];
  $('eSub').textContent=G.why==='quit'?(G.res==='win'?on+' yarıştan çekildi.':'Yarıştan çekildin.'):G.why==='none'?'Bu oyun galibiyete sayılmadı.':G.res==='win'?'Ağaca ilk sen vardın.':G.res==='loss'?on+' ağaca önce vardı.':'Aynı anda bitirdiniz.';
  const s=v=>v?(v/1000).toFixed(1).replace('.',',')+' sn':'–',avg=(n)=>n?s(G.el/n):'–';
  const rows=[['Bulunan sayı',G.n+'/'+total(),o?o.n+'/'+total():'–'],['Hata',G.err,o?o.e:'–'],['Sayı başına ortalama',avg(G.n),o?avg(o.n):'–'],['En hızlı sayı',s(G.fast),o?s(o.fs):'–']];
  $('eTab').innerHTML=`<tr><th>${DIFF[G.diff]}<br>${mmss(G.el)}</th><th>${face(me.av)}${esc(me.name||'Sen')}</th><th>${face(opp?.av??1)}${esc(on)}</th></tr>`+rows.map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')+`<tr><td>Reverse</td><td colspan="2">${G.revs} kez açıldı</td></tr>`;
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
  if(!inRev)clocks();
  if(inRev)$('msg').textContent=`REVERSE! ${opp?.name||'Rakip'} ekranındasın: ${Math.ceil((REV-(t-rev))/1000)}`;
  else if(hadRev){$('bwrap').className='back';rev=0;drawBoard();say('Kendi ekranına döndün.')}
  hadRev=!!inRev;
  const iced=t<ice;$('keys').classList.toggle('ice',iced);
  if(!inRev){if(iced)$('msg').textContent='Yanlış! Buz tuttun: '+Math.ceil((ice-t)/1000);
    else if(oppIn()&&G.n>opp.n&&G.dl-t<3e4){$('msg').className='rev';$('msg').textContent='Öndesin! Sayı bulamazsan reverse açılacak'}
    else if(t>msgTill){$('msg').className='';$('msg').textContent=!oppIn()?'':G.n===opp.n?'Başa baş gidiyorsunuz':G.n>opp.n?`${G.n-opp.n} sayı öndesin`:`${opp.n-G.n} sayı geridesin`}}
  lanes();
}
setInterval(tick,200);

/* ---------- olaylar ---------- */
const named=()=>{me.name=$('name').value.trim().slice(0,14);if(!me.name){$('name').focus();$('lead').textContent='Önce adını yaz ki rakibin seni tanısın.';return false}saveMe();return true};
let invite='';
function setInvite(c){invite=c;$('invBox').hidden=!c;$('newBox').hidden=!!c;$('lead').textContent=c?'Bir yarışa davet edildin! Adını yaz, yarışçını seç.':'Aynı bulmaca, iki ekran. Ağaca ilk varan kazanır.'}
const join=c=>enter({code:c,role:'g',id:rid(10),diff:1,turn:300,want:''});
$('bNew').onclick=()=>named()&&enter({code:rid(5),role:'h',id:rid(10),diff:me.diff,turn:300,hid:'',want:''});
$('fJoin').onsubmit=e=>{e.preventDefault();const c=$('code').value.trim().toLocaleUpperCase('en').replace(/[^A-Z0-9]/g,'');if(c.length!==5){$('lead').textContent='Oda kodu 5 karakter olmalı.';$('code').focus();return}if(named())join(c)};
$('bInv').onclick=()=>named()&&join(invite);
$('bNoInv').onclick=()=>{try{history.replaceState(null,'',link(''))}catch{}setInvite('')};
$('bSolo').onclick=()=>{me.name=$('name').value.trim().slice(0,14);saveMe();S={solo:true,role:'h',id:'me',code:'',diff:me.diff,turn:300};netText();bot.f=0;bot.prev=0;bot.fs=0;startGame()};
const openStats=()=>{backTo=view;drawStats();show('stats')};$('bStats').onclick=$('bES').onclick=openStats;
$('bBack').onclick=()=>{if(view==='stats'){show(backTo);if(backTo==='end')drawEnd()}else if(live()&&!S.solo)ask('Yarıştan çıkarsan bu tur rakibine yazılır. Çıkılsın mı?',leave);else leave()};
$('bQuit').onclick=()=>live()&&ask('Pes ediyor musun?',()=>{if(live()){S.G.quit=true;end('loss','quit')}});
$('bStart').onclick=()=>{if(S.role==='h'&&oppOn()){$('bStart').disabled=true;$('bStart').textContent='Bulmaca hazırlanıyor…';setTimeout(startGame,30)}};
$('bAgain').onclick=()=>{if(S.solo){bot.f=0;bot.prev=0;bot.fs=0;startGame();return}S.want=S.G.gid;push();drawEnd();if(S.role==='h'&&opp?.w===S.G.gid)setTimeout(startGame,30)};
$('bLobby').onclick=()=>{if(S.solo){leave();return}S.G=null;S.want='';save();push();openLobby()};
$('bCopy').onclick=async()=>{const w=location.protocol.startsWith('http');try{await navigator.clipboard.writeText(w?link(S.code):S.code);$('bCopy').textContent='Kopyalandı'}catch{$('bCopy').textContent='Kopyalanamadı, kodu söyle'}};
$('bSnd').onclick=()=>{me.snd=!me.snd;saveMe();$('bSnd').textContent=me.snd?'Ses açık':'Ses kapalı';$('bSnd').setAttribute('aria-pressed',me.snd)};
$('keys').onclick=e=>{const b=e.target.closest('button');if(b)play(+b.dataset.d)};
const setNote=()=>{noteOn=!noteOn;$('bNote').setAttribute('aria-pressed',noteOn);$('bNote').textContent='Not: '+(noteOn?'açık':'kapalı')};
const delNote=()=>{if(!blocked()&&sel>=0){S.G.notes[sel]=0;drawBoard();save()}};
$('bNote').onclick=setNote;$('bDel').onclick=delNote;
addEventListener('keydown',e=>{if(view!=='game'||$('dlg').open||e.ctrlKey||e.metaKey)return;
  const m={ArrowUp:-9,ArrowDown:9,ArrowLeft:-1,ArrowRight:1}[e.key];
  if(m){e.preventDefault();if(rev&&now()-rev<REV)return;sel=sel<0?40:(sel+m+81)%81;drawBoard();$('board').children[sel].focus({preventScroll:true})}
  else if(e.key>='1'&&e.key<='9')play(+e.key);else if(e.key==='n'||e.key==='N')setNote();else if(e.key==='Backspace'||e.key==='Delete')delNote()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){lock();push()}});
addEventListener('pagehide',save);

/* ---------- manzara ---------- */
{const pine=(x,y,s,c)=>`<g transform="translate(${x} ${y}) scale(${s})"><rect x="-4" y="-8" width="8" height="12" fill="#5b2a18"/><path d="M0-92l24 34H13l19 28H20l20 26h-80l20-26h-12l19-28h-11z" fill="${c}"/><path d="M0-92l24 34q-10 6-20-2-12 8-28 2zM13-58" fill="#fff"/><path d="M-32-30l6-9q12 8 26 1 14 6 26-1l6 9q-12 5-20-1-12 7-24 1-10 5-20 0z" fill="#fff" opacity=".9"/></g>`;
const house=(x,y,s,w,r)=>`<g transform="translate(${x} ${y}) scale(${s})"><rect x="26" y="-104" width="16" height="34" fill="#6d1a24"/><path d="M22-108h24v9H22z" fill="#fff"/><rect x="-48" y="-58" width="96" height="60" fill="${w}"/><rect x="20" y="-58" width="28" height="60" fill="#0002"/><path d="M-60-54L0-106l60 52z" fill="${r}"/><path d="M-62-50L0-108l62 58q-8 8-15 0-8 9-16 0-8 9-16 0-7 8-15 0-8 9-16 0-8 9-16 0-8 9-16 0-8 7-14 0L0-92z" fill="#fff"/><rect x="-10" y="-30" width="20" height="32" rx="10" fill="#6d1a24"/><g fill="#ffd84d"><rect x="-38" y="-36" width="18" height="18" rx="3"/><rect x="21" y="-36" width="18" height="18" rx="3"/></g><path d="M-29-36v18M-38-27h18M30-36v18M21-27h18" stroke="${r}" stroke-width="2.500"/></g>`;
const row=(a,f)=>a.map(v=>f(...v)).join('');
$('scene').innerHTML=`<circle cx="930" cy="80" r="52" fill="#ffe9d1"/><circle cx="912" cy="68" r="9" fill="#f3cfb0"/><circle cx="948" cy="98" r="13" fill="#f3cfb0"/>
<path d="M0 250Q180 130 380 230T760 200T1200 220V460H0z" fill="#c23a4c"/><path d="M0 310Q220 210 470 290T900 260T1200 300V460H0z" fill="#e58f93"/>`
+row([[70,300,.8],[150,285,1],[420,290,.9],[520,300,.7],[690,290,1],[1010,285,.8],[1090,290,1.1]],(x,y,s)=>pine(x,y,s,'#1c7c5a'))
+`<path d="M0 350Q260 270 560 335T1200 320V460H0z" fill="#ffe3df"/>`
+house(300,352,1.1,'#f6c9a0','#8a1628')+house(600,362,1.250,'#f9ddb5','#0c6245')+house(850,350,1,'#f6c9a0','#8a1628')
+row([[205,360,1.300],[450,362,1.1],[735,366,1.300],[985,358,1.400],[40,372,1.500],[1160,366,1.600]],(x,y,s)=>pine(x,y,s,'#0d6b4a'))
+`<path d="M0 400Q300 335 640 385T1200 370V460H0z" fill="#fffaf5"/><use href="#a2" x="480" y="352" width="66" height="66"/><use href="#a1" x="670" y="358" width="54" height="54"/><use href="#a0" x="395" y="364" width="50" height="50"/>`;
$('snow').innerHTML=[...Array(36)].map((_,i)=>{const s=4+i%5*1.6;return`<i style="left:${(i*37)%100}%;width:${s}px;height:${s}px;animation-duration:${9+i%7*2}s;animation-delay:-${i*1.300}s"></i>`}).join('')}

drawHome();
{const c=(new URLSearchParams(location.search).get('oda')||'').toUpperCase();
if(/^[A-Z0-9]{5}$/.test(c)){const s=saved(c);if(s&&me.name)enter(s);else setInvite(c)}}
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
}
