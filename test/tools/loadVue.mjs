import fs from 'node:fs'
import path from 'node:path'
import module from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parse, compileTemplate } from 'vue/compiler-sfc'


//於node載入WAudioplayerVue.vue並以真Vue掛載, 供單元測試驗父層改變items、拖入檔案、點擊與播放器事件(不起瀏覽器, 不需建置)
//- w-component-vue之WIcon與WDropfiles為真元件, 故屬性名寫錯而不顯示者於此即可看出; 拖入檔案由真WDropfiles之drop事件開始
//- 比真瀏覽器少: ①w-howler(以FakeWHowler取代, 只記錄呼叫, 事件由測試觸發) ②WPanelScrolly(捲動面板須量測尺寸, 以只顯示內容者取代) ③版面、樣式、滑鼠命中與真實之檔案網址; 此三者由e2e-WAudioplayerVue.test.mjs走真的
//- 環境變數UNIT_SRC_DIR可改指他版src, 供確認測試於修正前會失敗


let root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
let srcDir = path.resolve(process.env.UNIT_SRC_DIR || path.join(root, 'src'))
let KEY = '__wAudioplayerVueTest'


//cvVue, 將單檔元件轉為ESM原始碼, 樣式不處理
function cvVue(fp) {
    let source = fs.readFileSync(fp, 'utf8')
    let d = parse({ source, filename: fp })
    let t = compileTemplate({ source: d.template.content, filename: fp })
    if (t.errors.length > 0) {
        throw new Error(`can not compile template of ${fp}: ${t.errors.join('; ')}`)
    }
    if (d.script.content.split('export default {').length !== 2) {
        throw new Error(`can not find the only one "export default {" in ${fp}`)
    }
    let script = d.script.content.replace('export default {', () => 'const __cmp = {')
    return `${script}\n${t.code}\n__cmp.render = render\n__cmp.staticRenderFns = staticRenderFns\nexport default __cmp\n`
}


//srcHowler, 取代w-howler: 每個實例之呼叫記於calls, 事件由測試以emit觸發; 同真者, 停止或失敗後pause與resume無作用而不拋錯
let srcHowler = `
import EventEmitter from 'eventemitter3'
export default function WHowler() {
    let ev = new EventEmitter()
    ev.calls = []
    for (let name of ['play', 'pause', 'resume', 'stop', 'seek']) {
        ev[name] = (...args) => {
            ev.calls.push([name, ...args])
            globalThis.${KEY}.log.push([name, ...args])
        }
    }
    globalThis.${KEY}.players.push(ev)
    return ev
}
`


//srcPanel, 取代WPanelScrolly: 只顯示內容
let srcPanel = `
export default {
    name: 'FakePanel',
    render(h) {
        return h('div', this.$slots.default)
    },
}
`


//El, 供Vue建立、更新節點與派發事件之最小元素
class El {
    constructor(tag) {
        this.nodeType = tag === '#text' ? 3 : tag === '#comment' ? 8 : 1
        this.tagName = String(tag).toUpperCase()
        this.childNodes = []
        this.parentNode = null
        this.attrs = {}
        this.style = new Proxy({}, { has: () => true }) //任一樣式名皆視為支援
        this.listeners = []
        this.data = ''
    }

    get nextSibling() {
        let cs = this.parentNode ? this.parentNode.childNodes : []
        return cs[cs.indexOf(this) + 1] || null
    }

    get textContent() {
        return this.nodeType === 1 ? this.childNodes.filter((v) => v.nodeType !== 8).map((v) => v.textContent).join('') : this.data
    }

    set textContent(v) {
        this.childNodes = []
        this.data = v
    }

    insertBefore(c, ref) {
        c.parentNode && c.parentNode.removeChild(c) //同真瀏覽器, 插入既有節點即為移動
        c.parentNode = this
        this.childNodes.splice(ref ? this.childNodes.indexOf(ref) : this.childNodes.length, 0, c)
    }

    appendChild(c) {
        this.insertBefore(c, null)
    }

    removeChild(c) {
        this.childNodes.splice(this.childNodes.indexOf(c), 1)
        c.parentNode = null
    }

    setAttribute(k, v) {
        this.attrs[k] = v
    }

    removeAttribute(k) {
        delete this.attrs[k]
    }

    addEventListener(type, fn) {
        this.listeners.push({ type, fn })
    }

    removeEventListener(type, fn) {
        this.listeners = this.listeners.filter((v) => v.type !== type || v.fn !== fn)
    }

    //all, 自身與全部後代元素
    all() {
        return [this, ...this.childNodes.flatMap((v) => v.nodeType === 1 ? v.all() : [])]
    }

    //fire, 派發事件並往上層冒泡, 呼叫各層之監聽
    fire(type, props = {}) {
        let e = { type, target: this, timeStamp: 0, preventDefault() {}, stopPropagation() {}, ...props }
        for (let el = this; el; el = el.parentNode) {
            for (let { fn } of el.listeners.filter((v) => v.type === type)) {
                fn.call(el, Object.assign(e, { currentTarget: el }))
            }
        }
    }
}


//genDrop, 產生drop事件之dataTransfer; names為檔名, 其file為{ name }; 資料夾以{ folder, files }給予
function genDrop(names) {
    let entryOf = (v, dir = '') => typeof v === 'string'
        ? { isFile: true, isDirectory: false, name: v, fullPath: `${dir}/${v}`, file: (ok) => ok({ name: v }) }
        : {
            isFile: false,
            isDirectory: true,
            name: v.folder,
            fullPath: `${dir}/${v.folder}`,
            createReader: () => {
                let es = [v.files.map((f) => entryOf(f, `${dir}/${v.folder}`)), []]
                return { readEntries: (ok) => ok(es.shift()) }
            },
        }
    return {
        files: names.map((v) => ({ name: v.folder || v, type: '' })),
        items: names.map((v) => ({ kind: 'file', webkitGetAsEntry: () => entryOf(v) })),
    }
}


/**
 * 載入Vue與WAudioplayerVue元件, 使用後須呼叫restore還原全域與模組掛鉤
 *
 * @returns {Promise} 回傳Promise，resolve回傳物件{Vue,Cmp,mount,loadLib,restore}，
 * mount(data,genProps,genOn)以data為父層資料掛載元件，回傳{vm,ap,wh,log,errs,row,titled,text,drop,destroy}：vm為父層，ap為元件，wh為其播放器替身，
 * log為依序之播放器呼叫與物件網址之建立撤銷，errs為Vue之警告與錯誤，row(i)為第i列之元素，titled(t)為title為t之元素，text()為畫面文字，drop(names)拖入檔案並等待讀取完成
 */
async function loadVue() {

    //globals, Vue於載入時判斷是否為瀏覽器, 故須先給予
    let document = {
        createElement: (tag) => new El(tag),
        createElementNS: (ns, tag) => new El(tag),
        createTextNode: (s) => Object.assign(new El('#text'), { data: s }),
        createComment: () => new El('#comment'),
        documentElement: new El('html'),
    }
    let gs = {
        document,
        window: { document, navigator: { userAgent: 'Node.js' }, addEventListener() {}, removeEventListener() {} },
        [KEY]: { players: [], log: [] },
    }
    let olds = {}
    for (let k of Object.keys(gs)) {
        olds[k] = Object.getOwnPropertyDescriptor(globalThis, k)
        Object.defineProperty(globalThis, k, { value: gs[k], configurable: true, writable: true })
    }

    //物件網址, 以計數為名並記於log, 與播放器之呼叫同列以驗先後
    let { createObjectURL, revokeObjectURL } = URL
    let nUrl = 0
    URL.createObjectURL = (file) => {
        let u = `blob:${file.name}#${++nUrl}`
        gs[KEY].log.push(['create', u])
        return u
    }
    URL.revokeObjectURL = (u) => {
        gs[KEY].log.push(['revoke', u])
    }

    //hooks
    let hooks = module.registerHooks({
        load(url, context, nextLoad) {
            let p = url.startsWith('file:') ? decodeURI(new URL(url).pathname) : ''
            let source = null
            if (p.endsWith('/w-component-vue/src/components/WPanelScrolly.vue') && !url.endsWith('?real')) {
                source = srcPanel
            }
            else if (p.endsWith('.vue')) {
                source = cvVue(fileURLToPath(url))
            }
            else if (p.includes('/node_modules/w-howler/')) {
                source = srcHowler
            }
            if (source === null) {
                return nextLoad(url, context)
            }
            return { format: 'module', source, shortCircuit: true }
        },
    })

    let restore = () => {
        hooks.deregister()
        Object.assign(URL, { createObjectURL, revokeObjectURL })
        for (let k of Object.keys(gs)) {
            if (olds[k]) {
                Object.defineProperty(globalThis, k, olds[k])
            }
            else {
                delete globalThis[k]
            }
        }
    }

    try {
        let Vue = (await import('vue')).default
        Vue.config.productionTip = false
        Vue.config.devtools = false
        let fp = path.join(srcDir, 'components', 'WAudioplayerVue.vue')
        let Cmp = (await import(pathToFileURL(fp).href)).default
        let mount = (data, genProps = (d) => ({ items: d.items }), genOn = () => ({})) => {
            let errs = []
            Vue.config.warnHandler = (msg) => errs.push(`warn: ${msg}`)
            Vue.config.errorHandler = (err) => errs.push(`error: ${err.message}`)
            gs[KEY].log.length = 0
            let vm = new Vue({
                data: () => ({ show: true, n: 0, ...data }),
                render(h) {
                    let ap = this.show ? h(Cmp, { ref: 'ap', props: genProps(this), on: genOn(this) }) : null
                    return h('div', [h('i', String(this.n)), ap])
                },
            }).$mount()
            let ap = vm.$refs.ap
            let all = () => vm.$el.all()
            return {
                vm,
                ap,
                wh: gs[KEY].players.at(-1),
                log: gs[KEY].log,
                errs,
                row: (i) => all().filter((v) => v.tagName === 'TR')[i],
                titled: (t) => all().find((v) => v.attrs.title === t),
                text: () => vm.$el.textContent,
                drop: async (names) => {
                    ap.$el.fire('drop', { dataTransfer: genDrop(names) })
                    await new Promise((resolve) => setTimeout(resolve, 20)) //讀取檔案皆為已完成之承諾, 此處只待其逐層送達
                },
                destroy: () => vm.$destroy(),
            }
        }

        //loadLib, 載入已安裝之w-component-vue內之真元件, 含本檔以替身取代者
        let loadLib = async (name) => {
            let fp = path.join(root, 'node_modules', 'w-component-vue', 'src', 'components', `${name}.vue`)
            return { fp, cmp: (await import(`${pathToFileURL(fp).href}?real`)).default }
        }

        return { Vue, Cmp, mount, loadLib, restore }
    }
    catch (err) {
        restore()
        throw err
    }
}


export default loadVue
