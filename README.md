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
| WAudioplayerVue | [items], [dropTextColor], [backgroundColor], [barHeight], [barColor], [barBackgroundColor], [menuTextColor], [menuIconColor], [menuIconColorActive], [itemTextColor], [itemTextColorActive], [itemTextColorHover], [itemHeightMin], [itemSeplineColor], [scrollBarColor], [scrollBarColorHover], [textDrop], [textDropMsg], [textPlayItem], [textWaitUserPlay], [textTitlePlay], [textTitlePause], [textTitleLoop], [textTitleRepeat], [textTitleRandom], [textTitleDeleteAll] |  |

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
    v-model="..."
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
<w-audioplayer-vue 
    v-model="..."
></w-audioplayer-vue>

Vue.component('w-audioplayer-vue', window['w-audioplayer-vue'])

new Vue({
    el: '#app',
    data: {
        content: 'abc中文123'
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

## Documentation
To view documentation or get support, visit [docs](https://yuda-lyu.github.io/w-audioplayer-vue/module-WAudioplayerVue.html).