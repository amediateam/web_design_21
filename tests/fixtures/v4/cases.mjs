export const canonical='const m=(i,m=m,d=(m.f||(m.f=["assets/a.js","assets/b.css"])))=>i.map(i=>d[i]);'; // intentionally self-shadowed helper; must reject
export const vite='const h=(i,m=h,d=(m.f||(m.f=["assets/a.js","assets/b.css"])))=>i.map(i=>d[i]);';
export const lexical='import {jsx as j} from "react/jsx-runtime"; j("div",{title:"outer"}); function f(j){j("p",{});} {j("span",{});let j=()=>0;} const alias=j; alias("b",{...props,role:"button"});';
export const reexports={'bridge.js':'export {jsx as x} from "react/jsx-runtime";','app.js':'import {x as q} from "./bridge.js"; const z=q; z("div",{id:"x"});'};
