"""Quka XML beslemesinden OpenAI urun akisi (CSV) uretir.
Yalniz onayli.txt icindeki, elle incelenmis urunler yazilir; yeni urun kendiliginden girmez."""
import csv,html,re,sys,urllib.request,xml.etree.ElementTree as E
URL='https://www.tilbehome.com/export/1c0742e3-e8ac-49d4-845f-9a2cdb9e3258'
G='{http://base.google.com/ns/1.0}'
K='item_id title description url brand seller_name image_url availability price sale_price target_countries gtin condition product_category is_eligible_search is_eligible_checkout seller_url'.split()
ok=set(open('onayli.txt').read().split())
x=urllib.request.urlopen(urllib.request.Request(URL,headers={'User-Agent':'Mozilla/5.0'}),timeout=90).read()
def t(i,k): return re.sub(r'\s+',' ',re.sub('<[^>]+>',' ',html.unescape(html.unescape(i.findtext(G+k)or'')))).strip()
rows=[]
for i in E.fromstring(x).iter('item'):
    if t(i,'id') not in ok: continue
    p,s=t(i,'price'),t(i,'sale_price')
    f=lambda v:float(v.split()[0])
    if not re.fullmatch(r'\d+\.\d\d TRY',p) or f(p)<=0: continue
    if not(s and 0<f(s)<f(p)): s=''
    r=dict(item_id=t(i,'id'),title=t(i,'title')[:150],description=t(i,'description')[:5000],url=t(i,'link'),brand=t(i,'brand'),seller_name='Tilbe Home',image_url=t(i,'image_link'),availability=t(i,'availability'),price=p,sale_price=s,target_countries='TR',gtin=t(i,'gtin'),condition='new',product_category=t(i,'product_type'),is_eligible_search='true',is_eligible_checkout='false',seller_url='https://www.tilbehome.com')
    if all(r[k] for k in K if k not in('sale_price','gtin')): rows.append(r)
if len(rows)<len(ok)*0.7: sys.exit(f'Beklenenden az urun: {len(rows)}; dosya degistirilmedi')
with open('tilbehome-openai-urunler.csv','w',newline='',encoding='utf-8') as o:
    w=csv.DictWriter(o,K);w.writeheader();w.writerows(rows)
print(len(rows),'urun yazildi')
