# -*- coding: utf-8 -*-
"""씬메이커 v2 라이브 확인 — https://kiyoung762-design.github.io/scene-maker/
   HTTP 200 · sw.js(scenemaker-v2) · 모범택시 자동 생성 · TTS · 원고지 · 오버플로 0 · 에러 0"""
import os, sys, json, urllib.request
os.environ.setdefault('LD_LIBRARY_PATH', '/workspace/.sysroot/root/usr/lib/x86_64-linux-gnu')
from playwright.sync_api import sync_playwright
LIVE = 'https://kiyoung762-design.github.io/scene-maker/'
ok = True

def chk(n, c, d=''):
    global ok
    print(('PASS ' if c else 'FAIL ') + n + ('' if c else ' — ' + str(d)[:240]))
    ok = ok and bool(c)

def http(url):
    try:
        with urllib.request.urlopen(url + ('&' if '?' in url else '?') + 'ts=' + str(os.getpid()), timeout=30) as r:
            return r.status, r.read().decode('utf-8', 'ignore')
    except Exception as e:
        return 0, str(e)

for path in ['', 'index.html', 'sw.js', 'js/data-autogen.js', 'js/manuscript.js', 'js/app.js', 'styles.css']:
    st, body = http(LIVE + path)
    chk(f'HTTP 200 {path or "index"}', st == 200 and len(body) > 200, st)
st, sw = http(LIVE + 'sw.js')
chk('live sw.js cache = scenemaker-v2', "scenemaker-v2" in sw and 'data-autogen.js' in sw and 'manuscript.js' in sw, sw[:120])
st, ix = http(LIVE + 'index.html')
chk('live index has 원고지 tab & autogen script', 'data-view="ms"' in ix and 'js/data-autogen.js' in ix and 'js/manuscript.js' in ix)

with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--no-sandbox'])
    for name, vp, mob in [('desktop', {'width': 1280, 'height': 720}, False), ('mobile', {'width': 390, 'height': 844}, True)]:
        ctx = b.new_context(viewport=vp, device_scale_factor=2 if mob else 1, is_mobile=mob, has_touch=mob, locale='ko-KR')
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append('pageerror:' + str(e)))
        pg.on('console', lambda m: errs.append('console:' + m.text) if m.type == 'error' else None)
        pg.goto(LIVE, wait_until='load', timeout=45000); pg.wait_for_timeout(1800)
        chk(name + ' live title', '씬메이커' in pg.title(), pg.title())
        pg.click('#splashStart'); pg.wait_for_timeout(700)
        eng = pg.evaluate("() => ({themes: SM_APP.autogen.THEMES.length, tabs: [...document.querySelectorAll('#tabs button')].map(b=>b.dataset.view)})")
        chk(name + ' live engine 16 themes & ms tab', eng['themes'] == 16 and 'ms' in eng['tabs'], eng)
        # 새 프로젝트 → 모범택시 자동 생성
        pg.click('#btnNew'); pg.wait_for_timeout(400)
        pg.fill('#npTitle', '모범택시'); pg.fill('#npIdea', '억울한 피해자 대신 밤에 복수하는 기사')
        pg.click('[data-act="np-generate"]'); pg.wait_for_timeout(900)
        p = pg.evaluate("""() => { const s=SM_APP.getState(); const p=s.projects.find(x=>x.id===s.activeId); const dlg=p.scenes.reduce((a,sc)=>a+sc.lines.filter(b=>b.t==='dialogue').length,0);
            return {title:p.title, scenes:p.scenes.length, min:p.scenes.reduce((a,x)=>a+(+x.min||0),0), beats:[...new Set(p.scenes.map(x=>x.beat))].length, chars:p.chars.length,
              fs:p.foreshadows.filter(f=>f.plant&&f.payoff).length, dlg, theme:p.autoGen&&p.autoGen.themeId, log:p.logline, view:s.view}; }""")
        chk(name + ' live 모범택시 auto-gen (24씬·120분·15비트·5인물·복선4·택시)',
            p['title'] == '모범택시' and p['scenes'] == 24 and p['min'] == 120 and p['beats'] == 15 and p['chars'] == 5 and p['fs'] == 4 and p['dlg'] >= 40 and p['theme'] == 'taxi' and '택시' in p['log'] and '복수' in p['log'], p)
        chk(name + ' live board autogen strip', pg.locator('.autogen-strip').count() == 1 and '사적 복수 택시' in pg.locator('.autogen-strip').inner_text())
        # 대본 + TTS
        pg.click('#tabs button[data-view="script"]'); pg.wait_for_timeout(500)
        chk(name + ' live TTS bar', pg.locator('#ttsBar').count() == 1 and pg.locator('[data-act="tts-play"]').inner_text().strip() == '▶ 듣기')
        pg.click('[data-act="tts-play"]'); pg.wait_for_timeout(400)
        t = pg.evaluate("() => SM_APP.ttsState()")
        chk(name + ' live TTS play → playing + highlight', t['playing'] and t['highlight'] and t['len'] >= 3, t)
        pg.click('[data-act="tts-stop"]'); pg.wait_for_timeout(200)
        chk(name + ' live TTS stop', not pg.evaluate("() => SM_APP.ttsState().playing"))
        # 원고지
        pg.click('#tabs button[data-view="ms"]'); pg.wait_for_timeout(900)
        m = pg.evaluate("""() => ({sheets: document.querySelectorAll('.ms-sheet').length, cells: document.querySelector('.ms-sheet') ? document.querySelector('.ms-sheet').querySelectorAll('.ms-cell').length : 0,
            head: document.querySelector('.ms-sheet-no') ? document.querySelector('.ms-sheet-no').innerText : '', stats: document.querySelector('.ms-stats') ? document.querySelector('.ms-stats').innerText.replace(/\\n/g,' ') : ''})""")
        chk(name + ' live 원고지 200칸·헤더·통계', m['sheets'] >= 20 and m['cells'] == 200 and '200자' in m['head'] and '제 1장' in m['head'] and ('%d매' % m['sheets']) in m['stats'], m)
        # 전 탭 오버플로
        ov_ok = True; bad = None
        for v in ['board', 'timeline', 'cards', 'script', 'chars', 'sides', 'ms', 'factory', 'print']:
            pg.click(f'#tabs button[data-view="{v}"]'); pg.wait_for_timeout(280)
            ov = pg.evaluate("() => ({sw: document.documentElement.scrollWidth, iw: window.innerWidth})")
            if ov['sw'] > ov['iw']: ov_ok = False; bad = (v, ov)
        chk(name + ' live 9 tabs overflow 0', ov_ok, bad)
        chk(name + ' live console/page errors 0', len(errs) == 0, errs[:4])
        ctx.close()
    b.close()
print('LIVE v2', 'OK' if ok else 'FAILED')
sys.exit(0 if ok else 1)
