import re,json
S='/Users/coreythoesen/Documents/GitHub/knuckleheadsff/'
s=open(S+'public/html/snippets/kkl/hpms/1-kkl-header.txt').read();ic=json.load(open('icons.json'))
# NFL-only picker, KKL Green first
lines=s.split('\n');out=[];done=False
for l in lines:
  m=re.search(r"setTheme\('(theme-[\w-]+)'\)",l)
  if m and re.match(r'theme-(dk-|jade|cerulean|creamsicle)',m[1]):
    if not done: out.append('''<a href="#" onclick="setTheme('theme-kkl')" style="color:#fff;cursor:pointer"><i class="fa-regular fa-paintbrush" aria-hidden="true" title="KKL Green"></i>KKL Green</a>''');done=True
    continue
  if m and '</a>' not in l: l=l.rstrip()+'</a>'
  out.append(l)
s='\n'.join(out)
s=s.replace("const defaultTheme = 'theme-cerulean';\n  const storedTheme = getStoredTheme(year, league_id, defaultTheme);","const defaultTheme = 'theme-kkl';\n  let storedTheme = getStoredTheme(year, league_id, defaultTheme);\n  // old color themes were retired: anyone who had one saved gets KKL Green\n  if (/^theme-(dk-.*|jade|cerulean|creamsicle)$/.test(storedTheme)) storedTheme = defaultTheme;")
s=s.replace('kkl/kkl-banner.webp"','kkl/kkl-banner-clubhouse.webp"').replace('kkl/kkl-banner-small.webp"','kkl/kkl-banner-clubhouse-small.webp"').replace('alt="Desktop Banner"','alt="Knuckleheads Keeper League"').replace('alt="Mobile Banner"','alt="Knuckleheads Keeper League"')
a=s.index('<div class="icon-bar-full">');pre,bar=s[:a],s[a:]
LAB="Knuckle Heads|League Standings|Live Scoring|Set Lineup|Draft Results|Add-Drop Players|Player Stats|Trade Players|Injured Reserve|League Rosters|Message Board|Chat Room|League Calendar|Bar Regulars|League Champs|Retro Cool|League Bylaws".split('|')
def sub(m):
  lab=' '.join(re.sub('<[^>]+>',' ',m[3]).split())
  if lab not in LAB: print('kept old icon:',lab);return m[0]
  i=LAB.index(lab);cls='gp-crest' if i==16 else 'gp-icon';print(lab,i)
  return re.sub(r'class="[^"]*"','class="svg-icon %s"'%cls,ic[i],count=1)+m[2]+m[3]
bar=re.sub(r'(<svg[^>]*class="svg-icon[^>]*>(?:(?!</svg>).)*</svg>)((?:(?!<svg).)*?)(<div class="svg-text">.*?</div>)',sub,bar,flags=re.S)
# live scoring marker
s=pre+bar;s=s.rstrip()+'\n\n<!-- Marks the leading score in live scoring (weight and arrow, not color alone) -->\n<script src="https://knuckleheadsff.com/js/common/gp-scores.js?v=20261226" defer></script>\n'
open(S+'league-css/kkl-header-draft.txt','w').write(s)
print('skins',len(re.findall(r"setTheme\('theme-",s)),'cerulean left',s.count("setTheme('theme-cerulean"),'default',s.count("defaultTheme = 'theme-kkl'"),'banner',s.count('clubhouse'))
