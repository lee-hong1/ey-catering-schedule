from pathlib import Path
import json,re,html,collections,csv,copy
P=Path(__file__).resolve().parents[1];ROOT=P/'inputs'
D=json.loads(re.search(r'const DATA = (.*);',(ROOT/'EY_schedule.html').read_text()).group(1))
PHOTO=json.loads(re.search(r'const DATA=.*?,REF=(\[.*?\]),VERSION=',(ROOT/'EY_daily_1204-1216.html').read_text()).group(1))
photo={f"OZ{r['oz']}":r for r in PHOTO}
OFFICIAL='https://flyasiana.com/C/KR/KO/customer/notice/detail?id=CM202309150001942944'
END='2027-03-27';START='2026-12-04'
SOURCES={'oz':{'title':'아시아나항공 최신 운항 스케줄·변경 편명 공식 공지','url':OFFICIAL,'retrieved':'2026-11-27','level':'official'},'photo':{'title':'사용자 제공 W26 OZ/통합 KE 작업 자료','url':'assets/source-photo.jpg','retrieved':'2026-11-26','level':'photo'}}
rules={};mapping={};notes={}
wd={'월':'1','화':'2','수':'3','목':'4','금':'5','토':'6','일':'7'}
def days(s):
 return '1234567' if '매일' in s or s=='Daily' else ''.join(x for k,x in wd.items() if k in s)
def rule(ds,src,begin=START,end=END,**extra):return dict(days=ds,source=src,fromDate=begin,toDate=end,**extra)
# Parse explicit official paired flight rows; continuations carry the most recent pair.
last=[]
for tab in re.findall(r'<table.*?</table>',(ROOT/'asiana_official.html').read_text(),re.S):
 for tr in re.findall(r'<tr.*?</tr>',tab,re.S):
  cs=[re.sub(r'\s+',' ',html.unescape(re.sub('<[^>]+>',' ',c))).strip() for c in re.findall(r'<t[dh][^>]*>(.*?)</t[dh]>',tr,re.S)]
  ix=next((i for i,c in enumerate(cs) if re.fullmatch(r'OZ\d+/\d+',c)),None)
  if ix is not None:
   os=re.findall(r'\d+',cs[ix]);ks=re.findall(r'\d+',cs[ix+1]);last=['OZ'+x for x in os]
   for o,k in zip(last,ks):mapping[o]='KE'+k.zfill(3)
   freq,period,note=cs[ix+2:ix+5]
   for o in last:notes[o]=note
  elif last and len(cs)>=2 and (cs[0].startswith('매일') or re.fullmatch(r'[월화수목금토일, ]+',cs[0])):
   freq,period=cs[:2];note=cs[2] if len(cs)>2 else ''
  else:continue
  dat=re.findall(r'(20\d{2})\.\s*(\d{1,2})\.\s*(\d{1,2})',period)
  ds=[f'{y}-{int(m):02}-{int(d):02}' for y,m,d in dat]
  begin=ds[0] if ds and not period.lstrip().startswith('~') else START
  end=ds[-1] if len(ds)>1 or (ds and period.lstrip().startswith('~')) else END
  if end<START or begin>END:continue
  exclude=[]
  for match in re.finditer(r'비운항\s*:\s*(\d{1,2}/\d{1,2}(?:\s*,\s*\d{1,2}/\d{1,2})*)',note):
   exclude += [f'2026-{int(m):02}-{int(d):02}' for m,d in re.findall(r'(\d{1,2})/(\d{1,2})',match.group(1))]
  for o in last:rules.setdefault(o,[]).append(rule(days(freq),'oz',max(begin,START),min(end,END),excluded=exclude,note=note))
# Preserve photo coverage only where official rows have a genuine interval gap (OZ729).
for o,p in photo.items():
 if o not in rules:rules[o]=[rule(p['days'] or '1234567','photo')]
# Exact date rules and exceptions from current official notice; includes original reverse tasks.
for a,b in [('124','123'),('152','151'),('158','157')]:
 ds='357' if a=='158' else '134567';change='2026-12-17' if a=='124' else '2026-12-18'
 for n in [a,b]:rules['OZ'+n]=[rule(ds,'oz',START,'2026-12-16'),rule('1234567','oz',change,END,excluded=[])]
 for n in [a,b]:
  if change=='2026-12-18':rules['OZ'+n].insert(1,rule('','oz','2026-12-17','2026-12-17',note='공식 공지: 12/17 비운항'))
for n in ['132','131']:rules['OZ'+n]=[rule('13457','oz')]
# Photo-only bridge for the official gap in the Hanoi morning flight before Dec17.
rules.setdefault('OZ729',[]).insert(0,rule('1234567','photo',START,'2026-12-16',note='공식 공지의 해당 기간 공백을 현장 사진 Daily로 보완'))
# Official suspended routes: keep work rows, but flag source conflict; do not silently remove.
for n,news in [('232','CM202606160002529401'),('272','CM202609070002530398')]:
 sid='suspend'+n;SOURCES[sid]={'title':f'아시아나 OZ{n} 노선 비운항 공식 공지','url':f'https://flyasiana.com/C/KR/KO/customer/notice/detail?id={news}','retrieved':'2026-11-27','level':'official'}
 rules['OZ'+n]=[rule('',sid,START,'2026-12-16',note='원표에는 작업편으로 남아 있으나 공식 공지상 비운항. 현장 대상 유지 여부 확인 필요.')]
# Read per-flight date-specific online timetables. Retain facts only, with source and effective range.
ens={'Mon':1,'Tue':2,'Wed':3,'Thu':4,'Fri':5,'Sat':6,'Sun':7}
def english_days(s):
 if s=='Daily':return '1234567'
 out=set()
 for x in s.split(','):
  if '-' in x:
   a,b=x.split('-');aa,bb=ens.get(a),ens.get(b)
   if aa and bb:out.update(range(aa,bb+1))
  elif x in ens:out.add(ens[x])
 return ''.join(str(i) for i in sorted(out))
mapper=json.loads((ROOT/'ke_flight_sources.json').read_text())+json.loads((ROOT/'mapper_sample_sources.json').read_text())
for s in mapper:
 n=re.search(r'_KE_(\d+)',s['url']).group(1);code='KE'+n.zfill(3);sid='mapper-'+n
 SOURCES[sid]={'title':f'FlightMapper {code} 유효기간별 시간표','url':s['url'],'retrieved':'2026-11-27','level':'online'}
 for line in s.get('text','').splitlines():
  m=re.match(r'\| (Daily|[A-Za-z,-]+) (\d\d:\d\d) (.*?)\|',line)
  if not m:continue
  dates=re.findall(r'\d{4}-\d{2}-\d{2}',line)
  if not dates:continue
  if 'Effective from' in line:begin,end=dates[0],END
  elif 'Effective ' in line and 'through' in line:begin,end=dates[:2]
  elif 'Valid until' in line:begin,end=START,dates[0]
  elif 'Operates only on' in line:begin=end=dates[0]
  else:continue
  if end<START or begin>END:continue
  ds=english_days(m[1])
  if ds:rules.setdefault(code,[]).append(rule(ds,sid,max(begin,START),min(end,END),observedStd=m[2],note='온라인 시간표의 유효기간을 대조. 최종 현장 확인 필요.'))
# Seasonal aggregate is a lower-confidence observation, not an airline confirmation.
route_sources=json.loads((ROOT/'ke_route_sources.json').read_text())
aggregate={}
for i,s in enumerate(route_sources):
 sid='aggregate-'+str(i);SOURCES[sid]={'title':'W26 노선별 공항데이터 집계','url':s['url'],'retrieved':'2026-11-27','level':'aggregate'}
 for line in s.get('text','').splitlines():
  cs=[x.strip() for x in line.strip('|').split('|')]
  if len(cs)==4 and re.fullmatch(r'KE\d+',cs[0]) and cs[3]=='W26':
   aggregate.setdefault(cs[0],[]).append(rule(days(cs[2]),sid,observedStd=cs[1],note='W26 집계 자료. 개별 적용기간 미제공; 공식 확인 전 잠정값.'))
for code,rs in aggregate.items():
 if code not in rules:rules[code]=rs
# Gimpo missing rows: date-specific mapper observations, do not infer unobserved flights.
# Additional date-specific online records confirmed in search output.
for n,ds,std in [('2101','1234567','09:00'),('2105','1234567','19:30'),('75','1356','22:45'),('401','1234567','18:55')]:
 sid='mapper-'+n;code='KE'+n.zfill(3)
 SOURCES[sid]={'title':f'FlightMapper {code} 유효기간별 시간표','url':f'https://info.flightmapper.net/flight/Korean_Air_KE_{n}','retrieved':'2026-11-27','level':'online'}
 rules[code]=[rule(ds,sid,observedStd=std,note='2026년 10월 25~26일 이후 유효한 온라인 시간표. 최종 현장 확인 필요.')]
# Mapping fixes are grounded in the official notice, not parity assumptions.
for s in D['shifts']:
 for col in s['cols']:
  for r in col:
   if r['flt'] in mapping:r['ke']=mapping[r['flt']];r['kenum']=r['ke'][2:]
# Return task anchor = same-STD outbound work item; return local departure remains unspecified.
all_base={r['flt']:r for s in D['shifts'] for col in s['cols'] for r in col}
regions={
 'LAX':'미주','SFO':'미주','DFW':'미주','ATL':'미주','ORD':'미주','SEA':'미주','HNL':'미주','YVR':'미주','YYZ':'미주','JFK':'미주','BOS':'미주','IAD':'미주','LAS':'미주',
 'SYD':'대양주','BNE':'대양주','MEL':'대양주','AKL':'대양주','GUM':'대양주',
 'DEL':'남아시아','KTM':'남아시아',
 'NRT':'일본','KIX':'일본','NGO':'일본','HND':'일본','CTS':'일본','FUK':'일본','OKA':'일본','KMJ':'일본','KMI':'일본','UKB':'일본','OIT':'일본','KOJ':'일본','HIJ':'일본','OKJ':'일본','KMQ':'일본','NGS':'일본','AOJ':'일본','SDJ':'일본','KIJ':'일본'}
rows=[];fixes=[]
for s in D['shifts']:
 for ci,col in enumerate(s['cols']):
  crossed=False;prev=None
  for ri,r in enumerate(col):
   num=int(r['std']);before=int(s['start'].replace(':',''))
   if s['id'].startswith('n'):offset=1
   elif s['id']=='pm13':
    if prev is not None and num<prev:crossed=True
    offset=1 if crossed else 0
   else:offset=0
   prev=num
   old=1 if (s['start'] in ['13:00','22:00'] and num<1200) else 0
   if old!=offset:fixes.append({'shift':s['name'],'flight':r['flt'],'std':r['std'],'oldOffset':old,'correctOffset':offset})
   ret=r['route'].get('ret',False);anchor=r['flt']
   if ret:
    if ri>0 and col[ri-1]['std']==r['std'] and not col[ri-1]['route'].get('ret'):anchor=col[ri-1]['flt']
    elif r['airline']=='KE':
     candidate=str(int(re.search(r'\d+',r['flt'])[0])-1).zfill(len(re.search(r'\d+',r['flt'])[0]))
     if candidate in all_base:anchor=candidate
   code=r['flt'] if r['airline']=='OZ' else r['ke'];anchor_r=all_base.get(anchor,r);anchorcode=anchor if anchor_r['airline']=='OZ' else anchor_r['ke']
   operational=copy.deepcopy(rules.get(code,[]));workrules=copy.deepcopy(rules.get(anchorcode,[]))
   # If secondary sources disagree, explicitly carry discrepancy rather than asserting certainty.
   compare=aggregate.get(code,[])
   conflict=bool(operational and compare and set(x['days'] for x in operational)!=set(x['days'] for x in compare))
   if r['flt'] in ['OZ232','OZ272']:
    workrules+=copy.deepcopy(aggregate.get(r['ke'],[]));operational+=copy.deepcopy(aggregate.get(r['ke'],[]))
    for x in workrules+operational:
     if x['source'].startswith('aggregate'):x['fromDate']='2026-12-17';x['note']+=' 구 OZ 노선 비운항 공지와 통합 KE 재개 여부 현장 확인 필요.'
   row={**r,'id':f"EY-{s['id']}-{ci}-{ri}",'cabin':'EY','shiftId':s['id'],'shiftName':s['name'],'shiftSub':s['sub'],'shiftStart':s['start'],'shiftEnd':s['end'],'shiftHours':s['hours'],'column':ci,'order':ri,'departureDayOffset':offset,'departureDateBasis':'paired_outbound' if ret else 'outbound','workAnchor':anchor,'region':regions.get(r['route']['apt'],'동남아시아'),'operatingRules':operational,'workRules':workrules,'weekdayEvidenceConflict':conflict,'alternativeObservations':compare if conflict else [],'originalStd':r['std'],'std':photo.get(r['flt'],{}).get('std',r['std']),'photo':photo.get(r['flt']), 'weekdayStatus':'recorded' if workrules else 'unverified'}
   rows.append(row)
# Existing enriched file retains shift data, while every assignment gets explicit effective rules.
OUT={'schemaVersion':2,'title':'EY Catering · 작업 스케줄','updatedAt':'2026-11-27','validFrom':START,'validTo':END,'timezone':'Asia/Seoul','cabins':[{'id':'EY','name':'EY CLASS','available':True},{'id':'FIRST','name':'FIRST CLASS','available':False},{'id':'PR','name':'PR CLASS','available':False}],'shifts':D['shifts'],'rows':rows,'sources':SOURCES,'dateCorrections':fixes,'rulesNote':'오전·스낵 당일; 13시조의 저녁 작업 이후 다음 날 구간은 오후편까지 익일; 심야조 전체 익일. 복편 날짜는 원표의 한국 출발 왕복 작업 기준일이며 실제 해외 출발일이 아님.'}
from apply_corrections import apply
OUT = apply(OUT)
(P/'data/schedule.json').write_text(json.dumps(OUT,ensure_ascii=False,indent=2))
(P/'data/date-corrections.json').write_text(json.dumps(fixes,ensure_ascii=False,indent=2))
for s in OUT['shifts']:
 sr=[r for r in rows if r['shiftId']==s['id']];print(s['name'],len(sr),'nextday',sum(r['departureDayOffset'] for r in sr),'unverified',sum(not r['workRules'] for r in sr))
print('rows',len(rows),'date fixes',len(fixes),'unverified',[(r['flt'],r['shiftId']) for r in rows if not r['workRules']])
