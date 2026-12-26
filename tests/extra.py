import os, threading, functools, http.server, socketserver
os.environ.setdefault('LD_LIBRARY_PATH','/workspace/.sysroot/root/usr/lib/x86_64-linux-gnu')
from playwright.sync_api import sync_playwright
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
PORT=8774
class Qsrv(socketserver.ThreadingTCPServer):
    daemon_threads=True; allow_reuse_address=True
Q=Qsrv(('127.0.0.1',PORT), functools.partial(Quiet, directory='/workspace/scene-maker'))
threading.Thread(target=Q.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--no-sandbox']); ctx=b.new_context(viewport={'width':1280,'height':720}); page=ctx.new_page()
    errs=[]; page.on('pageerror', lambda e: errs.append(str(e))); page.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
    page.goto(f'http://127.0.0.1:{PORT}/', wait_until='load'); page.wait_for_timeout(800); page.click('#splashStart'); page.wait_for_timeout(500)

    # 1) all 6 genre templates create valid 25 scenes / 120 min / 15 beats / 3 chars
    res = page.evaluate("""() => { const out={}; const F=window.SM_DATA.GENRES; for (const k of window.SM_DATA.GENRE_ORDER){ const G=F[k];
        const mins=G.scenes.map(s=>s.min).reduce((a,b)=>a+b,0); const beats={}; G.scenes.forEach(s=>beats[s.beat]=(beats[s.beat]||0)+s.min);
        out[k]={scenes:G.scenes.length, mins, chars:G.chars.length, beatOk:Object.keys(beats).length===15 && window.SM_DATA.BEATS.every(b=>beats[b.k]===b.e-b.s), fs:G.foreshadows.length,
          valid: G.scenes.every(s=>['INT','EXT'].includes(s.ie)&&['DAY','NIGHT','DAWN','DUSK'].includes(s.dn)&&s.title&&s.location&&s.summary&&s.conflict)}; } return out; }""")
    print('templates:', res)
    print('templates OK:', all(v['scenes']==25 and v['mins']==120 and v['chars']==3 and v['beatOk'] and v['valid'] for v in res.values()))

    # 2) factory: total, decode coverage & uniqueness, module counts, build validity over samples
    fr = page.evaluate("""() => { const F=window.SM_FACTORY; const seen=new Set(); let dup=0; const N=F.TOTAL;
        for (let s=0;s<N;s++){ const d=F.decode(s); const k=[d.gi,d.si,d.pi,d.ci,d.ti].join('-'); if(seen.has(k)) dup++; seen.add(k); }
        let bad=0, rows=0; for (let s=0;s<400;s++){ const pj=F.build(s*2503); rows++;
          const min=pj.scenes.reduce((a,x)=>a+x.min,0); const beats={}; pj.scenes.forEach(x=>beats[x.beat]=(beats[x.beat]||0)+x.min);
          const beatOk=window.SM_DATA.BEATS.every(b=>beats[b.k]===b.e-b.s);
          const dlg=pj.scenes.reduce((a,sc)=>a+sc.lines.filter(l=>l.t==='dialogue').length,0);
          const badTpl=/\{[A-Za-z]/.test(JSON.stringify(pj));
          if(!(pj.scenes.length===25 && min===120 && beatOk && pj.chars.length===3 && pj.foreshadows.length===2 && dlg>10 && !badTpl && pj.title && pj.logline && pj.synopsis && pj.logline.length>20)) bad++; }
        return {total:F.TOTAL, g:F.GENRES.length, s:F.SETTINGS.length, p:F.PROTS.length, c:F.CONFLICTS.length, t:F.TWISTS.length, tested:N, unique:seen.size, dup, bad, rows}; }""")
    print('factory:', fr)
    print('factory OK:', fr['total']==760320 and fr['dup']==0 and fr['unique']==fr['tested'] and fr['bad']==0)

    # 3) full coverage: every combo reachable? sample decode across all combo indices via hash range — verify decode(s) covers all 760320 for s in 0..999999
    cov = page.evaluate("""() => { const F=window.SM_FACTORY; const seen=new Set(); for(let s=0;s<F.TOTAL;s++){ const d=F.decode(s); seen.add(d.gi+'-'+d.si+'-'+d.pi+'-'+d.ci+'-'+d.ti); } return seen.size; }""")
    print('distinct combos reachable by seeds 0..TOTAL-1:', cov, '/ 760320')

    # 4) project modal: duplicate, delete (armed 2-click), add sample
    page.click('#btnProjects'); page.wait_for_timeout(300)
    print('projects modal items:', page.locator('.proj-item').count())
    page.click('.proj-item >> nth=0 >> [data-act="dup-project"]'); page.wait_for_timeout(350)
    print('after duplicate:', page.locator('.proj-item').count())
    before = page.locator('.proj-item').count()
    btn = page.locator('.proj-item >> nth=0 >> [data-act="del-project"]')
    btn.click(); page.wait_for_timeout(200)
    print('first delete click armed:', page.locator('.proj-item').count() == before, btn.get_attribute('class'))
    btn.click(); page.wait_for_timeout(300)
    print('second delete click removes:', page.locator('.proj-item').count() == before - 1)
    page.click('.modal-head [data-act="close-modal"]'); page.wait_for_timeout(200)

    # 5) scene delete armed, add scene
    page.click('#tabs button[data-view="cards"]'); page.wait_for_timeout(350)
    n0 = page.locator('.scard').count()
    page.click('[data-act="add-scene"]'); page.wait_for_timeout(400)
    n1 = page.locator('.scard').count()
    print('add scene:', n0, '->', n1, 'expected', n0+1)
    last = page.locator('.scard').last
    last.locator('[data-act="del-scene"]').click(); page.wait_for_timeout(200)
    print('delete armed (still present):', page.locator('.scard').count() == n1)
    last.locator('[data-act="del-scene"]').click(); page.wait_for_timeout(300)
    print('delete confirmed:', page.locator('.scard').count() == n1-1)

    # 6) character add/delete, edit fields
    page.click('#tabs button[data-view="chars"]'); page.wait_for_timeout(350)
    c0 = page.locator('.ccard').count()
    page.click('[data-act="add-char"]'); page.wait_for_timeout(350)
    print('add char:', c0, '->', page.locator('.ccard').count())
    sname = page.locator('.ccard').last.locator('.cname')
    sname.fill('새 배우'); page.wait_for_timeout(150)
    print('char name saved:', page.evaluate("() => { const s=SM_APP.getState(); const p=s.projects.find(x=>x.id===s.activeId); return p.chars[p.chars.length-1].name; }"))
    page.locator('.ccard').last.locator('[data-act="del-char"]').click(); page.wait_for_timeout(200)
    page.locator('.ccard').last.locator('[data-act="del-char"]').click(); page.wait_for_timeout(300)
    print('delete char:', page.locator('.ccard').count() == c0)

    # 7) EN/JA print docs labels + sides after lang switch
    page.click('.lang-btn[data-lang="en"]'); page.wait_for_timeout(300)
    page.click('#tabs button[data-view="print"]'); page.wait_for_timeout(400)
    t_en = page.locator('#printPreview').inner_text()
    print('EN print has SYNOPSIS/SCREENPLAY/CHARACTERS:', all(x in t_en for x in ['SYNOPSIS','CHARACTERS','SCENE LIST','SCREENPLAY']))
    page.click('.lang-btn[data-lang="ja"]'); page.wait_for_timeout(300)
    t_ja = page.locator('#printPreview').inner_text()
    print('JA print has あらすじ/シナリオ本文:', ('あらすじ' in t_ja and 'シナリオ本文' in t_ja))
    page.click('.lang-btn[data-lang="ko"]'); page.wait_for_timeout(300)
    print('errors:', errs[:5])
    b.close()
Q.shutdown()
