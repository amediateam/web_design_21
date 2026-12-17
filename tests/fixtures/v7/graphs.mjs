export const loop={blocks:[
{id:'entry',ops:[{writes:['i','sum']}]},{id:'head',ops:[{reads:['i']}]},{id:'body',ops:[{reads:['sum','i'],writes:['sum']},{reads:['i'],writes:['i']},{memory:'write'}]},{id:'exit',ops:[{reads:['sum'],memory:'read'}]}],
edges:[{from:'entry',to:'head'},{from:'head',to:'body'},{from:'body',to:'head'},{from:'head',to:'exit'}],entry:'entry'};
export const diamond={blocks:[{id:'a',ops:[]},{id:'b',ops:[{writes:['x'],memory:'write'}]},{id:'c',ops:[{writes:['x'],memory:'call'}]},{id:'d',ops:[{reads:['x'],memory:'read'}]}],edges:[{from:'a',to:'b'},{from:'a',to:'c'},{from:'b',to:'d'},{from:'c',to:'d'}],entry:'a'};
// V6 reuses a block's binding map across loop iterations; native TDZ throws.
export const tdz='function main(){let i=0;while(i<2){if(i===1)return x;let x=7;i=i+1}return 0}';
export const abrupt='function main(){try{return 1}finally{return 2}}';
