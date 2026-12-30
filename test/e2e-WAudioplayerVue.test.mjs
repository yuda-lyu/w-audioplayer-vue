import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { createE2e, dropPaths, genWav } from './tools/e2e-setup.mjs'


//真瀏覽器(無頭)、真w-howler與真音源: 驗按鈕看得到且按得到、實際起播與停止、拖入磁碟上之檔案、計時器與物件網址之釋放、提示文字不改變版面
//spec: README〈何時用 / 不適用〉〈曲目清單之更新〉〈播放失敗與拖入失敗〉, 規則帳本R1、R4、R7、R8


describe('e2e WAudioplayerVue', function() {

    let e2e = createE2e('e2e-WAudioplayerVue')
    let cs = []

    before(async function() {
        this.timeout(e2e.timeout)
        await e2e.setup()
    })

    after(async function() {
        await e2e.teardown()
    })

    afterEach(async function() {
        await Promise.all(cs.splice(0).map((c) => c.close()))
    })

    let open = async (opt) => {
        let c = await e2e.open(opt)
        cs.push(c)
        return c
    }
    let tone = (name, ms) => ({ name: `${name}.wav`, url: `/tone.wav?ms=${ms}` })
    let sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

    //ui, 使用者所見: 現正播放、各列曲名、按鈕與提示之標題、全部文字
    let ui = (page) => page.evaluate(() => {
        let el = document.body.firstElementChild
        let input = el.querySelector('input')
        return {
            now: input ? input.value : null,
            rows: [...el.querySelectorAll('tr')].map((v) => v.children[1].innerText.trim()),
            titles: [...el.querySelectorAll('[title]')].map((v) => v.title),
            text: el.innerText,
        }
    })

    //live, 瀏覽器實況: 發聲中之音源數、累計起播次數、進度計時器數、未撤銷與累計建立之物件網址數
    let live = (page) => page.evaluate(() => {
        let v = window.__live
        return { playing: v.playing.size, nStart: v.nStart, timer: [...v.interval.values()].filter((ms) => ms === 50).length, url: v.url.size, nUrl: v.nUrl }
    })
    let until = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: 10000 })
    let untilNow = (page, name, nStart) => until(page, ([name, nStart]) => document.querySelector('input')?.value === name && window.__live.nStart >= nStart && window.__live.playing.size === 1, [name, nStart])
    let bar = (page) => page.evaluate(() => {
        let el = window.vm.$refs.ap.$refs.barPanel
        return el.firstElementChild.getBoundingClientRect().width / el.getBoundingClientRect().width
    })

    //press, 確認圖示有畫面且其中心未被遮蔽, 再以真滑鼠點擊
    let press = async (page, sel) => {
        let r = await page.evaluate((sel) => {
            let svgs = [...document.querySelectorAll(`${sel} svg`)]
            let svg = svgs[0]
            let p = svg.querySelector('path').getBoundingClientRect()
            let s = svg.getBoundingClientRect()
            let [x, y] = [s.left + s.width / 2, s.top + s.height / 2]
            return { n: svgs.length, w: p.width, h: p.height, x, y, hit: svg.contains(document.elementFromPoint(x, y)) || svg.parentElement.contains(document.elementFromPoint(x, y)), fill: getComputedStyle(svg).fill }
        }, sel)
        assert.equal(r.n, 1, sel)
        assert.ok(r.w >= 8 && r.h >= 8, `${sel}之圖示沒有畫面: ${r.w}x${r.h}`)
        assert.ok(r.hit, `${sel}被遮蔽`)
        assert.match(r.fill, /^rgb\((?!0, 0, 0\))/, sel)
        await page.mouse.click(r.x, r.y)
    }

    it('7個按鈕皆看得到, 以真滑鼠點擊各有作用', async function() {
        let { page, errors, requests } = await open({ items: [tone('a', 1200), tone('b', 1200), tone('c', 1200)] })

        //播放
        assert.deepEqual((await ui(page)).titles, ['Play', 'Loop play', 'Repeat play', 'Random play', 'Delete all'])
        await press(page, '[title="Play"]')
        await untilNow(page, 'a.wav', 1)
        assert.equal((await ui(page)).titles[0], 'Pause')

        //暫停: 進度不再前進
        await until(page, () => window.vm.$refs.ap.$refs.barPanel.firstElementChild.getBoundingClientRect().width > 20)
        await press(page, '[title="Pause"]')
        await until(page, () => window.__live.playing.size === 0)
        await sleep(100)
        let r1 = await bar(page)
        await sleep(300)
        assert.equal(await bar(page), r1)
        assert.ok(r1 > 0 && r1 < 1)
        assert.equal((await ui(page)).titles[0], 'Play')

        //續播: 由原處繼續
        await press(page, '[title="Play"]')
        await until(page, (r) => window.__live.playing.size === 1, r1)
        await sleep(100)
        assert.ok(await bar(page) >= r1)
        assert.equal((await ui(page)).now, 'a.wav')

        //單曲: 播畢重播同一首
        await press(page, '[title="Repeat play"]')
        let n = (await live(page)).nStart
        await untilNow(page, 'a.wav', n + 1)

        //隨機: 播畢換另一首
        await press(page, '[title="Random play"]')
        await until(page, () => ['b.wav', 'c.wav'].includes(document.querySelector('input').value))

        //循環: 播畢換下一首
        await press(page, '[title="Loop play"]')
        let { now, rows } = await ui(page)
        await untilNow(page, rows[(rows.indexOf(now) + 1) % 3], 1)

        //刪除單曲: 播放中者接著播下一首
        let v = await ui(page)
        let i = v.rows.indexOf(v.now)
        await press(page, `tr:nth-child(${i + 1})`)
        let v2 = await ui(page)
        assert.deepEqual(v2.rows, v.rows.filter((s) => s !== v.now))
        assert.equal(v2.now, v2.rows[i % 2])
        await untilNow(page, v2.now, 1)

        //刪除全部
        await press(page, '[title="Delete all"]')
        await until(page, () => document.body.innerText.includes('Drop zone'))
        let s = await live(page)
        assert.deepEqual([s.playing, s.timer], [0, 0])

        assert.deepEqual(errors, [])
        assert.deepEqual(requests, [])
    })

    it('播畢接下一首, 末首後回到第1首; 點進度條跳轉', async function() {
        let { page, errors } = await open({ items: [tone('a', 400), tone('b', 3000)] })
        await page.mouse.click(200, 160) //第1列
        await untilNow(page, 'a.wav', 1)
        await untilNow(page, 'b.wav', 2)
        let r = await page.evaluate(() => {
            let v = window.vm.$refs.ap.$refs.barPanel.getBoundingClientRect()
            return { x: v.left + v.width * 0.9, y: v.top + v.height / 2 }
        })
        await page.mouse.click(r.x, r.y)
        await until(page, () => {
            let el = window.vm.$refs.ap.$refs.barPanel
            return el.firstElementChild.getBoundingClientRect().width / el.getBoundingClientRect().width > 0.89
        })
        await untilNow(page, 'a.wav', 3)
        assert.deepEqual(errors, [])
    })

    it('音源不存在: 顯示提示並發出play-error, 停在該曲目而不跳下一首, 版面不變; 再點該列即重試, 播放他首即清除', async function() {
        let { page, errors } = await open({ items: [{ name: 'missing.wav', url: '/none.wav' }, tone('b', 3000)] })
        let layout = () => page.evaluate(() => [...document.querySelectorAll('tr, [title="Play"], [title="Delete all"]')].map((v) => {
            let r = v.getBoundingClientRect()
            return [r.top, r.left, r.width, r.height].join()
        }))
        await until(page, () => document.querySelector('tr').getBoundingClientRect().width === 400) //待捲動面板量測完成
        let old = await layout()
        let row = (i) => page.locator('tr').nth(i).locator('td').nth(1).click()
        for (let n = 1; n <= 2; n++) {
            await row(0)
            await until(page, (n) => window.evs.length === n, n)
            let v = await ui(page)
            assert.match(v.text, /Unable to play this file\./)
            assert.equal(v.now, 'missing.wav')
            assert.equal(v.titles.includes('Play'), true)
        }
        await sleep(500)
        assert.deepEqual(await page.evaluate(() => window.evs), Array.from({ length: 2 }, () => ({ name: 'missing.wav', url: '/none.wav', isError: true })))
        assert.deepEqual([(await ui(page)).now, (await live(page)).nStart, (await live(page)).timer], ['missing.wav', 0, 0])
        assert.deepEqual(await layout(), old)

        //提示看得到且不與進度條、按鈕重疊
        let r = await page.evaluate(() => {
            let rect = (v) => v.getBoundingClientRect()
            let hint = rect(document.querySelector('[title="Unable to play this file."]'))
            return { h: hint.height, top: hint.top - rect(window.vm.$refs.ap.$refs.barPanel).bottom, bottom: rect(document.querySelector('[title="Play"]')).top - hint.bottom }
        })
        assert.equal(r.h, 14)
        assert.ok(r.top >= 0 && r.bottom >= 0, JSON.stringify(r))

        await row(1)
        await untilNow(page, 'b.wav', 1)
        assert.doesNotMatch((await ui(page)).text, /Unable to play/)
        assert.deepEqual(errors, [])
    })

    it('拖入磁碟上之檔案與資料夾: 自動播放第1首; 非音訊者顯示提示; 刪除時釋放物件網址', async function() {
        let fd = path.join(e2e.fd, 'drop')
        fs.mkdirSync(path.join(fd, 'dir'), { recursive: true })
        for (let fn of ['X.WAV', 'y.wav', 'dir/z.wav']) {
            fs.writeFileSync(path.join(fd, fn), genWav(3000))
        }
        for (let fn of ['note.txt', 'dir/cover.jpg']) {
            fs.writeFileSync(path.join(fd, fn), 'none')
        }
        let to = (...fns) => fns.map((v) => path.join(fd, v))
        let { page, errors } = await open({ items: [] })

        await dropPaths(page, to('note.txt'))
        await until(page, () => document.body.innerText.includes('No audio file found.'))
        assert.match((await ui(page)).text, /Drop zone/)

        await dropPaths(page, to('X.WAV', 'dir', 'note.txt'))
        await untilNow(page, 'X.WAV', 1)
        let v = await ui(page)
        assert.deepEqual(v.rows, ['X.WAV', 'z.wav'])
        assert.doesNotMatch(v.text, /No audio file/)

        await dropPaths(page, to('y.wav'))
        await until(page, () => document.querySelectorAll('tr').length === 3)
        await dropPaths(page, to('note.txt'))
        await until(page, () => document.body.innerText.includes('No audio file found.'))
        assert.deepEqual((await ui(page)).rows, ['X.WAV', 'z.wav', 'y.wav'])
        let s = await live(page)
        assert.deepEqual([s.url, s.playing, s.nStart], [3, 1, 1])

        await press(page, 'tr:nth-child(1)')
        await untilNow(page, 'z.wav', 2)
        assert.equal((await live(page)).url, 2)
        await press(page, '[title="Delete all"]')
        await until(page, () => window.__live.url.size === 0 && window.__live.playing.size === 0)
        assert.deepEqual(errors, [])
    })

    it('連續換曲後只有1個進度計時器, 停止後為0', async function() {
        let { page, errors } = await open({ items: [tone('a', 3000), tone('b', 3000)] })
        for (let i = 0; i < 6; i++) {
            await page.locator('tr').nth(i % 2).locator('td').nth(1).click()
            await untilNow(page, ['a.wav', 'b.wav'][i % 2], i + 1)
        }
        let s = await live(page)
        assert.deepEqual([s.playing, s.timer], [1, 1])
        await press(page, '[title="Delete all"]')
        assert.equal((await live(page)).timer, 0)
        assert.deepEqual(errors, [])
    })

    it('清單往下捲時選單區下方有陰影, 捲回頂端與清單換新後消失', async function() {
        let items = Array.from({ length: 30 }, (_, i) => tone(`s${i + 1}`, 1000))
        let { page, errors } = await open({ items })
        let shadow = () => page.evaluate(() => getComputedStyle(window.vm.$refs.ap.$refs.menuPanel).boxShadow !== 'none')
        let untilShadow = (b) => until(page, (b) => (getComputedStyle(window.vm.$refs.ap.$refs.menuPanel).boxShadow !== 'none') === b, b)
        assert.equal(await shadow(), false)
        await page.mouse.move(200, 400)

        await page.mouse.wheel(0, 300)
        await untilShadow(true)
        await page.mouse.wheel(0, -300)
        await untilShadow(false)

        //捲動後刪除全部, 再給曲目: 新清單位於頂端
        await page.mouse.wheel(0, 300)
        await untilShadow(true)
        await press(page, '[title="Delete all"]')
        await until(page, () => document.body.innerText.includes('Drop zone'))
        await page.evaluate((items) => {
            window.vm.items = items
        }, items.slice(0, 20))
        await until(page, () => document.querySelectorAll('tr').length === 20)
        await sleep(500)
        assert.equal(await shadow(), false)
        assert.deepEqual(errors, [])
    })

    it('移除元件: 停止播放並釋放計時器與物件網址; 拖入或更新items後於同一輪即移除者不建立網址、不播放', async function() {
        let fp = path.join(e2e.fd, 'x.wav')
        fs.writeFileSync(fp, genWav(3000))
        let state = async (page) => {
            let v = await live(page)
            return { ...v, timeout: await page.evaluate(() => window.__live.timeout.size) }
        }

        let c = await open({ items: [] })
        await dropPaths(c.page, [fp])
        await untilNow(c.page, 'x.wav', 1)
        await c.page.evaluate(() => {
            window.vm.show = false
        })
        await until(c.page, () => window.__live.playing.size === 0)
        await sleep(300)
        assert.deepEqual(await state(c.page), { playing: 0, nStart: 1, timer: 0, url: 0, nUrl: 1, timeout: 0 })

        let d = await open({ items: [] })
        await d.page.evaluate(() => window.vm.$refs.ap.$el.addEventListener('drop', () => { //晚於元件自己之drop監聽, 故已開始讀取檔案
            window.vm.items = [{ name: 'a.wav', url: '/tone.wav?ms=1000' }]
            window.vm.show = false
        }))
        await dropPaths(d.page, [fp])
        await until(d.page, () => !window.vm.$refs.ap)
        await sleep(500)
        assert.deepEqual(await state(d.page), { playing: 0, nStart: 0, timer: 0, url: 0, nUrl: 0, timeout: 0 })
        assert.deepEqual([...c.errors, ...d.errors], [])
    })

    it('瀏覽器尚未允許發聲時開始播放者不顯示失敗, 使用者點擊頁面後發聲1次', async function() {
        //由頁面自己之腳本起播與回報, 不呼叫page.evaluate: 其執行視同使用者操作, 會解除限制
        let script = `
            let report = (k) => console.log(JSON.stringify({ k, nStart: __live.nStart, now: document.querySelector('input').value, text: document.body.innerText }))
            vm.$refs.ap.adPlay(0)
            setTimeout(() => report('before'), 800)
            document.addEventListener('mouseup', () => setTimeout(() => report('after'), 800))
        `
        let { page, errors } = await open({ quiet: true, items: [tone('a', 3000)], script })
        let msg = async (k) => {
            let m = await page.waitForEvent('console', { predicate: (m) => m.text().includes(`"k":"${k}"`), timeout: 10000 })
            return JSON.parse(m.text())
        }
        let v = await msg('before')
        assert.deepEqual([v.nStart, v.now], [0, 'a.wav'])
        assert.doesNotMatch(v.text, /Unable to play/)
        let pm = msg('after')
        await page.mouse.click(700, 600)
        v = await pm
        assert.equal(v.nStart, 1)
        assert.doesNotMatch(v.text, /Unable to play/)
        assert.deepEqual(errors.filter((s) => !s.includes('AudioContext was not allowed to start')), [])
    })

})
