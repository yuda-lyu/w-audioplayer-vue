import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import wpw from 'w-playwright'
import rollupFiles from 'w-package-tools/src/rollupFiles.mjs'


//e2e-setup: 真瀏覽器(無頭)測試之編譯、服務、啟動與開頁
//- 元件由現行src以rollup編譯至test/_tmp/<代號>/, 不依賴./dist; 環境變數E2E_SRC_DIR可改指他版src, 供確認測試於修正前會失敗
//- 頁面、vue、元件與音源皆由只聽127.0.0.1之本機服務供應(埠由系統指派), 音源以程式產生; 其餘請求攔下並記錄, 測試不連網


let root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')


//genWav, 產生8000Hz、8位元、單聲道之正弦波WAV
function genWav(ms) {
    let rate = 8000
    let n = Math.round(rate * ms / 1000)
    let b = Buffer.alloc(44 + n)
    b.write('RIFF', 0)
    b.writeUInt32LE(36 + n, 4)
    b.write('WAVEfmt ', 8)
    b.writeUInt32LE(16, 16)
    b.writeUInt16LE(1, 20)
    b.writeUInt16LE(1, 22)
    b.writeUInt32LE(rate, 24)
    b.writeUInt32LE(rate, 28)
    b.writeUInt16LE(1, 32)
    b.writeUInt16LE(8, 34)
    b.write('data', 36)
    b.writeUInt32LE(n, 40)
    for (let i = 0; i < n; i++) {
        b[44 + i] = 128 + Math.round(20 * Math.sin(i / 5))
    }
    return b
}


//buildComponent, 編譯元件, 回傳umd檔之路徑
async function buildComponent(fdTar) {
    await rollupFiles({
        fns: 'WAudioplayerVue.vue',
        fdSrc: path.join(path.resolve(process.env.E2E_SRC_DIR || path.join(root, 'src')), 'components'),
        fdTar,
        format: 'umd',
        nameDistType: 'kebabCase',
        globals: { 'vue': 'Vue' },
        external: ['vue'],
        targets: 'new',
        bMinify: false,
        bSourcemap: false,
        bLog: false,
    })
    let fp = path.join(fdTar, 'w-audioplayer-vue.umd.js')
    if (!fs.existsSync(fp)) {
        throw new Error(`編譯元件失敗, 找不到${fp}`)
    }
    return fp
}


//startServer, 路徑: /宿主頁, /vue.js, /cmp.js, /tone.wav?ms=音源, 其餘404
async function startServer(getHtml, fpUmd) {
    let send = (res, st, type, body) => {
        res.writeHead(st, { 'Content-Type': type, 'Content-Length': body.length })
        res.end(body)
    }
    let sv = http.createServer((req, res) => {
        let u = new URL(req.url, 'http://127.0.0.1')
        if (u.pathname === '/') {
            send(res, 200, 'text/html; charset=utf-8', Buffer.from(getHtml()))
        }
        else if (u.pathname === '/vue.js') {
            send(res, 200, 'text/javascript; charset=utf-8', fs.readFileSync(path.join(root, 'node_modules', 'vue', 'dist', 'vue.js')))
        }
        else if (u.pathname === '/cmp.js') {
            send(res, 200, 'text/javascript; charset=utf-8', fs.readFileSync(fpUmd))
        }
        else if (u.pathname === '/tone.wav') {
            send(res, 200, 'audio/wav', genWav(Number(u.searchParams.get('ms'))))
        }
        else {
            send(res, 404, 'text/plain', Buffer.from('none'))
        }
    })
    await new Promise((resolve) => sv.listen(0, '127.0.0.1', resolve))
    return {
        base: `http://127.0.0.1:${sv.address().port}`,
        close: () => new Promise((resolve) => {
            sv.close(resolve)
            sv.closeAllConnections()
        }),
    }
}


//track, 於頁面載入各程式前執行: 記錄仍存活之計時器與物件網址, 與瀏覽器實際起播之次數
function track() {
    let live = { interval: new Map(), timeout: new Set(), url: new Set(), nUrl: 0, nStart: 0, playing: new Set() }
    window.__live = live
    let { setInterval: si, clearInterval: ci, setTimeout: st, clearTimeout: ct } = window
    window.setInterval = (fn, ms, ...a) => {
        let id = si(fn, ms, ...a)
        live.interval.set(id, ms)
        return id
    }
    window.clearInterval = (id) => {
        live.interval.delete(id)
        ci(id)
    }
    window.setTimeout = (fn, ms, ...a) => {
        let id = st(() => {
            live.timeout.delete(id)
            fn(...a)
        }, ms)
        live.timeout.add(id)
        return id
    }
    window.clearTimeout = (id) => {
        live.timeout.delete(id)
        ct(id)
    }
    let { createObjectURL, revokeObjectURL } = URL
    URL.createObjectURL = (v) => {
        let u = createObjectURL.call(URL, v)
        live.url.add(u)
        live.nUrl++
        return u
    }
    URL.revokeObjectURL = (u) => {
        live.url.delete(u)
        revokeObjectURL.call(URL, u)
    }

    //nStart、playing, 不計howler之試播(使用者操作時以長度1之緩衝解鎖, 取用audio元素前以無音源者試播)
    let P = AudioBufferSourceNode.prototype
    let { start, stop } = P
    P.start = function(...args) {
        if (this.buffer && this.buffer.length > 1) {
            live.nStart++
            live.playing.add(this)
            this.addEventListener('ended', () => live.playing.delete(this))
        }
        return start.apply(this, args)
    }
    P.stop = function(...args) {
        live.playing.delete(this)
        return stop.apply(this, args)
    }
    let play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function() {
        if (this.src !== '') {
            live.nStart++
        }
        return play.call(this)
    }
}


//genHtml, 宿主頁: 建立父層並掛載元件, script為頁面自己之腳本(於掛載後執行)
function genHtml({ items, attrs = '', script = '' }) {
    return `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0; font-family:sans-serif;">
<div id="app"></div>
<script>(${track})()</script>
<script src="/vue.js"></script>
<script src="/cmp.js"></script>
<script>
Vue.config.productionTip = false
Vue.config.devtools = false
let m = window['w-audioplayer-vue']
Vue.component('w-audioplayer-vue', m.default || m)
window.evs = []
window.vm = new Vue({
    el: '#app',
    data: { show: true, items: ${JSON.stringify(items)} },
    template: '<div style="width:400px; height:600px;"><w-audioplayer-vue ref="ap" :items="items" ${attrs} @play-error="onErr" v-if="show"></w-audioplayer-vue></div>',
    methods: {
        onErr: function(m) {
            window.evs.push({ name: m.name, url: m.url, isError: m.err instanceof Error })
        },
    },
})
;${script}
</script></body></html>`
}


/**
 * 建立e2e測試之執行環境
 *
 * @param {String} name 輸入代號字串，中介資料置於test/_tmp/<代號>/
 * @returns {Object} 回傳物件{timeout,fd,setup,teardown,open}，fd為中介資料夾，setup編譯元件並起本機服務，teardown關閉服務並刪除中介資料，
 * open({items,attrs,script,quiet})以全新瀏覽器開啟宿主頁，quiet為true時使用者操作前不得出聲(瀏覽器預設)，回傳{page,errors,requests,close}
 */
function createE2e(name) {
    let fd = path.join(root, 'test', '_tmp', name)
    let sv = null
    let html = ''

    //setup, 先啟動一次瀏覽器, 使缺檔時之安裝發生於before而不占各案之時限
    let setup = async () => {
        let browser = await wpw.launchChromium({ headless: true, autoInstall: true })
        await browser.close()
        let fpUmd = await buildComponent(fd)
        sv = await startServer(() => html, fpUmd)
    }

    let teardown = async () => {
        if (sv) {
            await sv.close()
        }
        fs.rmSync(fd, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 })
        try {
            fs.rmdirSync(path.dirname(fd))
        }
        catch (err) {} //尚有其他測試檔之中介資料時保留
    }

    let open = async ({ quiet = false, ...opt } = {}) => {
        html = genHtml(opt)
        let browser = await wpw.launchChromium({ headless: true, args: [`--autoplay-policy=${quiet ? 'document-user-activation-required' : 'no-user-gesture-required'}`] })
        let page = await browser.newPage({ viewport: { width: 800, height: 640 } })
        let errors = []
        let requests = []
        await page.route((u) => u.protocol !== 'blob:' && u.origin !== sv.base, (route) => {
            requests.push(route.request().url())
            return route.abort()
        })
        page.on('pageerror', (err) => {
            errors.push(`pageerror: ${err.message}`)
        })
        page.on('console', (m) => {
            if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('404 (Not Found)')) { //音源不存在為測試所給
                errors.push(`${m.type()}: ${m.text().split('\n')[0]}`)
            }
        })
        await page.goto(`${sv.base}/`)
        return { page, errors, requests, close: () => browser.close() }
    }

    return { timeout: wpw.LAUNCH_HOOK_TIMEOUT_MS, fd, setup, teardown, open }
}


//dropPaths, 由瀏覽器之拖放輸入把磁碟上之檔案或資料夾拖入頁面座標處, 同使用者自檔案總管拖入
async function dropPaths(page, paths, x = 200, y = 300) {
    let cdp = await page.context().newCDPSession(page)
    let data = { items: [], files: paths, dragOperationsMask: 1 }
    for (let type of ['dragEnter', 'dragOver', 'drop']) {
        await cdp.send('Input.dispatchDragEvent', { type, x, y, data })
    }
    await cdp.detach()
}


export { createE2e, dropPaths, genWav }
