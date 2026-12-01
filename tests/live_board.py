import board_http as requests
import secrets,json,pathlib
BASE='https://bcyuxsulmjmosohsjacv.supabase.co/functions/v1/public-board'
state_path=pathlib.Path('/tmp/board-live-state.json')
state=json.loads(state_path.read_text()) if state_path.exists() else {'token':secrets.token_hex(32),'admin':secrets.token_hex(32),'posts':[]}
state_path.write_text(json.dumps(state));token=state['token'];admin=state['admin']
s=requests.Session();s.headers.update({'x-board-token':token,'Origin':'https://lee-hong1.github.io'})
def call(data,expected=200):
 r=s.post(BASE,json=data,timeout=45);assert r.status_code==expected,(r.status_code,r.text);return r.json()
def create(room='general',files=None):
 data={'room':room,'title':'[검증용] 전체 게시판 기능 점검','body':'댓글과 수정 기능을 확인합니다.','author':'기능 검증'}
 r=s.post(BASE,data=data,files=files or {'files':('',b'')},timeout=45);assert r.status_code==201,(r.status_code,r.text);state['posts'].append(r.json()['id']);pathlib.Path('/tmp/board-live-state.json').write_text(json.dumps(state));return r.json()['id']
a=create();p=s.get(BASE,params={'id':a},timeout=45).json()['post'];assert p['can_manage']
stranger=requests.Session();stranger.headers['x-board-token']=secrets.token_hex(32)
r=stranger.post(BASE,json={'action':'post_delete','id':a},timeout=45);assert r.status_code==403
r=s.post(BASE,data={'action':'update','id':a,'version':p['updated_at'],'title':'[검증용] 수정된 제목','body':'수정 확인','author':'기능 검증','retain':'[]'},files={'files':('',b'')},timeout=45);assert r.ok,r.text
r=s.post(BASE,data={'action':'update','id':a,'version':p['updated_at'],'title':'오래된 수정','retain':'[]'},files={'files':('',b'')},timeout=45);assert r.status_code==409,r.text
c=call({'action':'comment_create','post_id':a,'author':'기능 검증','body':'댓글입니다.'},201)['id']
d=call({'action':'comment_create','post_id':a,'parent_id':c,'body':'답글입니다.'},201)['id']
call({'action':'comment_edit','post_id':a,'comment_id':c,'body':'댓글 수정 확인'})
call({'action':'comment_delete','post_id':a,'comment_id':c})
r=s.get(BASE,params={'id':a},timeout=45).json();assert len(r['comments'])==2 and r['comments'][0]['deleted']
r=call({'action':'view','id':a});assert r['views']==1
r=call({'action':'view','id':a});assert r['views']==1
assert call({'action':'like','id':a})['likes']==1
assert call({'action':'like','id':a})['likes']==0
call({'action':'resolve','id':a,'value':True})
call({'action':'report','id':a,'reason':'교육용 신고 검증'})
f=create(files={'files':('check.txt',b'attachment test','text/plain')})
p=s.get(BASE,params={'id':f},timeout=45).json()['post'];url=p['attachments'][0]['url'];assert requests.get(url,timeout=30).content==b'attachment test'
r=s.post(BASE,data={'action':'update','id':f,'version':p['updated_at'],'title':'[검증용] 첨부 제거','body':'첨부 제거 검증','retain':'[]'},files={'files':('',b'')},timeout=45);assert r.ok,r.text
q=s.get(BASE,params={'room':'general','q':'수정된 제목','page':1},timeout=45).json();assert a in [p['id'] for p in q['posts']]
call({'action':'post_delete','id':a});assert s.get(BASE,params={'id':a},timeout=45).status_code==404
print('PUBLIC_TESTS_PASSED',flush=True)
