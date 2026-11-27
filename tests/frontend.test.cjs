const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
function card(){let Class;const scope={HTMLElement:class {attachShadow(){return {}}},customElements:{get(){},define(n,c){Class=c}},Intl,Date,Map,Set,console};vm.createContext(scope);vm.runInContext(fs.readFileSync(path.join(__dirname,'../custom_components/solar_insight/frontend/compare.js'),'utf8'),scope);const c=new Class();c.setConfig({solar:'pv',home:'home',time_zone:'Europe/Rome',energy:{solar_energy:'energy'}});c.render=()=>{};return c;}
test('Rome calendar boundaries preserve 23/25-hour days',()=>{const c=card();assert.equal(c.midnight('2026-11-22').toISOString(),'2026-11-21T23:00:00.000Z');assert.equal((c.midnight('2026-03-30')-c.midnight('2026-03-29'))/3600000,23);assert.equal((c.midnight('2026-10-26')-c.midnight('2026-10-25'))/3600000,25);});
test('timezone is configurable, not tied to the original house',()=>{const c=card();c.config.time_zone='America/New_York';assert.equal(c.midnight('2026-11-22').toISOString(),'2026-11-22T05:00:00.000Z');});
test('cache avoids duplicate HA requests and asks for explicit units',async()=>{const c=card();let calls=0;c._hass={callWS:async q=>{calls++;assert.equal(q.units.power,'kW');assert.equal(q.units.energy,'kWh');assert(q.statistic_ids.includes('energy'));return {pv:[],home:[]}}};await c.read('2026-11-21');await c.read('2026-11-21');assert.equal(calls,1);});
test('unknown means are omitted, never plotted as zero',()=>{const c=card();c.data=[{pv:[{start:1,mean:null},{start:2,mean:0},{start:3,mean:2.4}],home:[]},null];assert.equal(c.series()[0].values.length,2);assert.equal(c.series()[0].values[0].value,0);});
test('a history gap starts another SVG segment',()=>{const c=card();const time=c.midnight('2026-11-21').getTime();const svg=c.chart([{id:'pv',color:'#123456',dash:'',values:[{time,value:1},{time:time+10800000,value:2}]}]);assert.match(svg,/d="M[^"]+M/);});
test('late response cannot overwrite a later day selection',async()=>{const c=card();let resolve;const first=new Promise(r=>resolve=r);c._hass={};c.read=day=>day==='2026-11-20'?first:Promise.resolve({pv:[{mean:2}],home:[]});c.a='2026-11-20';const pending=c.load();c.a='2026-11-21';await c.load();resolve({pv:[{mean:99}],home:[]});await pending;assert.equal(c.data[0].pv[0].mean,2);});
