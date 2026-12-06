import asyncio
from playwright.async_api import async_playwright
FAKE=open('/home/claude/ext/fake_fb.js').read()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--no-sandbox','--allow-file-access-from-files'])
        pages=[];errs=[];DB={}
        async def mk(vp):
            ctx=await b.new_context(viewport=vp);pg=await ctx.new_page()
            async def relay(m):
                if m['op']=='set': DB[m['id']]=m['v']
                else: DB.pop(m['id'],None)
                for o in pages:
                    if o is not pg:
                        try: await o.evaluate('m=>window.__fbRecv&&window.__fbRecv(m)',m)
                        except Exception: pass
            await pg.expose_function('__fbSend',relay)
            await pg.add_init_script(FAKE)
            pg.on('pageerror',lambda e:errs.append(str(e)))
            pg.on('console',lambda m:errs.append(m.text) if m.type=='error' and 'ERR_' not in m.text and 'fonts' not in m.text else None)
            pages.append(pg);await pg.goto('file:///tmp/test_index.html');await pg.evaluate('d=>window.__fbInit(d)',DB);return pg
        O=await mk({'width':1100,'height':800});await O.wait_for_timeout(900)
        print('net:',await O.evaluate("document.getElementById('homeNet').textContent"),'| create disabled',await O.evaluate("document.getElementById('homeCreate').disabled"))
        await O.fill('#homeName','وليد');await O.click('#homeCreate');await O.wait_for_timeout(400)
        code=await O.evaluate("document.getElementById('lobCode').textContent");print('code',code)
        X=await mk({'width':1100,'height':760});Y=await mk({'width':390,'height':800});await O.wait_for_timeout(900)
        await X.fill('#homeName','سعد');await X.fill('#homeCode',code.lower());await X.click('#homeJoin')
        print('Y rooms:',await Y.evaluate("document.getElementById('homeRooms').textContent"))
        await Y.fill('#homeName','خالد');await Y.click('#homeRooms button');await O.wait_for_timeout(900)
        SL="[...document.querySelectorAll('#lobSlots .slot')].map(s=>s.querySelector('h3').textContent+': '+[...s.querySelectorAll('.pchip')].map(c=>c.textContent).join(', ')).join(' | ')"
        print('lobby O:',await O.evaluate(SL))
        await X.click('[data-pick="ref"]');await O.wait_for_timeout(400)
        await O.click('button.pchip:has-text("خالد")');await O.click('[data-asg="B"]');await O.wait_for_timeout(300)
        await O.click('.slot:nth-child(2) [data-pick="A"]');await O.wait_for_timeout(900)
        print('lobby Y:',await Y.evaluate(SL))
        await O.click('#lobStart');await O.wait_for_timeout(1000)
        V="({view:['home','lobby','app'].filter(i=>!document.getElementById(i).hidden).join(','),cls:document.body.className,L:[...document.querySelectorAll('.cell text')].map(t=>t.textContent).join('')})"
        s=[await x.evaluate(V) for x in pages];print('started',[(x['view'],x['cls']) for x in s],'same board',s[0]['L']==s[1]['L']==s[2]['L'] and len(s[0]['L'])>=25)
        await X.click('.cell[data-i="3"]');await X.wait_for_timeout(600);await Y.click('.tbtn[data-t="B"]');await X.wait_for_timeout(900)
        print('buzz:',[(await x.evaluate("[document.getElementById('qJudge').hidden?null:document.getElementById('qJudgeWho').textContent,document.getElementById('qAnsBox').hidden?null:'ans']")) for x in pages])
        await X.click('#qRight');await X.wait_for_timeout(900)
        print('own:',[(await x.evaluate("[...document.querySelectorAll('.cell')].map(c=>c.classList.contains('A')?'A':c.classList.contains('B')?'B':'.').join('').slice(0,6)")) for x in pages])
        print('errors:',errs[:5])
        await b.close()
asyncio.run(main())
