from pathlib import Path
import re,collections,json,hashlib
s=Path('repeat/tests')
def ids(file):
 names=re.findall(r'^(?:not )?ok \d+ - (.*)$',file.read_text(),re.M)
 return collections.Counter(re.match(r'^\S+(?: u\d+\b)?',name).group() for name in names)
a=json.loads((s/'ket-qua-tong-hop.json').read_text())
print(a['commit'],a['totals'])
for obj in a['suites']:
 path=s/obj['tap']
 base=ids(s/'bang-chung-truoc/doc-lap-2.3.1'/path.name)
 now=ids(path)
 print(path.name,'old',base.total(),'now',now.total(),'missing',dict(base-now),'extra', (now-base).total(),'duplicate keys',[x for x,n in now.items() if n>1])
 cov=json.loads((s/obj['coverage']).with_suffix('.json').read_text())
 print('coverage',obj['coverage'],list(cov),'matches rules',cov['rules']['files'][0]['content']==(s/obj['rules']).read_text())
d=Path('out/D07')
before,after,ob=[json.loads((d/(key+'-demo-arcotek.json')).read_text()) for key in ['snapshot-truoc','snapshot-sau','so-du-da-ky']]
assert after['costs']==ob['ob']['items']
assert before['sums']['item_qty']==after['sums']['item_qty']==4500
assert after['priceFields']==0
print('D07 matches',len(after['costs']),sum(v['value'] for v in after['costs'].values()))
