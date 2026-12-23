// İki telefonu buluşturan katman. Hesap/sunucu gerekmez: herkese açık MQTT
// aktarıcılarının hepsine birden bağlanır, biri çökerse diğeri taşır.
// Yalnızca takma ad ve oyun durumu gider; oda adı rastgele koddur.
const BROKERS=(()=>{const t=new URLSearchParams(location.search).get('broker');   // yerel test için
  return t&&/^ws:\/\/(localhost|127\.0\.0\.1):\d+$/.test(t)?[t]:['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt','wss://test.mosquitto.org:8081/mqtt']})();
class Net{
  constructor(code,onMsg,onUp){
    this.topic='yilbasi-sudoku-9f3k/'+code;this.onMsg=onMsg;this.onUp=onUp;this.dead=false;
    this.links=BROKERS.map(url=>({url,up:false,rx:0,wait:1000}));
    this.links.forEach(l=>this.open(l));
    this.t=setInterval(()=>this.check(),2000);
    this.wake=()=>{if(!document.hidden)this.links.forEach(l=>{l.wait=1000;if(!l.ws)this.open(l)})};
    document.addEventListener('visibilitychange',this.wake);addEventListener('online',this.wake);
  }
  get up(){return this.links.some(l=>l.up)}
  open(l){
    if(this.dead||l.ws)return;clearTimeout(l.t);
    let ws;try{ws=l.ws=new WebSocket(l.url,'mqtt')}catch{return}
    ws.binaryType='arraybuffer';l.rx=Date.now();let buf=new Uint8Array(0);
    ws.onopen=()=>ws.send(Net.pkt(0x10,[...Net.str('MQTT'),4,2,0,30,...Net.str('ys'+Math.random().toString(36).slice(2,14))]));
    ws.onmessage=e=>{
      if(l.ws!==ws)return;
      l.rx=Date.now();const a=new Uint8Array(e.data),n=new Uint8Array(buf.length+a.length);n.set(buf);n.set(a,buf.length);buf=n;
      for(;;){
        let len=0,mul=1,p=1,b;
        do{if(p>=buf.length||p>4)return;b=buf[p++];len+=(b&127)*mul;mul*=128}while(b&128);
        if(buf.length<p+len)return;
        const type=buf[0]>>4,body=buf.slice(p,p+len);buf=buf.slice(p+len);
        if(type===2){if(body[1]){ws.close();return}ws.send(Net.pkt(0x82,[0,1,...Net.str(this.topic),0]))}
        else if(type===9){l.up=true;l.wait=1000;this.onUp(this.up)}
        else if(type===3){const tl=body[0]<<8|body[1];try{this.onMsg(JSON.parse(new TextDecoder().decode(body.slice(2+tl))))}catch(x){if(!(x instanceof SyntaxError))console.error(x)}}
      }
    };
    ws.onclose=()=>this.drop(l,ws);
  }
  drop(l,ws){
    if(l.ws!==ws)return;l.ws=null;l.up=false;
    if(!this.dead){this.onUp(this.up);l.t=setTimeout(()=>this.open(l),l.wait);l.wait=Math.min(l.wait*2,15000)}
  }
  // Kendi mesajlarımız da geri gelir; 9 sn ses yoksa hat ölmüştür.
  check(){for(const l of this.links)if(l.ws&&Date.now()-l.rx>9000){const w=l.ws;this.drop(l,w);try{w.close()}catch{}}}
  send(o){const d=Net.pkt(0x30,[...Net.str(this.topic),...new TextEncoder().encode(JSON.stringify(o))]);
    for(const l of this.links)if(l.up&&l.ws.readyState===1)l.ws.send(d)}
  close(){this.dead=true;clearInterval(this.t);document.removeEventListener('visibilitychange',this.wake);removeEventListener('online',this.wake);
    for(const l of this.links){clearTimeout(l.t);const w=l.ws;l.ws=null;l.up=false;w&&w.close()}}
  static str(s){const b=new TextEncoder().encode(s);return[b.length>>8,b.length&255,...b]}
  static pkt(h,body){const o=[h];let n=body.length;do{let b=n%128;n=n/128|0;o.push(n?b|128:b)}while(n);return new Uint8Array(o.concat(body))}
}
