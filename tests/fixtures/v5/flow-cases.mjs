// Original, trusted fixtures; never execute supplied production code.
export const cases=[
 ['linear','function f(){let x=2; x=x+3;return x}',5],
 ['branch join same','function f(a){let x=1;if(a){x=3}else{x=3}return x}',3],
 ['branch join different','function f(a){let x=1;if(a){x=3}else{x=4}return x}',null],
 ['while invariant','function f(a){let x=7;while(a){a=false}return x}',7],
 ['while varying','function f(a){let x=0;while(a){x=x+1;a=false}return x}',null],
 ['shadow','function f(){let x=1;{let x=9;}return x}',1],
 ['arithmetic','function f(){const x=4;const y=x*3-1;return y}',11],
 ['boolean','function f(){let x=4;return x===4}',true],
 ['return split','function f(a){if(a)return 5;return 5}',5],
 ['unsupported call','function f(){let x=1;Math.random();return x}',null]
];
