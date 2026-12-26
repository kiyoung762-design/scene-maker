import os, sys
os.environ.setdefault('LD_LIBRARY_PATH','/workspace/.sysroot/root/usr/lib/x86_64-linux-gnu')
from playwright.sync_api import sync_playwright
LIVE='https://kiyoung762-design.github.io/scene-maker/'
ok=True
def chk(n,c,d=''):
    global ok
    print(('PASS ' if c else 'FAIL ')+n+('' if c else ' — '+str(d)[:200])); ok = ok and bool(c)
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--no-sandbox'])
    for name,vp,mob in [('desktop',{'width':1280,'height':720},False),('mobile',{'width':390,'height':844},True)]:
        ctx=b.new_context(viewport=vp, device_scale_factor=2 if mob else 1, is_mobile=mob, has_touch=mob, locale='ko-KR')
        pg=ctx.new_page(); errs=[]
        pg.on('pageerror', lambda e: errs.append('pageerror:'+str(e)))
        pg.on('console', lambda m: errs.append('console:'+m.text) if m.type=='error' else None)
        pg.goto(LIVE, wait_until='load', timeout=45000); pg.wait_for_timeout(1500)
        chk(name+' live title', '씬메이커' in pg.title(), pg.title())
        chk(name+' splash visible', pg.is_visible('#splashStart'))
        pg.click('#splashStart'); pg.wait_for_timeout(700)
        chk(name+' board 15 beats & 120분', pg.locator('.beat-card').count()==15 and '120분 / 120분' in pg.locator('.rt-big').inner_text())
        chk(name+' beats all on target', pg.locator('.beat-st.ok').count()==15, pg.locator('.beat-st.ok').count())
        for v in ['timeline','cards','script','chars','sides','factory','print']:
            pg.click(f'#tabs button[data-view="{v}"]'); pg.wait_for_timeout(350)
            ov=pg.evaluate("() => ({sw:document.documentElement.scrollWidth, iw:window.innerWidth})")
            chk(f'{name} {v} no overflow', ov['sw']<=ov['iw'], ov)
        chk(name+' sides lines', pg.evaluate("() => { document.querySelector('#tabs button[data-view=\"sides\"]').click(); return true; }"))
        pg.wait_for_timeout(400)
        chk(name+' sides rendered', pg.locator('#sidesDoc .side-line').count()>10, pg.locator('#sidesDoc .side-line').count())
        pg.click('#tabs button[data-view="factory"]'); pg.wait_for_timeout(400)
        chk(name+' factory total', '760,320' in pg.locator('.factory-total b').inner_text())
        chk(name+' no console errors', len(errs)==0, errs[:4])
        if name=='mobile':
            pg.screenshot(path='/workspace/.tmp/live_m_factory.png')
        ctx.close()
    # hub check
    ctx=b.new_context(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True); pg=ctx.new_page()
    pg.goto('https://kiyoung762-design.github.io/', wait_until='load', timeout=45000); pg.wait_for_timeout(1000)
    card = pg.locator('a.app[href="./scene-maker/"]')
    chk('hub has scene-maker card', card.count()==1)
    if card.count()==1:
        chk('hub card name', '씬메이커' in card.inner_text(), card.inner_text().replace('\n',' | '))
        chk('hub card icon loads', pg.evaluate("() => { const im=document.querySelector('a.app[href=\"./scene-maker/\"] img'); return im.complete && im.naturalWidth>0; }"))
    ctx.close(); b.close()
print('LIVE OK' if ok else 'LIVE FAIL')
sys.exit(0 if ok else 1)
