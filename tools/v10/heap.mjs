export const modelObject=v=>v!==null&&typeof v==='object'&&['model','closure','bound','builtin'].includes(v.tag)&&v.props instanceof Map;
const index=k=>typeof k==='string'&&/^(0|[1-9]\d*)$/.test(k)&&Number(k)<4294967295;
const own=(o,k)=>o.props.get(k);
export class Heap{
 constructor({hold,raise,invoke,tick}){Object.assign(this,{hold,raise,invoke,tick});this.serial=0;this.objectPrototype=this.object(null)}
 object(proto=this.objectPrototype){if(proto!==null&&!modelObject(proto))this.raise('TypeError');return {tag:'model',id:++this.serial,proto,props:new Map(),array:false,extensible:true}}
 check(o){if(!modelObject(o)){if(o==null)this.raise('TypeError');this.hold('primitive object coercion')}return o}
 array(values){const o=this.object();o.array=true;this.data(o,'length',0,{enumerable:false,configurable:false});for(let i=0;i<values.length;i++)this.data(o,String(i),values[i]);return o}
 prototype(o){return this.check(o).proto}
 setPrototype(o,p){this.check(o);if(p!==null&&!modelObject(p))this.raise('TypeError');for(let x=p;x;x=x.proto){this.tick();if(x===o)this.raise('TypeError')}o.proto=p;return o}
 data(o,k,value,attrs={}){this.check(o);this.define(o,k,{kind:'data',value,writable:true,enumerable:true,configurable:true,...attrs})}
 accessor(o,k,kind,f){const old=own(o,k);this.define(o,k,{kind:'accessor',get:kind==='get'?f:old?.get,set:kind==='set'?f:old?.set,enumerable:true,configurable:true})}
 define(o,k,d){this.check(o);const old=own(o,k);
  if(old&&!old.configurable){
   if(d.configurable||d.enumerable!==old.enumerable||d.kind!==old.kind)this.raise('TypeError');
   if(old.kind==='data'&&!old.writable&&(d.writable||!Object.is(d.value,old.value)))this.raise('TypeError');
   if(old.kind==='accessor'&&(d.get!==old.get||d.set!==old.set))this.raise('TypeError')
  }
  if(o.array&&k==='length'&&old){
   if(typeof d.value==='string'||typeof d.value==='boolean'||d.value===null)d={...d,value:Number(d.value)};if(!Number.isInteger(d.value)||d.value<0||d.value>4294967295)this.raise('RangeError');
   if(d.value<old.value){if(!old.writable)this.raise('TypeError');for(const p of [...o.props.keys()].filter(p=>index(p)&&Number(p)>=d.value).sort((a,b)=>Number(b)-Number(a))){if(!own(o,p).configurable){o.props.set(k,{...d,value:Number(p)+1});this.raise('TypeError')}o.props.delete(p)}}
  }
  if(o.array&&index(k)){const l=own(o,'length');if(Number(k)>=l.value){if(!l.writable)this.raise('TypeError');l.value=Number(k)+1}}
  o.props.set(k,{...d})
 }
 hasOwn(o,k){return this.check(o).props.has(k)}
 keys(o,enumerable=false){this.check(o);const a=[...o.props.keys()].filter(k=>!enumerable||own(o,k).enumerable);return [...a.filter(index).sort((x,y)=>Number(x)-Number(y)),...a.filter(k=>typeof k==='string'&&!index(k)),...a.filter(k=>typeof k==='symbol')]}
 lookup(o,k){this.check(o);for(let p=o;p;p=p.proto){this.tick();const d=own(p,k);if(d)return d}return null}
 get(o,k){const d=this.lookup(o,k);if(!d)return undefined;if(d.kind==='data')return d.value;return d.get===undefined?undefined:this.invoke(d.get,[],o)}
 set(o,k,v){this.check(o);const d=this.lookup(o,k);
  if(d?.kind==='accessor'){if(!d.set)this.raise('TypeError');this.invoke(d.set,[v],o);return}
  if(d&&!d.writable)this.raise('TypeError');const old=own(o,k);if(old)this.define(o,k,{...old,value:v});else this.data(o,k,v)
 }
 descriptorObject(o,k){this.check(o);const d=own(o,k);if(!d)return undefined;const r=this.object();for(const p of d.kind==='data'?['value','writable','enumerable','configurable']:['get','set','enumerable','configurable'])this.data(r,p,d[p]);return r}
 defineFromObject(o,k,descriptor){this.check(o);this.check(descriptor);const previous=own(o,k),p={};for(const key of ['enumerable','configurable','value','writable','get','set'])if(this.lookup(descriptor,key))p[key]=this.get(descriptor,key);
  const data='value'in p||'writable'in p,access='get'in p||'set'in p;if(data&&access)this.raise('TypeError');
  for(const key of ['get','set'])if(key in p&&p[key]!==undefined&&p[key]?.tag!=='closure')this.raise('TypeError');
  const kind=access?'accessor':data?'data':previous?.kind??'data';
  const defaults=kind==='data'?{kind,value:undefined,writable:false,enumerable:false,configurable:false}:{kind,get:undefined,set:undefined,enumerable:false,configurable:false};
  if(previous&&previous.kind===kind)Object.assign(defaults,previous);else if(previous)Object.assign(defaults,{enumerable:previous.enumerable,configurable:previous.configurable});
  for(const key of ['enumerable','configurable','writable'])if(key in p)p[key]=!!p[key];
  this.define(o,k,{...defaults,...p})
 }
 elements(o){if(typeof o==='string')return [...o];this.check(o);if(!o.array)this.hold('custom iterator unsupported');const n=this.get(o,'length');if(!Number.isSafeInteger(n)||n<0||n>10000)this.hold('array iteration budget');return Array.from({length:n},(_,i)=>{this.tick();return this.get(o,String(i))})}
}
