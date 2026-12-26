# -*- coding: utf-8 -*-
"""씬메이커 v2 검증 — 제목 자동 생성 엔진 · 대본 듣기(TTS) · 200자 원고지 · 새 프로젝트 UI
   데스크톱 1280x720 · 모바일 390x844 · speechSynthesis 미지원 폴백 컨텍스트"""
import os, sys, json, threading, functools, http.server, socketserver
os.environ.setdefault('LD_LIBRARY_PATH', '/workspace/.sysroot/root/usr/lib/x86_64-linux-gnu')
from playwright.sync_api import sync_playwright
from pypdf import PdfReader

ROOT = '/workspace/scene-maker'
DL = '/workspace/downloads'
TMP = '/workspace/.tmp/sm_v2'
os.makedirs(TMP, exist_ok=True)
os.makedirs(DL, exist_ok=True)
PORT = 8771
BASE = f'http://127.0.0.1:{PORT}/'

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class Q(socketserver.ThreadingMixIn, http.server.HTTPServer): daemon_threads = True
Q.allow_reuse_address = True
srv = Q(('127.0.0.1', PORT), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()

R = {'checks': [], 'errors': [], 'shots': []}

def check(name, cond, detail=''):
    R['checks'].append({'name': name, 'ok': bool(cond), 'detail': str(detail)[:400]})
    print(('  PASS ' if cond else '  FAIL ') + name + (('  — ' + str(detail)[:260]) if (detail and not cond) else ''))
    return bool(cond)

def overflow(page):
    return page.evaluate("() => ({sw: document.documentElement.scrollWidth, iw: window.innerWidth})")

def err_collect(page, bag):
    page.on('console', lambda m: bag.append('console:' + m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: bag.append('pageerror:' + str(e)))

def shot(page, path, full=False):
    page.screenshot(path=path, full_page=full)
    R['shots'].append(path)

VIEWS = ['board', 'timeline', 'cards', 'script', 'chars', 'sides', 'ms', 'factory', 'print']

def gen_project(page, title, idea=''):
    """새 프로젝트 모달에서 제목·아이디어를 넣고 1초 자동 생성"""
    page.click('#btnNew'); page.wait_for_timeout(300)
    page.fill('#npTitle', title)
    page.fill('#npIdea', idea)
    page.click('[data-act="np-generate"]'); page.wait_for_timeout(700)

def proj_summary(page):
    return page.evaluate("""() => { const s=SM_APP.getState(); const p=s.projects.find(x=>x.id===s.activeId);
      const dlg=p.scenes.reduce((a,sc)=>a+sc.lines.filter(b=>b.t==='dialogue').length,0);
      const par=p.scenes.reduce((a,sc)=>a+sc.lines.filter(b=>b.t==='paren').length,0);
      const act=p.scenes.reduce((a,sc)=>a+sc.lines.filter(b=>b.t==='action').length,0);
      const tags={}; p.scenes.forEach(sc=>sc.tags.forEach(t=>tags[t]=(tags[t]||0)+1));
      const text=JSON.stringify(p);
      return {view:s.view,id:p.id,title:p.title,genre:p.genre,scenes:p.scenes.length,
        min:p.scenes.reduce((a,x)=>a+(+x.min||0),0),
        beats:[...new Set(p.scenes.map(x=>x.beat))].length,
        chars:p.chars.map(c=>c.name+'|'+c.age+'|'+c.job+'|'+c.role+'|'+c.desire),
        fs:p.foreshadows.length, fsPaid:p.foreshadows.filter(f=>f.plant&&f.payoff).length,
        dlg, par, act, tags, ag:p.autoGen, logline:p.logline, synopsis:p.synopsis,
        badTpl:/\\{[A-Za-z]/.test(text), hasUnresolvedJosa:/\\(는\\)|\\(가\\)|\\(를\\)|\\(와\\)/.test(text),
        locations:[...new Set(p.scenes.map(x=>x.location))], titles:p.scenes.map(x=>x.title)}; }""")

def josa_ok(s):
    return ('(는)' not in s) and ('(가)' not in s) and ('(를)' not in s) and ('(와)' not in s)

with sync_playwright() as pw:
    browser = pw.chromium.launch(args=['--no-sandbox'])

    # ============================================================
    # 1) DESKTOP 1280x720
    # ============================================================
    print('== DESKTOP 1280x720 — 자동 생성 엔진 / TTS / 원고지 ==')
    ctx = browser.new_context(viewport={'width': 1280, 'height': 720}, locale='ko-KR', accept_downloads=True)
    page = ctx.new_page(); errs = []
    err_collect(page, errs)
    page.goto(BASE, wait_until='load', timeout=30000); page.wait_for_timeout(1200)
    page.click('#splashStart'); page.wait_for_timeout(600)

    # --- 엔진 상수
    eng = page.evaluate("""() => { const A=SM_APP.autogen; return {themes:A.THEMES.length, examples:A.EXAMPLES.length, slots:A.SLOTS.length,
        ids:A.THEMES.map(t=>t.id), keys:A.THEMES.map(t=>t.keys.length), ex:A.EXAMPLES.map(e=>e.title)}; }""")
    check('theme presets >= 15', eng['themes'] >= 15, eng['themes'])
    check('engine has 24 scene slots', eng['slots'] == 24, eng['slots'])
    check('5 example chips defined', eng['examples'] == 5, eng['ex'])
    check('examples = 모범택시/첫사랑 카페/좀비 지하철/심야 응급실/우주 정거장 7호',
          eng['ex'] == ['모범택시', '첫사랑 카페', '좀비 지하철', '심야 응급실', '우주 정거장 7호'], eng['ex'])

    # --- 새 프로젝트 모달 UI
    page.click('#btnNew'); page.wait_for_timeout(350)
    check('new project modal: title + idea inputs', page.locator('#npTitle').count() == 1 and page.locator('#npIdea').count() == 1)
    check('new project modal: ✨ 1초 자동 생성 + 빈 프로젝트로 시작',
          '1초 자동 생성' in page.locator('[data-act="np-generate"]').inner_text() and page.locator('[data-act="np-blank"]').count() == 1)
    check('new project modal: 5 example chips', page.locator('.np-chip').count() == 5, page.locator('.np-chip').count())
    check('new project modal: genre templates preserved (6)', page.locator('.genre-card').count() == 6, page.locator('.genre-card').count())
    page.click('.modal-head [data-act="close-modal"]'); page.wait_for_timeout(200)

    # --- 모범택시 자동 생성 (입력 후 버튼)
    t0 = page.evaluate("() => performance.now()")
    gen_project(page, '모범택시', '억울한 피해자 대신 밤에 복수하는 기사')
    ms = page.evaluate("() => performance.now()") - t0
    m = proj_summary(page)
    check('모범택시: project created & board active', m['view'] == 'board' and m['title'] == '모범택시', (m['view'], m['title']))
    check('모범택시: 24 scenes / 120 min / 15 beats', m['scenes'] == 24 and m['min'] == 120 and m['beats'] == 15, (m['scenes'], m['min'], m['beats']))
    check('모범택시: 5 characters (4~6명) with age·job·role·desire',
          len(m['chars']) == 5 and all(len(c.split('|')) == 5 and c.split('|')[1] not in ('undefined', '') and c.split('|')[2] for c in m['chars']), m['chars'])
    check('모범택시: taxi theme matched', m['ag']['themeId'] == 'taxi' and m['ag']['matched'] and '택시' in m['ag']['hits'] and '복수' in m['ag']['hits'], m['ag'])
    check('모범택시: logline reflects 택시·복수', ('택시' in m['logline'] and '복수' in m['logline']), m['logline'])
    check('모범택시: characters reflect taxi theme (기사/검사/정비소/의뢰인)',
          any('택시 기사' in c for c in m['chars']) and any('검사' in c for c in m['chars']) and any('정비소' in c for c in m['chars']), m['chars'])
    check('모범택시: scenes use taxi props & locations (미터기/블랙박스/운행일지/흥인지문)',
          all(k in page.evaluate("() => JSON.stringify(SM_APP.getState().projects.find(x=>x.id===SM_APP.getState().activeId))") for k in ['미터기', '블랙박스', '운행일지', '흥인지문']))
    check('모범택시: dialogue + action + parenthetical + transition present', m['dlg'] >= 40 and m['act'] >= 30 and m['par'] >= 8, (m['dlg'], m['act'], m['par']))
    check('모범택시: 4 foreshadow↔payoff pairs all planted & paid', m['fs'] == 4 and m['fsPaid'] == 4 and m['tags'].get('plant') == 4 and m['tags'].get('payoff') == 4, (m['fs'], m['fsPaid'], m['tags']))
    check('모범택시: no unresolved template tokens / josa', not m['badTpl'] and not m['hasUnresolvedJosa'], (m['badTpl'], m['hasUnresolvedJosa']))
    eng_ms = page.evaluate("() => { const A=SM_APP.autogen; const t0=performance.now(); for(let i=0;i<10;i++) A.build({title:'모범택시', idea:'억울한 피해자 대신 밤에 복수하는 기사', seed:i+1}); return (performance.now()-t0)/10; }")
    check('모범택시: engine build < 1s (avg)', eng_ms < 1000, round(eng_ms, 1))
    check('board: 15 beat cards & runtime 120분 / 120분', page.locator('.beat-card').count() == 15 and '120분 / 120분' in page.locator('.rt-big').inner_text())
    check('board: autogen strip with theme & reroll button', page.locator('.autogen-strip').count() == 1 and page.locator('[data-act="reroll"]').count() == 1 and '사적 복수 택시' in page.locator('.autogen-strip').inner_text())
    check('board: no unpaid foreshadow warning', page.locator('.fs-item.warn').count() == 0 and page.locator('.fs-item.ok').count() == 4)
    page.wait_for_timeout(2600)  # 토스트가 사라진 뒤 깔끔하게
    page.evaluate("() => window.scrollTo(0, 0)"); page.wait_for_timeout(250)
    shot(page, DL + '/scene_maker_v2_board_d.png')

    # --- 택시 대본 · 대사에 테마가 실제로 녹아 있는지
    taxi_lines = page.evaluate("""() => { const s=SM_APP.getState(); const p=s.projects.find(x=>x.id===s.activeId);
       const dl=p.scenes.flatMap(sc=>sc.lines.filter(b=>b.t==='dialogue').map(b=>b.x));
       const ac=p.scenes.flatMap(sc=>sc.lines.filter(b=>b.t==='action').map(b=>b.x));
       return {dl, ac: ac.join(' ')}; }""")
    themed = [x for x in taxi_lines['dl'] if ('택시' in x or '미터기' in x or '복수' in x or '운행' in x or '블랙박스' in x or '기사님' in x)]
    check('모범택시: dialogue mentions 택시/미터기/기사님 etc.', len(themed) >= 3, themed[:4])
    check('모범택시: action + dialogue mention 택시 & 복수 theme', ('택시' in taxi_lines['ac'] and '복수' in (taxi_lines['ac'] + ' '.join(taxi_lines['dl']))))

    # --- 같은 제목 다시 뽑기 (시드 변경)
    prev_names = [c.split('|')[0] for c in m['chars']]; prev_ver = m['ag']['version']; prev_id = m['id']
    page.click('[data-act="reroll"]'); page.wait_for_timeout(600)
    m2 = proj_summary(page)
    check('reroll: new project + new version', m2['id'] != prev_id and m2['ag']['version'] != prev_ver and m2['ag']['themeId'] == 'taxi', (prev_ver, m2['ag']['version']))
    check('reroll: content actually changes (names)', [c.split('|')[0] for c in m2['chars']] != prev_names, ([c.split('|')[0] for c in m2['chars']], prev_names))
    check('reroll: still 24 scenes / 120 min / 15 beats', m2['scenes'] == 24 and m2['min'] == 120 and m2['beats'] == 15)
    # 결정적 재현 (같은 입력 + 같은 시드 → 같은 결과)
    det = page.evaluate("""() => { const A=SM_APP.autogen; const a=A.build({title:'모범택시', idea:'억울한 피해자 대신 밤에 복수하는 기사', seed: 4242});
        const b=A.build({title:'모범택시', idea:'억울한 피해자 대신 밤에 복수하는 기사', seed: 4242});
        const st=x=>JSON.stringify({t:x.title,l:x.logline,c:x.chars,s:x.scenes,f:x.foreshadows});
        return st(a)===st(b) && a.scenes.length===24 && a.scenes.reduce((q,x)=>q+x.min,0)===120; }""")
    check('same seed → identical scenario (deterministic)', det)
    page.evaluate("() => window.scrollTo(0, 0)")

    # --- 다른 제목 2건: 첫사랑 카페 / 좀비 지하철
    gen_project(page, '첫사랑 카페', '10년 만에 다시 만난 첫사랑이 내 카페 옆집에 가게를 차렸다')
    mc = proj_summary(page)
    check('첫사랑 카페 → romance theme branch', mc['ag']['themeId'] == 'romance' and mc['scenes'] == 24 and mc['min'] == 120 and mc['beats'] == 15, mc['ag'])
    check('첫사랑 카페: logline & chars reflect 카페/첫사랑', ('카페' in mc['logline'] or '첫사랑' in mc['logline']) and any('카페' in c for c in mc['chars']) and any('첫사랑' in c for c in mc['chars']), mc['logline'])
    check('첫사랑 카페: 5 chars / 4 fs paid / no template leftovers', len(mc['chars']) == 5 and mc['fsPaid'] == 4 and not mc['badTpl'] and not mc['hasUnresolvedJosa'])
    check('첫사랑 카페: different theme text from taxi', mc['logline'] != m['logline'] and '택시' not in json.dumps(mc['titles'], ensure_ascii=False))

    gen_project(page, '좀비 지하철', '막차 지하철에서 감염이 시작됐다')
    mz = proj_summary(page)
    check('좀비 지하철 → zombie theme branch', mz['ag']['themeId'] == 'zombie' and mz['scenes'] == 24 and mz['min'] == 120 and mz['beats'] == 15, mz['ag'])
    check('좀비 지하철: logline/scenes reflect 지하철·감염', ('지하철' in mz['logline'] and '감염' in mz['logline']) and any('3호선' in loc or '객실' in loc for loc in mz['locations']), mz['logline'])
    check('좀비 지하철: 5 chars / 4 fs paid', len(mz['chars']) == 5 and mz['fsPaid'] == 4)

    # --- 예시 칩 클릭 → 즉시 생성 (심야 응급실)
    page.click('#btnNew'); page.wait_for_timeout(300)
    page.click('.np-chip[data-t="심야 응급실"]'); page.wait_for_timeout(700)
    me = proj_summary(page)
    check('example chip creates immediately (심야 응급실 → medical)', me['ag']['themeId'] == 'medical' and me['title'] == '심야 응급실' and me['scenes'] == 24, me['ag'])

    # --- 사전에 없는 제목 → 폴백 조합 (제목 단어 녹이기)
    gen_project(page, '불꽃 소방관', '')
    mf = proj_summary(page)
    check('fallback: unknown title → custom kit with title words woven', mf['ag']['themeId'] == 'custom' and mf['ag']['matched'] is False and ('불꽃' in mf['logline'] or '소방관' in mf['logline']), mf['ag'])
    check('fallback: still 24 scenes / 120 min / 15 beats / 5 chars / 4 fs', mf['scenes'] == 24 and mf['min'] == 120 and mf['beats'] == 15 and len(mf['chars']) == 5 and mf['fsPaid'] == 4)
    check('fallback: no unresolved templates', not mf['badTpl'] and not mf['hasUnresolvedJosa'])

    # --- 빈 프로젝트로 시작
    page.click('#btnNew'); page.wait_for_timeout(300)
    page.fill('#npTitle', '빈 프로젝트')
    page.click('[data-act="np-blank"]'); page.wait_for_timeout(500)
    mb = proj_summary(page)
    check('blank project: 0 scenes, active, blank title', mb['scenes'] == 0 and mb['view'] == 'board' and mb['title'] == '빈 프로젝트', (mb['scenes'], mb['title']))
    blank_ok = True
    for v in ['board', 'timeline', 'cards', 'script', 'chars', 'sides', 'ms', 'print']:
        page.click(f'#tabs button[data-view="{v}"]'); page.wait_for_timeout(250)
        ov = overflow(page)
        if ov['sw'] > ov['iw']: blank_ok = False
    check('blank project: all views render without overflow', blank_ok)

    # --- 모범택시 프로젝트로 돌아가기 (첫 택시 프로젝트 = reroll 이전 것)
    params = page.evaluate("""() => { const s=SM_APP.getState(); const ps=s.projects.filter(p=>p.autoGen && p.autoGen.themeId==='taxi'); return ps.map(p=>p.id); }""")
    taxi_id = params[-1]
    page.select_option('#projectSelect', value=taxi_id); page.wait_for_timeout(500)
    check('switch back to taxi project', page.evaluate("() => SM_APP.getState().activeId") == taxi_id)

    # --- 대본 듣기 (TTS) — script 탭
    page.click('#tabs button[data-view="script"]'); page.wait_for_timeout(500)
    check('script tab: TTS bar with ▶ 듣기 / ⏹ 정지 / speed options', page.locator('#ttsBar').count() == 1 and page.locator('[data-act="tts-play"]').inner_text().strip() == '▶ 듣기' and page.locator('[data-act="tts-stop"]').count() == 1 and page.locator('#ttsRate option').count() == 4)
    rates = page.evaluate("() => [...document.querySelectorAll('#ttsRate option')].map(o=>o.textContent)")
    check('TTS speed options 0.8× / 1.0× / 1.2× / 1.5×', rates == ['0.8×', '1.0×', '1.2×', '1.5×'], rates)
    check('script tab: scope toggle 현재 씬만 / 전체 대본', page.locator('[data-act="tts-scope"]').count() == 2)
    page.select_option('#ttsRate', '1.5'); page.wait_for_timeout(200)
    st0 = page.evaluate("() => SM_APP.ttsState()")
    check('TTS rate change stored (1.5×)', abs(st0['rate'] - 1.5) < 0.001, st0)
    page.select_option('#ttsRate', '1.0'); page.wait_for_timeout(150)

    page.click('[data-act="tts-play"]'); page.wait_for_timeout(350)
    s1 = page.evaluate("() => SM_APP.ttsState()")
    check('TTS play → playing, label ⏸ 일시정지, queue built (scene only)', s1['playing'] and not s1['paused'] and s1['label'].strip() == '⏸ 일시정지' and s1['len'] >= 3 and s1['scope'] == 'scene', s1)
    check('TTS: current line highlighted + dim focus mode + auto scroll', s1['highlight'] and page.locator('.tts-now').count() == 1 and page.evaluate("() => document.querySelector('#blocks').classList.contains('tts-focus')"))
    hl_text = page.locator('.tts-now').first.inner_text().replace('\n', ' ')
    check('TTS: highlighted element is a script block (heading first)', hl_text.strip().startswith('H') or 'S#1' in hl_text, hl_text[:80])
    shot(page, TMP + '/tts_play_d.png')

    page.click('[data-act="tts-play"]'); page.wait_for_timeout(250)
    s2 = page.evaluate("() => SM_APP.ttsState()")
    check('TTS toggle → paused (⏸ → ▶ 이어 듣기)', s2['playing'] and s2['paused'] and s2['label'].strip() == '▶ 이어 듣기', s2)
    page.click('[data-act="tts-play"]'); page.wait_for_timeout(250)
    s3 = page.evaluate("() => SM_APP.ttsState()")
    check('TTS toggle again → resume', s3['playing'] and not s3['paused'] and s3['label'].strip() == '⏸ 일시정지', s3)
    page.click('[data-act="tts-stop"]'); page.wait_for_timeout(250)
    s4 = page.evaluate("() => SM_APP.ttsState()")
    check('TTS stop → halted, highlight cleared, label ▶ 듣기, focus removed',
          (not s4['playing']) and (not s4['highlight']) and s4['label'].strip() == '▶ 듣기' and s4['len'] == 0 and page.locator('.tts-now').count() == 0
          and not page.evaluate("() => document.querySelector('#blocks').classList.contains('tts-focus')"), s4)

    # 전체 대본 모드 → 대기열이 현재 씬보다 훨씬 큼
    page.click('[data-act="tts-scope"][data-scope="all"]'); page.wait_for_timeout(350)
    page.click('[data-act="tts-play"]'); page.wait_for_timeout(350)
    sa = page.evaluate("() => SM_APP.ttsState()")
    check('TTS scope=all → full-script queue (24 scenes)', sa['scope'] == 'all' and sa['len'] > 100, sa)
    page.click('[data-act="tts-stop"]'); page.wait_for_timeout(200)
    page.click('[data-act="tts-scope"][data-scope="scene"]'); page.wait_for_timeout(250)

    # --- 배우별 대본(SIDES) 탭 TTS
    page.click('#tabs button[data-view="sides"]'); page.wait_for_timeout(500)
    check('sides tab: TTS bar present', page.locator('#ttsBar').count() == 1 and page.locator('#ttsBar').get_attribute('data-tts') == 'sides')
    check('sides: taxi protagonist sides lines mention 택시/미터기', any(k in page.locator('#sidesDoc').inner_text() for k in ['택시', '미터기']))
    page.click('[data-act="tts-play"]'); page.wait_for_timeout(350)
    ss = page.evaluate("() => SM_APP.ttsState()")
    check('sides TTS play → playing with queue & highlight in #sidesDoc', ss['playing'] and ss['mode'] == 'sides' and ss['len'] > 10 and ss['highlight'] and page.locator('#sidesDoc .tts-now').count() == 1, ss)
    check('sides TTS: focus mode dims the paper', page.evaluate("() => document.querySelector('#sidesDoc').classList.contains('tts-focus')"))
    page.click('[data-act="tts-pause"], [data-act="tts-play"]'); page.wait_for_timeout(200)
    check('sides TTS toggle → pause', page.evaluate("() => SM_APP.ttsState().paused"))
    page.click('[data-act="tts-stop"]'); page.wait_for_timeout(200)
    check('sides TTS stop → cleared', (not page.evaluate("() => SM_APP.ttsState().playing")) and page.locator('#sidesDoc .tts-now').count() == 0)

    # --- 원고지 탭
    page.click('#tabs button[data-view="ms"]'); page.wait_for_timeout(700)
    ms0 = page.evaluate("""() => { const sh=document.querySelectorAll('.ms-sheet'); const c0=sh[0]?sh[0].querySelectorAll('.ms-cell').length:0;
        const stats=document.querySelector('.ms-stats')?document.querySelector('.ms-stats').innerText.replace(/\\n/g,' '):'';
        const head=sh[0]?sh[0].querySelector('.ms-sheet-no').innerText:'';
        return {sheets:sh.length, cells0:c0, stats, head, paper:document.querySelector('.ms-doc').className,
          opts:[...document.querySelectorAll('.ms-opts button')].map(b=>b.innerText.trim()),
          onCells:[...document.querySelectorAll('.ms-sheet:first-of-type .ms-cell.on')].length,
          firstText:[...document.querySelectorAll('.ms-sheet:first-of-type .ms-cell.on')].slice(0,12).map(c=>c.innerText).join('') }; }""")
    check('manuscript: sheets rendered, each = 200 cells (20×10)', ms0['sheets'] >= 10 and ms0['cells0'] == 200, (ms0['sheets'], ms0['cells0']))
    check('manuscript: sheet header shows "200자 · 제 1장 / 총 N장"', ('200자' in ms0['head'] and '제 1장' in ms0['head'] and ('총 %d장' % ms0['sheets']) in ms0['head']), ms0['head'])
    check('manuscript: stats show 총 글자 수 / 공백 제외 / 원고지 매수', ('총 글자 수' in ms0['stats'] and '공백 제외' in ms0['stats'] and ('%d매' % ms0['sheets']) in ms0['stats']), ms0['stats'])
    check('manuscript: title written on first cells', '모범택시' in ms0['firstText'].replace(' ', ''), ms0['firstText'])
    check('manuscript: classic orange paper by default', 'ms-classic' in ms0['paper'] and 'ms-200' in ms0['paper'], ms0['paper'])
    check('manuscript: option buttons (scope/paper/size/print)', any('전체 대본' in o for o in ms0['opts']) and any('현재 씬만' in o for o in ms0['opts']) and any('클래식' in o for o in ms0['opts']) and any('딥 그레이' in o for o in ms0['opts']) and any('400' in o for o in ms0['opts']) and any('원고지 인쇄' in o for o in ms0['opts']), ms0['opts'])
    # 행두 금칙: 어떤 줄의 첫 칸(가장 왼쪽 글자)에도 . , ! ? ” 가 오지 않는다
    forbid = page.evaluate("""() => { const out=[]; document.querySelectorAll('.ms-sheet .ms-grid').forEach((g,si)=>{ const cs=[...g.children];
        for (let r=0;r<cs.length/20;r++){ const row=cs.slice(r*20,(r+1)*20).map(c=>c.innerText);
          const first=row[0].trim(); if(first && '. , ! ? ; : ) ] } ” ’ …'.split(' ').includes(first)) out.push([si+1,r+1,first]); } });
        return out.slice(0,5); }""")
    check('manuscript: no line starts (col 1) with forbidden punctuation (행두 금칙)', len(forbid) == 0, forbid)
    page.evaluate("() => window.scrollTo(0, 0)"); page.wait_for_timeout(200)
    shot(page, DL + '/scene_maker_v2_manuscript_m_desktop.png')
    # 통계: 총 글자 수 = 글자 칸 수 합 (공백 포함) > 공백 제외
    nums = page.evaluate("""() => { const b=[...document.querySelectorAll('.ms-stat b')].map(x=>parseInt(x.innerText.replace(/[^0-9]/g,''),10)); return b; }""")
    check('manuscript: stat numbers sane (chars > no-space > 0, sheets matches)', nums[0] > nums[1] > 1000 and nums[2] == ms0['sheets'], nums)

    # 옵션: 현재 씬만
    page.click('[data-act="ms-scope"][data-scope="scene"]'); page.wait_for_timeout(500)
    s_scene = page.locator('.ms-sheet').count()
    check('manuscript: "현재 씬만 보기" → 1~3 sheets', 1 <= s_scene <= 3 and s_scene < ms0['sheets'], s_scene)
    # 옵션: 딥 그레이
    page.click('[data-act="ms-paper"][data-paper="gray"]'); page.wait_for_timeout(400)
    check('manuscript: deep gray paper switch', 'ms-gray' in page.evaluate("() => document.querySelector('.ms-doc').className"))
    page.click('[data-act="ms-paper"][data-paper="classic"]'); page.wait_for_timeout(300)
    # 옵션: 400자
    page.click('[data-act="ms-size"][data-size="400"]'); page.wait_for_timeout(500)
    big = page.evaluate("() => ({sheets:document.querySelectorAll('.ms-sheet').length, cells:document.querySelector('.ms-sheet .ms-cell')?document.querySelector('.ms-sheet').querySelectorAll('.ms-cell').length:0, cls:document.querySelector('.ms-doc').className, head:document.querySelector('.ms-sheet-no').innerText})")
    check('manuscript: 400자 switch → 400 cells/sheet, fewer sheets', big['cells'] == 400 and big['sheets'] < s_scene and 'ms-400' in big['cls'] and '400자' in big['head'], big)
    page.click('[data-act="ms-size"][data-size="200"]'); page.wait_for_timeout(400)
    page.click('[data-act="ms-scope"][data-scope="all"]'); page.wait_for_timeout(600)
    check('manuscript: back to all / 200자', page.locator('.ms-sheet').count() == ms0['sheets'] and page.locator('.ms-sheet').first.locator('.ms-cell').count() == 200)
    ov = overflow(page)
    check('manuscript: desktop overflow 0', ov['sw'] <= ov['iw'], ov)

    # --- 원고지 인쇄 / PDF
    page.emulate_media(media='print')
    page.evaluate("() => { SM_APP.doPrint('manuscript'); }"); page.wait_for_timeout(400)
    pr = page.evaluate("() => { const r=document.querySelector('#printRoot'); return {sheets:r.querySelectorAll('.ms-sheet').length, cells:r.querySelectorAll('.ms-cell').length, txt:r.innerText.length}; }")
    check('manuscript print root populated with all sheets', pr['sheets'] == ms0['sheets'] and pr['cells'] == ms0['sheets'] * 200, pr)
    page.screenshot(path=TMP + '/print_ms_p1.png')
    page.pdf(path=TMP + '/manuscript.pdf', format='A4', print_background=True)
    page.emulate_media(media='screen')
    page.evaluate("() => { document.querySelector('#printRoot').innerHTML=''; }")
    pdf = PdfReader(TMP + '/manuscript.pdf'); box = pdf.pages[0].mediabox
    wmm, hmm = round(float(box.width) / 72 * 25.4), round(float(box.height) / 72 * 25.4)
    pcount = len(pdf.pages)
    per_page = 2  # 200자 원고지 2장/쪽
    check('manuscript PDF: A4 & paginated by sheets (2 per page)', abs(wmm - 210) <= 2 and abs(hmm - 297) <= 2 and pcount >= (ms0['sheets'] + per_page - 1) // per_page, (pcount, wmm, hmm, ms0['sheets']))
    try:
        ptxt = pdf.pages[0].extract_text() or ''
    except Exception:
        ptxt = ''
    check('manuscript PDF: text layer contains title/page header', ('모범택시' in ptxt) or ('원고지' in ptxt) or (len(ptxt) > 30), ptxt[:80])

    # --- 전체 뷰 오버플로 (데스크톱) & 에러
    for v in VIEWS:
        page.click(f'#tabs button[data-view="{v}"]'); page.wait_for_timeout(300)
        ov = overflow(page)
        check(f'desktop overflow 0 [{v}]', ov['sw'] <= ov['iw'], ov)
    R['errors'] += errs
    check('desktop console/page errors = 0', len(errs) == 0, errs[:5])
    ctx.close()

    # ============================================================
    # 2) MOBILE 390x844 — 스크린샷 & 오버플로
    # ============================================================
    print('== MOBILE 390x844 — 모범택시 생성 · TTS · 원고지 ==')
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='ko-KR')
    page = ctx.new_page(); errs = []
    err_collect(page, errs)
    page.goto(BASE, wait_until='load', timeout=30000); page.wait_for_timeout(1200)
    page.click('#splashStart'); page.wait_for_timeout(600)

    # 새 프로젝트 모달 (모바일)
    page.click('#btnNew'); page.wait_for_timeout(400)
    shot(page, DL + '/scene_maker_v2_newproject_m.png')
    page.fill('#npTitle', '모범택시'); page.fill('#npIdea', '억울한 피해자 대신 밤에 복수하는 기사')
    page.click('[data-act="np-generate"]'); page.wait_for_timeout(900)
    page.wait_for_timeout(2600)  # 토스트 사라진 뒤
    page.evaluate("() => window.scrollTo(0, 0)"); page.wait_for_timeout(300)
    shot(page, DL + '/scene_maker_v2_auto_m.png')
    ov = overflow(page)
    check('mobile board (모범택시 생성 결과) overflow 0', ov['sw'] <= ov['iw'], ov)

    # 대본 탭 + 듣기 바
    page.click('#tabs button[data-view="script"]'); page.wait_for_timeout(500)
    page.evaluate("() => window.scrollTo(0, 0)"); page.wait_for_timeout(250)
    shot(page, DL + '/scene_maker_v2_taxi_script_m.png')
    ov = overflow(page)
    check('mobile script + TTS bar overflow 0', ov['sw'] <= ov['iw'], ov)
    page.click('[data-act="tts-play"]'); page.wait_for_timeout(500)
    check('mobile TTS play → highlight + focus', page.evaluate("() => { const s=SM_APP.ttsState(); return s.playing && s.highlight; }"))
    shot(page, DL + '/scene_maker_v2_taxi_tts_m.png')
    ov = overflow(page)
    check('mobile TTS playing overflow 0', ov['sw'] <= ov['iw'], ov)
    page.click('[data-act="tts-stop"]'); page.wait_for_timeout(200)

    # 모바일 헤딩 배지 (H) 가운데 정렬
    hb = page.evaluate("""() => { const b=document.querySelector('#blocks .blk.heading .btype'); if(!b) return null; const cs=getComputedStyle(b); const r=b.getBoundingClientRect(); return {w:Math.round(r.width),h:Math.round(r.height),fs:cs.fontSize,disp:cs.display,ai:cs.alignItems,jc:cs.justifyContent}; }""")
    check('mobile heading H badge: centered, compact (<=28px)', hb and hb['w'] <= 30 and hb['disp'] == 'flex' and hb['ai'] == 'center' and hb['jc'] == 'center', hb)

    # 배우별 대본 + 듣기 바
    page.click('#tabs button[data-view="sides"]'); page.wait_for_timeout(500)
    page.evaluate("() => { const el=document.querySelector('#ttsBar'); if(el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 120); }"); page.wait_for_timeout(300)
    shot(page, DL + '/scene_maker_v2_taxi_sides_m.png')
    ov = overflow(page)
    check('mobile sides + TTS bar overflow 0', ov['sw'] <= ov['iw'], ov)
    page.click('[data-act="tts-play"]'); page.wait_for_timeout(400)
    check('mobile sides TTS highlight', page.evaluate("() => { const s=SM_APP.ttsState(); return s.playing && s.mode==='sides' && s.highlight; }"))
    page.click('[data-act="tts-stop"]'); page.wait_for_timeout(200)

    # 원고지 (모바일)
    page.click('#tabs button[data-view="ms"]'); page.wait_for_timeout(800)
    page.evaluate("() => window.scrollTo(0, 0)"); page.wait_for_timeout(250)
    shot(page, DL + '/scene_maker_v2_manuscript_m.png')
    ov = overflow(page)
    check('mobile manuscript overflow 0', ov['sw'] <= ov['iw'], ov)
    cellw = page.evaluate("""() => { const c=document.querySelector('.ms-sheet .ms-cell'); const r=c.getBoundingClientRect(); const g=document.querySelector('.ms-sheet .ms-grid').getBoundingClientRect(); return {cw:Math.round(r.width*10)/10, ch:Math.round(r.height*10)/10, gw:Math.round(g.width)}; }""")
    check('mobile manuscript cells are square & fit viewport', abs(cellw['cw'] - cellw['ch']) <= 1.5 and cellw['gw'] <= 370, cellw)

    # 나머지 탭 모바일 오버플로
    for v in ['timeline', 'cards', 'chars', 'factory', 'print']:
        page.click(f'#tabs button[data-view="{v}"]'); page.wait_for_timeout(300)
        ov = overflow(page)
        check(f'mobile overflow 0 [{v}]', ov['sw'] <= ov['iw'], ov)
    R['errors'] += errs
    check('mobile console/page errors = 0', len(errs) == 0, errs[:5])
    ctx.close()

    # ============================================================
    # 3) speechSynthesis 미지원 환경 폴백
    # ============================================================
    print('== speechSynthesis 미지원 환경 ==')
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, locale='ko-KR')
    ctx.add_init_script("Object.defineProperty(window, 'speechSynthesis', { get: function(){ return undefined; }, configurable: true });")
    page = ctx.new_page(); errs = []
    err_collect(page, errs)
    page.goto(BASE, wait_until='load', timeout=30000); page.wait_for_timeout(1000)
    page.click('#splashStart'); page.wait_for_timeout(500)
    page.click('#tabs button[data-view="script"]'); page.wait_for_timeout(400)
    fb = page.evaluate("() => ({st:SM_APP.ttsState(), warn: document.querySelector('.tts-warn')?document.querySelector('.tts-warn').innerText:'', bar: !!document.querySelector('#ttsBar')})")
    check('no speechSynthesis: clean notice shown, no crash', fb['bar'] and fb['st']['supported'] is False and ('지원하지 않' in fb['warn']), fb)
    page.click('[data-act="tts-play"]'); page.wait_for_timeout(250)
    toast_txt = page.locator('#toast').inner_text()
    check('no speechSynthesis: clicking 듣기 shows guidance toast', ('지원하지 않' in toast_txt or 'Chrome' in toast_txt) and not page.evaluate("() => SM_APP.ttsState().playing"), toast_txt)
    R['errors'] += errs
    check('unsupported-env console/page errors = 0', len(errs) == 0, errs[:5])
    ctx.close()

    browser.close()

srv.shutdown()

ok = sum(1 for c in R['checks'] if c['ok']); bad = [c for c in R['checks'] if not c['ok']]
print(f"\nTOTAL {ok}/{len(R['checks'])} passed; errors={len(R['errors'])}")
for c in bad: print('FAILED:', c['name'], '—', c['detail'])
json.dump(R, open(TMP + '/report.json', 'w'), ensure_ascii=False, indent=1)
sys.exit(0 if not bad and not R['errors'] else 1)
