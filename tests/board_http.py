import urllib.request,urllib.error,urllib.parse,json as _json,uuid
class Response:
 def __init__(self,r):self.status_code=r.code;self.content=r.read();self.text=self.content.decode(errors='replace');self.ok=self.status_code<400
 def json(self):return _json.loads(self.text)
class Session:
 def __init__(self):self.headers={}
 def request(self,method,url,params=None,data=None,files=None,json=None,headers=None,timeout=45):
  hd={**self.headers,**(headers or {})};body=None
  if params:url+='?'+urllib.parse.urlencode(params)
  if json is not None:body=_json.dumps(json).encode();hd['Content-Type']='application/json'
  elif files is not None:
   boundary='board'+uuid.uuid4().hex;parts=[]
   for k,v in (data or {}).items():parts.append(('--'+boundary+'\r\nContent-Disposition: form-data; name="'+k+'"\r\n\r\n'+str(v)+'\r\n').encode())
   for k,f in files.items():parts.append(('--'+boundary+'\r\nContent-Disposition: form-data; name="'+k+'"; filename="'+f[0]+'"\r\nContent-Type: '+(f[2] if len(f)>2 else 'application/octet-stream')+'\r\n\r\n').encode()+f[1]+b'\r\n')
   parts.append(('--'+boundary+'--\r\n').encode());body=b''.join(parts);hd['Content-Type']='multipart/form-data; boundary='+boundary
  elif data is not None:body=urllib.parse.urlencode(data).encode()
  try:return Response(urllib.request.urlopen(urllib.request.Request(url,data=body,headers=hd,method=method),timeout=timeout))
  except urllib.error.HTTPError as e:return Response(e)
 def get(self,url,**kwargs):return self.request('GET',url,**kwargs)
 def post(self,url,**kwargs):return self.request('POST',url,**kwargs)
def get(url,**kwargs):return Session().get(url,**kwargs)
