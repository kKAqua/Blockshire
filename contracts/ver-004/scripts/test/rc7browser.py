"""Local RC7 integration QA. All browser requests are intercepted."""
import json, mimetypes, os, re, subprocess, time
from pathlib import Path
from urllib.parse import urlsplit, unquote
from playwright.sync_api import sync_playwright

BASE = Path(__file__).resolve().parent
STAGE = Path(os.environ['RC7_STAGE']).resolve()
PREFIX = '/Blockshire/ver-004/rc7/'
ORIGIN = 'https://kkaqua.github.io'
URL = ORIGIN + PREFIX + 'usdc-deploy/'
mock = subprocess.Popen(['node','rc7mock.mjs'], cwd=BASE, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, env={**os.environ, 'RC7_PORT':os.getenv('RC7_PORT','19857')})
raw, admin_sends, prompts, errors = [], [], [], []

def rpc(req, wallet=False):
    method = req['method']
    params = req.get('params') or []
    if wallet and (method in ('eth_requestAccounts','eth_sendTransaction','wallet_sendCalls','personal_sign','wallet_requestPermissions','wallet_switchEthereumChain') or method.startswith('eth_sign')):
        print('prompt',method,flush=True)
        prompts.append(method)
    mock.stdin.write(json.dumps({'method':method,'params':params})+'\n')
    mock.stdin.flush()
    out = json.loads(mock.stdout.readline())
    if 'error' in out:
        print('RPC error',method,str(out['error'])[:160],flush=True)
        if wallet: raise RuntimeError(str(out['error'])[:160])
        return {'jsonrpc':'2.0','id':req.get('id'),'error':{'code':-32000,'message':str(out['error'])}}
    result=out['result']
    if method=='eth_sendRawTransaction' and result not in raw: raw.append(result)
    if method=='eth_sendTransaction':
        assert wallet
        admin_sends.append(result)
        if os.getenv('RC7_LOST_RESPONSE')=='1':
            raise RuntimeError('QA simulated missing response to broadcast')
    if wallet: return result
    return {'jsonrpc':'2.0','id':req.get('id'),'result':result}

def read(method,*params):
    return rpc({'method':method,'params':params})['result']

def route(r):
    req=r.request
    o=urlsplit(req.url)
    if o.hostname=='sepolia.base.org':
        hdr={'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'POST,OPTIONS','Access-Control-Allow-Headers':req.headers.get('access-control-request-headers','content-type'),'Access-Control-Allow-Private-Network':'true'}
        if req.method=='OPTIONS':
            r.fulfill(status=204,headers=hdr)
            return
        assert req.method=='POST'
        q=req.post_data_json
        result=[rpc(it) for it in q] if isinstance(q,list) else rpc(q)
        r.fulfill(body=json.dumps(result),content_type='application/json',headers=hdr)
        return
    if o.hostname=='kkaqua.github.io' and o.path.startswith(PREFIX):
        src=(STAGE/unquote(o.path[len(PREFIX):])).resolve()
        if src.is_dir():src=src/'index.html'
        if STAGE in src.parents and src.is_file():
            ct={'.js':'application/javascript','.mjs':'application/javascript'}.get(src.suffix) or mimetypes.guess_type(src)[0] or 'application/octet-stream'
            r.fulfill(body=src.read_bytes(),content_type=ct+';charset=utf-8')
            return
    if o.path=='/favicon.ico': r.fulfill(status=204); return
    errors.append('blocked '+o.hostname+o.path)
    print(errors[-1])
    r.abort()

def run(p):
    p.route('**/*',route)
    p.expose_function('localQA',lambda args:rpc(args,True))
    p.add_init_script("window.ethereum={isMetaMask:true,request:args=>window.localQA(args),on(){},removeListener(){},isConnected(){return true}}")
    p.on('pageerror',lambda e:(errors.append(str(e)[:240]),print('pageerror',str(e)[:240])))
    p.on('console',lambda msg:print('console',msg.text[:175]) if msg.type=='error' else None)
    p.goto(URL,wait_until='domcontentloaded')
    status = lambda: p.locator('#status').text_content(timeout=4000).strip()
    p.wait_for_timeout(400)
    print('init',status()[:200])
    p.click('#connect',timeout=10000)
    p.wait_for_timeout(400)
    for box in p.locator('input[type=checkbox]:visible').all():
        if not box.is_checked():box.check(timeout=5000)
    print('connected',status()[:200])
    p.click('#start',timeout=10000)
    before=None
    old=None
    now=time.monotonic()
    while time.monotonic()-now<210:
        p.wait_for_timeout(120)
        current=status()
        if old!=current:
            print(round(time.monotonic()-now,1),'raw',len(raw),current[:230])
            old=current
        if before is None and len(raw)>=6:
            before=prompts.copy()
            print('refresh after',len(raw),'raw transactions',before)
            p.reload(wait_until='domcontentloaded')
            continue
        if p.locator('#download:enabled').count() and len(raw)>=26: break
        if errors: raise RuntimeError(errors)
        if p.locator('#status.warn').count() and not admin_sends: raise RuntimeError(current[:200])
    else: raise RuntimeError('stalled '+current[:200])
    p.wait_for_timeout(500)
    assert before and before==prompts and prompts.count('eth_sendTransaction')==1 and len(admin_sends)==1, prompts
    assert prompts==['eth_requestAccounts','eth_sendTransaction'],prompts
    assert len(raw)==26,len(raw)
    adminTx=read('eth_getTransactionReceipt',admin_sends[0])
    assert adminTx['status']=='0x1'
    session=adminTx['contractAddress'].lower()
    admin=adminTx['from'].lower()
    payer=None
    for i,txhash in enumerate(raw):
        tx=read('eth_getTransactionByHash',txhash)
        receipt=read('eth_getTransactionReceipt',txhash)
        assert receipt['status']=='0x1',i
        if not i:payer=tx['from'].lower()
        assert tx['from'].lower()==payer and payer!=admin and int(tx['nonce'],16)==i
        assert tx['to'].lower()==(session if i<25 else admin)
        if i<25:assert int(tx['value'],16)==0
        else:assert tx['input']=='0x' and int(tx['value'],16)>0
    print('verified 25 stages, refund wei',int(tx['value'],16),'remaining payer wei',int(read('eth_getBalance',payer,'latest'),16))
    with p.expect_download(timeout=8000) as dl:
        p.click('#download')
    filename=dl.value.suggested_filename
    text=Path(dl.value.path()).read_text()
    report=json.loads(text)
    print('download',filename,'keys',list(report)[:35],'stage hashes',sum(tx in text for tx in raw[:25]))
    assert 'rc7' in filename.lower() and '_r'+session[2:10]+'_' in filename.lower()
    assert not re.search(r'"(?:privateKey|mnemonic|secretKey|refundRaw|raw)"\s*:',text,re.I)
    assert all(tx in text for tx in raw[:25])
    stored=p.evaluate('''() => JSON.parse(localStorage.getItem('blockshire:ver-004-rc7:usdc:completed:v1'))''')
    assert stored and stored['roundId']==report['roundId'] and stored['addresses']['Genesis']==report['addresses']['Genesis']
    assert report['roundId'][-40:].lower()==session[2:] and report['deployer'].lower()==admin
    for role in ('Genesis','Homestead','Treasury','RoundRandomness'):
        contract=report['addresses'][role]
        queried=read('eth_call',{'to':contract,'data':'0x8da5cb5b'},'latest')
        assert queried[-40:].lower()==admin[2:], role
        pending=read('eth_call',{'to':contract,'data':'0xe30c3978'},'latest')
        assert int(pending,16)==0,role
    p.reload(wait_until='domcontentloaded')
    p.wait_for_selector('#download:enabled',timeout=8000)
    p.wait_for_timeout(200)
    assert len(raw)==26 and before==prompts
    print('verified same-browser round, owner and pendingOwner x4, and post-completion refresh')
    assert not errors,errors
    print('PASS',prompts,'admin sends',len(admin_sends),'raw',len(raw))

try:
    with sync_playwright() as d:
        browser=d.chromium.launch(executable_path=os.getenv('RC7_CHROME'),headless=True,args=['--no-sandbox','--disable-gpu'])
        page=browser.new_page(service_workers='block')
        try: run(page)
        finally: browser.close()
finally:
    mock.stdin.close()
    mock.wait(timeout=5)
