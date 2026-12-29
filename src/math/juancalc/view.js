export const css = String.raw`
*{box-sizing:border-box}:host{margin:0;background:#0d1114;font:14px system-ui,sans-serif;color:#eee}
.body{max-width:420px;margin:auto;padding:12px 10px 18px;background:linear-gradient(165deg,#3b444d,#1b2127 60%);border-radius:18px 18px 44px 44px;border:2px solid #626d77}
header{display:flex;justify-content:space-between;align-items:center}b.logo{font:800 22px Georgia,serif;letter-spacing:.5px}
.solar{width:110px;height:28px;border:3px solid #111;background:repeating-linear-gradient(90deg,#3a241f 0 25px,#111 25px 27px)}
.lcd{margin:10px 0;padding:6px 8px;background:#b9c8ae;color:#14200f;border:7px solid #0c0f11;border-radius:8px;box-shadow:inset 0 3px 8px #0006;font-family:ui-monospace,monospace}
#st{font-size:10px;font-weight:700;min-height:14px}math-field{display:block;width:100%;min-height:90px;border:0;background:none;color:#14200f;font-size:24px;--caret-color:#14200f}math-field::part(virtual-keyboard-toggle),math-field::part(menu-toggle){display:none}
#out{text-align:right;font-size:28px;min-height:64px;max-height:130px;overflow:auto;overflow-wrap:anywhere}
.g{display:grid;grid-template-columns:repeat(6,1fr);gap:3px 7px}.g.n{grid-template-columns:repeat(5,1fr);margin-top:8px}
.k{display:flex;flex-direction:column}.k small{display:flex;justify-content:space-around;height:14px;font-size:10px;font-weight:700;white-space:nowrap}
i.s{color:#ffc83d;font-style:normal}i.a{color:#ff7d8d;font-style:normal}
button{border:0;border-radius:7px;background:linear-gradient(#333b42,#14181b);color:#fff;box-shadow:0 3px 0 #000,inset 0 1px 0 #fff3;height:32px;font-weight:600;padding:0}
button:active{transform:translateY(2px);box-shadow:none}.n button{height:42px;font-size:19px;background:linear-gradient(#e9edf0,#b9c1c8);color:#111}
.n button.o{background:linear-gradient(#3f8ec4,#205f8d);color:#fff}
dialog{background:#20272d;color:#eee;border-radius:12px;width:92%;max-width:360px}dialog button{margin:3px;padding:0 10px}dialog input{background:#fff;color:#000;width:60px;margin:2px;font-size:16px}
#res{min-height:0;font-size:28px;text-align:right}#msg{font-size:18px}
:host{background:#0b0d12}.body{background:#161a22;border:1px solid #2a303c;border-radius:24px}.solar{display:none}b.logo{font:700 16px system-ui;color:#8b93a7}
.lcd{background:#f4f7fb;color:#111827;border:0;border-radius:14px;box-shadow:none;padding:10px 12px}math-field{color:#111827}
button{background:#262c38;box-shadow:none;border-radius:10px;height:36px}.n button{background:#323a49;color:#fff;height:46px}.n button.o{background:#e5653a}
.n .k:last-child button{background:#4f7cff}button:active{filter:brightness(1.4)}dialog{border:1px solid #2a303c;background:#161a22}dialog button{min-width:64px}
math-field[hidden]{display:none}#res{width:fit-content;min-width:1ch;max-width:100%;margin-left:auto}#msg{text-align:right}
#msg{white-space:pre-line}#out{max-height:220px}#apps{font-size:11px}
#apps{font-size:14px;letter-spacing:1px;margin-bottom:4px}.open #in,.open #out{display:none}#app{font-family:system-ui}#app button{background:#e2e8f3;color:#111827}
.bar{display:flex;align-items:center;gap:8px;margin:4px 0 8px}.bar b{flex:1;text-align:center}.bar button{width:36px}
.tiles{display:grid;grid-template-columns:1fr 1fr;gap:6px}#app .tiles button{height:42px}
#app input{width:54px;border:1px solid #c3ccdc;border-radius:8px;background:#fff;font:18px ui-monospace,monospace;text-align:center;padding:6px 2px;margin:3px}#app input:focus{border:2px solid #4f7cff}
.row{display:flex;align-items:center;justify-content:space-between;gap:8px}.row input{flex:1;max-width:65%}
.sys{border:solid #111827;border-width:0 2px;border-radius:14px;padding:4px;overflow-x:auto;white-space:nowrap}.sys input{width:44px!important}.poly{text-align:center}i{font-style:normal}
#app button.go{width:100%;margin-top:8px;background:#4f7cff;color:#fff}.res{white-space:pre-line;font:600 18px ui-monospace,monospace;text-align:right;max-height:180px;overflow:auto;margin-top:6px}
.gr{display:flex;gap:6px;align-items:center;margin:6px 0}.gr b{flex:1}.gr input{flex:1;width:50px!important;min-width:0}#gd{padding:10px;width:96%;max-width:420px}#cv{width:100%;border-radius:8px}#gd button{height:34px}

:host{display:block;background:none;font:14px system-ui,sans-serif;color:#eee;text-align:left;line-height:normal}
.body{width:320px;max-width:none;margin:0;padding:6px 8px 10px}header{display:none}
.lcd{margin:0 0 6px;padding:6px 10px}math-field{min-height:44px;font-size:21px}#out{min-height:40px;max-height:90px;font-size:24px}#res{font-size:24px}
.g{gap:2px 6px}.g.n{margin-top:4px}.k small{height:12px;font-size:9px}button{height:28px;font-size:12px;font-family:system-ui;cursor:pointer}.n button{height:36px;font-size:17px}
dialog button{min-height:34px}
.body{height:580px;overflow-y:auto}
#app select{flex:1;min-height:32px;border:1px solid #c3ccdc;border-radius:8px;background:#fff;color:#111827;font-size:15px}
.mat{margin:6px 0;text-align:center;overflow-x:auto;white-space:nowrap}#app .mat input{width:52px;margin:2px}
#app input.eq{width:100%;margin:0;font-size:16px}.chips{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}#app .chips button{min-width:38px;padding:0 6px}
#app p{margin:6px 0 0;font:12px system-ui;color:#4b5563}

/* bagong layout */
:host{font-family:Nunito,system-ui,sans-serif}
.body{height:580px;background:#161a2e;border:0;border-radius:0;padding:4px 10px 10px}
.tabs{display:grid;grid-template-columns:1fr 1fr;background:#202540;border-radius:99px;margin:0 36px 5px}
.tabs button{display:flex;align-items:center;justify-content:center;gap:8px;height:30px;border-radius:99px;background:none;font:800 12px Nunito,system-ui,sans-serif;letter-spacing:.5px;color:#cfd3ee}
.tabs button:first-child{background:#343a5c;color:#fff}
.lcd{background:#dddcf9;border-radius:16px;margin:0 0 6px;padding:4px 10px}
math-field{border:0;outline:0;background:transparent;min-height:34px;padding:0;font-size:18px}#out{min-height:30px;max-height:70px}#res{font-size:20px}#st{font-size:9px;min-height:12px}
#st{display:inline-block;background:#c7c5f2;border-radius:99px;padding:0 8px;color:#161a2e}
.g{gap:2px 7px}.g.n{margin-top:4px;gap:2px 7px}
.k small{height:13px;gap:4px;justify-content:center;align-items:flex-end;font:800 9px Nunito,system-ui,sans-serif;line-height:1}
i.s{color:#ffd24d}i.a{color:#ff6fb5}
button{font-family:Nunito,system-ui,sans-serif;font-weight:800}
.g button{background:#343a5c;height:28px;border-radius:11px;font-size:12px}
.g button.sh{background:#ffd24d;color:#161a2e}.g button.al{background:#8b6cf6;color:#fff}
.g.n button{height:30px;font-size:17px;background:#343a5c}.g.n button.o{background:#f26b3f}.g.n button.eqk{background:#4f7cff}
.pad{grid-column:span 2;grid-row:span 2;display:grid;grid-template:repeat(3,1fr)/repeat(3,1fr);background:#343a5c;border-radius:16px;margin:3px 0 0}
.g .pad button{background:none;height:auto;padding:0;font-size:12px}
.pad .Up{grid-area:1/2}.pad .Left{grid-area:2/1}.pad .Right{grid-area:2/3}.pad .Down{grid-area:3/2}
var{font-family:KaTeX_Math,Georgia,serif;font-style:italic;font-weight:400;font-size:1.25em}
em{display:inline-block;width:.6em;height:.6em;border:1.3px solid currentColor;border-radius:1px}
sup,sub{font-size:.75em;line-height:0}
.k small .fr{font-size:7px;gap:0}
.fr{display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;gap:1px;line-height:1}
.fr>span:first-child{border-bottom:1.3px solid currentColor;padding:0 1px 1px}
.big{font-size:1.5em;font-weight:400;line-height:.8;vertical-align:middle}

.g.n button.eqk{background:var(--ca,#4f7cff);color:#fff}.g button,.g.n button{border-radius:var(--cr,11px)}
:host([data-look="juan"]){color:var(--ink)}
:host([data-look="juan"]) .body{background:var(--card);color:var(--ink)}
:host([data-look="juan"]) .tabs{background:var(--soft)}:host([data-look="juan"]) .tabs button{color:var(--ink)}
:host([data-look="juan"]) .tabs button:first-child{background:var(--card);color:var(--ink);box-shadow:inset 0 0 0 1.5px var(--ca)}
:host([data-look="juan"]) .lcd{background:var(--soft);color:var(--ink);border:1px solid var(--line)}
:host([data-look="juan"]) math-field{color:var(--ink);--caret-color:var(--ca)}
:host([data-look="juan"]) #st{background:var(--card);color:var(--ink)}
:host([data-look="juan"]) .g button,:host([data-look="juan"]) .pad{background:var(--bg);color:var(--ink);box-shadow:inset 0 0 0 1px var(--line)}
:host([data-look="juan"]) .g .pad button{box-shadow:none;background:none;color:var(--ca)}
:host([data-look="juan"]) .g.n button{background:var(--soft);color:var(--ink)}
:host([data-look="juan"]) .g button.sh{background:#ffd24d;color:#1e1b2e}
:host([data-look="juan"]) .g button.al{background:#8b6cf6;color:#fff}
:host([data-look="juan"]) .g.n button.o{background:#d9541e;color:#fff}
:host([data-look="juan"]) .g.n button.eqk{background:var(--ca);color:var(--card)}
:host([data-look="juan"]) i.s{color:color-mix(in srgb,#b26a00 80%,var(--ink))}
:host([data-look="juan"]) i.a{color:color-mix(in srgb,#c0227a 80%,var(--ink))}
`;
export const markup = String.raw`<div class="body">
<header><b class="logo">JuanCalc</b><div class="solar"></div></header>
<div class="tabs"><button id="apps"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><rect x="14" y="14" width="6" height="6"/></svg>APPS</button><button id="graphbtn"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 3v17h17"/><path d="M6 17c3 0 3-9 6-9s3 6 8-2"/></svg>GRAPH</button></div>
<div class="lcd" id="lcd"><div id="st"></div><div id="app"></div><math-field id="in" math-virtual-keyboard-policy="manual" aria-label="Expression"></math-field><div id="out"><math-field id="res" read-only>0</math-field><div id="msg"></div></div></div>
<div class="g" id="top"></div><div class="g n" id="num"></div>
<button id="gear" hidden></button>
</div>
<dialog id="dlg"></dialog>
<dialog id="gd"><div class="gr"><b>Graph: y =</b><button id="gclose">✕</button></div><div class="gr"><input id="gin" placeholder="hal. x^2-4"></div>
<div class="gr">x min <input id="glo" value="-10"> x max <input id="ghi" value="10"></div>
<div class="gr"><button id="gplot">Plot</button><button id="gin_">Zoom +</button><button id="gout">Zoom −</button></div>
<canvas id="cv" width="720" height="720"></canvas><div class="gr">x = <input id="gx" placeholder="i-type o i-tap ang graph"></div><div id="gmsg"></div></dialog>`;
