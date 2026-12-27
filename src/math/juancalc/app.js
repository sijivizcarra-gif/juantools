// JuanCalc (from the juancalc project, public/index.html). Styles live in a shadow root.
import handle from './engine.js';
import { solveMatrix, vector } from './matrix.js';

export default function start(root) {
const $=i=>root.getElementById(i),box=$('in');
const row=a=>a.replace(/[\[\]]/g,'').split(',').join('&');
function toTex(v){v=String(v);let m;
 if(/^\[\[.*\]\]$/.test(v))return'\\begin{bmatrix}'+v.slice(2,-2).split(/\], *\[/).map(row).join('\\\\')+'\\end{bmatrix}';
 if(/^\[[^\[]*\]$/.test(v))return'\\begin{bmatrix}'+row(v)+'\\end{bmatrix}';
 if((m=v.match(/^(-?)(\d+)\/(\d+)$/)))return m[1]+'\\frac{'+m[2]+'}{'+m[3]+'}';
 if((m=v.match(/^(.+)×10\^(-?\d+)$/)))return m[1]+'\\times10^{'+m[2]+'}';
 if(/^[-+*\/^ ().\dxie]+$/.test(v))return v.replace(/\^ *\(([^()]*)\)|\^ *(\w+)/g,'^{$1$2}').replace(/\*/g,'\\cdot ');
 return null}
let shown='0';const out={get textContent(){return shown},set textContent(v){shown=String(v);const t=/^(r=|x=)/.test(shown)?shown.replace('θ','\\theta ').replace(', ',',\\quad '):toTex(shown);
 $('res').hidden=t===null;$('msg').textContent=t===null?shown:'';if(t!==null)$('res').value=t}};
// label,insert, shiftLabel,shift, alphaLabel,alpha   (@name = action)
const TOP=[
['SHIFT','@shift'],['ALPHA','@alpha'],['◀','@left'],['▶','@right'],['MODE','@mode','SETUP','@mode'],['ON','@on','OFF','@off'],
['CALC','@calc','SOLVE','@solve','=','='],['∫dx','integral("|",0,1)','d/dx','diff("|",1)'],['▲','@up'],['▼','@down'],['x⁻¹','^(-1)','x!','!'],['logₙ','log(|,2)','Σ','sigma("|",1,10)','Π','product("|",1,10)'],
['a/b','(|)/()','mod',' mod '],['√','sqrt(','³√','cbrt('],['x²','^2','x³','^3'],['xʸ','^(','ʸ√','nthRoot('],['log','log10(','10ˣ','10^('],['ln','ln(','eˣ','e^('],
['(−)','-','∠','\\angle','A','A'],['FACT','@fact','d/dx x','derivative("|","x")','B','B'],['hyp','@hyp','Abs','abs(','C','C'],['sin','sin(','sin⁻¹','asin(','D','D'],['cos','cos(','cos⁻¹','acos(','π','pi'],['tan','tan(','tan⁻¹','atan(','F','F'],
['RCL','@rcl','STO','@sto'],['ENG','@eng','i','i'],['(','(','%','/100'],[')',')',',',',','X','X'],['S⇔D','@sd','lim','limit("|",0)','Y','Y'],['M+','@mp','M−','@mm','M','M']];
const NUM=[
['7','7','CONST','@const'],['8','8','CONV','@conv'],['9','9','∞','Infinity'],['DEL','@del'],['AC','@ac'],
['4','4','MATRIX','@mat'],['5','5','VECTOR','@vec'],['6','6','BASE','@base'],['×','*','nPr','permutations(','GCD','gcd('],['÷','/','nCr','combinations(','LCM','lcm('],
['1','1','STAT','@stat'],['2','2','CMPLX','@cplx'],['3','3','SIMP','simplify("|")'],['+','+','Pol','@pol','ceil','ceil('],['−','-','Rec','@rec','floor','floor('],
['0','0','Rnd','round('],['.','.','Ran#','random()','RanInt','randomInt(1,|)'],['×10ˣ','*10^','π','pi','e','e'],['Ans','Ans'],['=','@eq','HIST','@up']];
let sh=0,al=0,hyp=0,sto=0,angle='DEG',ans=0,mem=0,last=null,hi=-1;
let vars={},M={MatA:'[1,0;0,1]',MatB:'[1,0;0,1]',MatC:'[1,0;0,1]',MatD:'[1,0;0,1]',VctA:'[1,0,0]',VctB:'[0,1,0]',VctC:'[0,0,1]',VctD:'[1,1,1]'},hist=[];
try{Object.assign(M,JSON.parse(localStorage.tm||'{}'));vars=JSON.parse(localStorage.tv||'{}');hist=JSON.parse(localStorage.th||'[]')}catch(e){}
const save=()=>{try{localStorage.tm=JSON.stringify(M);localStorage.tv=JSON.stringify(vars);localStorage.th=JSON.stringify(hist)}catch(e){}};
const st=()=>$('st').textContent=[sh&&'S',al&&'A',hyp&&'HYP',sto&&(sto>0?'STO':'RCL'),angle,mem&&'M'].filter(Boolean).join('  ');
const P='#?',par=n=>n+'\\left('+P+'\\right)';
const L={'integral("|",0,1)':'\\int_{#?}^{#?}#?\\,\\differentialD x','diff("|",1)':'\\frac{d}{dx}\\left(#?\\right)_{x=#?}','derivative("|","x")':'\\frac{d}{dx}\\left(#?\\right)',
'sigma("|",1,10)':'\\sum_{x=#?}^{#?}#?','product("|",1,10)':'\\prod_{x=#?}^{#?}#?','limit("|",0)':'\\lim_{x\\to #?}#?','(|)/()':'\\frac{#@}{#?}','sqrt(':'\\sqrt{#?}','cbrt(':'\\sqrt[3]{#?}','nthRoot(':'\\sqrt[#?]{#?}',
'^(':'^{#?}','^2':'^{2}','^3':'^{3}','^(-1)':'^{-1}','10^(':'10^{#?}','e^(':'\\exponentialE^{#?}','*10^':'\\times10^{#?}','abs(':'\\left|#?\\right|','log10(':'\\log_{10}\\left(#?\\right)','log(|,2)':'\\log_{#?}\\left(#?\\right)',
'ln(':par('\\ln'),'*':'\\times','/':'\\div','pi':'\\pi','e':'\\exponentialE','i':'\\imaginaryI','Infinity':'\\infty','/100':'\\%',' mod ':'\\operatorname{mod}','X':'X','simplify("|")':par('\\operatorname{simplify}')};
const put=x=>{box.insert(x,{selectionMode:'placeholder'});box.focus()};
function ins(t){t=t.replace(/^([\d.]+)e(-?\d+)$/,'$1\\times10^{$2}');if(t==='\\angle')return put(t);let x=L[t],m;
 if(!x){if((m=t.match(/^(a?)(sin|cos|tan)(h?)\($/)))x=par('\\'+m[2]+m[3]+(m[1]?'^{-1}':''));
  else if((m=t.match(/^(\w+)\((\)|1,\|\))?$/)))x=m[2]===')'?'\\operatorname{'+m[1]+'}\\left(\\right)':m[2]?'\\operatorname{randomInt}\\left(1,#?\\right)':par('\\operatorname{'+m[1]+'}');
  else if(/^ .* to /.test(t))x='\\text{'+t+'}';
  else if(/^(Ans|Mat[ABCD]|Vct[ABCD])/.test(t))x=t.replace(/(Ans|Mat[ABCD]|Vct[ABCD])/g,'\\operatorname{$1}').replace(/dot\(|norm\(/,'');
  else x=t}
 if(/^(dot|cross|acos|VctA\/)/.test(t))x='\\text{'+t+'}';
 box.insert(x,{selectionMode:'placeholder'});box.focus()}
const full=s=>s.split('"').map((q,n)=>n%2?q:q.replace(/\bx\b/g,'X')).join('"').replace(/\b(Mat[ABCD]|Vct[ABCD])\b/g,n=>M[n]).replace(/\b[ABCDFXY]\b/g,v=>'('+(vars[v]||0)+')');
function tex(src){
 const t=src.match(/\\[a-zA-Z]+|\\.|[0-9.]+|\S/g)||[];let i=0;
 const skip=()=>{while(/^\\([,;:! ]|left|right|mleft|mright|placeholder)$/.test(t[i]))i++};
 const peek=()=>(skip(),t[i]),next=()=>(skip(),t[i++]);
 const raw=()=>{const m=[];if(next()!=='{')return t[i-1];for(let d=1;i<t.length;i++){if(t[i]==='{')d++;if(t[i]==='}'&&!--d)break;m.push(t[i])}i++;return m.join('')};
 const arg=()=>{if(peek()==='{'){i++;const v=seq(x=>x==='}');i++;return v}
  const c=next();if(/^\d/.test(c)&&c.length>1){t.splice(i,0,c.slice(1));return c[0]}i--;return atom()};
 const isD=()=>peek()==='\\differentialD'||peek()==='d'&&t[i+1]==='x'||peek()==='\\mathrm'&&t[i+2]==='d';
 const bounds=()=>{let lo='',hi='';while(peek()==='_'||peek()==='^'){if(next()==='_')lo=arg();else hi=arg()}return[lo,hi]};
 const need=(...v)=>{if(v.some(x=>x===''))throw Error('Punan lahat ng kahon')};
 const paren=()=>{const c=peek();if(c==='('){i++;const v=seq(x=>x===')');i++;return v}return atom()};
 function atom(){const c=next();
  if(c===undefined)return'';
  if(c==='\\begin'){raw();const v=seq(x=>x==='\\end'||x==='&'||x==='\\\\');let m=v;while(peek()==='&'||peek()==='\\\\'){m+=next()==='&'?',':';';const n=seq(x=>x==='\\end'||x==='&'||x==='\\\\');need(n);m+=n}need(v);next();raw();return'['+m+']'}
  if(/^\\(det|gcd|min|max)$/.test(c))return c.slice(1)+'('+paren()+')';
  if(c==='\\angle')return'∠';
  if(c==='{'){const v=seq(x=>x==='}');i++;return v&&'('+v+')'}
  if(c==='('){const v=seq(x=>x===')');i++;return'('+v+')'}
  if(c==='['||c==='\\lbrack'){const v=seq(x=>x===']'||x==='\\rbrack');i++;return'['+v+']'}
  if(c==='|'||c==='\\vert'||c==='\\lvert'){const v=seq(x=>/^(\||\\vert|\\rvert)$/.test(x));i++;return'abs('+v+')'}
  if(c==='\\frac'){if(t.slice(i,i+7).join('').match(/^\{(\\differentialD|d)\}\{/)){raw();raw();const f=paren();const[at]=bounds();need(f);
     return at?`diff("${f}",${at.replace(/^\(?x=/,'').replace(/\)$/,'')})`:`derivative("${f}","x")`}
    const a=arg(),b=arg();need(a,b);return`((${a})/(${b}))`}
  if(c==='\\sqrt'){let n='';if(peek()==='['){i++;n=seq(x=>x===']');i++}const a=arg();need(a);return n?`nthRoot(${a},${n})`:`sqrt(${a})`}
  if(c==='\\int'){const[a,b]=bounds(),f=seq(isD);if(peek()==='\\mathrm')raw(),i--;i++;i++;need(a,b,f);return`integral("${f}",${a},${b})`}
  if(c==='\\sum'||c==='\\prod'){const[lo,hi]=bounds(),f=seq(x=>x==='}');const a=lo.replace(/^x=/,'');need(a,hi,f);return`${c==='\\sum'?'sigma':'product'}("${f}",${a},${hi})`}
  if(c==='\\lim'){const[lo]=bounds(),f=seq(x=>x==='}');return`limit("${f}",${lo.replace(/^x\s*to\s*/,'')})`}
  if(c==='\\log'){const[b]=bounds();const a=paren();return b?`log(${a},${b})`:`log10(${a})`}
  const fn=c.match(/^\\(sin|cos|tan|cot|sinh|cosh|tanh|ln|arg)$/);
  if(fn){let n=fn[1];if(peek()==='^'){i++;const p=arg();if(/-\s*1/.test(p))n='a'+n;else return`${n}(${paren()})^(${p})`}return`${n}(${paren()})`}
  if(c==='\\operatorname'||c==='\\mathrm'){const n=raw();if(n==='mod')return' mod ';return n!=='Ans'&&peek()==='('?n+paren().replace(/^/,'(')+')':n}
  if(c==='\\text')return src.match(/\\text\{([^}]*)\}/)&&raw().length?' '+src.match(/\\text\{([^}]*)\}/)[1]:'';
  return({'\\pi':'pi','\\exponentialE':'e','\\imaginaryI':'i','\\infty':'Infinity','\\times':'*','\\cdot':'*','\\ast':'*','\\div':'/','\\to':' to ','\\%':'/100','\\{':'(','\\}':')','−':'-'})[c]??c}
 function seq(stop){let out='',val=false,at=0;
  while(peek()!==undefined&&!stop(peek())){
   const c=t[i];
   if(c==='\\angle'){i++;let th=atom();if(th==='-')th+=atom();const r=out.slice(at)||'1';need(th);out=out.slice(0,at)+`((${r})*(cos(${th})+i*sin(${th})))`;val=true;continue}
   if(c==='^'){i++;const p=arg();need(p);out+=`^(${p})`;val=true;continue}
   if(c==='_'){i++;arg();continue}
   const a=atom();const op=/^([-+*\/=,;!<>]|\/100| to | mod )$/.test(a)||a.startsWith(' ');
   const starts=!op&&a!=='';if(val&&starts)out+='*';if(starts)at=out.length;out+=a;val=starts||a==='!'||a==='/100'}
  return out}
 return seq(()=>false)}
async function ev(expr,extra){expr=expr.split('"').map((q,n)=>n%2?q.replace(/\bX\b/g,'x'):q).join('"');
 return handle({expr:extra&&extra.graph?expr:full(expr),angle,ans,mem,...extra})}
async function eq(expr,latex=box.value){try{const x=expr??tex(latex),pr=x.match(/^(Pol|Rec)\((.*)\)$/);
 if(pr){const[a,b]=await Promise.all(pr[2].split(',').map(async q=>(await ev(q)).number)),k={DEG:Math.PI/180,RAD:1,GRAD:Math.PI/200}[angle],f=n=>+n.toFixed(9);
  out.textContent=pr[1]==='Pol'?`r=${f(Math.hypot(a,b))}, θ=${f(Math.atan2(b,a)/k)}`:`x=${f(a*Math.cos(b*k))}, y=${f(a*Math.sin(b*k))}`;return}
 const d=await ev(x);out.textContent=d.result;last=d.number;if(last!==null)ans=last;hist=[[latex,d.result],...hist].slice(0,30);hi=-1;save();return d}catch(e){out.textContent=e.message}}
function menu(title,items){const d=$('dlg');d.replaceChildren(title,document.createElement('br'));
 [...items,['Close',()=>{}]].forEach(([l,f])=>{const b=document.createElement('button');b.textContent=l;b.onclick=()=>{d.close();f()};d.append(b)});d.showModal()}
const list=(t,a)=>menu(t,a.map(([l,v])=>[l,()=>ins(v)]));
const A={
shift(){sh=!sh;al=0},alpha(){al=!al;sh=0},hyp(){hyp=!hyp},
left(){box.executeCommand('moveToPreviousChar');box.focus()},right(){box.executeCommand('moveToNextChar');box.focus()},
up(){if(hist.length){hi=Math.min(hi+1,hist.length-1);[box.value,out.textContent]=hist[hi]}},down(){if(hi>0){[box.value,out.textContent]=hist[--hi]}},
on(){box.value='';out.textContent='0';sh=al=hyp=sto=0},off(){box.value=out.textContent=''},ac(){box.value='';out.textContent='0'},
del(){box.executeCommand('deleteBackward')},
mode(){menu('Angle / input',[...['DEG','RAD','GRAD'].map(m=>[m,()=>{angle=m;st()}]),['Math keyboard',()=>{box.focus();window.mathVirtualKeyboard.show()}]])},
eq(){let e='';try{e=tex(box.value)}catch(_){}return /=/.test(e)&&/\b[xX]\b/.test(e)?solveExpr(e):eq()},
calc(){try{const e=tex(box.value);if(e.includes('='))return solveExpr(e);if(!/\b[xX]\b/.test(e))return eq();
  simple('CALC',closeApp,['x'],async v=>{vars.X=num(v[0]);save();return(await ev(e.replace(/\b[xX]\b/g,'('+vars.X+')'))).result})}catch(e){out.textContent=e.message}},
solve(){try{return solveExpr(tex(box.value))}catch(e){out.textContent=e.message}},
sto(){sto=1},rcl(){sto=-1},
async mp(s=1){const d=await eq();if(d&&d.number!==null){mem+=s*d.number;st()}},mm(){A.mp(-1)},
fact(){let n=last,f=[];if(!Number.isInteger(n)||n<2||n>1e12)return out.textContent='Kailangan integer na 2 hanggang 1e12';for(let p=2;p*p<=n;p++)while(n%p===0){f.push(p);n/=p}if(n>1)f.push(n);out.textContent=f.join(' × ')},
sd(){if(last===null)return;if(out.textContent.includes('/'))return out.textContent=last;let x=Math.abs(last),h=1,k=0,h0=0,k0=1;
 for(let i=0;i<20;i++){const a=Math.floor(x);[h,h0]=[a*h+h0,h];[k,k0]=[a*k+k0,k];if(Math.abs(h/k-Math.abs(last))<1e-10)break;x=1/(x-a)}out.textContent=(last<0?'-':'')+h+'/'+k},
eng(){if(last){const e=Math.floor(Math.log10(Math.abs(last))/3)*3;out.textContent=+(last/10**e).toPrecision(10)+'×10^'+e}},
base(){if(!Number.isInteger(last))return out.textContent='Mag-compute muna ng integer';out.textContent=`BIN ${last.toString(2)}  OCT ${last.toString(8)}  HEX ${last.toString(16).toUpperCase()}`},
const(){list('Constants',[['c','299792458'],['g','9.80665'],['G','6.6743e-11'],['h','6.62607015e-34'],['qe','1.602176634e-19'],['Nᴀ','6.02214076e23'],['R','8.314462618'],['me','9.1093837e-31']])},
conv(){list('Convert (type value first)',[['in→cm',' inch to cm'],['ft→m',' ft to m'],['mi→km',' mile to km'],['lb→kg',' lbm to kg'],['°C→°F',' degC to degF'],['°F→°C',' degF to degC'],['km/h→m/s',' km/h to m/s']])},
mat(){const g=(r,c)=>()=>put('\\begin{bmatrix}'+Array(r).fill(Array(c).fill('#?').join('&')).join('\\\\')+'\\end{bmatrix}');
 const cmd=c=>()=>{box.executeCommand(c);box.focus()},fn=n=>()=>put('\\operatorname{'+n+'}\\left(#?\\right)');
 menu('Matrix',[['MatVar',matVar],['Equation',matEq],['2×2',g(2,2)],['3×3',g(3,3)],['2×3',g(2,3)],['3×2',g(3,2)],['+ row',cmd('addRowAfter')],['+ col',cmd('addColumnAfter')],['− row',cmd('removeRow')],['− col',cmd('removeColumn')],
 ['det',fn('det')],['A⁻¹',()=>put('^{-1}')],['transpose',fn('transpose')],['trace',fn('trace')],['rank',fn('rank')],['eigen',fn('eigen')]])},
vec(){const v=n=>'\\begin{bmatrix}'+Array(n).fill('#?').join('&')+'\\end{bmatrix}',f=(n,k)=>'\\operatorname{'+n+'}\\left('+Array(k).fill('#?').join(',')+'\\right)';
 menu('Vector',[['MatVar',matVar],['Operations',vecOps],['2D',()=>put(v(2))],['3D',()=>put(v(3))],['dot',()=>put(f('dot',2))],['cross',()=>put(f('cross',2))],['magnitude',()=>put(f('norm',1))]])},
stat(){list('Stats: i-type ang data na may comma',['mean','median','mode','std','variance','sum','min','max'].map(f=>[f,f+'(']))},
pol(){put('\\operatorname{Pol}\\left(#?,#?\\right)')},rec(){put('\\operatorname{Rec}\\left(#?,#?\\right)')},
cplx(){list('Complex',[['r∠θ','\\angle'],['i','i'],['abs','abs('],['arg','arg('],['conj','conj('],['Re','re('],['Im','im(']])}};
function press(k){const[,n,,s,,a]=k;let v=sh&&s?s:al&&a?a:n;const shifted=v;
 if(sto&&/^[ABCDFXY]$/.test(k[5]||'')){const name=k[5],mode=sto;sto=0;sh=al=0;st();
  if(mode<0){ins(name);out.textContent=name+'='+(vars[name]||0);return}
  const keep=n=>{vars[name]=n;save();out.textContent=n+'→'+name};
  if(!box.value)return keep(ans);
  return eq().then(d=>{if(!d)return;if(d.number===null)out.textContent='Number lang ang puwedeng i-store';else keep(d.number)})}
 if(sto&&v[0]!=='@')sto=0;
 if(hyp&&/^a?(sin|cos|tan)\($/.test(v)){v=v.replace('(','h(');hyp=0}
 if(!(form&&formKey(v))){if(form&&v!=='@shift'&&v!=='@alpha')closeApp();
 if(v[0]==='@')A[v.slice(1)]();else ins(v)}
 if(shifted!=='@shift'&&shifted!=='@alpha')sh=al=0;st()}
function draw(el,keys){keys.forEach(k=>{const d=document.createElement('div');d.className='k';d.innerHTML=`<small><i class="s">${k[2]||''}</i><i class="a">${k[4]||''}</i></small>`;
 const b=document.createElement('button');b.textContent=k[0];if(k[0]==='SHIFT')b.style.color='#ffc83d';if(k[0]==='ALPHA')b.style.color='#ff7d8d';if(k[0]==='DEL'||k[0]==='AC')b.className='o';b.onclick=()=>press(k);d.append(b);el.append(d)})}
const R=v=>+v.toPrecision(10)+0;
function linsys(A){const n=A.length;for(let c=0;c<n;c++){let p=c;for(let r=c+1;r<n;r++)if(Math.abs(A[r][c])>Math.abs(A[p][c]))p=r;
 if(Math.abs(A[p][c])<1e-10)throw Error('Walang unique na solusyon');[A[c],A[p]]=[A[p],A[c]];
 for(let r=0;r<n;r++)if(r!==c){const q=A[r][c]/A[c][c];A[r]=A[r].map((v,j)=>v-q*A[c][j])}}
 return A.map((r,i)=>R(r[n]/r[i]))}
function poly(co){const a=co.map(v=>v/co[0]),n=a.length-1,mul=(p,q)=>[p[0]*q[0]-p[1]*q[1],p[0]*q[1]+p[1]*q[0]];
 let z=[...Array(n)].map((_,i)=>[Math.cos(2*i*Math.PI/n+.4)*1.3,Math.sin(2*i*Math.PI/n+.4)*1.3]);
 for(let k=0;k<800;k++)z=z.map((r,i)=>{let v=[1,0];for(let j=1;j<=n;j++){v=mul(v,r);v[0]+=a[j]}let d=[1,0];z.forEach((s,j)=>{if(j!==i)d=mul(d,[r[0]-s[0],r[1]-s[1]])});
  const m=d[0]*d[0]+d[1]*d[1]||1e-30,q=mul(v,[d[0]/m,-d[1]/m]);return[r[0]-q[0],r[1]-q[1]]});
 return z.map(([re,im])=>{const c=t=>+t.toFixed(6)+0;const I=Math.abs(c(im))+'i';return c(im)?c(re)?`${c(re)} ${c(im)<0?'−':'+'} ${I}`:(c(im)<0?'−':'')+I:String(c(re))})}
const fit=(rows,y)=>linsys(rows[0].map((_,i)=>[...rows[0].map((_,j)=>rows.reduce((s,r)=>s+r[i]*r[j],0)),rows.reduce((s,r,k)=>s+r[i]*y[k],0)]));
function regress(type,x,y){if(x.length!==y.length||x.length<2)throw Error('Magkasindami dapat ang x at y');
 if((type==='power'||type==='log')&&x.some(v=>v<=0))throw Error('x dapat positive');if((type==='exp'||type==='power')&&y.some(v=>v<=0))throw Error('y dapat positive');
 const X=type==='log'||type==='power'?x.map(Math.log):x,Y=type==='exp'||type==='power'?y.map(Math.log):y;
 const c=fit(X.map(v=>type==='quad'?[1,v,v*v]:[1,v]),Y);if(type==='exp'||type==='power')c[0]=R(Math.exp(c[0]));
 return{linear:'y=a+bx',quad:'y=a+bx+cx²',exp:'y=ae^(bx)',power:'y=ax^b',log:'y=a+b ln x'}[type]+'\n'+c.map((v,i)=>'abc'[i]+'='+v).join('\n')}
const phi=z=>{if(z<-8)return 0;if(z>8)return 1;let s=z,t=z;for(let i=3;i<200;i+=2){t*=z*z/i;s+=t}return .5+s*Math.exp(-z*z/2)/Math.sqrt(2*Math.PI)};
function invphi(p){if(!(p>0&&p<1))throw Error('p dapat nasa 0 hanggang 1');let l=-8,h=8;for(let i=0;i<60;i++){const m=(l+h)/2;phi(m)<p?l=m:h=m}return(l+h)/2}
function binom(k,n,p){if(!Number.isInteger(n)||!Number.isInteger(k)||n<0||n>1000||k<0||k>n||p<0||p>1)throw Error('Invalid n, k o p');if(p===0||p===1)return +(k===p*n);
 let l=k*Math.log(p)+(n-k)*Math.log(1-p);for(let i=1;i<=k;i++)l+=Math.log((n-k+i)/i);return Math.exp(l)}
function poisson(k,m){if(!Number.isInteger(k)||k<0||k>1000||!(m>0))throw Error('Invalid k o λ');let l=-m+k*Math.log(m);for(let i=2;i<=k;i++)l-=Math.log(i);return Math.exp(l)}
function dms(v){const s=Math.round(Math.abs(v)*360000)/100;return(v<0&&s?'−':'')+Math.floor(s/3600)+'° '+Math.floor(s%3600/60)+'′ '+R(+(s%60).toFixed(2))+'″'}
function fromBase(s,b){s=s.trim().toUpperCase();const d='0123456789ABCDEF'.slice(0,b);if(!s||[...s].some(c=>!d.includes(c)))throw Error('Invalid na digit');return parseInt(s,b)}
function polyText(c){const n=c.length-1;return c.map((v,i)=>{const p=n-i;if(!v)return'';const a=Math.abs(v),x=p?'x'+(p>1?'^'+p:''):'';return(v<0?'-':'+')+(a===1&&p?'':a)+x}).join('').replace(/^\+/,'')||'0'}
function factor(c){let a=[...c],out=[],k=0;const g=(x,y)=>y?g(y,x%y):Math.abs(x);if(c.some(v=>!Number.isInteger(v)))throw Error('Integer coefficients lang');
 let gc=a.reduce(g,0)*(a[0]<0?-1:1)||1;a=a.map(v=>v/gc);
 search:while(a.length>2){const last=Math.abs(a[a.length-1]),lead=Math.abs(a[0]);if(!last){a.pop();out.push('x');continue}
  if(last>1e6||lead>1e4)break;for(let q=1;q<=lead;q++)for(let p=1;p<=last;p++){if(last%p||lead%q||g(p,q)>1)continue;for(const s of[1,-1]){const r=s*p,b=[a[0]/q];
   for(let i=1;i<a.length-1;i++)b.push((a[i]+r*b[i-1])/q);if(Math.abs(a[a.length-1]+r*b[b.length-1])<1e-9){out.push('('+polyText([q,-r])+')');a=b;continue search}}}break}
 const rest=polyText(a);if(a.length>1)out.push(rest==='x'?'x':'('+rest+')');else gc*=a[0];
 return(gc===1&&out.length?'':gc===-1&&out.length?'-':gc)+out.join('')}
const exprX=()=>{const e=tex(box.value);if(!e)throw Error('I-type muna ang f(x) sa screen');return e.replace(/\bX\b/g,'x')};
const at=async(e,x)=>(await ev(e.replace(/\bx\b/g,'('+x+')'))).number;
async function coeffs(e=exprX()){const N=7,y=[];for(let i=0;i<N;i++){const v=await at(e,i-3);if(!Number.isFinite(v))throw Error('Hindi polynomial');y.push(v)}
 let c=linsys(y.map((v,i)=>[...[...Array(N)].map((_,j)=>(i-3)**(N-1-j)),v])).map(v=>Math.abs(v-Math.round(v))<1e-6?Math.round(v)+0:+v.toFixed(8));
 while(c.length>1&&!c[0])c.shift();for(const x of[5,.5]){const t=await at(e,x),p=c.reduce((s,v)=>s*x+v,0);if(!(Math.abs(t-p)<1e-5*(1+Math.abs(t))))throw Error('Polynomial sa x lang (degree 6 pababa)')}return c}
const roots=c=>poly(c).map((v,i)=>'x'+(c.length>2?i+1:'')+' = '+v).join('\n');
async function solveExpr(src){try{const p=src.replace(/\bX\b/g,'x').split('='),e=p[1]?`(${p[0]})-(${p[1]})`:p[0];let c;
 try{c=await coeffs(e)}catch(_){const d=await ev(`solve("${e}",-100,100)`);out.textContent='x = '+d.result;return}
 if(c.length<2)throw Error(c[0]?'Walang solusyon':'Lahat ng x ay solusyon');out.textContent=roots(c)}catch(e){out.textContent=e.message}}

// on-screen apps
const h=(tag,props,...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n};
let form=null,cur=0;
const btn=(t,f,c='')=>h('button',{textContent:t,onclick:f,className:c});
function closeApp(){form=null;$('app').replaceChildren();$('lcd').classList.remove('open')}
function panel(title,back,...kids){$('lcd').classList.add('open');$('app').replaceChildren(h('div',{className:'bar'},btn('‹',back),h('b',{textContent:title}),btn('✕',closeApp)),...kids)}
const tiles=(title,back,list)=>{form=null;panel(title,back,h('div',{className:'tiles'},...list.map(([l,f])=>btn(l,f))))};
function num(s,i){s=s.trim().replace(/−/g,'-');if(!s)return 0;const p=s.split('/'),v=p.length===2?p[0]/p[1]:Number(s);if(!Number.isFinite(v))throw Error('Mali ang input'+(i===undefined?'':' sa box '+(i+1)));return v}
const nlist=s=>s.split(/[, ]+/).filter(Boolean).map(v=>num(v));
function open_(title,back,fields,layout,run,keyboard){
 const inputs=fields.map((f,i)=>h('input',{inputMode:keyboard?'text':'none',placeholder:f,ariaLabel:f,onfocus:()=>cur=i})),res=h('div',{className:'res'});
 const go=async()=>{try{res.textContent=await run(inputs.map(x=>x.value))}catch(e){res.textContent=e.message}};
 panel(title,back,layout(inputs),btn('Solve =',go,'go'),res);form={inputs,go};cur=0;inputs[0].focus()}
const rows=labels=>i=>h('div',{},...i.map((x,k)=>h('label',{className:'row'},h('span',{textContent:labels[k]}),x)));
const simple=(title,back,labels,run,kb)=>open_(title,back,labels,rows(labels),run,kb);
function system(n){const names='xyzw'.slice(0,n);
 open_(n+' unknowns',eqMenu,[...Array(n*(n+1))].map(()=>'0'),i=>h('div',{className:'sys'},...[...Array(n)].map((_,r)=>h('div',{},...[...names].flatMap((v,c)=>[i[r*(n+1)+c],h('i',{textContent:v+(c<n-1?' +':' =')})]),i[r*(n+1)+n]))),
 v=>{const a=v.map(num);return linsys([...Array(n)].map((_,r)=>a.slice(r*(n+1),(r+1)*(n+1)))).map((x,k)=>names[k]+' = '+x).join('\n')})}
function polyForm(n){const sup=['','x','x²','x³','x⁴'];
 open_('Degree '+n,eqMenu,[...Array(n+1)].map((_,i)=>'abcde'[i]),i=>h('div',{className:'poly'},...i.flatMap((x,k)=>[x,h('i',{textContent:k<n?sup[n-k]+' +':'= 0'})])),
 v=>{const c=v.map(num);if(!c[0])throw Error('Hindi puwedeng 0 ang a');return roots(c)})}
const eqMenu=()=>tiles('Equation',apps,[...[2,3,4].map(n=>['System '+n+'×'+n,()=>system(n)]),['Quadratic',()=>polyForm(2)],['Cubic',()=>polyForm(3)],['Quartic',()=>polyForm(4)]]);
const dist=(title,labels,f)=>[title,()=>simple(title,distMenu,labels,v=>R(f(...v.map(num))))];
const sum=(k,f)=>{if(!Number.isInteger(k)||k<0||k>1000)throw Error('Invalid k');let s=0;for(let i=0;i<=k;i++)s+=f(i);return s};
const sd=s=>{if(!(s>0))throw Error('sd dapat > 0')};
const distMenu=()=>tiles('Distribution',apps,[
 dist('Normal PD',['x','mean','sd'],(x,m,s)=>{sd(s);return Math.exp(-(((x-m)/s)**2)/2)/(s*Math.sqrt(2*Math.PI))}),
 dist('Normal CD',['lower','upper','mean','sd'],(a,b,m,s)=>{sd(s);return phi((b-m)/s)-phi((a-m)/s)}),
 dist('Inverse normal',['area','mean','sd'],(p,m,s)=>m+s*invphi(p)),
 dist('Binomial PD',['k','n','p'],binom),dist('Binomial CD',['k','n','p'],(k,n,p)=>sum(k,i=>binom(i,n,p))),
 dist('Poisson PD',['k','λ'],poisson),dist('Poisson CD',['k','λ'],(k,m)=>sum(k,i=>poisson(i,m)))]);
const regMenu=()=>tiles('Regression',apps,['linear','quad','exp','power','log'].map(t=>[t,()=>simple(t+' regression',regMenu,['x: 1,2,3','y: 2,4,6'],v=>regress(t,nlist(v[0]),nlist(v[1])))]));
function baseN(){simple('Base-N',apps,['base: 2, 8, 10, 16','number','AND / OR / XOR (optional)','second number'],v=>{const b=+v[0];if(![2,8,10,16].includes(b))throw Error('Base: 2, 8, 10 o 16');
 let x=fromBase(v[1],b);const o=v[2].trim().toUpperCase();if(o){const y=BigInt(fromBase(v[3],b)),X=BigInt(x);if(!['AND','OR','XOR'].includes(o))throw Error('AND, OR o XOR lang');x=Number(o==='AND'?X&y:o==='OR'?X|y:X^y)}
 ans=last=x;return`DEC ${x}\nBIN ${x.toString(2)}\nOCT ${x.toString(8)}\nHEX ${x.toString(16).toUpperCase()}`},true)}
const onScreen=f=>async()=>{closeApp();try{out.textContent=await f()}catch(e){out.textContent=e.message}};
// Stored matrices and vectors (MatVar), vector operations and the matrix equation solver.
const pick=(value,names,label)=>{const s=h('select',{ariaLabel:label},...names.map(n=>h('option',{textContent:n,value:n})));s.value=value;return s};
const shape=n=>M[n].replace(/[\[\]]/g,'').split(';').map(r=>r.split(','));
const NAMES=['MatA','MatB','MatC','MatD','VctA','VctB','VctC','VctD'];
function matVar(){tiles('MatVar',apps,NAMES.map(n=>{const c=shape(n);return[n+'  '+(n[0]==='V'?c[0].length+'D':c.length+'×'+c[0].length),()=>editVar(n)]}))}
function editVar(n,size){const vec=n[0]==='V',old=shape(n),[rows,cols]=size||[old.length,old[0].length];
 const cells=[...Array(rows)].map((_,r)=>[...Array(cols)].map((_,c)=>h('input',{value:old[r]?.[c]??'0',ariaLabel:n+' row '+(r+1)+' column '+(c+1),autocapitalize:'off',onfocus:e=>e.target.select()})));
 const sizes=vec?['2','3','4']:['1×1','1×2','1×3','2×1','2×2','2×3','3×1','3×2','3×3','4×4'];
 const sel=pick(vec?String(cols):rows+'×'+cols,sizes,'Size');sel.onchange=()=>{const p=sel.value.split('×').map(Number);editVar(n,vec?[1,p[0]]:p)};
 const save_=()=>{M[n]='['+cells.map(r=>r.map(x=>x.value.trim().replace(/[\[\];,]/g,'').replace(/−/g,'-')||'0').join(',')).join(';')+']';save()};
 form=null;panel(n,matVar,h('label',{className:'row'},h('span',{textContent:'Size'}),sel),h('div',{className:'mat'},...cells.map(r=>h('div',{},...r))),
  btn('Store',()=>{save_();matVar()},'go'),btn('Store and put on screen',()=>{save_();closeApp();ins(n)},'go'))}
function vecOps(){const a=pick('VctA',NAMES.slice(4),'First vector'),b=pick('VctB',NAMES.slice(4),'Second vector'),res=h('div',{className:'res'});
 const go=op=>()=>{try{res.textContent=vector(op,M[a.value],M[b.value])}catch(e){res.textContent=e.message}};
 form=null;panel('Vector operations',apps,h('div',{className:'row'},a,b),h('div',{className:'tiles'},...[['dot A·B','dot'],['cross A×B','cross'],['A + B','add'],['A − B','sub'],['|A|','norm'],['unit of A','unit'],['angle','angle']].map(([l,op])=>btn(l,go(op)))),btn('Edit vectors',matVar),res)}
function matEq(){const q=h('input',{value:matEq.last||'MatA+MatB=MatC',ariaLabel:'Matrix equation',className:'eq',autocapitalize:'off'}),res=h('div',{className:'res'});
 const add=t=>()=>{const i=q.selectionStart??q.value.length;q.value=q.value.slice(0,i)+t+q.value.slice(q.selectionEnd??i);q.focus();q.setSelectionRange(i+t.length,i+t.length)};
 form=null;panel('Matrix equation',apps,q,h('div',{className:'chips'},...[...NAMES,'+','-','*','=','x','y','z'].map(t=>btn(t,add(t)))),
  btn('Solve',()=>{matEq.last=q.value;try{res.textContent=solveMatrix(q.value,M)}catch(e){res.textContent=e.message}},'go'),btn('Edit MatVar',()=>{matEq.last=q.value;matVar()},'go'),
  h('p',{textContent:'Put x, y or z inside a matrix in MatVar, then solve.'}),res)}
function apps(){tiles('Apps',closeApp,[['MatVar',matVar],['Matrix Equation',matEq],['Vector Ops',vecOps],['Graph',graph],['Equation',eqMenu],
 ['Table',()=>simple('Table of f(x) on screen',apps,['start','end','step'],async v=>{const e=exprX(),[a,b,s]=v.map(num);if(!(s>0&&b>=a&&(b-a)/s<=40))throw Error('Hanggang 41 rows lang');const r=[];for(let i=0;a+i*s<=b+1e-9;i++){const x=R(a+i*s);r.push(x+'  →  '+R(await at(e,x)))}return r.join('\n')})],
 ['Regression',regMenu],['Distribution',distMenu],
 ['Result → ° ′ ″',onScreen(()=>{if(last===null)throw Error('Mag-compute muna');return dms(last)})],
 ['° ′ ″ → decimal',()=>simple('Degrees',apps,['degrees','minutes','seconds'],v=>{const[d,m,s]=v.map(num);return ans=last=R((v[0].trim().startsWith('-')?-1:1)*(Math.abs(d)+m/60+s/3600))})],
 ['Base-N',baseN],['Expand',onScreen(async()=>polyText(await coeffs()))],['Factor',onScreen(async()=>factor(await coeffs()))]])}
// calculator keys type into the focused box
function formKey(v){const f=form.inputs,x=f[cur],go=d=>f[cur=(cur+d+f.length)%f.length].focus();
 if(/^[0-9.,A-F]$/.test(v))x.value+=v;else if(v==='-')x.value+='-';else if(v==='/')x.value+='/';
 else if(v==='@del')x.value=x.value.slice(0,-1);else if(v==='@ac')x.value='';else if(v==='@right'||v==='@down')go(1);else if(v==='@left'||v==='@up')go(-1);
 else if(v==='@eq')cur<f.length-1?go(1):form.go();else return false;return true}
// graph pop-up
let G={lo:-10,hi:10,e:'',pts:[],m:10,x:null};
const gq=i=>root.getElementById(i);
function plot(){const c=gq('cv'),g=c.getContext('2d'),W=c.width,{lo,hi,m,pts}=G,X=x=>(x-lo)/(hi-lo)*W,Y=y=>W/2-y/m*W/2;
 const nice=r=>{const p=10**Math.floor(Math.log10(r/5)),q=r/5/p;return p*(q<2?1:q<5?2:5)},line=(a,b,c2,d)=>{g.beginPath();g.moveTo(a,b);g.lineTo(c2,d);g.stroke()};
 g.fillStyle='#fff';g.fillRect(0,0,W,W);g.font='20px system-ui';g.lineWidth=1;
 const sx=nice(hi-lo),sy=nice(2*m),ax=Math.min(Math.max(X(0),0),W);
 for(let v=Math.ceil(lo/sx)*sx;v<=hi;v+=sx){g.strokeStyle='#e3e8f0';line(X(v),0,X(v),W);g.fillStyle='#667';g.fillText(+v.toPrecision(6),X(v)+3,W/2+20)}
 for(let v=Math.ceil(-m/sy)*sy;v<=m;v+=sy){g.strokeStyle='#e3e8f0';line(0,Y(v),W,Y(v));if(Math.abs(v)>sy/2){g.fillStyle='#667';g.fillText(+v.toPrecision(6),Math.min(ax+4,W-50),Y(v)-3)}}
 g.strokeStyle='#111';g.lineWidth=2;line(0,W/2,W,W/2);if(lo<=0&&hi>=0)line(X(0),0,X(0),W);
 g.strokeStyle='#4f7cff';g.lineWidth=4;g.beginPath();let prev=null;
 for(const[x,y]of pts){if(y===null){prev=null;continue}g[prev===null||Math.abs(y-prev)>2*m?'moveTo':'lineTo'](X(x),Y(y));prev=y}g.stroke();
 if(G.x&&G.x[1]!==null){g.fillStyle='#e5653a';g.beginPath();g.arc(X(G.x[0]),Y(G.x[1]),8,0,7);g.fill()}}
async function load(){try{const e=gq('gin').value.trim().replace(/\bX\b/g,'x').replace(/−/g,'-').replace(/^y\s*=/,'');if(!e||e.includes('='))throw Error('Function ng x ang i-type, hal. x²−4');
 const lo=Number(gq('glo').value),hi=Number(gq('ghi').value);if(!(hi>lo))throw Error('Dapat x max > x min');
 const{points}=await ev(e,{graph:true,min:lo,max:hi});const a=points.map(p=>Math.abs(p[1])).filter((v,i)=>points[i][1]!==null).sort((p,q)=>p-q);
 if(!a.length)throw Error('Walang real value sa range na ito');G={lo,hi,e,pts:points,m:(a[Math.floor(a.length*.95)]||1)*1.15,x:null};gq('gmsg').textContent='';plot();await point()}
 catch(x){gq('gmsg').textContent=x.message}}
async function point(){const v=gq('gx').value.trim();if(!v||!G.e)return;try{const x=Number(v);if(!Number.isFinite(x))throw Error('Mali ang x');
 const d=await ev(G.e.replace(/\bx\b/g,'('+x+')'));G.x=[x,d.number];gq('gmsg').textContent='x = '+x+',  y = '+d.result;plot()}catch(e){gq('gmsg').textContent=e.message}}
const zoom=k=>{const c=(G.lo+G.hi)/2,r=(G.hi-G.lo)/2*k;gq('glo').value=+(c-r).toPrecision(6);gq('ghi').value=+(c+r).toPrecision(6);load()};
function graph(){closeApp();try{const t=tex(box.value).replace(/\bX\b/g,'x');if(t)gq('gin').value=t}catch(_){}gq('gd').showModal();load()}
gq('gplot').onclick=load;gq('gclose').onclick=()=>gq('gd').close();gq('gin_').onclick=()=>zoom(.5);gq('gout').onclick=()=>zoom(2);gq('gx').oninput=point;
gq('cv').onclick=e=>{const r=gq('cv').getBoundingClientRect();gq('gx').value=+(G.lo+(e.clientX-r.left)/r.width*(G.hi-G.lo)).toFixed(2);point()};
$('apps').onclick=apps;$('graphbtn').onclick=graph;draw($('top'),TOP);draw($('num'),NUM);box.onkeydown=e=>{if(e.key==='Enter')eq()};st();

}
