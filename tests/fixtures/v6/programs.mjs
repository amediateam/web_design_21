// Trusted handwritten programs only; never execute recovered production files.
export const programs=[
 {id:'calls',source:'function twice(x){return x*2} function main(x){return twice(x)+1}',domains:[[0,3,-2]]},
 {id:'branches',source:'function main(a,x){let y=0;if(a){y=x+1}else{y=x-1}return y}',domains:[[true,false],[0,4]]},
 {id:'recursion',source:'function fact(n){if(n===0)return 1;return n*fact(n-1)}function main(n){return fact(n)}',domains:[[0,1,5]]},
 {id:'object alias',source:'function bump(o){o.x=o.x+1;return o.x}function main(x){const a={x:x};const b=a;bump(b);return a.x}',domains:[[0,5,-3]]},
 {id:'independent allocations',source:'function main(x){const a={x:x};const b={x:x};a.x=9;return b.x}',domains:[[0,5]]},
 {id:'short circuit',source:'function main(a){const o={x:0};a&&(o.x=3);return o.x}',domains:[[true,false]]},
 {id:'bounded loop',source:'function main(n){let x=0;while(n>0){x=x+n;n=n-1}return x}',domains:[[0,1,5]]},
 {id:'nested object',source:'function main(x){const a={inner:{x:x}};const b=a.inner;b.x=4;return a.inner.x}',domains:[[0,5]]},
 {id:'early return',source:'function main(a){let x=2;if(a)return x; x=3;return x}',domains:[[true,false]]},
 {id:'conditional',source:'function main(a){return a?1:2}',domains:[[true,false]]}
];
export const componentSource='import {jsx as j} from "react/jsx-runtime";import {useEffect as e} from "react";function Card(props){e(()=>{},[props.id]);return j("div",{title:props.title})}function Row({name}){return j("p",{children:name})}';
