const C={a:["A",137,9,23],b:["B",137,9,23],c:["B",200,28,23]},W=["warm",60];
const pre=k=>{const c=C[k];return[W,["place",c[2],c[3]],["run",1]]};
const T={v1:x=>{const c=C[x[0]],k=x[1];return[[...pre(x[0]),["bust",!"rs".includes(k),c[1],c[0]],
["run",10],
...(k=="m"?[["mut",1]]:[]),["run",230]],{px:1,lan:1}]},
v3:x=>{const c=C[x[0]];return[[...(x[1]=="p"?[["pin"]]:[]),...pre(x[0]),
["bust",false,c[1],c[0]],["until","caught",300],["run",5],["go"],["rec"],["grab"],["upd0"],
["diff"],["run",60]],{px:1,lan:1}]},
v2:(s,n,m)=>[[["warm",30],["cash",+n],["seed",+s],["go"],["round",5000,90],["go"],["run",60]],
{hs:1,bot:1,mutAt:m=="m"?500:-1,px:m=="p"}],
v5:(s,n,b)=>[[["warm",30],...(b!="0"?[["bet",b=="hi"?"#bet-up":"#bet-down",25]]:[]),
["cash",+n],["seed",+s],["go"],["round",6000,90]],{px:1,hs:1,bot:1,lan:1}]};
export const SC=n=>{const[k,...r]=n.split("-");return T[k](...r)};
