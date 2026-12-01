import board_http as requests
import json,pathlib
BASE='https://bcyuxsulmjmosohsjacv.supabase.co/functions/v1/public-board'
state=json.loads(pathlib.Path('/tmp/board-live-state.json').read_text());s=requests.Session();s.headers.update({'x-board-token':state['token'],'x-admin-token':state['admin']})
def act(action,expected=200,**data):
 r=s.post(BASE,json={'action':action,**data},timeout=45);assert r.status_code==expected,(action,r.status_code,r.text);print('OK',action,flush=True);return r.json()
assert s.get(BASE,params={'action':'admin_status'},timeout=45).json()['admin']
a=state['posts'][0]
act('post_restore',id=a)
act('pin',id=a,value=True)
act('lock',id=a,value=True)
guest=requests.Session();guest.headers['x-board-token']=state['token']
r=guest.post(BASE,json={'action':'comment_create','post_id':a,'body':'잠금 우회 시도'},timeout=45);assert r.status_code==403
act('comment_create',201,post_id=a,body='관리자 댓글 검증')
act('move',id=a,room='questions')
p=s.get(BASE,params={'id':a},timeout=45).json()['post'];assert p['room']=='questions' and p['locked'] and p['pinned']
p['title']='[검증용] 운영자 수정 확인';r=s.post(BASE,data={'action':'update','id':a,'version':p['updated_at'],'title':p['title'],'body':'운영자 수정 검증','retain':'[]'},files={'files':('',b'')},timeout=45);assert r.ok,r.text
r=s.post(BASE,data={'room':'notices','title':'[검증용] 업무공지 등록','body':'운영자 전용 공지 기능 검증입니다.','author':'운영자 검증'},files={'files':('',b'')},timeout=45);assert r.status_code==201,r.text
notice=r.json()['id'];state['posts'].append(notice);pathlib.Path('/tmp/board-live-state.json').write_text(json.dumps(state))
r=guest.post(BASE,data={'room':'notices','title':'일반 공지 시도'},files={'files':('',b'')},timeout=45);assert r.status_code==403
reports=s.get(BASE,params={'action':'reports'},timeout=45).json()['reports']
for report in reports:
 if report['reason']=='교육용 신고 검증':act('admin_report_done',id=report['id'])
act('post_delete',id=a)
trash=s.get(BASE,params={'action':'trash'},timeout=45).json()['posts'];assert a in [p['id'] for p in trash]
act('post_restore',id=a)
for id in state['posts']+['167b4cfc-a851-4bf1-be7e-cedc460546d6']:
 try:act('post_delete',id=id)
 except AssertionError as err:
  if '글을 찾을 수 없습니다' not in str(err):raise
act('admin_logout')
assert not s.get(BASE,params={'action':'admin_status'},timeout=45).json()['admin']
print('ADMIN_LIVE_TESTS_PASSED; TEST_SESSION_REVOKED',flush=True)
