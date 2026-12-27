// Builds the Game Program look for the MFL league sites.
//   node league-css/build.mjs kkl   ->  public/css/gp-kkl.css + public/css/gp-kkl.min.css
// 1. converts public/css/dark-<league>.css (never edited here): neon colors, fonts, glows and round corners out
// 2. appends skins.css (NFL teams), shared.css (all leagues) and <league>.css (that league's colors)
import fs from 'node:fs';import path from 'node:path';import postcss from 'postcss';import {minify} from 'csso';
const league=process.argv[2]||'kkl',here=path.dirname(new URL(import.meta.url).pathname),css=path.join(here,'../public/css');
const root=postcss.parse(fs.readFileSync(path.join(css,`dark-${league}.css`),'utf8'));
const read=f=>fs.readFileSync(path.join(here,f),'utf8');

const TEAMS=/theme-(niners|bears|bengals|bills|broncos|browns|bucs|cardinals|chargers|chiefs|colts|commanders|cowboys|dolphins|eagles|falcons|giants|jaguars|jets|lions|packers|panthers|patriots|raiders|rams|ravens|saints|seahawks|steelers|texans|titans|vikings)\b/;
const lum=([r,g,b])=>{const f=v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4;return .2126*f(r)+.7152*f(g)+.0722*f(b)};
const NAMED={black:'#000000',white:'#ffffff',red:'#ff0000',green:'#008000',gray:'#808080',grey:'#808080',orange:'#ffa500',yellow:'#ffff00',lime:'#00ff00',blue:'#0000ff',gold:'#ffd700',silver:'#c0c0c0',darkred:'#8b0000',purple:'#800080',orangered:'#ff4500',crimson:'#dc143c',pink:'#ffc0cb',maroon:'#800000'};
const rgba=s=>{s=NAMED[s.toLowerCase()]||s;let m;if(m=/^#([0-9a-f]{3,8})$/i.exec(s)){let h=m[1];if(h.length<5)h=[...h].map(c=>c+c).join('');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)).concat(h.length>6?parseInt(h.slice(6,8),16)/255:1)}
  if(m=/^rgba?\(([^)]+)\)$/i.exec(s)){const p=m[1].split(/[\s,/]+/).filter(Boolean).map(v=>v.endsWith('%')?parseFloat(v)/100:parseFloat(v));if(p.length>=3&&p.every(Number.isFinite))return [p[0],p[1],p[2],p[3]??1]}return null};
const hue=([r,g,b])=>{const M=Math.max(r,g,b),m=Math.min(r,g,b),d=M-m;if(d<30)return null;const h=M==r?((g-b)/d+6)%6:M==g?(b-r)/d+2:(r-g)/d+4;return h*60};
const meaning=h=>h<25||h>=330?'var(--negative)':h<70?'var(--caution)':h<170?'var(--positive)':h<260?'var(--info)':'var(--negative)';
const COLOR=/#[0-9a-f]{3,8}\b|rgba?\([^()]*\)|\b(?:black|white|red|green|gray|grey|orange|yellow|lime|blue|gold|silver|darkred|purple|orangered|crimson|pink|maroon)\b/gi;
// replace var(--x, fallback) by the var alone, then map it for the job it is doing
const vars=(v,kind)=>v.replace(/var\((--[\w-]+)(?:,(?:[^()]|\((?:[^()]|\([^()]*\))*\))*)?\)/g,(_,n)=>{
  const text=kind=='text';
  if(n=='--warning')return kind=='text'||kind=='line'?'var(--warning)':'var(--warning)';
  if(['--primary','--primary-light','--primary-dark','--fa-main-color','--primary-two','--theme-swatch'].includes(n)){if(n=='--theme-swatch')return _;if(text)return 'var(--link)';if(kind=='line')return n=='--primary'||n=='--primary-dark'?'var(--primary)':'var(--edge)';return `var(${n=='--fa-main-color'||n=='--primary-two'?'--primary':n})`}
  if(n=='--accent')return text?'var(--wheat)':'var(--wheat)';
  if(n=='--neutral')return text?'var(--text-2)':'var(--card)';
  if(n=='--neutral-dark'||n=='--th-bg'||n=='--th-bg2'||n=='--mobile-wrap-border')return text?'var(--text-3)':kind=='line'?'var(--rule)':'var(--page)';
  if(n=='--neutral-light')return 'var(--text)';
  if(n=='--glass-bg'||n=='--tab-menu')return 'var(--card)';if(n=='--glass-border')return 'var(--rule)';if(n=='--neutral-blur')return 'var(--raised)';
  if(n=='--bg-opacity')return 'var(--card)';if(n=='--bg-opacity-bright')return 'var(--raised)';
  return `var(${n})`});
const literal=(v,kind,light)=>v.replace(/var\([^()]*\)|url\([^)]*\)|#[0-9a-f]{3,8}\b|rgba?\([^()]*\)|\b(?:black|white|red|green|gray|grey|orange|yellow|lime|blue|gold|silver|darkred|purple|orangered|crimson|pink|maroon)\b/gi,s=>{
  if(/^(var|url)\(/i.test(s))return s;const c=rgba(s);if(!c)return s;if(c[3]===0)return s;const L=lum(c),h=hue(c);
  if(kind=='text'){if(L<.03)return light?'var(--ink)':'var(--text)';if(h!==null)return meaning(h);return L>.75?'var(--text)':L>.45?'var(--text-2)':'var(--text-3)'}
  if(kind=='line'){if(h!==null&&L>.1)return meaning(h);return 'var(--rule)'}
  if(h!==null&&L>.04)return c[3]<.6?'var(--raised)':meaning(h);
  if(L>.6)return c[3]<.6?'var(--raised)':'var(--text)';if(L>.12)return 'var(--raised)';return c[3]<.45||L<.004?'var(--page)':'var(--card)'});

root.walkAtRules('import',r=>{if(/Orbitron/.test(r.params))r.params="url('https://fonts.googleapis.com/css2?family=Pridi:wght@600;700&family=Public+Sans:ital,wght@0,400..800;1,400..800&display=swap')"});
const DEAD=/^(neonPulse|cyber|leagueScanLine|captionGlitch|(kkl|kdl|mmh|bsb)(Neon|Glitch|Hex|Lava|Grid))/;
root.walkAtRules(/keyframes$/,r=>{if(DEAD.test(r.params))r.remove()});
root.walkRules(r=>{
  if(r.parent.type=='atrule'&&/keyframes$/.test(r.parent.name))return;
  if(/^html\.theme-/.test(r.selector)&&!r.selector.includes(' ')){r.remove();return} // skins.css replaces these
  if(r.selector.trim()==':root'){r.remove();return}
  if(/#MFLBoxWrapper::before|^body::(after|before)$|::-webkit-scrollbar/.test(r.selector.trim())){r.remove();return}
  const bg=[];r.walkDecls(/^background(-color)?$/,d=>bg.push(d.value));const light=bg.some(v=>{const m=(v.match(COLOR)||[]).map(rgba).find(Boolean);return m&&lum(m)>.3&&m[3]>.6});
  r.walkDecls(d=>{const p=d.prop,v=d.value;
    if(p.startsWith('--')){d.remove();return}
    if(p=='text-shadow'||p=='box-shadow'){d.value='none';return}
    if(/backdrop-filter$/.test(p)){d.remove();return}
    if(p=='filter'){if(/drop-shadow|hue-rotate|invert|sepia/.test(v))d.value='none';return}
    if(p=='animation'&&DEAD.test(v)){d.value='none';return}
    if(/radius$/.test(p)&&v!='50%'&&v!='50% !important'){d.value='0';return}
    if(p=='font-family'){if(/Rajdhani|Roboto|Lato|Open Sans|Google Sans/i.test(v))d.value='var(--font-sans)';if(/Orbitron/i.test(v))d.value='var(--font-heading)';return}
    if(p=='background-image'&&/gradient/.test(v)){d.prop='background';d.value=/primary/.test(v)?(/^\s*linear-gradient\([^,]*,\s*var\(--primary-dark/.test(v)?'var(--primary-dark)':'var(--primary)'):'none';if(/#|rgba/.test(v)&&!/primary/.test(v)){const c=(v.match(COLOR)||[]).map(rgba).find(c=>c&&c[3]>.6);if(c&&hue(c)!==null)d.value=meaning(hue(c))}return}
    if(p=='background'&&/gradient/.test(v)){d.value=/primary/.test(v)?'var(--primary)':'none';return}
    const kind=/^(color|fill|stroke|-webkit-text-fill-color|caret-color|text-decoration-color)$/.test(p)?'text':/^(border|outline|column-rule)/.test(p)?'line':/^background(-color)?$/.test(p)?'fill':/^(accent-color|scrollbar-color)$/.test(p)?'fill':null;
    if(kind)d.value=literal(vars(v,kind),kind,light);
  });
});
// NFL skins: keep each team's own color; work out readable print, hover and pressed colors
const hex=c=>'#'+c.map(v=>Math.round(v).toString(16).padStart(2,'0')).join(''),mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),cr=(a,b)=>{const [x,y]=[lum(a),lum(b)].sort((m,n)=>n-m);return (x+.05)/(y+.05)};
const CREAM=[241,231,208],INK=[30,23,19];let skins='/* ===== NFL TEAM SKINS (generated) ===== */\n';
for(const m of fs.readFileSync(path.join(css,`dark-${league}.css`),'utf8').matchAll(/html\.(theme-[\w-]+)\s*\{[^}]*?--primary:\s*(#[0-9a-f]{6})/gi)){if(!TEAMS.test(m[1]))continue;
  let p=rgba(m[2]).slice(0,3),print=cr(p,CREAM)>=cr(p,INK)||cr(p,CREAM)>=4.5?CREAM:INK;
  // nudge mid-tone colors just enough for 4.5:1 lettering
  for(let i=0;i<60&&cr(p,print)<4.6;i++)p=mix(p,print==CREAM?[0,0,0]:[255,255,255],.02);
  let hov=p;for(let i=0;i<80&&cr(hov,INK)<7;i++)hov=mix(hov,CREAM,.04);if(hov==p)hov=mix(p,CREAM,.45);
  const dn=print==CREAM?mix(p,[0,0,0],.3):mix(p,[255,255,255],.2);
  skins+=`html.${m[1]}{--primary:${hex(p)};--fa-main-color:${hex(p)};--primary-light:${hex(hov)};--primary-dark:${hex(dn)};--hover:${hex(hov)};--on-primary:${hex(print)}}\n`}
const banner=`/* GENERATED by league-css/build.mjs from dark-${league}.css. Do not edit: change league-css/ and rebuild. */\n`;
const imports=[];root.walkAtRules('import',r=>{imports.push(r.toString()+';');r.remove()});
const out=banner+imports.join('\n')+'\n'+read('tokens.css')+read(`${league}.css`)+skins+root.toString()+'\n'+read('shared.css');
postcss.parse(out);fs.writeFileSync(path.join(css,`gp-${league}.css`),out);fs.writeFileSync(path.join(css,`gp-${league}.min.css`),minify(out,{restructure:false}).css);
console.log(league,out.length,'->',fs.statSync(path.join(css,`gp-${league}.min.css`)).size);
