// LaTeX ng math field papunta sa expression ng engine.
export function tex(src){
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
  if(c==='\\int'){const[a,b]=bounds(),f=seq(isD);if(peek()==='\\mathrm')raw(),i--;i++;i++;need(f);if(!a&&!b)return`antiderivative("${f}")`;need(a,b);return`integral("${f}",${a},${b})`}
  if(c==='\\sum'||c==='\\prod'){const[lo,hi]=bounds(),f=seq(x=>x==='}');const a=lo.replace(/^x=/,'');need(a,hi,f);return`${c==='\\sum'?'sigma':'product'}("${f}",${a},${hi})`}
  if(c==='\\lim'){const[lo]=bounds(),f=seq(x=>x==='}');return`limit("${f}",${lo.replace(/^x\s*to\s*/,'')})`}
  if(c==='\\log'){const[b]=bounds();const a=paren();return b?`log(${a},${b})`:`log10(${a})`}
  const fn=c.match(/^\\(sin|cos|tan|cot|sinh|cosh|tanh|ln|arg)$/);
  if(fn){let n=fn[1];if(peek()==='^'){i++;const p=arg();if(/-\s*1/.test(p))n='a'+n;else return`${n}(${paren()})^(${p})`}return`${n}(${paren()})`}
  if(c==='\\operatorname'||c==='\\mathrm'){const n=raw();if(n==='mod')return' mod ';if(n==='simplify'){const a=paren().replace(/^\((.*)\)$/,'$1');need(a);return`simplify("${a}")`}return n!=='Ans'&&peek()==='('?n+paren().replace(/^/,'(')+')':n}
  if(c==='\\text')return src.match(/\\text\{([^}]*)\}/)&&raw().length?' '+src.match(/\\text\{([^}]*)\}/)[1]:'';
  return({'\\pi':'pi','\\exponentialE':'e','\\imaginaryI':'i','\\infty':'Infinity','\\times':'*','\\cdot':'*','\\ast':'*','\\div':'/','\\to':' to ','\\%':'/100','\\{':'(','\\}':')','−':'-'})[c]??c}
 function seq(stop){let out='',val=false,at=0;
  while(peek()!==undefined&&!stop(peek())){
   const c=t[i];
   if(c==='\\angle'){i++;let th=atom();if(th==='-')th+=atom();const r=out.slice(at)||'1';need(th);out=out.slice(0,at)+`((${r})*(cos(${th})+i*sin(${th})))`;val=true;continue}
   if(c==='^'){i++;const p=arg();need(p);out+=`^(${p})`;val=true;continue}
   if(c==='_'){i++;arg();continue}
   const frac=c==='\\frac'&&val&&/^\d+$/.test(out.slice(at));let a=atom();
   // 2 1/2: ang buong numero na kasunod ang fraction ay mixed fraction, hindi multiplication
   if(frac&&/^\(\(\d+\)\/\(\d+\)\)$/.test(a)){out=out.slice(0,at)+`(${out.slice(at)}+${a})`;continue}
   const op=/^([-+*\/=,;!<>]|\/100| to | mod )$/.test(a)||a.startsWith(' ');
   const starts=!op&&a!=='';if(val&&starts)out+='*';if(starts)at=out.length;out+=a;val=starts||a==='!'||a==='/100'}
  return out}
 return seq(()=>false)}
