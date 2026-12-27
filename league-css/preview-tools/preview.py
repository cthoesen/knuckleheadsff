import re,json,base64,os
S='/Users/coreythoesen/Documents/GitHub/knuckleheadsff/';O='/Users/coreythoesen/Documents/KnuckleheadsFF Design System/league-preview/kkl/';os.makedirs(O,exist_ok=True)
css=open(S+'public/css/gp-kkl.css').read();h=open(S+'league-css/kkl-header-draft.txt').read()
a=h.index('<div class="icon-bar-full">');bar=re.sub(r'<!--.*?-->','',h[a:h.index('</div> <!--- Close icon-bar-full',a)],flags=re.S).replace('<div class="icon-bar-full">','',1)
du=lambda f:'data:image/webp;base64,'+base64.b64encode(open(S+'public/images/league/kkl/'+f,'rb').read()).decode()
js=open(S+'public/js/common/gp-scores.js').read()
skins=sorted(set(re.findall(r"setTheme\('(theme-[\w-]+)'\)[^\n]*?>([^<>]+)</a>",h)),key=lambda x:(x[0]!='theme-kkl',x[1]))
P=dict(home='Home',live='Live Scoring',standings='Standings',roster='Team Roster',adddrop='Top Free Agents',draft='Draft Results',calendar='Calendar',history='League History',trans='Transactions',board='Message Board')
FA=''.join('@font-face{font-family:"%s";font-weight:%s;src:url(https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.5.2/webfonts/%s.woff2) format("woff2")}'%(f,w,x) for f,w,x in [("Font Awesome 6 Pro","100 900","fa-solid-900"),("FontAwesome","100 900","fa-solid-900"),("Font Awesome 5 Pro","100 900","fa-solid-900")])
W='O%3D|O='
for n,t in P.items():
  s=open(f'snap/{n}-1280.html').read()
  s=re.sub(r'<link[^>]*id="custom"[^>]*>',lambda m:'<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.5.2/css/all.min.css"><style id="custom">'+css+FA+'</style>',s,1)
  s=re.sub(r'(<img[^>]*?)src="[^"]*kkl-banner\.webp"',lambda m:m[1]+'src="'+du('kkl-banner-clubhouse.webp')+'"',s);s=re.sub(r'(<img[^>]*?)src="[^"]*kkl-banner-small\.webp"',lambda m:m[1]+'src="'+du('kkl-banner-clubhouse-small.webp')+'"',s)
  s=re.sub(r'(<body[^>]*style="[^"]*)padding-bottom: *\d+px',r'\1padding-bottom:64px',s,1)
  tool='<div id="gpbar"><b>KKL preview</b> <label>Page <select id="gpp">'+''.join(f'<option value="{k}"{" selected" if k==n else ""}>{v}</option>' for k,v in P.items())+'</select></label> <label>Skin <select id="gps">'+''.join(f'<option value="{k}">{v.strip()}</option>' for k,v in skins)+'</select></label> <span id="gpm" role="status">Saved copy. Scores don\'t update.</span></div><style>#gpbar{position:fixed;left:0;right:0;bottom:0;z-index:99999;background:#f1e7d0;color:#1e1713;padding:8px 14px;font:600 14px Arial;display:flex;gap:16px;align-items:center;flex-wrap:wrap}#gpbar *{color:#1e1713!important}#gpbar select{background:#fff!important}.cyber-fab-container{bottom:64px!important}</style>'
  code='''const BAR=%s;document.querySelector('.icon-bar-full').innerHTML=BAR;
const go=p=>{location.href=location.href.split('/').slice(0,-1).join('/')+'/'+p+'.html'};
const set=k=>{document.documentElement.className=k;gps.value=k;try{localStorage.setItem('gp_skin',k)}catch(e){}};let k0='theme-kkl';try{k0=localStorage.getItem('gp_skin')||k0}catch(e){}set(k0);
gpp.onchange=()=>go(gpp.value);gps.onchange=()=>set(gps.value);
const box=document.getElementById('myMFLSkinSelection');document.querySelectorAll('.MFLSkinSelectionbtn').forEach(b=>b.onclick=()=>gps.focus());
document.addEventListener('click',e=>{const a=e.target.closest('a');if(!a||a.closest('#gpbar'))return;e.preventDefault();e.stopImmediatePropagation();const u=a.getAttribute('href')||'',o=(u.match(/[?&]O=(\\d+)/)||[])[1];
const p=/ajax_ls|SEQNO=8\\b/.test(u)?'live':/standings\\?|O=101\\b/.test(u)?'standings':/board_show/.test(u)?'board':/\\/top\\?/.test(u)?'adddrop':/SEQNO=6\\b/.test(u)?'history':/csetup|O=123\\b/.test(u)?'calendar':({'07':'roster','17':'draft','03':'trans'})[o]||(/\\/home\\/\\d+$/.test(u)?'home':'');
if(p)go(p);else gpm.textContent='That page isn\\'t part of this preview.'},true);
document.addEventListener('submit',e=>{e.preventDefault();gpm.textContent='Forms are switched off in this preview.'},true);
'''%json.dumps(bar)
  s=s.replace('</body>',tool+'<script>'+code.replace('</script','<\\/script')+'</script><script>'+js+'</script></body>',1)
  open(O+n+'.html','w').write(s)
print(len(skins),os.listdir(O))
