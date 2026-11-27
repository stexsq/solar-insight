import './compare.js?v=0.1.0-alpha.1';

class SolarInsightPanel extends HTMLElement {
  constructor(){super();this.attachShadow({mode:'open'});}
  set panel(value){this._panel=value;this.initialize();}
  set hass(value){this._hass=value;this.initialize();this.update();}
  initialize(){
    if(this.ready||!this._hass||!this._panel)return;
    const config=this._panel.config;
    if(!config?.mapping||!config?.normalized)return;
    this.ready=true;
    this.shadowRoot.innerHTML=`<style>
      :host{display:block;height:100%;overflow:auto;background:linear-gradient(#b9dcf7,#eef4f8 650px);color:#172b3b;font-family:system-ui,sans-serif;color-scheme:light}*{box-sizing:border-box}.toolbar{position:sticky;top:0;z-index:2;display:flex;gap:16px;align-items:center;background:#ffffffed;backdrop-filter:blur(12px);padding:12px 22px;border-bottom:1px solid #d5e3ed}.toolbar button{background:none;border:0;cursor:pointer;color:#24475e;font-size:24px;width:44px;height:44px}.toolbar strong{font-size:20px}main{max-width:1240px;margin:auto;padding:24px;display:grid;grid-template-columns:2fr 1fr;gap:18px}section{background:#fff;border:1px solid #e0eaf1;border-radius:20px;padding:24px}h1{font-size:30px;letter-spacing:-.03em;margin:0 0 8px}h2{font-size:20px;margin:0 0 16px}p{line-height:1.5;color:#587080;font-size:14px}.wide{grid-column:1/-1}.values{display:grid;grid-template-columns:1fr 1fr;gap:12px}.metric{padding:14px;background:#f2f7fb;border-radius:13px}.metric label{display:block;font-size:13px;color:#587080}.metric strong{font-size:27px;display:block;margin-top:6px;font-variant-numeric:tabular-nums}.metric small{display:block;color:#587080;margin-top:4px;font-size:12px}svg{width:100%;max-height:340px}svg text{font-family:system-ui,sans-serif;fill:#28495f;font-size:21px;text-anchor:middle}svg rect{fill:#f3f8fc;stroke:#c9dde9;stroke-width:1.5}.wire{fill:none;stroke:#bdcedb;stroke-width:3}.flow{fill:none;stroke:#22aa85;stroke-width:4;stroke-dasharray:7 12;animation:flow 1.2s linear infinite}.muted{opacity:.2;animation:none}@keyframes flow{to{stroke-dashoffset:-38}}.status{font-size:13px;color:#496c80;margin-top:12px}.footer{font-size:12px;margin-bottom:4px}@media(max-width:800px){main{padding:12px;grid-template-columns:1fr}section{padding:18px}.wide{grid-column:auto}.toolbar{padding:6px 12px}h1{font-size:25px}}@media(prefers-reduced-motion:reduce){.flow{animation:none}}</style>
      <header class="toolbar"><button id="menu" aria-label="Apri barra laterale">☰</button><strong id="title"></strong></header>
      <main><section class="wide"><h1>La tua energia, a colpo d'occhio</h1><p>Misure locali e confronto dei giorni. Prototipo sperimentale · nessun servizio cloud.</p></section>
      <section><h2>Flussi attuali</h2><svg viewBox="0 0 900 420" role="img" aria-label="Flussi attuali tra fotovoltaico, casa, rete e batteria">
        <path class="wire" d="M210 100H350Q450 100 450 180M450 180Q450 100 550 100H690M450 230Q450 320 550 320H690M210 320H350Q450 320 450 230"/>
        <path id="flow-solar" class="flow" d="M210 100H350Q450 100 450 180"/><path id="flow-home" class="flow" d="M450 180Q450 100 550 100H690"/><path id="flow-grid" class="flow" d="M450 230Q450 320 550 320H690"/><path id="flow-battery" class="flow" d="M210 320H350Q450 320 450 230"/>
        <rect x="30" y="40" width="180" height="120" rx="20"/><text x="120" y="90">Fotovoltaico</text><text id="svg-solar" x="120" y="125">—</text>
        <rect x="690" y="40" width="180" height="120" rx="20"/><text x="780" y="90">Casa</text><text id="svg-home" x="780" y="125">—</text>
        <g id="battery-node"><rect x="30" y="260" width="180" height="120" rx="20"/><text x="120" y="310">Batteria</text><text id="svg-battery" x="120" y="345">—</text></g>
        <rect x="690" y="260" width="180" height="120" rx="20"/><text x="780" y="310">Rete</text><text id="svg-grid" x="780" y="345">—</text>
        <rect x="385" y="155" width="130" height="100" rx="24"/><text x="450" y="213">Energia</text></svg><p id="flow-status" class="status"></p></section>
      <section><h2>Misure in tempo reale</h2><div class="values">
        <div class="metric"><label>Fotovoltaico</label><strong id="solar"></strong></div><div class="metric"><label>Consumo casa</label><strong id="home"></strong></div>
        <div class="metric"><label>Rete</label><strong id="grid"></strong><small id="grid-state"></small></div><div class="metric" id="battery-box"><label>Batteria</label><strong id="battery"></strong><small id="battery-state"></small></div>
        <div class="metric" id="soc-box"><label>Carica batteria</label><strong id="soc"></strong></div></div><p id="quality"></p></section>
      <div class="wide" id="comparison"></div><section class="wide"><h2>Come leggere i dati</h2><p>La potenza è espressa in kW. Le curve mostrano medie orarie: un picco breve può essere più alto. Il surplus del fotovoltaico rispetto a casa può essere destinato alla batteria: non coincide necessariamente con energia disponibile per un nuovo apparecchio.</p><p>I contatori kWh, se configurati, mostrano la variazione registrata nel giorno A. Le letture mancanti o rimaste ferme possono rendere incompleti i confronti. Le nuove entità calcolate iniziano lo storico dall'installazione.</p><p class="footer">Solar Insight · nome provvisorio · prototipo indipendente, non affiliato a Huawei.</p></section></main>`;
    this.shadowRoot.getElementById('title').textContent=config.title||'Solar Insight';
    this.shadowRoot.getElementById('menu').onclick=()=>this.dispatchEvent(new CustomEvent('hass-toggle-menu',{bubbles:true,composed:true}));
    this.comparison=document.createElement('solar-insight-compare');
    this.comparison.setConfig({solar:config.mapping.solar_power,home:config.mapping.home_power||config.normalized.home,time_zone:config.time_zone,energy:config.mapping});
    this.shadowRoot.getElementById('comparison').append(this.comparison);
  }
  value(kind){
    const entity=this._hass.states[this._panel.config.normalized[kind]];
    if(!entity||['unknown','unavailable'].includes(entity.state))return null;
    const value=Number(entity.state);return Number.isFinite(value)?value:null;
  }
  update(){
    if(!this.ready)return;this.comparison.hass=this._hass;
    const config=this._panel.config;const value=Object.fromEntries(['solar','home','grid','battery','soc'].map(k=>[k,this.value(k)]));
    const fmt=(v,unit='kW')=>v===null?'—':new Intl.NumberFormat('it-IT',{maximumFractionDigits:unit==='%'?0:2,minimumFractionDigits:unit==='%'?0:2}).format(Math.abs(v))+' '+unit;
    for(const kind of ['solar','home','grid','battery','soc']){this.shadowRoot.getElementById(kind).textContent=fmt(value[kind],kind==='soc'?'%':'kW');const svg=this.shadowRoot.getElementById('svg-'+kind);if(svg)svg.textContent=fmt(value[kind]);}
    this.shadowRoot.getElementById('grid-state').textContent=value.grid===null?'Non disponibile':value.grid<-.01?'Prelievo':value.grid>.01?'Immissione':'Nessuno scambio significativo';
    this.shadowRoot.getElementById('battery-state').textContent=value.battery===null?'Non disponibile':value.battery>.01?'In carica':value.battery<-.01?'In scarica':'In attesa';
    const battery=Boolean(config.normalized.battery),soc=Boolean(config.normalized.soc);
    for(const id of ['battery-box','battery-node','flow-battery'])this.shadowRoot.getElementById(id).style.display=battery?'':'none';
    this.shadowRoot.getElementById('soc-box').style.display=soc?'':'none';
    for(const kind of ['solar','home','grid','battery']){const line=this.shadowRoot.getElementById('flow-'+kind);line.classList.toggle('muted',value[kind]===null||Math.abs(value[kind])<.01);line.style.animationDirection=(kind==='grid'&&value.grid<0)||(kind==='battery'&&value.battery>0)?'reverse':'normal';}
    this.shadowRoot.getElementById('quality').textContent=value.solar===null||value.home===null||value.grid===null?'Una o più misure non sono disponibili. I valori mancanti non vengono sostituiti con zero.':'Verifica sempre le convenzioni di segno di rete e batteria durante il collaudo.';
    this.shadowRoot.getElementById('flow-status').textContent=battery?'Batteria inclusa nel bilancio dei flussi.':'Configurazione senza misura di potenza batteria.';
  }
}
if(!customElements.get('solar-insight-panel'))customElements.define('solar-insight-panel',SolarInsightPanel);
