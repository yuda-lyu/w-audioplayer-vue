import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse, compileTemplate } from 'vue/compiler-sfc'
import loadVue from './tools/loadVue.mjs'


//守門: ①元件模板傳給元件庫各元件之屬性與事件, 皆須存在於已安裝版本(Vue不檢查事件名, 屬性名寫錯者亦不報錯而只是不顯示) ②README與示範頁所寫者與程式一致
//spec: 規則帳本R1、R10


let root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
let srcDir = path.resolve(process.env.UNIT_SRC_DIR || path.join(root, 'src'))

//kebab, 屬性名於模板可寫為連字號
let kebab = (s) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)

//listUses, 取得模板內各標籤所給之屬性與元件事件(加native者為原生事件, 不計), 不含Vue之保留屬性
function listUses(fp) {
    let source = fs.readFileSync(fp, 'utf8')
    let { ast } = compileTemplate({ source: parse({ source, filename: fp }).template.content, filename: fp })
    let rs = []
    let walk = (el) => {
        if (el.type !== 1) {
            return
        }
        for (let k of Object.keys(el.attrsMap)) {
            let m = k.match(/^(?:(@|v-on:)|:|v-bind:)?([\w-]+)(\.native)?$/)
            if (k.startsWith('v-') && !/^v-(on|bind):/.test(k)) {
                k === 'v-model' && rs.push({ tag: el.tag, kind: 'v-model', name: k })
                continue
            }
            assert.ok(m, `can not recognize attribute ${k}`)
            let [, on, name, native] = m
            if (!native && !['key', 'ref', 'class', 'style', 'slot'].includes(name)) {
                rs.push({ tag: el.tag, kind: on ? 'event' : 'prop', name })
            }
        }
        el.children.forEach(walk)
        for (let { block } of el.ifConditions || []) { //v-else之元素不在上層之children內, 只列於v-if元素之ifConditions
            block !== el && walk(block)
        }
    }
    walk(ast)
    return rs
}


describe('unit interface', function() {

    let kit = null
    let fpCmp = path.join(srcDir, 'components', 'WAudioplayerVue.vue')
    let readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8').replace(/\r\n/g, '\n')

    before(async function() {
        kit = await loadVue()
    })

    after(function() {
        kit.restore()
    })

    it('傳給WIcon、WDropfiles、WPanelScrolly之屬性與事件皆存在於已安裝版本', async function() {
        let uses = listUses(fpCmp)
        let ns = {}
        for (let tag of ['WIcon', 'WDropfiles', 'WPanelScrolly']) {
            let { fp, cmp } = await kit.loadLib(tag)
            assert.equal(cmp.name === 'FakePanel', false) //須為真元件
            let props = Object.keys(cmp.props)
            let code = [fp, ...(tag === 'WPanelScrolly' ? [fp.replace(/\.vue$/, 'Core.vue')] : [])].map((v) => fs.readFileSync(v, 'utf8')).join('\n') //WPanelScrolly之事件由其Core發出
            let us = uses.filter((v) => v.tag === tag)
            ns[tag] = us.length
            for (let { kind, name } of us) {
                if (kind === 'prop') {
                    assert.ok(name === 'title' || props.some((p) => p === name || kebab(p) === name), `${tag} has no prop ${name}`) //title為html屬性
                }
                else {
                    assert.match(code, new RegExp(`(\\$emit|triggerEvent)\\('${name}'`), `${tag} has no event ${name}`)
                }
            }
        }
        //7個WIcon: icon、size、color、colorHover各7, 播放與暫停另有title
        assert.deepEqual(ns, { WIcon: 30, WDropfiles: 4, WPanelScrolly: 3 })
        assert.equal(uses.filter((v) => v.tag === 'WIcon' && v.name === 'icon').length, 7)
    })

    it('示範頁傳給本元件之屬性皆存在', function() {
        let fns = fs.readdirSync(srcDir).filter((v) => /^App[A-Z].*\.vue$/.test(v))
        assert.equal(fns.length, 6)
        for (let fn of fns) {
            let us = listUses(path.join(srcDir, fn)).filter((v) => v.tag === 'WAudioplayerVue')
            assert.ok(us.some((v) => v.name === 'items'), fn)
            for (let { kind, name } of us) {
                assert.equal(kind, 'prop', `${fn} ${name}`)
                assert.ok(name in kit.Cmp.props, `${fn} ${name}`)
            }
            if (fn === 'AppLanguage.vue') { //語系示範須給全部文字屬性, 漏者於該頁顯示預設之英文
                let texts = Object.keys(kit.Cmp.props).filter((v) => /^text[A-Z]/.test(v))
                assert.equal(texts.length, 12)
                assert.deepEqual(us.map((v) => v.name).filter((v) => v !== 'items').sort(), texts.sort())
                for (let fp of ['public/index.html', 'toolg/gDistApp.mjs', 'toolg/gExtractHtml.mjs']) { //三處之語系設定亦同
                    let code = fs.readFileSync(path.join(root, fp), 'utf8')
                    assert.deepEqual([...code.matchAll(/^ +(text[A-Z]\w+): '/gm)].map((m) => m[1]).sort(), texts, fp)
                }
            }
        }
    })

    it('README所列可接受之副檔名與程式相同', function() {
        let s = readme.split('### 可接受之副檔名\n')[1].split('\n').find((v) => v !== '')
        let exts = s.split('、').map((v) => v.replace(/^`|`$/g, ''))
        assert.deepEqual(exts, kit.Cmp.data().codecs)
    })

    it('README之範例以items給曲目, 所列屬性皆存在, API一覽含全部屬性與事件', function() {
        assert.doesNotMatch(readme, /v-model/)
        let tags = readme.match(/<w-audioplayer-vue\s[^]*?><\/w-audioplayer-vue>/g)
        assert.equal(tags.length, 4)
        let props = Object.keys(kit.Cmp.props)
        for (let tag of tags) {
            let names = [...tag.replace(/="[^"]*"/g, '=').matchAll(/\s([:@]?)([\w-]+)=/g)].map((m) => m[1] === '@' ? `@${m[2]}` : m[2])
            assert.ok(names.includes('items'), tag)
            for (let name of names) {
                assert.ok(name === '@play-error' || props.includes(name), name)
            }
        }
        let row = readme.split('\n').find((v) => v.startsWith('| WAudioplayerVue |'))
        assert.deepEqual(row.split(' | ')[1].split(', '), props.map((v) => `[${v}]`))
        assert.match(row, /事件:play-error \|$/)
    })

    it('JSDoc所列之屬性與預設值同程式', function() {
        let code = fs.readFileSync(fpCmp, 'utf8')
        let ds = [...code.matchAll(/^ \* @vue-prop \{(\w+)\} \[(\w+)=(.*?)\] /gm)].map((m) => [m[2], m[1], m[3]])
        let exp = Object.entries(kit.Cmp.props).map(([k, v]) => {
            let d = typeof v.default === 'function' ? JSON.stringify(v.default()) : typeof v.default === 'string' ? `'${v.default}'` : String(v.default)
            return [k, v.type.name, d]
        })
        assert.deepEqual(ds, exp)
    })

})
