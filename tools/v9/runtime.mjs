import {parse} from 'acorn';
import {Heap,modelObject} from './heap.mjs';
class Hold extends Error{}
class Abrupt extends Error{constructor(value){super('language throw');this.value=value}}
const stop=s=>{throw new Hold(s)};
const fail=(name)=>{throw new Abrupt({tag:'error',name})};
const scalar=v=>v===undefined||v===null||typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v);
const record=(kind='normal',value=undefined)=>({kind,value});
class Env{
 constructor(parent,trace,offset){this.parent=parent;this.cells=new Map();this.trace=trace;this.id=++trace.serial;trace.environments.push({id:this.id,parent:parent?.id??null,offset})}
 declare(name,kind){if(this.cells.has(name))stop('duplicate binding');const c={id:++this.trace.cellSerial,kind,initialized:false,value:undefined};this.cells.set(name,c);return c}
 lookup(name){for(let e=this;e;e=e.parent)if(e.cells.has(name))return e.cells.get(name);fail('ReferenceError')}
 init(name,value){const c=this.cells.get(name);if(!c||c.initialized)stop('invalid initialization');c.value=value;c.initialized=true}
 get(name){const c=this.lookup(name);if(!c.initialized)fail('ReferenceError');return c.value}
 set(name,value){const c=this.lookup(name);if(!c.initialized)fail('ReferenceError');if(c.kind==='const')fail('TypeError');c.value=value}
}
const supportedFunction=n=>!n.async&&!n.generator;
const OPTIONAL=Symbol('optional-chain');
export function run(id,source,entry,args=[],{maxSteps=10000,maxDepth=40}={}){
 const ast=parse(source,{ecmaVersion:'latest',sourceType:'module'}),trace={serial:0,cellSerial:0,environments:[],completions:[],calls:[]};let steps=0;
 const tick=()=>{if(++steps>maxSteps)stop('step budget')};
 const newEnv=(parent,offset)=>new Env(parent,trace,offset);
 const closure=(n,e)=>{if(!supportedFunction(n))stop('function signature');return {tag:'closure',node:n,env:e,arrow:n.type==='ArrowFunctionExpression'}};
 const heap=new Heap({hold:stop,raise:fail,invoke:(f,args,self)=>invoke(f,args,currentDepth+1,null,self),tick});
 let currentDepth=0;
 const key=v=>{if(!scalar(v))stop('property key coercion');return String(v)};
 const builtin=(name,fn)=>({tag:'builtin',name,fn});
 const objectBuiltin=heap.object(null);
 for(const [name,fn] of Object.entries({
  create:a=>{if(a.length!==1)stop('Object.create arity');return heap.object(a[0])},
  getPrototypeOf:a=>heap.prototype(a[0]),
  setPrototypeOf:a=>heap.setPrototype(a[0],a[1]),
  defineProperty:a=>{heap.defineFromObject(a[0],key(a[1]),a[2]);return a[0]},
  getOwnPropertyDescriptor:a=>heap.descriptorObject(a[0],key(a[1])),
  hasOwn:a=>heap.hasOwn(a[0],key(a[1])),
  keys:a=>heap.array(heap.keys(a[0],true)),
  is:a=>Object.is(a[0],a[1])
 }))heap.data(objectBuiltin,name,builtin('Object.'+name,fn),{enumerable:false});
 function names(p,out=[]){if(p.type==='Identifier')out.push(p.name);else if(p.type==='AssignmentPattern')names(p.left,out);else if(p.type==='RestElement')names(p.argument,out);else if(p.type==='ObjectPattern')for(const x of p.properties)names(x.type==='RestElement'?x.argument:x.value,out);else if(p.type==='ArrayPattern'){for(const x of p.elements)if(x)names(x,out)}else stop('pattern');return out}
 function bind(p,value,e,depth,initialize=true){
  if(p.type==='Identifier'){if(initialize)e.init(p.name,value);else e.set(p.name,value);return}
  if(p.type==='AssignmentPattern'){bind(p.left,value===undefined?expression(p.right,e,depth):value,e,depth,initialize);return}
  if(p.type==='RestElement'){bind(p.argument,value,e,depth,initialize);return}
  if(p.type==='ArrayPattern'){const list=heap.elements(value);let i=0;for(const x of p.elements){if(!x){i++;continue}if(x.type==='RestElement'){bind(x.argument,heap.array(list.slice(i)),e,depth,initialize);break}bind(x,list[i++],e,depth,initialize)}return}
  if(p.type==='ObjectPattern'){if(!modelObject(value)) {if(value==null)fail('TypeError');stop('object pattern coercion')}const used=new Set();for(const x of p.properties){if(x.type==='RestElement'){const o=heap.object();for(const k of heap.keys(value,true))if(!used.has(k))heap.data(o,k,heap.get(value,k));bind(x.argument,o,e,depth,initialize)}else{const k=x.computed?key(expression(x.key,e,depth)):key(x.key.type==='Identifier'?x.key.name:x.key.value);used.add(k);bind(x.value,heap.get(value,k),e,depth,initialize)}}return}
  stop('unsupported pattern')
 }
 function prepare(list,e){
  for(const s of list){
   if(s.type==='VariableDeclaration'){if(!['let','const'].includes(s.kind))stop('var unsupported');for(const d of s.declarations){for(const k of names(d.id))e.declare(k,s.kind)}}
   else if(s.type==='FunctionDeclaration'){if(!s.id)stop('anonymous declaration');e.declare(s.id.name,'function')}
   else if(s.type==='ClassDeclaration')stop('class unsupported');
  }
  for(const s of list)if(s.type==='FunctionDeclaration')e.init(s.id.name,closure(s,e))
 }
 const truth=v=>!!v;
 function bin(op,a,b){if(op==='==='||op==='!==')return op==='==='?a===b:a!==b;if(!scalar(a)||!scalar(b))stop('non-scalar binary');let v;switch(op){
  case '+':v=a+b;break;case '-':v=a-b;break;case '*':v=a*b;break;case '/':v=a/b;break;case '%':v=a%b;break;case '<':v=a<b;break;case '>':v=a>b;break;case '<=':v=a<=b;break;case '>=':v=a>=b;break;case '===':v=a===b;break;case '!==':v=a!==b;break;default:stop('binary operator')}if(!scalar(v))stop('nonfinite scalar');return v}
 function expression(n,e,depth){tick();if(!n)return undefined;
  switch(n.type){
   case 'Literal':if(scalar(n.value))return n.value;stop('literal');break;
   case 'Identifier':return e.get(n.name);
   case 'ThisExpression':for(let q=e;q;q=q.parent)if(Object.hasOwn(q,'thisValue'))return q.thisValue;return undefined;
   case 'ChainExpression':{const v=expression(n.expression,e,depth);return v===OPTIONAL?undefined:v}
   case 'ObjectExpression':{const o=heap.object();for(const p of n.properties){
    if(p.type==='SpreadElement'){const v=expression(p.argument,e,depth);if(v==null)continue;if(!modelObject(v))stop('spread coercion');for(const k of heap.keys(v,true))heap.data(o,k,heap.get(v,k));continue}
    const k=p.computed?key(expression(p.key,e,depth)):key(p.key.type==='Identifier'?p.key.name:p.key.value);
    const v=expression(p.value,e,depth);
    if(p.kind==='get'||p.kind==='set'){heap.accessor(o,k,p.kind,v);continue}
    if(k==='__proto__'&&!p.computed&&!p.method&&!p.shorthand){if(v===null||modelObject(v))heap.setPrototype(o,v);continue}
    heap.data(o,k,v)
   }return o}
   case 'ArrayExpression':{const o=heap.array([]);let i=0;for(const a of n.elements){if(!a){i++;continue}if(a.type==='SpreadElement'){for(const v of heap.elements(expression(a.argument,e,depth)))heap.set(o,String(i++),v)}else heap.set(o,String(i++),expression(a,e,depth))}heap.set(o,'length',i);return o}
   case 'ArrowFunctionExpression':return closure(n,e);
   case 'FunctionExpression':{if(!n.id)return closure(n,e);const local=newEnv(e,n.start);local.declare(n.id.name,'const');const f=closure(n,local);local.init(n.id.name,f);return f}
   case 'BinaryExpression':return bin(n.operator,expression(n.left,e,depth),expression(n.right,e,depth));
   case 'LogicalExpression':{const a=expression(n.left,e,depth);if(n.operator==='&&')return truth(a)?expression(n.right,e,depth):a;if(n.operator==='||')return truth(a)?a:expression(n.right,e,depth);if(n.operator==='??')return a===null||a===undefined?expression(n.right,e,depth):a;stop('logical')}
   case 'UnaryExpression':{if(n.operator==='typeof'&&n.argument.type==='Identifier'){let found=false;for(let q=e;q;q=q.parent)if(q.cells.has(n.argument.name)){found=true;break}if(!found)return 'undefined'}
    const a=expression(n.argument,e,depth);if(n.operator==='!')return !truth(a);if(n.operator==='typeof')return ['closure','builtin'].includes(a?.tag)?'function':typeof a;if(n.operator==='void')return undefined;if(!scalar(a))stop('unary');const v=n.operator==='+'?+a:n.operator==='-'?-a:NaN;if(!scalar(v))stop('unary result');return v}
   case 'ConditionalExpression':return expression(truth(expression(n.test,e,depth))?n.consequent:n.alternate,e,depth);
   case 'AssignmentExpression':{if(n.operator!=='=')stop('assignment operator');if(n.left.type==='MemberExpression'){const a=expression(n.left.object,e,depth),k=n.left.computed?key(expression(n.left.property,e,depth)):n.left.property.name;const v=expression(n.right,e,depth);heap.set(a,k,v);return v}const v=expression(n.right,e,depth);bind(n.left,v,e,depth,false);return v}
   case 'UpdateExpression':{if(n.argument.type!=='Identifier')stop('update');const old=e.get(n.argument.name);if(typeof old!=='number')stop('update scalar');const v=old+(n.operator==='++'?1:-1);if(!scalar(v))stop('update result');e.set(n.argument.name,v);return n.prefix?v:old}
   case 'CallExpression':{let f,self;if(n.callee.type==='MemberExpression'){self=expression(n.callee.object,e,depth);if(self===OPTIONAL||n.callee.optional&&self==null)return OPTIONAL;const k=n.callee.computed?key(expression(n.callee.property,e,depth)):n.callee.property.name;f=getMember(self,k)}else f=expression(n.callee,e,depth);
    if(f===OPTIONAL||n.optional&&f==null)return OPTIONAL;
    const values=[];for(const a of n.arguments){if(a.type==='SpreadElement')values.push(...heap.elements(expression(a.argument,e,depth)));else values.push(expression(a,e,depth))}
    if(f?.tag==='builtin')return f.fn(values,self);
    if(f?.tag!=='closure')fail('TypeError');return invoke(f,values,depth+1,n.start,self)}
   case 'MemberExpression':{const a=expression(n.object,e,depth);if(a===OPTIONAL||n.optional&&a==null)return OPTIONAL;const k=n.computed?key(expression(n.property,e,depth)):n.property.name;return getMember(a,k)}
   default:stop('expression '+n.type)
  }
 }
 function getMember(a,k){if(a?.tag==='error'&&k==='name')return a.name;if(a==null)fail('TypeError');if(typeof a==='string'&&(k==='length'||/^(0|[1-9]\d*)$/.test(k)))return k==='length'?a.length:a[Number(k)];return heap.get(a,k)}
 function sequence(list,e,depth){for(const n of list){const r=statement(n,e,depth);if(r.kind!=='normal')return r}return record()}
 function block(n,parent,depth){const e=newEnv(parent,n.start);prepare(n.body,e);return sequence(n.body,e,depth)}
 function variable(n,e,depth){for(const d of n.declarations){if(!['let','const'].includes(n.kind))stop('variable');bind(d.id,expression(d.init,e,depth),e,depth)}return record()}
 function statement(n,e,depth){tick();let r;
  try{r=raw(n,e,depth)}catch(err){if(err instanceof Abrupt)r=record('throw',err.value);else throw err}
  if(r.kind!=='normal')trace.completions.push({offset:n.start,kind:r.kind});return r
 }
 function raw(n,e,depth){
  switch(n.type){
   case 'BlockStatement':return block(n,e,depth);
   case 'EmptyStatement':case 'FunctionDeclaration':return record();
   case 'VariableDeclaration':return variable(n,e,depth);
   case 'ExpressionStatement':expression(n.expression,e,depth);return record();
   case 'ReturnStatement':return record('return',expression(n.argument,e,depth));
   case 'ThrowStatement':return record('throw',expression(n.argument,e,depth));
   case 'BreakStatement':if(n.label)stop('label');return record('break');
   case 'ContinueStatement':if(n.label)stop('label');return record('continue');
   case 'IfStatement':return truth(expression(n.test,e,depth))?statement(n.consequent,e,depth):n.alternate?statement(n.alternate,e,depth):record();
   case 'WhileStatement':while(truth(expression(n.test,e,depth))){tick();const r=statement(n.body,e,depth);if(r.kind==='break')break;if(r.kind!=='normal'&&r.kind!=='continue')return r}return record();
   case 'ForStatement':{
    let loop=e;let names=[];
    if(n.init?.type==='VariableDeclaration'){if(n.init.kind!=='let'||n.init.declarations.some(d=>d.id.type!=='Identifier'))stop('for declaration');loop=newEnv(e,n.start);prepare([n.init],loop);variable(n.init,loop,depth);names=n.init.declarations.map(d=>d.id.name)}
    else if(n.init)expression(n.init,loop,depth);
    const fresh=old=>{if(!names.length)return old;const env=newEnv(e,n.start);for(const k of names){env.declare(k,'let');env.init(k,old.get(k))}return env};
    loop=fresh(loop);
    while(!n.test||truth(expression(n.test,loop,depth))){tick();const r=statement(n.body,loop,depth);if(r.kind==='break')break;if(r.kind!=='normal'&&r.kind!=='continue')return r;loop=fresh(loop);if(n.update)expression(n.update,loop,depth)}return record()
   }
   case 'TryStatement':{
    let r=statement(n.block,e,depth);
    if(r.kind==='throw'&&n.handler){const catchEnv=newEnv(e,n.handler.start);if(n.handler.param){if(n.handler.param.type!=='Identifier')stop('catch pattern');catchEnv.declare(n.handler.param.name,'let');catchEnv.init(n.handler.param.name,r.value)}r=statement(n.handler.body,catchEnv,depth)}
    if(n.finalizer){const f=statement(n.finalizer,e,depth);if(f.kind!=='normal')r=f}return r
   }
   default:stop('statement '+n.type)
  }
 }
 function invoke(f,values,depth,site,self){
  tick();if(depth>maxDepth)stop('depth budget');const saved=currentDepth;currentDepth=depth;
  try{const n=f.node,params=newEnv(f.env,n.start);if(!f.arrow)params.thisValue=self;
   for(const p of n.params)for(const k of names(p))params.declare(k,'parameter');
   let i=0;for(const p of n.params){if(p.type==='RestElement'){bind(p.argument,heap.array(values.slice(i)),params,depth);break}bind(p,values[i++],params,depth)}
   const env=newEnv(params,n.start);trace.calls.push({site,target:n.start,env:env.id});
   let r;if(n.body.type==='BlockStatement'){prepare(n.body.body,env);r=sequence(n.body.body,env,depth)}else r=record('return',expression(n.body,env,depth));
   if(r.kind==='throw')throw new Abrupt(r.value);if(r.kind==='return')return r.value;if(r.kind==='normal')return undefined;stop('escaped loop completion')
  }finally{currentDepth=saved}
 }
 try{
  if(!args.every(scalar))stop('input domain');
  if(ast.body.some(n=>!['FunctionDeclaration','EmptyStatement'].includes(n.type)))stop('module initialization');
  const host=newEnv(null,-1);for(const [k,v] of [['Object',objectBuiltin],['undefined',undefined]]){host.declare(k,'const');host.init(k,v)}const root=newEnv(host,ast.start);prepare(ast.body,root);const f=root.get(entry);if(f?.tag!=='closure')stop('entry');
  const v=invoke(f,args,0,null);if(!scalar(v))stop('non-scalar result');return {status:'COMPLETE',completion:'return',value:v,steps,trace}
 }catch(e){if(e instanceof Hold)return {status:'HOLD',reason:e.message,steps,trace};if(e instanceof Abrupt){const v=e.value;if(v?.tag==='error')return {status:'COMPLETE',completion:'throw',errorName:v.name,steps,trace};if(scalar(v))return {status:'COMPLETE',completion:'throw',value:v,steps,trace};return {status:'HOLD',reason:'non-scalar throw',steps,trace}}throw e}
}
