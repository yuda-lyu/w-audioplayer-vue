# w-audioplayer-vue
An audio player by howler.

![language](https://img.shields.io/badge/language-JavaScript-orange.svg) 
[![language](https://img.shields.io/badge/vue-2.x-brightgreen.svg)](https://github.com/vuejs/vue) 
[![npm version](http://img.shields.io/npm/v/w-audioplayer-vue.svg?style=flat)](https://npmjs.org/package/w-audioplayer-vue) 
[![npm download](https://img.shields.io/npm/dt/w-audioplayer-vue.svg)](https://npmjs.org/package/w-audioplayer-vue) 
[![npm download](https://img.shields.io/npm/dm/w-audioplayer-vue.svg)](https://npmjs.org/package/w-audioplayer-vue) 
[![jsdelivr download](https://img.shields.io/jsdelivr/npm/hm/w-audioplayer-vue.svg)](https://www.jsdelivr.com/package/npm/w-audioplayer-vue)

## 定位

具播放清單與拖曳加入音檔之Vue2音訊播放器元件

## 何時用 / 不適用

- 適用:在 Vue2 頁面放一個含播放清單的音訊播放器,以 `items`(各項含 `name`、`url`)給曲目;`name` 須帶音訊副檔名(如 `.mp3`),否則該項不列入清單
- 適用:讓使用者拖曳本機音檔加入清單,並使用循環、單曲重複、隨機播放、刪除等操作
- 不適用:只要播放邏輯與進度回報、介面自己做者,請用 w-howler
- 不適用:音訊轉檔或自影片抽音訊,請用 w-ffmpeg

## API 一覽

<!-- wpt:api:start files=components/WAudioplayerVue.vue -->

| 名稱 | 參數 | 說明 |
| --- | --- | --- |
| WAudioplayerVue | [items], [dropTextColor], [backgroundColor], [barHeight], [barColor], [barBackgroundColor], [menuTextColor], [menuIconColor], [menuIconColorActive], [itemTextColor], [itemTextColorActive], [itemTextColorHover], [itemHeightMin], [itemSeplineColor], [scrollBarColor], [scrollBarColorHover], [textDrop], [textDropMsg], [textDropNoAudio], [textPlayError], [textPlayItem], [textWaitUserPlay], [textTitlePlay], [textTitlePause], [textTitleLoop], [textTitleRepeat], [textTitleRandom], [textTitleDeleteAll] | 具播放清單與拖曳加入音檔之音訊播放器 事件:play-error |

<!-- wpt:api:end -->

## Example
To view some examples for more understanding, visit examples:

> **all examples:** [web](https://yuda-lyu.github.io/w-audioplayer-vue/examples/app.html) [[source code](https://github.com/yuda-lyu/w-audioplayer-vue/blob/master/docs/examples/app.html)]

## Installation

### Using npm(ES6 module):
```alias
npm i w-audioplayer-vue
```
By import:
```alias
<w-audioplayer-vue 
    :items="items"
></w-audioplayer-vue>

import WAudioplayerVue from 'w-audioplayer-vue'

Vue.component('w-audioplayer-vue', WAudioplayerVue)
```

### In a browser(UMD module):

Add script for vue.
```alias
<script src="https://cdn.jsdelivr.net/npm/vue@2.x/dist/vue.min.js"></script>
```

Add script for w-audioplayer-vue.
```alias
<script src="https://yuda-lyu.github.io/w-audioplayer-vue/dist/w-audioplayer-vue.umd.js"></script>
```
Directly use:
```alias
<div id="app" style="width:400px; height:600px;">
    <w-audioplayer-vue 
        :items="items"
    ></w-audioplayer-vue>
</div>

Vue.component('w-audioplayer-vue', window['w-audioplayer-vue'])

new Vue({
    el: '#app',
    data: {
        items: [
            { name: 'song-1.mp3', url: './song-1.mp3' },
            { name: 'song-2.mp3', url: './song-2.mp3' },
        ]
    }
})
```

## 用法

以 `items` 給曲目清單(取自 `src/AppBasic.vue` 與 `docs/examples/ex-AppBasic.html`,網址改為相對路徑;容器須有寬高):

```vue
<template>
    <div style="width:400px; height:600px;">
        <w-audioplayer-vue :items="items"></w-audioplayer-vue>
    </div>
</template>

<script>
import WAudioplayerVue from 'w-audioplayer-vue'

export default {
    components: { WAudioplayerVue },
    data: function() {
        return {
            items: [
                { name: 'song-1.mp3', url: './song-1.mp3' },
                { name: 'song-2.mp3', url: './song-2.mp3' },
            ],
        }
    },
}
</script>
```

### 曲目清單之更新

- `items` 之內容改變時(換成新陣列,或就地 `push`、修改元素之 `name`、`url`),清單中來自 `items` 之曲目整批換新;使用者拖曳加入者保留,並接在其後.
- 播放中或暫停中之曲目於更新後仍在(`name` 與 `url` 皆相同)則繼續,不重新載入;不在則停止,回到未選取.
- 各曲目之 `name` 與 `url` 皆與上次相同時不更新,故父層重繪不會補回使用者已刪除之曲目.使用者刪除全部後要重新載入相同之曲目,先給 `[]`,待更新後再給原內容:

```alias
this.items = []
await this.$nextTick()
this.items = [{ name: 'song-1.mp3', url: './song-1.mp3' }]
```

- `items` 不為陣列時視為 `[]`;`name` 或 `url` 不為非空字串之元素略過,其餘照列.

### 可接受之副檔名

`mp3`、`mpeg`、`opus`、`ogg`、`oga`、`wav`、`aac`、`caf`、`m4a`、`mp4`、`weba`、`webm`、`dolby`、`flac`

- 副檔名取自 `name`(拖曳加入者為檔名),不分大小寫,不計頭尾空白;沒有副檔名或不在上列者不列入清單.能否播放仍視瀏覽器是否支援該格式.
- `name` 可為網址:清單顯示最後一段,副檔名取自 `?` 與 `#` 之前,例如 `https://example.com/song.mp3?v=1`.
- `?` 與 `#` 亦可為檔名之字元,故 `name` 有多個 `?` 或 `#` 時,由前而後依序試至各個 `?`、`#` 之前,最後為全名,以第一個得到上列副檔名者為準:`Song #1.mp3` 與 `Song #1.mp3?v=1` 皆為 `mp3`.

### 進度條與列之高度

- `barHeight`(預設 6)與 `itemHeightMin`(預設 48)為大於等於 0 之數字,單位為 px.負數、`NaN`、無法轉為數字者等無效值視為未給,取預設,不發出事件亦不警告.

### 播放失敗與拖入失敗

- 播放失敗時(網址無法載入、格式不支援等)停在該曲目,顯示 `textPlayError`,並發出 `play-error` 事件;不自動播放下一首.再按播放按鈕或點該曲目即重試.
- 瀏覽器於使用者操作頁面前不允許發聲,此時開始播放者通常不算失敗,待使用者點擊頁面後才發聲.
- 拖入之檔案皆非音訊時顯示 `textDropNoAudio`,清單與播放狀態不變.

```alias
<w-audioplayer-vue
    :items="items"
    textPlayError="無法播放此檔案"
    textDropNoAudio="找不到音訊檔案"
    @play-error="({name,url,err})=>{console.log('play-error',name,url,err.message)}"
></w-audioplayer-vue>
```

## Breaking changes

### 晚於 2.0.120 之版本

有效之輸入結果不變.下列情形之行為改變:

| 項目 | 改前 | 改後 | 使用端 |
| --- | --- | --- | --- |
| `barHeight`、`itemHeightMin` 給了負數、`NaN` 等無效值 | 該高度失效:進度條看不到,列高隨內容 | 取預設(6、48) | 無;要隱藏進度條者給 0 |
| `name` 有多個 `?` 或 `#` | 只試第一個 `?`、`#` 之前與全名,如 `Song #1.mp3?v=1` 不列入清單 | 依序試至各個 `?`、`#` 之前,最後為全名,第一個得到音訊副檔名者為準 | 無;`a?b.mp3?c.wav` 之類中段亦帶音訊副檔名者,原取最後者(`wav`),現取最先者(`mp3`),與音源格式不同時改 `name` |
| 建立後未掛載即銷毀元件 | 拋出例外 | 不拋錯 | 無 |

### 晚於 2.0.119 之版本

以 `items` 給曲目並播放者之用法不變.下列情形之行為改變:

| 項目 | 改前 | 改後 | 使用端 |
| --- | --- | --- | --- |
| 按鈕圖示 | 播放、暫停、循環、單曲、隨機、刪除全部與各曲目之刪除按鈕皆不顯示 | 顯示 | 無 |
| `items` 內容改變 | 新曲目加在既有清單之後,既有者不移除 | 來自 `items` 者整批換新,使用者拖曳加入者保留 | 只給新增曲目而要保留原有者,改為給完整之清單 |
| `items` 改為 `[]` | 清單不變 | 來自 `items` 者移除,其中有播放中者則停止 | 不要清空者不給 `[]` |
| 父層重繪而 `items` 為模板內之陣列字面值 | 每次重繪皆再加入一次 | 內容相同時不更新 | 無;為此加上之快取可移除 |
| `items` 之顯示時點 | 掛載或更新後約 1 毫秒才加入清單 | 掛載時、更新時即反映 | 無;為此加上之延遲可移除 |
| 播放失敗 | 停在播放中之狀態,無提示 | 停止並顯示 `textPlayError`,發出 `play-error` 事件 | 要自行處理者監聽 `play-error` |
| 拖入之檔案皆非音訊 | 發生未捕捉之例外,其後拖入有效檔案亦不自動播放 | 顯示 `textDropNoAudio`,清單與播放狀態不變 | 無 |
| 停止狀態下按播放按鈕 | 無作用 | 播放目前選取之曲目,未選取者播放第 1 首 | 無 |
| 暫停中刪除目前之曲目 | 按播放按鈕仍播出已刪除者 | 停止並選取下一首,不自動播放 | 無 |
| 副檔名之判斷 | 大寫者(如 `SONG.MP3`)與帶 `?`、`#` 之網址不列入;沒有副檔名而名稱恰為 `mp3` 等者列入 | 不分大小寫,網址取 `?`、`#` 之前;沒有副檔名者不列入 | `name` 只寫 `mp3` 等者補上檔名 |
| 拖曳加入之檔案 | 刪除或移除元件後仍占用記憶體 | 刪除、刪除全部與移除元件時釋放 | 不要另存拖曳檔案之 `url` 供元件以外使用 |
| 清單捲動後選單區下方之陰影 | 捲回頂端後仍在 | 捲回頂端即消失 | 無 |
| 隨機播放 | 只有 1 首或特定情形下可能取得無效之位置而中斷 | 每次皆取得其餘曲目之一,只有 1 首者重播 | 無 |

## Documentation
To view documentation or get support, visit [docs](https://yuda-lyu.github.io/w-audioplayer-vue/module-WAudioplayerVue.html).