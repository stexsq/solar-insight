// Local Home Assistant card. Read-only recorder statistics; no external services.
class SolarInsightCompare extends HTMLElement {
  constructor() {
    super(); this.attachShadow({mode:'open'}); this.cache=new Map(); this.hiddenSeries=new Set();
    this.a=this.dayKey(Date.now()); this.b=this.previous(this.a); this.compare=false; this.ticket=0;
  }
  get zone(){return this.config?.time_zone||'UTC';}
  setConfig(config) { this.config=config; if(!this.ready){this.a=this.dayKey(Date.now());this.b=this.previous(this.a);}}
  set hass(hass) {
    this._hass=hass;
    if(!this.ready) {this.ready=true; this.load();}
  }
  connectedCallback(){if(this.ready&&!this.data)this.load();}
  disconnectedCallback(){this.ticket++; this.loading=false;}
  getCardSize(){return 8;}
  dayKey(time){return new Intl.DateTimeFormat('sv-SE',{timeZone:this.zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(time));}
  previous(day){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-1);return d.toISOString().slice(0,10);}
  next(day){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+1);return d.toISOString().slice(0,10);}
  midnight(day){
    const [y,m,d]=day.split('-').map(Number); const target=Date.UTC(y,m-1,d); let t=target;
    for(let i=0;i<3;i++){
      const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:this.zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(t)).map(x=>[x.type,x.value]));
      const wall=Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second); t+=target-wall;
    }
    return new Date(t);
  }
  wallHour(t){const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:this.zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(t)).map(x=>[x.type,x.value]));return +p.hour+(+p.minute)/60;}
  async read(day){
    const cached=this.cache.get(day);if(cached&&Date.now()-cached.at<300000)return cached.value;
    const value=await this._hass.callWS({type:'recorder/statistics_during_period',start_time:this.midnight(day).toISOString(),end_time:this.midnight(this.next(day)).toISOString(),statistic_ids:[this.config.solar,this.config.home,...['solar_energy','home_energy','import_energy','export_energy','charge_energy','discharge_energy'].map(k=>this.config.energy?.[k]).filter(Boolean)],period:'hour',types:['mean','change'],units:{power:'kW',energy:'kWh'}});
    this.cache.set(day,{value,at:Date.now()});if(this.cache.size>12)this.cache.delete(this.cache.keys().next().value);return value;
  }
  async load(force=false){
    if(!this._hass||!this.config)return;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(this.a)||!/^\d{4}-\d{2}-\d{2}$/.test(this.b))return;
    if(force)this.cache.clear(); const ticket=++this.ticket;this.loading=true;this.error=false;this.render();
    try {const values=await Promise.all([this.read(this.a),this.compare?this.read(this.b):Promise.resolve(null)]);if(ticket!==this.ticket)return;this.data=values;}
    catch(e){if(ticket!==this.ticket)return;this.error=true;this.data=null;}
    if(ticket!==this.ticket)return;this.loading=false;this.render();
  }
  series(){
    if(!this.data)return [];
    const make=(index,id,label,color)=>({id:label+index,label:label+' · '+(index?'B':'A'),date:index?this.b:this.a,color,dash:index?'9 6':'',values:(this.data[index]?.[id]||[]).filter(p=>Number.isFinite(p.mean)).map(p=>({time:p.start,value:Math.max(0,p.mean)}))});
    const out=[make(0,this.config.solar,'FV','#d99b0c'),make(0,this.config.home,'Casa','#167db3')];
    if(this.compare)out.push(make(1,this.config.solar,'FV','#af7313'),make(1,this.config.home,'Casa','#7561b5'));
    return out;
  }
  chart(series){
    const visible=series.filter(s=>!this.hiddenSeries.has(s.id));const max=Math.max(1,...visible.flatMap(s=>s.values.map(p=>p.value)));const step=max<=2?.5:max<=5?1:max<=10?2:5;const top=Math.ceil(max/step)*step;
    const x=h=>62+h/24*860, y=v=>310-v/top*260;let svg='';
    for(let v=0;v<=top;v+=step)svg+=`<line x1="62" y1="${y(v)}" x2="922" y2="${y(v)}" stroke="#dce6ee"/><text x="48" y="${y(v)+6}" text-anchor="end">${v.toLocaleString('it-IT')}</text>`;
    for(let h=0;h<=24;h+=4)svg+=`<line x1="${x(h)}" y1="50" x2="${x(h)}" y2="310" stroke="#e6edf2"/><text x="${x(h)}" y="341" text-anchor="middle">${String(h).padStart(2,'0')}:00</text>`;
    for(const s of visible){
      let path='',prev=null;
      for(const p of s.values){const xx=x(Math.min(23.99,this.wallHour(p.time)+.5)),yy=y(p.value);path+=(prev!==null&&p.time-prev<=5400000?'L':'M')+xx.toFixed(2)+' '+yy.toFixed(2);prev=p.time;}
      svg+=`<path d="${path}" fill="none" stroke="${s.color}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${s.dash}"/>`;
      for(const p of s.values){const hour=this.wallHour(p.time);svg+=`<circle cx="${x(Math.min(23.99,hour+.5))}" cy="${y(p.value)}" r="7" fill="${s.color}" fill-opacity="0.08"><title>${s.label} ${s.date}, ore ${String(Math.floor(hour)).padStart(2,'0')}:00: media ${p.value.toFixed(2).replace('.',',')} kW</title></circle>`;}
    }
    return `<svg viewBox="0 0 960 365" role="img" aria-label="Confronto produzione e consumi dei giorni selezionati, in kilowatt"><text x="62" y="27">kW</text>${svg}</svg>`;
  }
  render(){
    const series=this.series();const today=this.dayKey(Date.now());
    const suspect=series.filter(s=>s.label.startsWith('FV')).filter(s=>{const night=s.values.filter(p=>this.wallHour(p.time)<4);return night.length>=3&&night.every(p=>p.value>0.2);});
    const totals=['solar_energy','home_energy','import_energy','export_energy','charge_energy','discharge_energy'].map((k,i)=>{const id=this.config.energy?.[k];if(!id)return '';const rows=(this.data?.[0]?.[id]||[]).filter(r=>Number.isFinite(r.change));const total=rows.length?rows.reduce((a,r)=>a+r.change,0):null;return '<div><label>'+['Produzione','Consumo casa','Prelievo','Immissione','Carica batteria','Scarica batteria'][i]+'</label><b>'+(total===null?'—':total.toLocaleString('it-IT',{maximumFractionDigits:2})+' kWh')+'</b></div>';}).join('');
    const quality=suspect.length?`<p class="quality" role="alert"><strong>Attenzione allo storico del ${suspect.map(s=>s.date).join(' e ')}.</strong> Risulta produzione FV anche tra mezzanotte e le 04:00: possibile lettura rimasta bloccata. Verifica sensore, fuso orario e contesto prima di usare queste curve per valutare l'autoconsumo.</p>`:'';
    this.shadowRoot.innerHTML=`<style>
      :host{display:block;color:#162735;color-scheme:light;font-family:var(--paper-font-body1_-_font-family,system-ui,sans-serif);white-space:normal;text-align:left}*{box-sizing:border-box}ha-card{display:block;padding:22px;background:#fff;border-radius:18px;color:#162735;box-shadow:none;border:1px solid #dfe9f0}h2{font-size:23px;font-weight:650;margin:0 0 8px;letter-spacing:-.02em}p{font-size:14px;line-height:1.5;color:#526776;margin:8px 0 14px}.quality{background:#fff3d7;border:1px solid #e9ce8a;border-radius:10px;padding:12px;color:#694d18}.controls{display:flex;align-items:end;gap:14px;flex-wrap:wrap;margin:18px 0}.field{display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:600}input[type=date]{font:inherit;font-size:16px;background:#f3f7fa;color:#162735;border:1px solid #cedfe9;border-radius:10px;padding:10px;min-height:44px}.check{display:flex;gap:7px;align-items:center;font-size:14px;min-height:44px}.check input{width:18px;height:18px;accent-color:#147f9d}button{cursor:pointer;background:#edf5fa;color:#254a61;border:1px solid #d3e2ed;border-radius:10px;font:inherit;padding:10px 13px;min-height:42px}button:focus-visible,input:focus-visible{outline:3px solid #66badb;outline-offset:3px}.refresh{margin-left:auto}.legend{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.legend button{font-size:13px;display:flex;align-items:center;gap:8px}.legend i{width:26px;border-top:3px solid}.legend button[aria-pressed=false]{opacity:.45}svg{width:100%;display:block;min-height:180px}svg text{fill:#526776;font-size:17px}.status{padding:28px 0;color:#526776}.note{border-top:1px solid #e4edf3;padding-top:12px;margin-top:16px;font-size:12px}.totals{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:16px}.totals div{background:#f1f7fb;padding:12px;border-radius:12px}.totals label{display:block;font-size:13px;color:#587080}.totals b{display:block;margin-top:5px;font-size:22px}.counts{font-size:12px;color:#607887;margin-top:12px}.counts span{display:inline-block;margin-right:15px}@media(max-width:550px){ha-card{display:block;padding:15px}h2{font-size:20px}.controls{gap:10px}.refresh{margin-left:0}.field{flex:1}input[type=date]{width:100%;min-width:130px}.check{width:100%}svg text{font-size:20px}.legend button{font-size:12px;padding:8px}.counts span{display:block;margin:4px 0}}
      </style><ha-card><h2>Confronta due giorni, ora per ora</h2><p>Selettore indipendente: sovrapponi produzione e consumo di due date sulla stessa scala oraria.</p>
      <div class="controls"><label class="field">Giorno A<input id="a" aria-label="Giorno A" type="date" max="${today}" value="${this.a}"></label><label class="field">Giorno B<input id="b" aria-label="Giorno B" type="date" max="${today}" value="${this.b}" ${this.compare?'':'disabled'}></label><label class="check"><input id="compare" type="checkbox" ${this.compare?'checked':''}>Sovrapponi il giorno B</label><button class="refresh" id="refresh" aria-label="Aggiorna confronto">Aggiorna</button></div>
      ${this.loading?'':quality}${this.loading?'<div class="status" role="status">Lettura dello storico locale…</div>':this.error?'<div class="status" role="alert">Storico non disponibile. Premi Aggiorna per riprovare.</div>':series.some(s=>s.values.length)?this.chart(series):'<div class="status">Nessuna statistica disponibile per queste date. Scegli un altro giorno.</div>'}
      <div class="legend">${series.map(s=>`<button data-series="${s.id}" aria-pressed="${!this.hiddenSeries.has(s.id)}"><i style="border-color:${s.color};border-top-style:${s.dash?'dashed':'solid'}"></i>${s.label}</button>`).join('')}</div>
      <div class="counts">${series.map(s=>`<span>${s.label}: ${s.values.length} intervalli orari disponibili</span>`).join('')}</div>
      ${totals?`<p>Energia registrata nel giorno A (${this.a}) · oggi può essere incompleto</p><div class="totals">${totals}</div>`:''}
      <p class="note">Linee continue: giorno A. Tratteggiate: giorno B. Medie orarie, fuso ${this.zone}. Le ore senza dati restano vuote; oggi può essere incompleto. Tocca la legenda per nascondere una curva. I totali, quando disponibili, seguono il giorno A.</p></ha-card>`;
    for(const id of ['a','b'])this.shadowRoot.getElementById(id).onchange=e=>{if(e.target.value&&e.target.value<=today){this[id]=e.target.value;this.load();}};
    this.shadowRoot.getElementById('compare').onchange=e=>{this.compare=e.target.checked;this.load();};
    this.shadowRoot.getElementById('refresh').onclick=()=>this.load(true);
    this.shadowRoot.querySelectorAll('[data-series]').forEach(b=>b.onclick=()=>{const id=b.dataset.series;this.hiddenSeries.has(id)?this.hiddenSeries.delete(id):this.hiddenSeries.add(id);this.render();});
  }
}
if(!customElements.get('solar-insight-compare'))customElements.define('solar-insight-compare',SolarInsightCompare);
