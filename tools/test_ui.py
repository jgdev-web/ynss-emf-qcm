import asyncio, random, json, os
from pathlib import Path
URL = (Path(__file__).resolve().parent.parent / 'index.html').as_uri()
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width':420,'height':900})
        page = await ctx.new_page()
        errs=[]
        page.on('pageerror', lambda e: errs.append('pageerror: '+str(e)))
        page.on('console', lambda m: errs.append('console.'+m.type+': '+m.text) if m.type=='error' and 'fonts.g' not in m.text and 'ERR_' not in m.text and 'Failed to load resource' not in m.text else None)
        await page.route('**/fonts.g*/**', lambda r: r.abort())
        await page.goto(URL, wait_until='domcontentloaded')
        await page.wait_for_selector('#start')
        print('home h1:', await page.inner_text('h1'))
        print('weak radio disabled:', await page.eval_on_selector('input[value="weak"]','e=>e.disabled'))

        async def answer_all(mode, n_expected, correct_idx=None):
            # read question data from page via QUESTIONS (global in script scope? use eval of const)
            for i in range(n_expected):
                await page.wait_for_selector('.qtext')
                txt = await page.inner_text('.qtext')
                pos = await page.inner_text('.qbar .pos')
                assert f'Question {i+1} /' in pos, pos
                multi = 'Select ALL' in await page.inner_text('.tags')
                inputs = await page.query_selector_all('.opts input')
                k = random.randint(1,2) if multi else 1
                for j in random.sample(range(len(inputs)), k):
                    await inputs[j].check(force=True)
                if mode=='learn':
                    await page.click('#go')  # check
                    await page.wait_for_selector('.opt.ok, .opt.miss, .opt.no')
                    assert await page.query_selector('.src')
                    await page.click('#go')  # next
                else:
                    await page.click('#go')
            await page.wait_for_selector('.verdict')

        # exam 15
        await page.click('#start')
        await answer_all('exam', 15)
        print('result1:', await page.inner_text('.ring .big'), '|', await page.inner_text('.verdict'))
        print('review items:', await page.eval_on_selector_all('details.rev','e=>e.length'))
        await page.screenshot(path='shot_result.png', full_page=False)
        # retry mistakes
        if await page.query_selector('#retry'):
            lab = await page.inner_text('#retry'); print('retry btn:', lab)
            await page.click('#retry')
            await page.wait_for_selector('.qtext')
            print('retry first pos:', await page.inner_text('.qbar .pos'))
            await page.click('#quit'); await page.click('#quit')
        else:
            await page.click('#home')
        await page.wait_for_selector('#start')
        print('after1 stats:', (await page.inner_text('.stats')).replace('\n',' '))
        # learn mode, 30, weak pool
        await page.check('input[name=mode][value="learn"]', force=True)
        await page.check('input[name=n][value="30"]', force=True)
        await page.check('input[name=pool][value="weak"]', force=True)
        await page.click('#start')
        n = int((await page.inner_text('.qbar .pos')).split('/')[1])
        print('weak learn n =', n)
        # test keyboard on first question, then skip path
        await page.keyboard.press('1')
        print('kbd selected:', await page.eval_on_selector_all('.opt.sel','e=>e.length'))
        await page.screenshot(path='shot_quiz.png')
        await page.keyboard.press('Enter')   # check
        await page.wait_for_selector('.opt.ok, .opt.miss, .opt.no')
        await page.screenshot(path='shot_learn.png')
        await page.keyboard.press('Enter')   # next (focus is on #go button -> native)
        if n>1:
            await page.wait_for_selector('#skip')
            await page.click('#skip')
            await page.wait_for_selector('.opt.miss')
            await page.click('#go')
        # finish rest
        for i in range(2, n):
            await page.wait_for_selector('.qtext')
            inputs = await page.query_selector_all('.opts input')
            await inputs[0].check(force=True)
            await page.click('#go'); await page.click('#go')
        await page.wait_for_selector('.verdict')
        print('result2:', await page.inner_text('.ring .big'))
        await page.click('#home')
        await page.wait_for_selector('#start')

        # full 60 exam, all correct via page-state: use JS to read answers? simulate by picking known correct via QUESTIONS is not exposed; random is fine
        await page.check('input[name=mode][value="exam"]', force=True)
        await page.check('input[name=n][value="90"]', force=True)
        await page.check('input[name=pool][value="all"]', force=True)
        await page.click('#start')
        seen=set()
        for i in range(90):
            await page.wait_for_selector('.qtext')
            seen.add(await page.inner_text('.qtext'))
            if i%7==0:
                await page.click('#skip') if await page.query_selector('#skip') else None
            else:
                inputs = await page.query_selector_all('.opts input')
                await inputs[0].check(force=True); await page.click('#go')
        await page.wait_for_selector('.verdict')
        print('whole-bank distinct questions:', len(seen), '| result:', await page.inner_text('.ring .big'))

        # star checks on the result review
        stars = await page.query_selector_all('details.rev .pstar')
        chips = await page.query_selector_all('details.rev .chip.star')
        print('review: stars in summaries =', len(stars), '| star chips =', len(chips))
        await page.click('#home'); await page.wait_for_selector('#start')
        print('home lede:', (await page.inner_text('.lede'))[:120])
        await page.check('input[name=pool][value="poeq"]', force=True)
        await page.check('input[name=n][value="15"]', force=True)
        await page.check('input[name=mode][value="learn"]', force=True)
        await page.click('#start')
        nostar = 0
        for i in range(15):
            await page.wait_for_selector('.qtext')
            if not await page.query_selector('.tags .chip.star'): nostar += 1
            await page.click('#skip'); 
            if await page.query_selector('#go'): await page.click('#go')
        await page.wait_for_selector('.verdict')
        print('POEQ-only 15: questions without a star =', nostar)
        # new test button
        await page.click('#again')
        await page.wait_for_selector('.qtext')
        print('again -> n:', (await page.inner_text('.qbar .pos')))
        await page.click('#quit'); await page.click('#quit')
        await page.wait_for_selector('#start')
        ls = await page.evaluate("localStorage.getItem('ynss-emf-qcm-v1')")
        d = json.loads(ls)
        print('stored tests:', len(d['tests']), 'questions tracked:', len(d['q']))
        # reload persistence
        await page.reload(wait_until='domcontentloaded')
        await page.wait_for_selector('#start')
        print('after reload stats:', (await page.inner_text('.stats')).replace('\n',' '))
        # reset
        await page.click('#reset'); await page.click('#reset')
        await page.wait_for_selector('#start')
        print('after reset stats:', (await page.inner_text('.stats')).replace('\n',' '))
        print('ERRORS:', errs if errs else 'none')
        await b.close()
asyncio.run(main())
