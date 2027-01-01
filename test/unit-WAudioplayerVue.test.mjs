import assert from 'node:assert/strict'
import loadVue from './tools/loadVue.mjs'


//以真Vue掛載元件, 播放器為替身: 驗父層改變items、拖入檔案、點擊各按鈕與各列、播放器事件後之清單、播放器呼叫與畫面文字
//spec: README〈用法〉〈曲目清單之更新〉〈可接受之副檔名〉〈播放失敗與拖入失敗〉, 規則帳本R1~R9


describe('unit WAudioplayerVue', function() {

    let kit = null
    let cs = []

    before(async function() {
        kit = await loadVue()
    })

    after(function() {
        kit.restore()
    })

    afterEach(function() {
        cs.splice(0).forEach((c) => c.destroy())
    })

    //mount, 掛載並清空掛載期間之紀錄
    let mount = (...args) => {
        let c = kit.mount(...args)
        cs.push(c)
        return c
    }
    let tick = () => kit.Vue.nextTick()
    let items = (s) => s.split('').map((v) => ({ name: `${v}.mp3`, url: `./${v}.mp3` }))

    //names, 畫面各列之曲名, 並核對畫面與元件之資料相同
    let names = (c) => {
        let trs = c.vm.$el.all().filter((v) => v.tagName === 'TR')
        let rs = trs.map((v, i) => cell(c, i).textContent.trim())
        assert.deepEqual(rs, c.ap.list.map((v) => v.name.trim()))
        return rs.map((v) => v.replace('.mp3', '')).join('')
    }

    //hints, 提示元素(以顏色辨認)之文字與標題
    let hints = (c) => c.vm.$el.all().filter((v) => v.style.color === '#f26').map((v) => [v.textContent, v.attrs.title])

    //state, 目前曲目之名稱與播放狀態
    let state = (c) => {
        let i = c.ap.iPlayItem
        return [i === null ? null : c.ap.list[i].name.replace('.mp3', ''), c.ap.cPlayMode]
    }

    //played, 自上次呼叫後之播放器動作與物件網址動作, 換曲前後重複之stop不計
    let played = (c) => {
        return c.log.splice(0).map((v) => v.join(' ')).filter((v) => v !== 'stop')
    }
    let click = async (el) => {
        el.fire('click')
        await tick()
    }
    let btn = (c, title) => c.titled(title).all().at(-1) //標題所在元素內最深之元素(圖示之path), 點擊由此往上冒泡
    let td = (c, i, k) => c.row(i).childNodes.filter((v) => v.tagName === 'TD')[k] //各格之間另有空白文字節點
    let del = (c, i) => td(c, i, 2).all().at(-1)
    let cell = (c, i) => td(c, i, 1)
    let playing = (c) => c.vm.$el.all().find((v) => v.tagName === 'INPUT').value
    let count = (s, a) => s.split(a).length - 1

    describe('按鈕', function() {

        it('清單非空時各按鈕皆有圖示, 圖示路徑各異; 按鈕依README所列功能作用', async function() {
            let c = mount({ items: items('ab') })
            let ds = () => c.vm.$el.all().filter((v) => v.tagName === 'PATH').map((v) => v.attrs.d)
            assert.equal(ds().length, 7) //播放、循環、單曲、隨機、刪除全部, 與2列各1個刪除
            assert.ok(ds().every((d) => /^M[\d.]/.test(d)))
            assert.equal(new Set(ds()).size, 6)

            let dPlay = btn(c, 'Play').attrs.d
            await click(btn(c, 'Play'))
            assert.deepEqual(played(c), ['play ./a.mp3 mp3'])
            assert.equal(c.titled('Play'), undefined)
            assert.notEqual(btn(c, 'Pause').attrs.d, dPlay)

            await click(btn(c, 'Pause'))
            assert.deepEqual(played(c), ['pause'])
            assert.deepEqual(state(c), ['a', 'pause'])

            await click(btn(c, 'Play'))
            assert.deepEqual(played(c), ['resume'])
            assert.deepEqual(state(c), ['a', 'play'])

            for (let [title, mode] of [['Repeat play', 'repeat'], ['Random play', 'random'], ['Loop play', 'loop']]) {
                await click(btn(c, title))
                assert.equal(c.ap.cPlayNextMode, mode)
            }

            await click(del(c, 1))
            assert.equal(names(c), 'a')
            await click(btn(c, 'Delete all'))
            assert.equal(names(c), '')
            assert.match(c.text(), /Drop zone/)
        })

        it('目前之播放方式以點擊狀態顏色顯示, 其餘為一般顏色', async function() {
            let c = mount({ items: items('ab') }, (d) => ({ items: d.items, menuIconColor: '#111111', menuIconColorActive: '#222222' }))
            let kp = { loop: 'Loop play', repeat: 'Repeat play', random: 'Random play' }
            for (let mode of ['repeat', 'random', 'loop']) {
                await click(btn(c, kp[mode]))
                for (let k in kp) {
                    let svg = c.titled(kp[k]).all().find((v) => v.tagName === 'SVG')
                    assert.equal(svg.style.fill, k === mode ? '#222222' : '#111111', `${mode}時之${k}`)
                }
            }
        })

        it('停止時按播放鈕: 未選取者播放第1首, 有選取者重播該首', async function() {
            let c = mount({ items: items('abc') })
            await click(btn(c, 'Play'))
            assert.deepEqual(played(c), ['play ./a.mp3 mp3'])
            c.wh.emit('error', { err: new Error('loaderror') })
            await tick()
            await click(btn(c, 'Play'))
            assert.deepEqual(played(c), ['play ./a.mp3 mp3'])
            await click(cell(c, 2))
            played(c)
            c.wh.emit('error', { err: new Error('loaderror') })
            await tick()
            await click(btn(c, 'Play'))
            assert.deepEqual(played(c), ['play ./c.mp3 mp3'])
        })

        it('點目前曲目之列: 播放中與暫停中不動作, 停止時重播; 游標只於可點時為手指', async function() {
            let c = mount({ items: items('ab') })
            let cursors = () => [0, 1].map((i) => c.row(i).style.cursor || '')
            assert.deepEqual(cursors(), ['pointer', 'pointer'])
            await click(cell(c, 1))
            assert.deepEqual(played(c), ['play ./b.mp3 mp3'])
            assert.deepEqual(cursors(), ['pointer', ''])
            await click(cell(c, 1))
            assert.deepEqual(played(c), [])
            c.ap.adPause()
            played(c)
            await click(cell(c, 1))
            assert.deepEqual(played(c), [])
            assert.deepEqual(state(c), ['b', 'pause'])
            c.wh.emit('error', { err: new Error('playerror') })
            await tick()
            assert.deepEqual(cursors(), ['pointer', 'pointer'])
            await click(td(c, 1, 0))
            assert.deepEqual(played(c), ['play ./b.mp3 mp3'])
        })

        it('進度條: 依點擊處之比例跳轉; 換曲時進度與時間歸零; 底色、顏色依設定, 寬度為播放之百分比', async function() {
            let c = mount({ items: items('ab') }, (d) => ({ items: d.items, barBackgroundColor: '#123456', barColor: '#654321' }))
            //bar, 進度條外框之底色, 進度條之顏色與寬度
            let bar = () => {
                let [outer, inner] = [c.ap.$refs.barPanel, c.ap.$refs.barPanel.all()[1]]
                return [outer.style.background, inner.style.background, inner.style.width]
            }
            assert.deepEqual(bar(), ['#123456', '#654321', '0%'])
            c.ap.adPlay(0)
            c.wh.emit('refresh', { prog: 40, timeShow: '00:02/00:05' })
            await tick()
            assert.match(c.text(), /00:02\/00:05/)
            assert.equal(c.ap.barWidth, 40)
            assert.deepEqual(bar(), ['#123456', '#654321', '40%'])
            played(c)
            c.ap.$refs.barPanel.clientWidth = 200
            c.ap.$refs.barPanel.fire('click', { offsetX: 50 })
            assert.deepEqual(played(c), ['seek 0.25'])
            c.ap.adPlay(1)
            assert.deepEqual([c.ap.barWidth, c.ap.cPlayTime], [0, ''])
        })

        it('各列之高度與文字顏色依設定: 目前曲目、滑鼠移入者、其餘各有其色', async function() {
            let c = mount({ items: items('ab') }, (d) => ({ items: d.items, itemHeightMin: 52, itemTextColor: '#111111', itemTextColorHover: '#222222', itemTextColorActive: '#333333' }))
            let colors = async () => {
                await tick()
                return [0, 1].map((i) => c.row(i).style.color)
            }
            assert.deepEqual([0, 1].map((i) => c.row(i).style.height), ['52px', '52px'])
            assert.deepEqual(await colors(), ['#111111', '#111111'])
            c.row(1).fire('mouseenter')
            assert.deepEqual(await colors(), ['#111111', '#222222'])
            c.ap.adPlay(0)
            c.row(0).fire('mouseenter')
            assert.deepEqual(await colors(), ['#333333', '#222222'])
            c.row(1).fire('mouseleave')
            assert.deepEqual(await colors(), ['#333333', '#111111'])
        })

        it('barHeight與itemHeightMin: 有效數字(含數字字串與0)照用, 無效值取宣告之預設; 其後之更新亦同', async function() {
            let { barHeight, itemHeightMin } = kit.Cmp.props
            assert.deepEqual([barHeight.default, itemHeightMin.default], [6, 48])
            //heights, 進度條外框、進度條、曲目列之高度
            let heights = (c) => [c.ap.$refs.barPanel, c.ap.$refs.barPanel.all()[1], c.row(0)].map((v) => v.style.height)
            let bads = [undefined, null, '', ' ', '10px', 'abc', '0x10', -1, '-1', NaN, Infinity, true, {}, [5], () => 5]
            let goods = [[0, '0px'], [4, '4px'], [12.5, '12.5px'], ['10', '10px'], [' 10 ', '10px']]
            let c = mount({ items: items('a'), h: 20 }, (d) => ({ items: d.items, barHeight: d.h, itemHeightMin: d.h }))
            assert.deepEqual(heights(c), ['20px', '20px', '20px'])
            for (let [i, [v, h]] of [...bads.map((v) => [v, null]), ...goods].entries()) {
                let want = h === null ? ['6px', '6px', '48px'] : [h, h, h]
                assert.deepEqual(heights(mount({ items: items('a') }, (d) => ({ items: d.items, barHeight: v, itemHeightMin: v }))), want, `第${i}個`)
                c.vm.h = v
                await tick()
                assert.deepEqual(heights(c), want, `更新為第${i}個`)
            }
        })

    })

    describe('items之更新', function() {

        it('初次繪製即有清單而不自動播放', function() {
            let c = mount({ items: items('ab') })
            assert.equal(names(c), 'ab')
            assert.deepEqual(state(c), [null, 'stop'])
            assert.deepEqual(played(c), [])
            assert.equal(playing(c), `It's time to play...`)
        })

        it('內容不同者整批換新, []即清空; 就地增減與修改亦反映', async function() {
            let c = mount({ items: items('ab') })
            let to = async (f) => {
                f()
                await tick()
                return names(c)
            }
            assert.equal(await to(() => {
                c.vm.items = items('ac')
            }), 'ac')
            assert.equal(await to(() => {
                c.vm.items.push(...items('d'))
            }), 'acd')
            assert.equal(await to(() => {
                c.vm.items.splice(1, 1)
            }), 'ad')
            assert.equal(await to(() => {
                c.vm.items[0].name = 'e.mp3'
            }), 'ed')
            assert.equal(await to(() => {
                c.vm.items[0].url = './new.mp3'
            }), 'ed')
            assert.equal(c.ap.list[0].src, './new.mp3')
            assert.equal(await to(() => {
                c.vm.items = []
            }), '')
        })

        it('內容相同者不更新: 父層重繪給陣列字面值、換成同內容之新陣列、改其他欄位, 皆不補回使用者已刪除之曲目', async function() {
            let c = mount({ id: 1, url: './a.mp3' }, (d) => ({ items: [{ name: 'a.mp3', url: d.url, id: d.id }, ...items('b')] }))
            c.ap.adPlay(1)
            c.ap.deleteItem(0)
            played(c)
            for (let i = 0; i < 3; i++) {
                c.vm.n++
                await tick()
            }
            c.vm.id = 2
            await tick()
            assert.equal(names(c), 'b')
            assert.deepEqual(state(c), ['b', 'play'])
            assert.deepEqual(played(c), [])
            c.vm.url = './a2.mp3'
            await tick()
            assert.equal(names(c), 'ab') //對照: 內容確有改變者更新
        })

        it('刪除全部後給相同內容不重新載入, 先給[]再給者重新載入', async function() {
            let c = mount({ items: items('ab') })
            await click(btn(c, 'Delete all'))
            c.vm.items = items('ab')
            await tick()
            assert.equal(names(c), '')
            c.vm.items = []
            await tick()
            c.vm.items = items('ab')
            await tick()
            assert.equal(names(c), 'ab')
        })

        it('使用者拖曳加入者保留並接在其後', async function() {
            let c = mount({ items: items('ab') })
            await c.drop(['x.mp3', 'y.mp3'])
            assert.equal(names(c), 'abxy')
            c.vm.items = items('c')
            await tick()
            assert.equal(names(c), 'cxy')
            c.vm.items = []
            await tick()
            assert.equal(names(c), 'xy')
            assert.equal(count(played(c).join(), 'revoke'), 0)
        })

        for (let mode of ['play', 'pause']) {
            it(`${mode}中之曲目仍在者繼續而不重新載入, 位置改指新處; 不在者停止並回到未選取`, async function() {
                let c = mount({ items: items('ab') })
                c.ap.adPlay(1)
                c.wh.emit('refresh', { prog: 40, timeShow: '00:02/00:05' })
                if (mode === 'pause') {
                    c.ap.adPause()
                }
                c.log.length = 0

                c.vm.items = items('cdb')
                await tick()
                assert.deepEqual(state(c), ['b', mode])
                assert.equal(c.ap.iPlayItem, 2)
                assert.equal(c.ap.barWidth, 40)
                assert.equal(playing(c), 'b.mp3')
                assert.deepEqual(c.log, []) //含stop在內皆未呼叫

                c.vm.items = [{ name: 'b.mp3', url: './other.mp3' }, { name: 'z.mp3', url: './b.mp3' }] //只有name或只有url相同者不算同一首
                await tick()
                assert.deepEqual(state(c), [null, 'stop'])
                assert.deepEqual(c.log, [['stop']])
                assert.deepEqual([c.ap.barWidth, c.ap.cPlayTime], [0, ''])
                assert.equal(playing(c), `It's time to play...`)
            })
        }

        it('播放中之拖曳檔案不受items更新影響', async function() {
            let c = mount({ items: items('ab') })
            await c.drop(['x.mp3'])
            c.ap.adPlay(2)
            c.log.length = 0
            c.vm.items = items('a')
            await tick()
            assert.deepEqual(state(c), ['x', 'play'])
            assert.equal(c.ap.iPlayItem, 1)
            assert.deepEqual(c.log, [])
        })

        it('同一曲目重複列出時, 位置取原本之第幾個; 個數不足者取最後一個', async function() {
            let c = mount({ items: items('aba') })
            c.ap.adPlay(2)
            c.vm.items = items('caba')
            await tick()
            assert.equal(c.ap.iPlayItem, 3)
            c.vm.items = items('bacd')
            await tick()
            assert.equal(c.ap.iPlayItem, 1)
        })

        it('播放失敗之提示於該曲目仍在時保留, 不在時清除', async function() {
            let c = mount({ items: items('ab') })
            c.ap.adPlay(0)
            c.wh.emit('error', { err: new Error('loaderror') })
            c.vm.items = items('cab')
            await tick()
            assert.match(c.text(), /Unable to play this file\./)
            c.vm.items = items('cb')
            await tick()
            assert.doesNotMatch(c.text(), /Unable to play/)
        })

        it('拖入失敗之提示於items給予曲目後清除', async function() {
            let c = mount({ items: [] })
            await c.drop(['note.txt'])
            assert.match(c.text(), /No audio file found\./)
            c.vm.items = items('a')
            await tick()
            assert.equal(names(c), 'a')
            assert.doesNotMatch(c.text(), /No audio file/)
        })

        it('無效值: 非陣列視為[], 無效元素(含陣列之空洞)略過而其餘照列', async function() {
            let A = { name: 'a.mp3', url: './a.mp3' }
            let bads = ['abc.mp3', { a: A }, 5, null]
            for (let v of bads) {
                assert.equal(names(mount({ items: v })), '', String(v))
            }
            let holes = [A, , ...items('b')] // eslint-disable-line no-sparse-arrays
            assert.equal(names(mount({ items: holes })), 'ab')
            let vs = [null, undefined, 'c.mp3', 5, [], { name: 'c.mp3' }, { url: './c.mp3' }, { name: '', url: './c.mp3' }, { name: 'c.mp3', url: '' }, { name: 5, url: './c.mp3' }, { name: 'c.mp3', url: 5 }]
            let c = mount({ items: [A, ...vs, ...items('b')] })
            assert.equal(names(c), 'ab')
            c.vm.items = 'abc.mp3'
            await tick()
            assert.equal(names(c), '')
        })

    })

    describe('副檔名', function() {

        let parse = (name) => {
            let list = mount({ items: [{ name, url: './u' }] }).ap.list
            assert.ok(list.length <= 1, `一項至多列入一次: ${name}`)
            return list.length > 0 ? [list[0].name, list[0].ext] : null
        }

        it('不分大小寫, 交給播放器者為小寫; 不計頭尾空白, 畫面仍顯示原名', function() {
            assert.deepEqual(parse('SONG.MP3'), ['SONG.MP3', 'mp3'])
            assert.deepEqual(parse('a.b.Wav'), ['a.b.Wav', 'wav'])
            assert.deepEqual(parse(' a.mp3 '), [' a.mp3 ', 'mp3'])
            assert.deepEqual(parse('.mp3'), ['.mp3', 'mp3'])
        })

        it('無副檔名、非音訊者不列入', function() {
            for (let name of ['mp3', 'a', 'a.', 'a.txt', 'a.mp3.txt', ' ', 'dir.mp3/a', 'https://example.com/']) {
                assert.equal(parse(name), null, name)
            }
        })

        it('name為路徑或網址者顯示檔名; 副檔名取自查詢字串與錨點之前, ?與#為檔名之字元者亦可', function() {
            assert.deepEqual(parse('C:\\music\\a.mp3'), ['a.mp3', 'mp3'])
            assert.deepEqual(parse('https://example.com/m/a.mp3'), ['a.mp3', 'mp3'])
            assert.deepEqual(parse('a.mp3?x=1'), ['a.mp3?x=1', 'mp3'])
            assert.deepEqual(parse('https://example.com/m/a.MP3?p=/b/c.wav#t'), ['a.MP3?p=/b/c.wav#t', 'mp3'])
            assert.deepEqual(parse('a.ogg#t=5'), ['a.ogg#t=5', 'ogg'])
            assert.deepEqual(parse('Song #1.mp3'), ['Song #1.mp3', 'mp3'])
            assert.deepEqual(parse('Why?.mp3'), ['Why?.mp3', 'mp3'])
            assert.deepEqual(parse('get.php?file=b.wav'), ['get.php?file=b.wav', 'wav'])
            assert.equal(parse('a.txt?x=1'), null)
        })

        it('name有多個?或#者, 依序試至各個?、#之前, 以第一個得到音訊副檔名者為準', function() {
            assert.deepEqual(parse('a?b.mp3?c'), ['a?b.mp3?c', 'mp3'])
            assert.deepEqual(parse('Song #1.mp3#t=5'), ['Song #1.mp3#t=5', 'mp3'])
            assert.deepEqual(parse('??a#.OGG?#'), ['??a#.OGG?#', 'ogg'])
            assert.deepEqual(parse('a?b.mp3?c.wav'), ['a?b.mp3?c.wav', 'mp3'])
            assert.deepEqual(parse('https://example.com/get.php?file=/m/b.wav&x=1#t'), null)
            assert.deepEqual(parse('https://example.com/get.php?file=/m/b.wav#t'), ['b.wav#t', 'wav'])
            for (let name of ['?', '#?', 'a?b?c', 'a.txt?b.txt?c.txt', 'mp3?mp3?mp3']) {
                assert.equal(parse(name), null, name)
            }
        })

        it('拖入之檔案亦同, 惟為真檔名故?與#不視為網址之分隔', async function() {
            let c = mount({ items: [] })
            await c.drop(['A.MP3', ' b.wav ', 'Song #1.mp3', 'mp3', 'c.mp3?x=1'])
            assert.deepEqual(c.ap.list.map((v) => [v.name, v.ext]), [['A.MP3', 'mp3'], [' b.wav ', 'wav'], ['Song #1.mp3', 'mp3']])
            assert.deepEqual(played(c).filter((v) => v.startsWith('play')), ['play blob:A.MP3#1 mp3'].map((v) => v.replace('#1', `#${c.ap.list[0].src.split('#')[1]}`)))
        })

    })

    describe('拖入檔案', function() {

        it('未播放過者自動播放第1首, 播放中者只加入; 資料夾取其內全部音訊檔', async function() {
            let c = mount({ items: [] })
            await c.drop([{ folder: 'dir', files: ['x.mp3', 'cover.jpg', 'y.mp3'] }])
            assert.equal(names(c), 'xy')
            assert.deepEqual(state(c), ['x', 'play'])
            c.log.length = 0
            await c.drop(['z.mp3', 'note.txt'])
            assert.equal(names(c), 'xyz')
            assert.deepEqual(state(c), ['x', 'play'])
            assert.deepEqual(c.log.map((v) => v[0]), ['create'])
        })

        it('皆非音訊、空資料夾、文字: 清單與狀態不變並顯示提示, 空清單與非空清單皆然', async function() {
            for (let v of ['note.txt', { folder: 'dir', files: [] }]) {
                let c = mount({ items: [] })
                await c.drop([v])
                assert.equal(count(c.text(), 'No audio file found.'), 1)
                assert.deepEqual(state(c), [null, 'stop'])
                await c.drop(['x.mp3'])
                assert.deepEqual(state(c), ['x', 'play']) //之後拖入有效檔案仍自動播放
                assert.equal(count(c.text(), 'No audio file found.'), 0)
            }
            let c = mount({ items: items('ab') })
            c.ap.adPlay(1)
            c.log.length = 0
            await c.drop([])
            assert.equal(names(c), 'ab')
            assert.deepEqual(state(c), ['b', 'play'])
            assert.deepEqual(c.log, [])
            assert.equal(count(c.text(), 'No audio file found.'), 1)
            c.ap.adPlay(0)
            await tick()
            assert.equal(count(c.text(), 'No audio file found.'), 0) //播放即清除
        })

        it('播放中拖入有效檔案時清除先前之提示', async function() {
            let c = mount({ items: items('ab') })
            c.ap.adPlay(1)
            await c.drop(['note.txt'])
            assert.match(c.text(), /No audio file found\./)
            await c.drop(['x.mp3'])
            assert.doesNotMatch(c.text(), /No audio file found\./)
        })

        it('沒有提示時畫面不留提示之元素; 清單非空時提示另以標題給全文', async function() {
            let c = mount({ items: [] })
            assert.deepEqual(hints(c), [])
            await c.drop(['note.txt'])
            assert.deepEqual(hints(c), [['No audio file found.', undefined]])
            c.vm.items = items('a')
            await tick()
            assert.deepEqual(hints(c), [])
            await c.drop(['note.txt'])
            assert.deepEqual(hints(c), [['No audio file found.', 'No audio file found.']])
        })

        it('提示文字可由textDropNoAudio指定', async function() {
            let c = mount({ items: [] }, (d) => ({ items: d.items, textDropNoAudio: '找不到音訊檔案' }))
            await c.drop(['note.txt'])
            assert.match(c.text(), /找不到音訊檔案/)
        })

        it('讀取失敗: 只顯示訊息文字, 不輸出至console', async function() {
            let c = mount({ items: [] })
            let logs = []
            let { log } = console
            console.log = (...args) => logs.push(args)
            try {
                for (let [err, text] of [[new Error('can not read'), 'can not read'], ['plain text', 'plain text'], [{ message: 'from object' }, 'from object']]) {
                    c.ap.dropError(err)
                    await tick()
                    assert.equal(c.text().includes(text), true, text)
                    assert.doesNotMatch(c.text(), /\{|Error:/)
                }
            }
            finally {
                console.log = log
            }
            assert.deepEqual(logs, [])
        })

        it('讀取失敗由拖曳區之drop-error事件送達', async function() {
            let c = mount({ items: items('a') })
            let bad = { isFile: false, isDirectory: true, name: 'dir', fullPath: '/dir', createReader: () => ({ readEntries: (ok, fail) => fail(new Error('folder denied')) }) }
            c.ap.$el.fire('drop', { dataTransfer: { files: [{ name: 'dir', type: '' }], items: [{ kind: 'file', webkitGetAsEntry: () => bad }] } })
            await new Promise((resolve) => setTimeout(resolve, 20))
            assert.match(c.text(), /folder denied/)
            assert.equal(names(c), 'a')
        })

    })

    describe('播放失敗', function() {

        it('停在該曲目並顯示提示, 發出play-error, 不自動跳下一首; 重試時清除提示', async function() {
            let evs = []
            let c = mount({ items: items('ab') }, undefined, () => ({ 'play-error': (m) => evs.push(m) }))
            c.ap.adPlay(0)
            c.wh.emit('refresh', { prog: 40, timeShow: '00:02/00:05' })
            played(c)
            let err = new Error('loaderror')
            c.wh.emit('error', { err })
            await tick()
            assert.deepEqual(state(c), ['a', 'stop'])
            assert.deepEqual([c.ap.barWidth, c.ap.cPlayTime], [0, ''])
            assert.match(c.text(), /Unable to play this file\./)
            assert.equal(playing(c), 'a.mp3')
            assert.deepEqual(played(c), [])
            assert.equal(evs.length, 1)
            assert.deepEqual({ name: evs[0].name, url: evs[0].url }, { name: 'a.mp3', url: './a.mp3' })
            assert.ok(evs[0].err === err)

            await click(cell(c, 0))
            assert.deepEqual(played(c), ['play ./a.mp3 mp3'])
            assert.deepEqual(state(c), ['a', 'play'])
            assert.doesNotMatch(c.text(), /Unable to play/)
        })

        it('提示文字可由textPlayError指定', async function() {
            let c = mount({ items: items('a') }, (d) => ({ items: d.items, textPlayError: '無法播放此檔案' }))
            c.ap.adPlay(0)
            c.wh.emit('error', { err: new Error('loaderror') })
            await tick()
            assert.match(c.text(), /無法播放此檔案/)
        })

        it('失敗通知送達時已無目前曲目者不動作', async function() {
            let evs = []
            let c = mount({ items: items('ab') }, undefined, () => ({ 'play-error': (m) => evs.push(m) }))
            c.wh.emit('error', { err: new Error('can not play') })
            await tick()
            assert.deepEqual(evs, [])
            assert.doesNotMatch(c.text(), /Unable to play/)
            assert.deepEqual(state(c), [null, 'stop'])
        })

    })

    describe('播放下一首', function() {

        it('播畢: 循環者依序並於末首後回到第1首, 單曲者重播', function() {
            let c = mount({ items: items('ab') })
            c.ap.adPlay(0)
            played(c)
            c.wh.emit('end')
            c.wh.emit('end')
            assert.deepEqual(played(c), ['play ./b.mp3 mp3', 'play ./a.mp3 mp3'])
            c.ap.cPlayNextMode = 'repeat'
            c.wh.emit('end')
            assert.deepEqual(played(c), ['play ./a.mp3 mp3'])
        })

        it('隨機: 取其餘各首而不重複目前者, 各首皆可能取得', function() {
            let c = mount({ items: items('abcd') })
            for (let n = 1; n <= 4; n++) {
                for (let i = 0; i < n; i++) {
                    let rs = new Set(Array.from({ length: 200 }, () => c.ap.randomItemEx(i, n)))
                    let exp = n === 1 ? [0] : [0, 1, 2, 3].filter((v) => v < n && v !== i)
                    assert.deepEqual([...rs].sort(), exp, `n=${n} i=${i}`)
                }
                let rs = new Set(Array.from({ length: 200 }, () => c.ap.randomItem(n)))
                assert.deepEqual([...rs].sort(), [0, 1, 2, 3].filter((v) => v < n))
            }
            c.ap.cPlayNextMode = 'random'
            let nexts = {}
            c.ap.adPlay(1)
            for (let i = 0; i < 400; i++) {
                let [name] = state(c)
                c.wh.emit('end')
                nexts[name] = (nexts[name] || new Set()).add(state(c)[0])
            }
            for (let name of 'abcd') { //某一首未出現之機率低於10的-13次方
                assert.deepEqual([...nexts[name]].sort(), [...'abcd'].filter((v) => v !== name), name)
            }
        })

        it('清單為空或無此曲目時不動作', function() {
            for (let mode of ['loop', 'repeat', 'random']) {
                let c = mount({ items: [] })
                c.ap.cPlayNextMode = mode
                c.ap.adPlayNext()
                c.ap.adPlay(0)
                assert.deepEqual(state(c), [null, 'stop'])
                assert.deepEqual(c.log, [])
            }
            let c = mount({ items: items('ab') })
            c.ap.adPlay(1)
            c.log.length = 0
            c.ap.adPlay(5)
            assert.deepEqual(state(c), ['b', 'play'])
            assert.deepEqual(c.log, [])
        })

    })

    describe('刪除', function() {

        it('未選取時刪除任一首仍為未選取, 之後拖入者自動播放', async function() {
            let c = mount({ items: items('abc') })
            await click(del(c, 0))
            await click(del(c, 1))
            assert.equal(names(c), 'b')
            assert.equal(c.ap.iPlayItem, null)
            await c.drop(['x.mp3'])
            assert.deepEqual(state(c), ['b', 'play'])
        })

        it('刪除目前曲目之前者位置減1, 之後者不變, 皆不影響播放', async function() {
            let c = mount({ items: items('abcd') })
            c.ap.adPlay(2)
            c.log.length = 0
            await click(del(c, 3))
            assert.deepEqual([names(c), c.ap.iPlayItem], ['abc', 2])
            await click(del(c, 0))
            assert.deepEqual([names(c), c.ap.iPlayItem], ['bc', 1])
            assert.deepEqual(state(c), ['c', 'play'])
            assert.deepEqual(c.log, [])
        })

        it('播放中刪除目前曲目者接著播下一首, 末首者回到第1首, 單曲播放者亦同', async function() {
            for (let mode of ['loop', 'repeat']) {
                let c = mount({ items: items('abc') })
                c.ap.cPlayNextMode = mode
                c.ap.adPlay(1)
                played(c)
                await click(del(c, 1))
                assert.deepEqual(played(c), ['play ./c.mp3 mp3'])
                await click(del(c, 1))
                assert.deepEqual(played(c), ['play ./a.mp3 mp3'])
                assert.deepEqual(state(c), ['a', 'play'])
            }
        })

        it('播放中刪除目前曲目而為隨機者, 其餘各首(含同一位置)皆可能取得', async function() {
            let rs = new Set()
            for (let i = 0; i < 100; i++) {
                let c = mount({ items: items('abc') })
                c.ap.cPlayNextMode = 'random'
                c.ap.adPlay(1)
                c.ap.deleteItem(1)
                rs.add(state(c)[0])
            }
            assert.deepEqual([...rs].sort(), ['a', 'c'])
        })

        for (let mode of ['pause', 'stop']) {
            it(`${mode}時刪除目前曲目: 停止原音源, 選取移到下一首而不播放; 按播放鈕才播放`, async function() {
                let c = mount({ items: items('abc') })
                c.ap.adPlay(2)
                c.wh.emit('refresh', { prog: 40, timeShow: '00:02/00:05' })
                if (mode === 'pause') {
                    c.ap.adPause()
                }
                else {
                    c.wh.emit('error', { err: new Error('loaderror') })
                }
                c.log.length = 0
                await tick()
                await click(del(c, 2))
                assert.deepEqual(state(c), ['a', 'stop'])
                assert.deepEqual(c.log, [['stop']])
                assert.deepEqual([c.ap.barWidth, c.ap.cPlayTime], [0, ''])
                assert.equal(playing(c), 'a.mp3')
                assert.doesNotMatch(c.text(), /Unable to play/)
                await click(btn(c, 'Play'))
                assert.deepEqual(played(c), ['play ./a.mp3 mp3'])
            })
        }

        it('暫停時刪除中間之目前曲目: 選取為原本之下一首', async function() {
            let c = mount({ items: items('abcd') })
            c.ap.adPlay(1)
            c.ap.adPause()
            await click(del(c, 1))
            assert.equal(names(c), 'acd')
            assert.deepEqual(state(c), ['c', 'stop'])
        })

        it('刪除全部與刪除最後一首: 停止並釋放音源, 進度與時間清空, 回到拖曳區', async function() {
            for (let f of [(c) => btn(c, 'Delete all'), (c) => del(c, 0)]) {
                let c = mount({ items: items('a') })
                c.ap.adPlay(0)
                c.wh.emit('refresh', { prog: 40, timeShow: '00:02/00:05' })
                await tick()
                c.log.length = 0
                await click(f(c))
                assert.deepEqual(c.log, [['stop']])
                assert.deepEqual(state(c), [null, 'stop'])
                assert.deepEqual([c.ap.barWidth, c.ap.cPlayTime], [0, ''])
                assert.match(c.text(), /Drop zone/)
            }
        })

    })

    describe('物件網址與銷毀', function() {

        //urls, 尚未撤銷之物件網址數
        let live = (c) => c.log.filter((v) => v[0] === 'create').length - c.log.filter((v) => v[0] === 'revoke').length

        it('刪除單曲、刪除全部、銷毀時撤銷, 且於停止使用該網址之音源之後; 來自items之網址不撤銷', async function() {
            let c = mount({ items: [{ name: 'own.mp3', url: 'blob:own' }] })
            await c.drop(['x.mp3', 'y.mp3', 'z.mp3', 'w.mp3'])
            let [, x, y, z, w] = c.ap.list.map((v) => v.src)
            c.ap.adPlay(1)
            c.log.length = 0
            c.ap.deleteItem(1)
            assert.deepEqual(c.log, [['stop'], ['play', y, 'mp3'], ['revoke', x]])
            c.log.length = 0
            c.ap.deleteItem(2)
            assert.deepEqual(c.log, [['revoke', z]])
            c.log.length = 0
            c.ap.deleteItem(0)
            assert.deepEqual(c.log, [])
            c.ap.deleteAllItems()
            assert.deepEqual(c.log, [['stop'], ['revoke', y], ['revoke', w]])

            let d = mount({ items: [{ name: 'own.mp3', url: 'blob:own' }] })
            await d.drop(['x.mp3'])
            assert.equal(live(d), 1)
            d.destroy()
            assert.equal(live(d), 0)
            assert.deepEqual(d.log.slice(-2).map((v) => v[0]), ['stop', 'revoke'])
        })

        it('只剩拖入之1首而刪除者亦撤銷', async function() {
            let c = mount({ items: [] })
            await c.drop(['x.mp3'])
            c.ap.deleteItem(0)
            assert.equal(live(c), 0)
        })

        it('銷毀後不留播放器監聽, 其後之事件不影響元件', async function() {
            let c = mount({ items: items('ab') })
            c.ap.adPlay(0)
            assert.deepEqual(c.wh.eventNames().sort(), ['end', 'error', 'refresh'])
            c.destroy()
            assert.deepEqual(c.wh.eventNames(), [])
        })

        it('建立後未掛載即銷毀者不拋錯, 其餘清理照做', function() {
            let { warnHandler, errorHandler } = kit.Vue.config
            let c = mount({ items: [] }) //取得紀錄
            let errs = []
            Object.assign(kit.Vue.config, { warnHandler: (msg) => errs.push(msg), errorHandler: (err) => errs.push(err.message) })
            try {
                c.log.length = 0
                let vm = new (kit.Vue.extend(kit.Cmp))({ propsData: { items: items('ab') } })
                assert.equal(vm.list.length, 2)
                vm.list = vm.list.concat(vm.addFiles([{ name: 'x.mp3', file: { name: 'x.mp3' } }]))
                let src = vm.list[2].src
                vm.$destroy()
                assert.deepEqual(errs, [])
                assert.deepEqual([vm._isDestroyed, vm.list, vm.iPlayItem], [true, [], null])
                assert.deepEqual(c.log, [['create', src], ['revoke', src]]) //物件網址已撤銷, 沒有播放器之動作
            }
            finally {
                Object.assign(kit.Vue.config, { warnHandler, errorHandler })
            }
        })

        it('拖入後於讀取完成前、items更新後於同一輪即移除元件: 不建立網址、不播放、不留計時器', async function() {
            let { setTimeout: st, setInterval: si } = globalThis
            let timers = []
            let c = mount({ items: items('a') })
            let p = c.drop(['x.mp3'])
            c.log.length = 0
            globalThis.setTimeout = (...args) => timers.push(args) && st(...args)
            globalThis.setInterval = (...args) => timers.push(args) && si(...args)
            try {
                c.vm.items = items('bc')
                c.vm.show = false
                c.vm.$forceUpdate()
                await tick()
            }
            finally {
                Object.assign(globalThis, { setTimeout: st, setInterval: si })
            }
            await p
            assert.deepEqual(c.log, [['stop']])
            assert.deepEqual(timers, [])
        })

    })

    it('各情境皆無Vue之警告與錯誤', async function() {
        let c = mount({ items: items('ab') })
        c.ap.adPlay(0)
        c.wh.emit('error', { err: new Error('loaderror') })
        await tick()
        await c.drop(['x.mp3'])
        await c.drop(['note.txt'])
        c.vm.items = []
        await tick()
        await click(btn(c, 'Delete all'))
        c.destroy()
        assert.deepEqual(c.errs, [])
    })

})
