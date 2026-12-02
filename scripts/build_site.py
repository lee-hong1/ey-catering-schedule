from pathlib import Path
import json,shutil
P=Path(__file__).resolve().parents[1]
h=(P/'index.template.html').read_text()
for k,v in {'CSS':(P/'style.css').read_text(),'DATA':(P/'data/schedule.json').read_text().replace('</','<\\/'),'ENGINE':(P/'engine.js').read_text(),'APP':(P/'app.js').read_text()}.items():h=h.replace('__'+k+'__',v)
assert '__DATA__' not in h
(P/'flights.html').write_text(h)
(P/'dist').mkdir(exist_ok=True);(P/'dist/flights.html').write_text(h)
shutil.copytree(P/'data',P/'dist/data',dirs_exist_ok=True)
shutil.copytree(P/'assets',P/'dist/assets',dirs_exist_ok=True)
print('Built flights.html:',len(h.encode()),'bytes')
b=(P/'board.template.html').read_text()
for k,v in {'CSS':(P/'style.css').read_text(),'DATA':(P/'data/schedule.json').read_text().replace('</','<\\/'),'ENGINE':(P/'engine.js').read_text(),'BOARD':(P/'board.js').read_text(),'FITCSS':(P/'sheet-viewer.css').read_text(),'FITJS':(P/'sheet-viewer.js').read_text(),'NIGHT':(P/'night-timeline.js').read_text()}.items():b=b.replace('__'+k+'__',v)
(P/'board.html').write_text(b);(P/'dist/board.html').write_text(b)
(P/'schedule.html').write_text(b);(P/'dist/schedule.html').write_text(b)

u=(P/'hub.template.html').read_text().replace('__HUBCSS__',(P/'hub.css').read_text()).replace('__HUBJS__',(P/'hub.js').read_text())
(P/'index.html').write_text(u);(P/'dist/index.html').write_text(u)

for name in ["overtime-request.html", "notice.html", "library.html", "library.js", "library.css", "notice.js", "room-config.js", "community.css", "menu-cards.js", "menu-cards.css"]:
    shutil.copy2(P/name,P/"dist"/name)
