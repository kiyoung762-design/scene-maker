# -*- coding: utf-8 -*-
"""씬메이커 검증: 데스크톱 1280x720 + 모바일 390x844 — 에러 0, 오버플로 0, 핵심 기능 전수 확인."""
import os, sys, json, threading, functools, http.server, socketserver, tempfile, shutil
os.environ.setdefault('LD_LIBRARY_PATH', '/workspace/.sysroot/root/usr/lib/x86_64-linux-gnu')
from playwright.sync_api import sync_playwright
from pypdf import PdfReader

ROOT = '/workspace/scene-maker'
DL = '/workspace/downloads'
TMP = '/workspace/.tmp/sm_verify'
os.makedirs(TMP, exist_ok=True)
os.makedirs(DL, exist_ok=True)
PORT = 8770
BASE = f'http://127.0.0.1:{PORT}/'

handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
handler = functools.partial(Quiet, directory=ROOT)
class Q(socketserver.ThreadingMixIn, http.server.HTTPServer): daemon_threads = True
Q.allow_reuse_address = True
srv = Q(('127.0.0.1', PORT), handler)
threading.Thread(target=srv.serve_forever, daemon=True).start()

R = {'checks': [], 'errors': [], 'shots': []}

def check(name, cond, detail=''):
    R['checks'].append({'name': name, 'ok': bool(cond), 'detail': str(detail)[:300]})
    print(('  PASS ' if cond else '  FAIL ') + name + (('  — ' + str(detail)[:200]) if (detail and not cond) else ''))
    return bool(cond)

def overflow(page):
    return page.evaluate("() => ({sw: document.documentElement.scrollWidth, iw: window.innerWidth})")

def err_collect(page, bag):
    page.on('console', lambda m: bag.append('console:' + m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: bag.append('pageerror:' + str(e)))

def shot(page, path, full=False):
    page.screenshot(path=path, full_page=full)
    R['shots'].append(path)

VIEWS = ['board', 'timeline', 'cards', 'script', 'chars', 'sides', 'factory', 'print']

with sync_playwright() as pw:
    browser = pw.chromium.launch(args=['--no-sandbox'])

    # ================= DESKTOP =================
    print('== DESKTOP 1280x720 ==')
    ctx = browser.new_context(viewport={'width': 1280, 'height': 720}, locale='ko-KR', accept_downloads=True)
    page = ctx.new_page()
    errs = []
    err_collect(page, errs)
    page.goto(BASE, wait_until='load', timeout=30000)
    page.wait_for_timeout(1500)

    check('splash visible on first load', page.is_visible('#splashStart'))
    check('splash cover image loaded', page.evaluate("() => { const el=document.querySelector('.splash-bg'); const u=getComputedStyle(el).backgroundImage; return u.includes('og-cover.jpg'); }"))
    shot(page, DL + '/scene_maker_splash.png')
    page.click('#splashStart')
    page.wait_for_timeout(800)
    check('splash hidden after start', page.evaluate("() => { const s=document.querySelector('#splash'); return s.style.display==='none' || s.classList.contains('hide'); }"))
    check('default view = board', page.get_attribute('#view', 'data-view') == 'board')

    # --- board (sample) ---
    check('15 beat cards', page.locator('.beat-card').count() == 15, page.locator('.beat-card').count())
    exact = page.locator('.beat-st.ok').count()
    check('all 15 beats on target (120분)', exact == 15, exact)
    rt = page.locator('.rt-big').inner_text()
    check('runtime gauge 120분 / 120분', '120분 / 120분' in rt, rt)
    check('24 scenes on sample', page.locator('.rt-chips .stat').first.locator('b').inner_text() == '24')
    check('foreshadow unpaid warning badge', page.locator('.fs-item.warn').count() == 1 and page.locator('.badge.warn').count() >= 1)
    check('tension svg dots = scenes', page.locator('.tension-svg .tg-dot').count() == 24, page.locator('.tension-svg .tg-dot').count())
    check('foreshadow rows = 6', page.locator('.fs-item').count() == 6)
    # board screenshot: runtime + 15 beat board
    page.evaluate("() => window.scrollTo(0, 470)")
    page.wait_for_timeout(350)
    shot(page, DL + '/scene_maker_board_d.png')
    page.evaluate("() => window.scrollTo(0, 0)")

    # --- overflow check on all views (desktop) ---
    for v in VIEWS:
        page.click(f'#tabs button[data-view="{v}"]')
        page.wait_for_timeout(300)
        ov = overflow(page)
        check(f'desktop overflow 0 [{v}]', ov['sw'] <= ov['iw'], ov)
    # back to board
    page.click('#tabs button[data-view="board"]'); page.wait_for_timeout(250)

    # --- foreshadow link (f6 unpaid -> link payoff sc23) ---
    page.select_option('select[data-fs="f6"][data-f="payoff"]', value='sc23')
    page.wait_for_timeout(300)
    check('foreshadow link removes unpaid warning', page.locator('.fs-item.warn').count() == 0 and page.locator('.fs-item.ok').count() == 6)
    page.select_option('select[data-fs="f6"][data-f="payoff"]', value='')
    page.wait_for_timeout(250)
    check('foreshadow unlink restores warning', page.locator('.fs-item.warn').count() == 1)

    # --- new project (genre template) ---
    n_before = page.evaluate("() => SM_APP.getState().projects.length")
    page.click('#btnNew'); page.wait_for_timeout(300)
    check('genre modal shows 6 templates', page.locator('.genre-card').count() == 6, page.locator('.genre-card').count())
    page.click('.genre-card[data-genre="romance"]')
    page.wait_for_timeout(500)
    st = page.evaluate("() => { const s=SM_APP.getState(); const p=s.projects.find(x=>x.id===s.activeId); return {n:s.projects.length, title:p.title, scenes:p.scenes.length, min:p.scenes.reduce((a,x)=>a+(+x.min||0),0), chars:p.chars.length, beats:[...new Set(p.scenes.map(x=>x.beat))].length, fs:p.foreshadows.length, view:s.view}; }")
    check('new project created & active', st['n'] == n_before + 1 and st['view'] == 'board', st)
    check('template = 25 scenes, 120 min, 3 chars, 15 beats', st['scenes'] == 25 and st['min'] == 120 and st['chars'] == 3 and st['beats'] == 15 and st['fs'] == 2, st)
    check('template beats all on target', page.locator('.beat-st.ok').count() == 15, page.locator('.beat-st.ok').count())
    check('template title in header', '로맨스' in st['title'], st['title'])

    # --- scene card edit + reorder (cards view) ---
    page.click('#tabs button[data-view="cards"]'); page.wait_for_timeout(400)
    check('cards rendered = 25', page.locator('.scard').count() == 25, page.locator('.scard').count())
    first_id = page.evaluate("() => SM_APP.getState().projects.find(x=>x.id===SM_APP.getState().activeId).scenes[0].id")
    second_id = page.evaluate("() => SM_APP.getState().projects.find(x=>x.id===SM_APP.getState().activeId).scenes[1].id")
    page.fill(f'.scard[data-sid="{first_id}"] .scard-title', '프롤로그 — 첫 장면')
    page.wait_for_timeout(150)
    check('scene title edit saved', page.evaluate(f"() => SM_APP.getState().projects.find(x=>x.id===SM_APP.getState().activeId).scenes[0].title") == '프롤로그 — 첫 장면')
    page.click(f'.scard[data-sid="{first_id}"] [data-act="move-down"]'); page.wait_for_timeout(350)
    order = page.evaluate("() => SM_APP.getState().projects.find(x=>x.id===SM_APP.getState().activeId).scenes.slice(0,2).map(s=>s.id)")
    check('reorder down via button', order[0] == second_id and order[1] == first_id, order)
    check('S# renumbered automatically', page.locator('.scard').nth(0).locator('.sno').inner_text() == 'S#1' and page.locator('.scard').nth(1).locator('.sno').inner_text() == 'S#2')
    page.click(f'.scard[data-sid="{first_id}"] [data-act="move-up"]'); page.wait_for_timeout(350)
    order = page.evaluate("() => SM_APP.getState().projects.find(x=>x.id===SM_APP.getState().activeId).scenes.slice(0,2).map(s=>s.id)")
    check('reorder up via button', order[0] == first_id, order)
    # minutes change updates total
    page.select_option(f'.scard[data-sid="{first_id}"] select[data-f="min"]', '5'); page.wait_for_timeout(350)
    check('minutes change updates runtime total', page.evaluate("() => SM_APP.getState().projects.find(x=>x.id===SM_APP.getState().activeId).scenes.reduce((a,x)=>a+(+x.min||0),0)") == 123)
    page.select_option(f'.scard[data-sid="{first_id}"] select[data-f="min"]', '2'); page.wait_for_timeout(350)
    # tag toggle + cast toggle
    page.click(f'.scard[data-sid="{first_id}"] [data-act="toggle-tag"][data-tag="twist"]'); page.wait_for_timeout(300)
    check('tag toggle works', 'twist' in page.evaluate(f"() => SM_APP.getState().projects.find(x=>x.id===SM_APP.getState().activeId).scenes[0].tags"))
    page.click(f'.scard[data-sid="{first_id}"] [data-act="toggle-tag"][data-tag="twist"]'); page.wait_for_timeout(250)
    # drag reorder (desktop handle → dragstart/drop via JS events)
    drag_ok = page.evaluate(f"""() => {{
        const a=document.querySelector('.scard[data-sid="{first_id}"]'), b=document.querySelector('.scard[data-sid="{second_id}"]');
        const dt=new DataTransfer();
        a.dispatchEvent(new DragEvent('dragstart', {{bubbles:true, dataTransfer:dt}}));
        const rc=b.getBoundingClientRect();
        b.dispatchEvent(new DragEvent('dragover', {{bubbles:true, dataTransfer:dt, clientY:rc.bottom-5}}));
        b.dispatchEvent(new DragEvent('drop', {{bubbles:true, dataTransfer:dt, clientY:rc.bottom-5}}));
        a.dispatchEvent(new DragEvent('dragend', {{bubbles:true, dataTransfer:dt}}));
        return true; }}""")
    page.wait_for_timeout(350)
    order = page.evaluate("() => SM_APP.getState().projects.find(x=>x.id===SM_APP.getState().activeId).scenes.slice(0,2).map(s=>s.id)")
    check('drag & drop reorder works', drag_ok and order[0] == second_id, order)

    # --- script editor ---
    page.click('#tabs button[data-view="script"]'); page.wait_for_timeout(400)
    nblk = page.locator('.blk-ta').count()
    check('script scene has starter block', nblk >= 1, nblk)
    ta = page.locator('.blk-ta').first
    ta.click()
    page.keyboard.press('End')
    page.keyboard.type(' 추가 지문.', delay=8)
    page.wait_for_timeout(200)
    def act_lines(pg):
        return pg.evaluate("() => { const s=SM_APP.getState(); const p=s.projects.find(x=>x.id===s.activeId); const sc=p.scenes.find(x=>x.id===s.activeSceneId) || p.scenes[0]; return sc.lines; }")
    check('typing updates block text', '추가 지문.' in act_lines(page)[0]['x'])
    page.keyboard.press('Enter'); page.wait_for_timeout(350)
    check('Enter inserts new block', page.locator('.blk-ta').count() == nblk + 1, page.locator('.blk-ta').count())
    page.keyboard.press('Tab'); page.wait_for_timeout(350)
    check('Tab cycles block type -> character', page.locator('.blk.b-character').count() >= 1)
    page.keyboard.type('테스트 배우', delay=8); page.wait_for_timeout(150)
    page.keyboard.press('Enter'); page.wait_for_timeout(350)
    L = act_lines(page)
    check('Enter after character inserts dialogue', len(L) >= 3 and L[-1]['t'] == 'dialogue' and L[-2]['t'] == 'character', L)
    page.keyboard.type('안녕, 이건 테스트 대사야.', delay=5); page.wait_for_timeout(200)
    page.keyboard.press('Enter'); page.wait_for_timeout(350)
    L = act_lines(page)
    check('Enter after dialogue inserts character block', L[-1]['t'] == 'character', L)
    # Ctrl+2 makes action
    page.keyboard.press('Control+2'); page.wait_for_timeout(350)
    L = act_lines(page)
    check('Ctrl+2 sets block type action', L[-1]['t'] == 'action', L)
    # format button: add empty block then click 대사 button
    page.keyboard.press('Backspace'); page.wait_for_timeout(350)
    # Backspace on empty block deletes it
    L = act_lines(page)
    check('Backspace on empty block deletes it', len(L) == 3, L)
    page.click('.fmt-btn[data-fmt="dialogue"]'); page.wait_for_timeout(350)
    L = act_lines(page)
    check('format button applies to active block', L[-1]['t'] == 'dialogue', L)
    check('gauge text visible', '120분 / 120분' in page.locator('#gaugeText').inner_text(), page.locator('#gaugeText').inner_text())
    # next scene chip
    page.click('.scene-chip[data-act="pick-scene"] >> nth=1'); page.wait_for_timeout(350)
    check('scene chip switches scene', page.evaluate("() => { const s=SM_APP.getState(); const p=s.projects.find(x=>x.id===s.activeId); return s.activeSceneId === p.scenes[1].id; }"))
    # heading input edits location
    page.fill('#headingLoc', '강의실 302호'); page.wait_for_timeout(200)
    check('heading location edit saved', page.evaluate("() => { const s=SM_APP.getState(); const p=s.projects.find(x=>x.id===s.activeId); return p.scenes.find(x=>x.id===s.activeSceneId).location; }") == '강의실 302호')

    # --- switch back to sample project ---
    sample_id = page.evaluate("() => SM_APP.getState().projects.find(x=>x.sample).id")
    page.select_option('#projectSelect', value=sample_id); page.wait_for_timeout(400)
    check('project switch back to sample', page.evaluate("() => SM_APP.getState().activeId") == sample_id)

    # --- sides ---
    page.click('#tabs button[data-view="sides"]'); page.wait_for_timeout(500)
    check('actor cards = 4', page.locator('.actor').count() == 4, page.locator('.actor').count())
    act0 = page.locator('.actor').first.inner_text()
    check('actor stats badges shown', ('대사' in act0 and '등장 씬' in act0 and '대사 분량' in act0 and '약' in act0), act0.replace('\n', ' '))
    check('sides doc has highlighted lines', page.locator('#sidesDoc .side-line').count() > 10, page.locator('#sidesDoc .side-line').count())
    check('sides doc has cue lines', page.locator('#sidesDoc .side-cue').count() > 0, page.locator('#sidesDoc .side-cue').count())
    check('sides doc has scene headings', page.locator('#sidesDoc .sc-head').count() > 5, page.locator('#sidesDoc .sc-head').count())
    page.click('.actor >> nth=1'); page.wait_for_timeout(400)
    check('actor switch changes sides sheet', '강도현' in page.locator('#sidesDoc .side-title').inner_text(), page.locator('#sidesDoc .side-title').inner_text())
    cue_txt = page.locator('#sidesDoc .side-cue').first.inner_text()
    check('cue contains another speaker name + line', '큐' in cue_txt and '—' in cue_txt, cue_txt[:80])
    # sides txt download
    with page.expect_download(timeout=10000) as dl:
        page.click('[data-act="sides-txt"]')
    d = dl.value
    pth = TMP + '/sides.txt'; d.save_as(pth)
    txt = open(pth, encoding='utf-8').read()
    check('sides .txt downloaded', d.suggested_filename.endswith('.txt') and '배우별 대본 (SIDES)' in txt and '[큐]' in txt, d.suggested_filename)
    with page.expect_download(timeout=10000) as dl:
        page.click('[data-act="sides-txt-all"]')
    d = dl.value; pth = TMP + '/sides_all.txt'; d.save_as(pth)
    txtall = open(pth, encoding='utf-8').read()
    check('all sides .txt has 4 actors', txtall.count('배우별 대본 (SIDES)') == 4, txtall.count('배우별 대본 (SIDES)'))

    # --- print (script + sides) using print media & pdf ---
    page.emulate_media(media='print')
    page.evaluate("() => { SM_APP.doPrint('script'); }")
    page.wait_for_timeout(500)
    root_vis = page.evaluate("() => { const r=document.querySelector('#printRoot'); const cs=getComputedStyle(r); return {disp:cs.display, kids:r.children.length, txt:r.innerText.length, first: r.querySelector('.pt-cover-title')?r.querySelector('.pt-cover-title').innerText:''}; }")
    check('print root populated (script)', root_vis['disp'] != 'none' and root_vis['kids'] > 0 and root_vis['first'] == '마지막 상영', root_vis)
    page.screenshot(path=TMP + '/print_script_p1.png')
    page.pdf(path=TMP + '/script.pdf', format='A4', print_background=True)
    page.evaluate("() => { SM_APP.doPrint('sides'); }")
    page.wait_for_timeout(400)
    page.screenshot(path=TMP + '/print_sides_p1.png')
    page.pdf(path=TMP + '/sides.pdf', format='A4', print_background=True)
    page.evaluate("() => { SM_APP.doPrint('sides-all'); }")
    page.wait_for_timeout(400)
    page.pdf(path=TMP + '/sides_all.pdf', format='A4', print_background=True)
    page.emulate_media(media='screen')
    page.evaluate("() => { document.querySelector('#printRoot').innerHTML=''; }")

    def pages_of(p):
        r = PdfReader(p); box = r.pages[0].mediabox
        return len(r.pages), round(float(box.width) / 72 * 25.4), round(float(box.height) / 72 * 25.4)
    n1, w1, h1 = pages_of(TMP + '/script.pdf')
    check('script PDF is A4 & multi-page', abs(w1 - 210) <= 2 and abs(h1 - 297) <= 2 and n1 >= 8, (n1, w1, h1))
    n2, _, _ = pages_of(TMP + '/sides.pdf')
    check('sides PDF generated', n2 >= 3, n2)
    n3, _, _ = pages_of(TMP + '/sides_all.pdf')
    check('all-sides PDF generated with page breaks', n3 > n2, (n3, n2))

    # --- print view ---
    page.click('#tabs button[data-view="print"]'); page.wait_for_timeout(500)
    check('print preview contains cover + body', page.locator('#printPreview .pt-cover').count() == 1 and page.locator('#printPreview .sc-block').count() == 24, page.locator('#printPreview .sc-block').count())
    page.uncheck('input[data-opt="body"]'); page.wait_for_timeout(400)
    check('unchecking body hides script body in preview', page.locator('#printPreview .sc-block').count() == 0)
    page.check('input[data-opt="body"]'); page.wait_for_timeout(400)
    # exports
    with page.expect_download(timeout=10000) as dl:
        page.click('[data-act="exp-txt"]')
    d = dl.value; pth = TMP + '/script.txt'; d.save_as(pth)
    txt = open(pth, encoding='utf-8').read()
    check('.txt export content', d.suggested_filename.endswith('.txt') and txt.startswith('마지막 상영') and 'S#24.' in txt and '한서윤' in txt, d.suggested_filename)
    with page.expect_download(timeout=10000) as dl:
        page.click('[data-act="exp-fountain"]')
    d = dl.value; pth = TMP + '/script.fountain'; d.save_as(pth)
    ftn = open(pth, encoding='utf-8').read()
    check('.fountain export content', d.suggested_filename.endswith('.fountain') and 'INT. 은하극장 영사기실 - NIGHT' in ftn and ftn.startswith('Title: 마지막 상영'), d.suggested_filename)
    with page.expect_download(timeout=10000) as dl:
        page.click('[data-act="exp-json"]')
    d = dl.value; pth = TMP + '/backup.json'; d.save_as(pth)
    jb = json.load(open(pth, encoding='utf-8'))
    check('.json backup valid', jb.get('app') == 'scene-maker' and len(jb.get('projects', [])) >= 2, len(jb.get('projects', [])))
    # import the backup into a fresh state? just simulate by importing file -> same ids replaced, count same
    n_before_imp = page.evaluate("() => SM_APP.getState().projects.length")
    page.set_input_files('#importFile', pth); page.wait_for_timeout(600)
    n_after_imp = page.evaluate("() => SM_APP.getState().projects.length")
    check('json import merges without duplicating', n_after_imp == n_before_imp, (n_before_imp, n_after_imp))

    # --- factory ---
    page.click('#tabs button[data-view="factory"]'); page.wait_for_timeout(500)
    tot_txt = page.locator('.factory-total b').inner_text()
    check('factory honest total 760,320', '760,320' in tot_txt, tot_txt)
    seed1 = page.input_value('#seedInput'); title1 = page.locator('.fc-title').inner_text()
    page.click('[data-act="factory-draw"]'); page.wait_for_timeout(500)
    seed2 = page.input_value('#seedInput'); title2 = page.locator('.fc-title').inner_text()
    check('random draw changes seed', seed2 != seed1, (seed1, seed2))
    check('draw yields 25 scenes / 120 min preview', page.locator('.fc-chip').count() == 5 and '120분 / 120분' in page.locator('.fc-stats').inner_text())
    page.fill('#seedInput', '004821'); page.click('[data-act="factory-load"]'); page.wait_for_timeout(500)
    check('load by seed works', page.input_value('#seedInput') == '004821' and page.locator('.seed-badge').inner_text() == '#004821', page.locator('.seed-badge').inner_text())
    t_a = page.locator('.fc-title').inner_text()
    page.fill('#seedInput', '123456'); page.click('[data-act="factory-load"]'); page.wait_for_timeout(400)
    t_b = page.locator('.fc-title').inner_text()
    page.fill('#seedInput', '004821'); page.click('[data-act="factory-load"]'); page.wait_for_timeout(400)
    check('same seed reproduces same scenario', page.locator('.fc-title').inner_text() == t_a and t_a != t_b, (t_a, t_b))
    page.click('[data-act="factory-import"]'); page.wait_for_timeout(600)
    fp = page.evaluate("() => { const s=SM_APP.getState(); const p=s.projects.find(x=>x.id===s.activeId); const dlg=p.scenes.reduce((a,sc)=>a+sc.lines.filter(b=>b.t==='dialogue').length,0); return {view:s.view, seed:p.factorySeed, n:p.scenes.length, min:p.scenes.reduce((a,x)=>a+(+x.min||0),0), chars:p.chars.length, fs:p.foreshadows.length, dlg:dlg, title:p.title}; }")
    check('factory import -> project 25 scenes 120 min with dialogue', fp['view'] == 'board' and fp['seed'] == '004821' and fp['n'] == 25 and fp['min'] == 120 and fp['chars'] == 3 and fp['fs'] == 2 and fp['dlg'] > 10, fp)
    check('factory beats on target', page.locator('.beat-st.ok').count() == 15, page.locator('.beat-st.ok').count())
    # sides work on factory project
    page.click('#tabs button[data-view="sides"]'); page.wait_for_timeout(500)
    check('factory project sides has lines & cues', page.locator('#sidesDoc .side-line').count() > 3 and page.locator('#sidesDoc .side-cue').count() > 0, (page.locator('#sidesDoc .side-line').count(), page.locator('#sidesDoc .side-cue').count()))

    # --- lang & theme ---
    page.click('.lang-btn[data-lang="en"]'); page.wait_for_timeout(400)
    check('EN language switch', page.locator('#tabs button[data-view="board"]').inner_text() == 'Board' and page.locator('#tabs button[data-view="sides"]').inner_text() == 'Actor Sides')
    page.click('.lang-btn[data-lang="ja"]'); page.wait_for_timeout(400)
    check('JA language switch', page.locator('#tabs button[data-view="board"]').inner_text() == 'ボード')
    page.click('.lang-btn[data-lang="ko"]'); page.wait_for_timeout(300)
    page.click('#btnTheme'); page.wait_for_timeout(400)
    check('theme toggles to light', page.get_attribute('html', 'data-theme') == 'light')
    page.screenshot(path=TMP + '/light_sides.png')
    page.click('#tabs button[data-view="board"]'); page.wait_for_timeout(400)
    page.screenshot(path=TMP + '/light_board.png')
    page.click('#btnTheme'); page.wait_for_timeout(300)
    check('theme back to dark', page.get_attribute('html', 'data-theme') == 'dark')

    # --- no pickle strings ---
    html_all = page.evaluate("() => document.documentElement.outerHTML")
    low = html_all.lower()
    check('no Pickle mention in DOM', ('pickle' not in low) and ('피클' not in html_all))
    check('© DAONSOFT present', 'DAONSOFT' in html_all)

    # --- persistence after reload ---
    before = page.evaluate("() => ({n: SM_APP.getState().projects.length, id: SM_APP.getState().activeId, v: SM_APP.getState().view})")
    page.reload(wait_until='load'); page.wait_for_timeout(900)
    after = page.evaluate("() => ({n: SM_APP.getState().projects.length, id: SM_APP.getState().activeId, v: SM_APP.getState().view})")
    check('localStorage persistence across reload', before == after, (before, after))
    check('splash not shown again in same session', page.evaluate("() => document.querySelector('#splash').style.display === 'none'"))

    R['errors'] += errs
    check('desktop console/page errors = 0', len(errs) == 0, errs[:5])
    ctx.close()

    # ================= MOBILE =================
    print('== MOBILE 390x844 ==')
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='ko-KR', accept_downloads=True)
    page = ctx.new_page(); errs = []
    err_collect(page, errs)
    page.goto(BASE, wait_until='load', timeout=30000); page.wait_for_timeout(1200)
    page.click('#splashStart'); page.wait_for_timeout(700)
    for v in VIEWS:
        page.click(f'#tabs button[data-view="{v}"]'); page.wait_for_timeout(350)
        ov = overflow(page)
        check(f'mobile overflow 0 [{v}]', ov['sw'] <= ov['iw'], ov)
    # screenshots required (mobile)
    page.click('#tabs button[data-view="timeline"]'); page.wait_for_timeout(400)
    shot(page, DL + '/scene_maker_timeline_m.png')
    page.click('#tabs button[data-view="script"]'); page.wait_for_timeout(500)
    shot(page, DL + '/scene_maker_script_m.png')
    page.screenshot(path=TMP + '/m_script_full.png', full_page=True)
    # mobile board + factory + sides
    page.click('#tabs button[data-view="sides"]'); page.wait_for_timeout(400)
    page.screenshot(path=TMP + '/m_sides.png')
    page.click('#tabs button[data-view="factory"]'); page.wait_for_timeout(400)
    page.screenshot(path=TMP + '/m_factory.png')
    page.click('#tabs button[data-view="cards"]'); page.wait_for_timeout(400)
    page.screenshot(path=TMP + '/m_cards.png')
    page.click('#tabs button[data-view="board"]'); page.wait_for_timeout(400)
    page.screenshot(path=TMP + '/m_board.png')
    # mobile modal (new project)
    page.click('#btnNew'); page.wait_for_timeout(350)
    page.screenshot(path=TMP + '/m_genre_modal.png')
    check('mobile genre modal visible', page.locator('.genre-card').count() == 6)
    page.click('.modal-head [data-act="close-modal"]'); page.wait_for_timeout(250)
    # mobile print view + print media
    page.click('#tabs button[data-view="print"]'); page.wait_for_timeout(400)
    page.screenshot(path=TMP + '/m_print.png')
    R['errors'] += errs
    check('mobile console/page errors = 0', len(errs) == 0, errs[:5])
    ctx.close()

    # ================= SHARE LINK (?seed=) =================
    print('== SHARE LINK ==')
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='ko-KR')
    page = ctx.new_page(); errs = []
    err_collect(page, errs)
    page.goto(BASE + '?seed=004821', wait_until='load', timeout=30000); page.wait_for_timeout(1000)
    check('?seed= opens factory with that seed', page.get_attribute('#view', 'data-view') == 'factory' and page.input_value('#seedInput') == '004821' and page.locator('.seed-badge').inner_text() == '#004821')
    check('share link splash skipped', page.evaluate("() => document.querySelector('#splash').style.display === 'none'"))
    R['errors'] += errs
    ctx.close()

    browser.close()

srv.shutdown()

ok = sum(1 for c in R['checks'] if c['ok']); bad = [c for c in R['checks'] if not c['ok']]
print(f"\nTOTAL {ok}/{len(R['checks'])} passed; errors={len(R['errors'])}")
for c in bad: print('FAILED:', c['name'], '—', c['detail'])
json.dump(R, open('/workspace/.tmp/sm_verify/report.json', 'w'), ensure_ascii=False, indent=1)
sys.exit(0 if not bad and not R['errors'] else 1)
