<template>
    <WDropfiles
        :style="`display:inline-block; position:relative; width:100%; height:100%; background:${backgroundColor};`"
        :borderRadius="0"
        :borderWidth="0"
        @get-files="dropFiles"
        @drop-error="dropError"
    >

        <template v-if="list.length===0">

            <div style="display:flex; align-items:center; justify-content:center; height:100%;">
                <div :style="`text-align:center; width:200px; color:${dropTextColor};`">
                    <div>{{textDrop}}</div>
                    <div style="margin-top:5px; font-size:0.8rem; opacity:0.75;">{{textDropMsg}}</div>
                    <div style="margin-top:5px; font-size:0.8rem; color:#f26;" v-if="textHint">{{textHint}}</div>
                </div>
            </div>

        </template>

        <template v-else>

            <div
                ref="menuPanel"
                :class="`${isScrollTop?'':'menuShadow'}`"
            >

                <div :style="`font-size:0.8rem; display:flex; align-items:center; padding:10px; color:${menuTextColor};`">
                    <div style="white-space:nowrap; padding-right:5px; opacity:0.5;">{{textPlayItem}}:</div>
                    <input style="background:transparent; border:0px; width:100%; color:inherit; font-family:inherit; outline:none;" type="text" spellcheck="false" :value="getPlayingItemName">
                </div>

                <div style="position:relative; padding:0px 10px 14px 10px;">
                    <div style="display:flex; align-items:center;">

                        <div ref="barPanel" :style="`background:${barBackgroundColor}; padding:0px 0px; width:100%; height:${useBarHeight}px; border-radius:10px; cursor:pointer;`" @click="adSeek">
                            <div :style="`background:${barColor}; width:${barWidth}%; height:${useBarHeight}px; border-radius:10px;`"></div>
                        </div>

                        <div style="padding-left:10px; text-align:center; font-size:0.7rem; letter-spacing:1px; min-height:16px;">
                            <span :style="`color:${menuTextColor};`">{{cPlayTime}}</span>
                        </div>

                    </div>

                    <!-- 提示文字置於進度條下方之留白內, 不占高度 -->
                    <div
                        style="position:absolute; left:10px; right:10px; bottom:0px; line-height:14px; font-size:0.7rem; color:#f26; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;"
                        :title="textHint"
                        v-if="textHint"
                    >{{textHint}}</div>

                </div>

                <div style="padding:0px 12px 15px 12px;">
                    <div style="display:flex; align-items:center; justify-content:space-between;">
                        <div style="margin-right:5px; cursor:pointer;">
                            <WIcon
                                :title="textTitlePause"
                                :icon="mdiPauseCircleOutline"
                                :size="40"
                                :color="menuIconColorActive"
                                :colorHover="menuIconColorActive"
                                v-if="cPlayMode==='play'"
                                @click.native="adPause"
                            ></WIcon>
                            <WIcon
                                :title="textTitlePlay"
                                :icon="mdiPlayCircleOutline"
                                :size="40"
                                :color="menuIconColorActive"
                                :colorHover="menuIconColorActive"
                                v-if="cPlayMode==='pause' || cPlayMode==='stop'"
                                @click.native="if(cPlayMode==='pause'){adResume()}else{adStart()}"
                            ></WIcon>
                        </div>
                        <div :style="`margin-right:5px; ${cPlayNextMode==='loop'?'':'cursor:pointer'}`" :title="textTitleLoop">
                            <WIcon
                                :icon="mdiSortDescending"
                                :size="22"
                                :color="cPlayNextMode==='loop'?menuIconColorActive:menuIconColor"
                                :colorHover="menuIconColorActive"
                                @click.native="cPlayNextMode='loop'"
                            ></WIcon>
                        </div>
                        <div :style="`margin-right:5px; ${cPlayNextMode==='repeat'?'':'cursor:pointer'}`" :title="textTitleRepeat">
                            <WIcon
                                :icon="mdiReplay"
                                :size="22"
                                :color="cPlayNextMode==='repeat'?menuIconColorActive:menuIconColor"
                                :colorHover="menuIconColorActive"
                                @click.native="cPlayNextMode='repeat'"
                            ></WIcon>
                        </div>
                        <div :style="`margin-right:5px; ${cPlayNextMode==='random'?'':'cursor:pointer'}`" :title="textTitleRandom">
                            <WIcon
                                :icon="mdiShoePrint"
                                :size="22"
                                :color="cPlayNextMode==='random'?menuIconColorActive:menuIconColor"
                                :colorHover="menuIconColorActive"
                                @click.native="cPlayNextMode='random'"
                            ></WIcon>
                        </div>
                        <div style="margin-right:5px; cursor:pointer;" :title="textTitleDeleteAll">
                            <WIcon
                                :icon="mdiDelete"
                                :size="22"
                                :color="menuIconColor"
                                :colorHover="menuIconColorActive"
                                @click.native="deleteAllItems"
                            ></WIcon>
                        </div>
                    </div>
                </div>

            </div>

            <WPanelScrolly
                style="height:calc(100% - 129px);"
                :barColor="scrollBarColor"
                :barColorHover="scrollBarColorHover"
                @change-infor="scrollList"
            >
                <table style="width:100%; border-collapse:collapse;">
                    <tbody>
                        <tr
                            :style="`transition:all 0.25s linear; font-size:0.8rem; height:${useItemHeightMin}px; ${iPlayItem===kitem && cPlayMode!=='stop'?'':'cursor:pointer;'} color:${ iPlayItem===kitem?itemTextColorActive:item.mouseIn?itemTextColorHover:itemTextColor }`"
                            :key="kitem"
                            v-for="(item,kitem) in list"
                            @mouseenter="item.mouseIn=true"
                            @mouseleave="item.mouseIn=false"
                        >
                            <td
                                :style="`border-bottom:1px solid ${itemSeplineColor}; padding-left:15px; padding-right:15px; text-align:left;`"
                                @click="adPlay(kitem)"
                            >
                                {{kitem+1}}.
                            </td>
                            <td
                                :style="`border-bottom:1px solid ${itemSeplineColor}; padding:5px 0px; width:100%; text-align:left;`"
                                @click="adPlay(kitem)"
                            >
                                {{item.name}}
                            </td>
                            <td
                                :style="`border-bottom:1px solid ${itemSeplineColor}; padding-left:13px; padding-right:19px; user-select:none;`"
                            >
                                <WIcon
                                    style="cursor:pointer;"
                                    :icon="mdiTrashCanOutline"
                                    :size="17"
                                    :color="`${iPlayItem===kitem?itemTextColorActive:itemTextColor}`"
                                    :colorHover="`${iPlayItem===kitem?itemTextColorActive:itemTextColorHover}`"
                                    @click.native="deleteItem(kitem)"
                                ></WIcon>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </WPanelScrolly>

        </template>

    </WDropfiles>
</template>

<script>
import { mdiPlayCircleOutline, mdiPauseCircleOutline, mdiStopCircleOutline, mdiTrashCanOutline, mdiDelete, mdiShoePrint, mdiSortDescending, mdiReplay } from '@mdi/js'
import each from 'lodash-es/each.js'
import map from 'lodash-es/map.js'
import filter from 'lodash-es/filter.js'
import get from 'lodash-es/get.js'
import size from 'lodash-es/size.js'
import isEqual from 'lodash-es/isEqual.js'
import concat from 'lodash-es/concat.js'
import random from 'lodash-es/random.js'
import arrHas from 'wsemi/src/arrHas.mjs'
import arrPullAt from 'wsemi/src/arrPullAt.mjs'
import cvErr from 'wsemi/src/cvErr.mjs'
import getFileName from 'wsemi/src/getFileName.mjs'
import getFileNameExt from 'wsemi/src/getFileNameExt.mjs'
import isestr from 'wsemi/src/isestr.mjs'
import WHowler from 'w-howler'
import WDropfiles from 'w-component-vue/src/components/WDropfiles.vue'
import WIcon from 'w-component-vue/src/components/WIcon.vue'
import WPanelScrolly from 'w-component-vue/src/components/WPanelScrolly.vue'
import numOr from 'w-component-vue/src/js/numOr.mjs'


//getExt, 取得小寫之副檔名, 不計名稱之頭尾空白, 無副檔名者為''
function getExt(name) {
    return getFileNameExt(name.trim()).toLowerCase()
}


/**
 * 具播放清單與拖曳加入音檔之音訊播放器
 *
 * @vue-prop {Array} [items=[]] 輸入音頻物件陣列，每個物件需有name與url兩欄位，分別提供檔名(含副檔名，不分大小寫)與網址，兩者皆須為非空字串，不符者與非音訊之副檔名者不列入；可不給予由使用者拖曳檔案進來組件進行播放。內容改變時(含就地增減與修改)清單中來自items之曲目整批換新，使用者拖曳加入者保留並接在其後，播放中之曲目仍在(name與url皆相同)則繼續播放，不在則停止；各曲目之name與url皆與上次相同時不更新，不會補回使用者已刪除者，預設[]
 * @vue-prop {String} [dropTextColor='#aaa'] 輸入無播放視窗之提示拖曳文字顏色字串，預設'#aaa'
 * @vue-prop {String} [backgroundColor='#323232'] 輸入背景顏色字串，預設'#323232'
 * @vue-prop {Number} [barHeight=6] 輸入播放進度條高度浮點數，須大於等於0，無效值視為未給，預設6
 * @vue-prop {String} [barColor='#f1d895'] 輸入播放進度條顏色字串，預設'#f1d895'
 * @vue-prop {String} [barBackgroundColor='#222'] 輸入播放進度條背景顏色字串，預設'#222'
 * @vue-prop {String} [menuTextColor='#aaa'] 輸入上方選單區文字顏色字串，預設'#aaa'
 * @vue-prop {String} [menuIconColor='#aaa'] 輸入上方選單區按鈕顏色字串，預設'#aaa'
 * @vue-prop {String} [menuIconColorActive='#f1d895'] 輸入上方選單區按鈕點擊狀態的顏色字串，預設'#f1d895'
 * @vue-prop {String} [itemTextColor='#aaa'] 輸入播放項目區歌曲文字顏色字串，預設'#aaa'
 * @vue-prop {String} [itemTextColorActive='#f1d895'] 輸入播放項目區播放中的歌曲文字顏色字串，預設'#f1d895'
 * @vue-prop {String} [itemTextColorHover='#ccc'] 輸入播放項目區歌曲文字Hover時顏色字串，預設'#ccc'
 * @vue-prop {Number} [itemHeightMin=48] 輸入播放項目區歌曲項目最小高度浮點數，須大於等於0，無效值視為未給，預設48
 * @vue-prop {String} [itemSeplineColor='#444'] 輸入播放項目區歌曲下分隔條顏色字串，預設'#444'
 * @vue-prop {String} [scrollBarColor='rgba(200,200,200,0.2)'] 輸入播放項目區右側捲軸顏色字串，預設'rgba(200,200,200,0.2)'
 * @vue-prop {String} [scrollBarColorHover='rgba(200,200,200,0.3)'] 輸入播放項目區右側捲軸顏色字串，預設'rgba(200,200,200,0.3)'
 * @vue-prop {String} [textDrop='Drop zone'] 輸入顯示拖曳文字字串，預設'Drop zone'
 * @vue-prop {String} [textDropMsg='Drag your files or folders and drop them here.'] 輸入顯示拖曳說明文字字串，預設'Drag your files or folders and drop them here.'
 * @vue-prop {String} [textDropNoAudio='No audio file found.'] 輸入拖入之檔案皆非音訊時之提示文字字串，預設'No audio file found.'
 * @vue-prop {String} [textPlayError='Unable to play this file.'] 輸入播放失敗時之提示文字字串，預設'Unable to play this file.'
 * @vue-prop {String} [textPlayItem='Now'] 輸入現在正在播放文字字串，預設'Now'
 * @vue-prop {String} [textWaitUserPlay='It's time to play...'] 輸入等待播放文字字串，預設'It's time to play...'
 * @vue-prop {String} [textTitlePlay='Play'] 輸入播放按鈕提示文字字串，預設'Play'
 * @vue-prop {String} [textTitlePause='Pause'] 輸入暫停按鈕提示文字字串，預設'Pause'
 * @vue-prop {String} [textTitleLoop='Loop play'] 輸入循環播放按鈕提示文字字串，預設'Loop play'
 * @vue-prop {String} [textTitleRepeat='Repeat play'] 輸入單曲播放按鈕提示文字字串，預設'Repeat play'
 * @vue-prop {String} [textTitleRandom='Random play'] 輸入隨機播放按鈕提示文字字串，預設'Random play'
 * @vue-prop {String} [textTitleDeleteAll='Delete all'] 輸入刪除全部按鈕提示文字字串，預設'Delete all'
 * @vue-event {Object} play-error 播放失敗(網址無法載入、格式不支援等)時觸發，傳入{name,url,err}，name為清單所顯示之名稱，url為網址(拖入之檔案為其物件網址)，err為Error；失敗後停在該曲目，不自動播放下一首，再按播放或點該曲目即重試
 */
export default {
    components: {
        WDropfiles,
        WIcon,
        WPanelScrolly,
    },
    props: {
        items: {
            type: Array,
            default: () => [],
        },
        dropTextColor: {
            type: String,
            default: '#aaa',
        },
        backgroundColor: {
            type: String,
            default: '#323232',
        },
        barHeight: {
            type: Number,
            default: 6,
        },
        barColor: {
            type: String,
            default: '#f1d895',
        },
        barBackgroundColor: {
            type: String,
            default: '#222',
        },
        menuTextColor: {
            type: String,
            default: '#aaa',
        },
        menuIconColor: {
            type: String,
            default: '#aaa',
        },
        menuIconColorActive: {
            type: String,
            default: '#f1d895',
        },
        itemTextColor: {
            type: String,
            default: '#aaa',
        },
        itemTextColorActive: {
            type: String,
            default: '#f1d895',
        },
        itemTextColorHover: {
            type: String,
            default: '#ccc',
        },
        itemHeightMin: {
            type: Number,
            default: 48,
        },
        itemSeplineColor: {
            type: String,
            default: '#444',
        },
        scrollBarColor: {
            type: String,
            default: 'rgba(200,200,200,0.2)',
        },
        scrollBarColorHover: {
            type: String,
            default: 'rgba(200,200,200,0.3)',
        },
        textDrop: {
            type: String,
            default: 'Drop zone', //拖曳區
        },
        textDropMsg: {
            type: String,
            default: 'Drag your files or folders and drop them here.', //請拖曳檔案或資料夾進瀏覽器內
        },
        textDropNoAudio: {
            type: String,
            default: 'No audio file found.', //找不到音訊檔案
        },
        textPlayError: {
            type: String,
            default: 'Unable to play this file.', //無法播放此檔案
        },
        textPlayItem: {
            type: String,
            default: 'Now', //現正播放
        },
        textWaitUserPlay: {
            type: String,
            default: `It's time to play...`, //等待您開始播放
        },
        textTitlePlay: {
            type: String,
            default: 'Play', //播放
        },
        textTitlePause: {
            type: String,
            default: 'Pause', //暫停
        },
        textTitleLoop: {
            type: String,
            default: 'Loop play', //循環播放
        },
        textTitleRepeat: {
            type: String,
            default: 'Repeat play', //單曲播放
        },
        textTitleRandom: {
            type: String,
            default: 'Random play', //隨機播放
        },
        textTitleDeleteAll: {
            type: String,
            default: 'Delete all', //刪除全部
        },
    },
    data: function() {
        return {

            mdiPlayCircleOutline,
            mdiPauseCircleOutline,
            mdiStopCircleOutline,
            mdiTrashCanOutline,
            mdiDelete,
            mdiShoePrint,
            mdiSortDescending,
            mdiReplay,

            wh: null,
            list: [], //曲目清單, 來自items者在前, 使用者拖曳加入者(bDrop為true)在後
            iPlayItem: null, //目前曲目於list之位置, 未選取為null
            cPlayMode: 'stop', //stop, play, pause
            cPlayNextMode: 'loop', //loop, repeat, random
            cPlayTime: '',
            barWidth: 0,
            isScrollTop: true,
            codecs: ['mp3', 'mpeg', 'opus', 'ogg', 'oga', 'wav', 'aac', 'caf', 'm4a', 'mp4', 'weba', 'webm', 'dolby', 'flac'],

            textHint: '', //拖入或播放失敗之提示文字

        }
    },
    mounted: function() {
        //console.log('mounted')

        let vo = this

        //WHowler
        vo.wh = new WHowler()
        vo.wh.on('refresh', (s) => {
            vo.adRefreshBar(s)
        })
        vo.wh.on('end', () => {
            vo.adPlayNext()
        })
        vo.wh.on('error', ({ err }) => {
            vo.adPlayError(err)
        })

    },
    beforeDestroy: function() {
        //console.log('beforeDestroy')

        let vo = this

        //移除監聽, 播放器為本組件專用故全部移除; 未掛載即銷毀者沒有播放器
        if (vo.wh) {
            vo.wh.removeAllListeners()
        }

        //deleteAllItems
        vo.deleteAllItems()

    },
    computed: {

        useItems: function() {
            //console.log('computed useItems')

            let vo = this

            //只取有效項目之name與url, 就地增減或修改items時亦重算
            let items = Array.isArray(vo.items) ? vo.items : []
            let rs = map(items, (v) => {
                return { name: get(v, 'name'), url: get(v, 'url') }
            })
            return filter(rs, (v) => isestr(v.name) && isestr(v.url))
        },

        getPlayingItemName: function() {
            //console.log('computed getPlayingItemName')

            let vo = this

            let item = vo.list[vo.iPlayItem]

            return item ? item.name : vo.textWaitUserPlay
        },

        useBarHeight: function() {
            //console.log('computed useBarHeight')

            let vo = this

            //給了而無效者視同未給, 取宣告之預設
            return numOr(vo.barHeight, 6, { min: 0 })
        },

        useItemHeightMin: function() {
            //console.log('computed useItemHeightMin')

            let vo = this

            //給了而無效者視同未給, 取宣告之預設
            return numOr(vo.itemHeightMin, 48, { min: 0 })
        },

    },
    watch: {

        useItems: {
            immediate: true,
            handler: function(items, itemsOld) {
                //console.log('watch useItems')

                let vo = this

                //check, 父層於模板內給陣列字面值者每次重繪皆觸發, 內容相同時不得更新, 否則會補回使用者已刪除之曲目
                if (isEqual(items, itemsOld)) {
                    return
                }

                vo.changeItems(items)
            },
        },

    },
    methods: {

        tempAsync: async function() {
            //因rollup沒法偵測npm組件使用async, 打包後檔案會無法提供regeneratorRuntime
            //此處強制使用async function, 使rollup能給予regeneratorRuntime
        },

        adRefreshBar: function(s) {
            //console.log('methods adRefreshBar', s)

            let vo = this

            //update barWidth, cPlayTime
            vo.barWidth = s.prog
            vo.cPlayTime = s.timeShow

        },

        adSeek: function(e) {
            //console.log('methods adSeek', e)

            let vo = this

            //seek
            let x = e.offsetX
            let w = vo.$refs.barPanel.clientWidth //e.target.clientWidth
            let r = x / w
            vo.wh.seek(r)

        },

        getNext: function(bDelete = false) {
            //console.log('methods getNext')

            let vo = this

            //n
            let n = size(vo.list)

            //kitem, bDelete為true代表目前曲目已自清單刪除, 故隨機時不需避開目前位置, 否則同一位置即為下1首
            let kitem = vo.iPlayItem
            if (vo.cPlayNextMode === 'random') {
                kitem = bDelete ? vo.randomItem(n) : vo.randomItemEx(vo.iPlayItem, n)
            }
            else if (vo.cPlayNextMode === 'loop' && !bDelete) {
                kitem += 1
            }

            return kitem > n - 1 ? 0 : kitem
        },

        adPlayNext: function(bDelete = false) {
            //console.log('methods adPlayNext')

            let vo = this

            //adPlay force
            vo.adPlay(vo.getNext(bDelete), true)

        },

        adPause: function() {
            //console.log('methods adPause')

            let vo = this

            //pause
            vo.wh.pause()
            vo.cPlayMode = 'pause'

        },

        adResume: function() {
            //console.log('methods adResume')

            let vo = this

            //resume
            vo.wh.resume()
            vo.cPlayMode = 'play'

        },

        adReset: function() {
            //console.log('methods adReset')

            let vo = this

            //stop, 停止並釋放音源, 不改變目前曲目; 未掛載即銷毀者沒有播放器
            if (vo.wh) {
                vo.wh.stop()
            }
            vo.cPlayMode = 'stop'
            vo.barWidth = 0
            vo.cPlayTime = ''
            vo.textHint = ''

        },

        adPlay: function(kitem, bForce = false) {
            //console.log('methods adPlay', kitem, bForce)

            let vo = this

            //check, 清單為空或無此曲目
            let item = vo.list[kitem]
            if (!item) {
                return
            }

            //check, 目前曲目於播放中與暫停中不重播, 停止時(含播放失敗)才重播
            if (vo.iPlayItem === kitem && vo.cPlayMode !== 'stop' && !bForce) {
                return
            }

            //reset
            vo.adReset()

            //play
            vo.iPlayItem = kitem
            vo.wh.play(item.src, item.ext)
            vo.cPlayMode = 'play'

        },

        adStart: function() {
            //console.log('methods adStart')

            let vo = this

            //停止時按播放鈕, 播放目前曲目, 未選取則播放第1首
            vo.adPlay(vo.iPlayItem === null ? 0 : vo.iPlayItem, true)

        },

        adPlayError: function(err) {
            //console.log('methods adPlayError', err)

            let vo = this

            //check, 失敗之通知為非同步, 送達時可能已無目前曲目
            let item = vo.list[vo.iPlayItem]
            if (!item) {
                return
            }

            //停在該曲目供重試, 不自動播放下1首, 否則全部皆無法播放時會不停循環
            vo.adReset()
            vo.textHint = vo.textPlayError

            //emit
            vo.$emit('play-error', { name: item.name, url: item.src, err })

        },

        revokeUrls: function(items) {
            //console.log('methods revokeUrls', items)

            //撤銷拖入檔案之物件網址, 須於使用該網址之音源停止後才呼叫; 來自items之網址屬使用端, 不得撤銷
            each(filter(items, 'bDrop'), (item) => {
                URL.revokeObjectURL(item.src)
            })

        },

        deleteAllItems: function() {
            //console.log('methods deleteAllItems')

            let vo = this

            //adReset
            vo.adReset()

            //clear
            let list = vo.list
            vo.iPlayItem = null
            vo.list = []
            vo.revokeUrls(list)

        },

        deleteItem: function(kitem) {
            //console.log('methods deleteItem', kitem)

            let vo = this

            if (size(vo.list) > 1) {
                //若清單不只1首

                //刪除
                let item = vo.list[kitem]
                vo.list = arrPullAt(vo.list, kitem)

                //重新播放或更新iPlayItem
                if (vo.iPlayItem === kitem) {
                    if (vo.cPlayMode === 'play') {
                        //若是刪除當前播放歌則播放下1首
                        vo.adPlayNext(true)
                    }
                    else {
                        //暫停中或已停止時, 只移到下1首而不播放
                        vo.adReset()
                        vo.iPlayItem = vo.getNext(true)
                    }
                }
                else if (vo.iPlayItem !== null && kitem < vo.iPlayItem) {
                    //刪除當前播放前歌曲, iPlayItem需減1
                    vo.iPlayItem -= 1
                }

                vo.revokeUrls([item])

            }
            else {
                //只剩1首

                //直接用刪除全部並恢復顯示拖曳視窗
                vo.deleteAllItems()

            }

        },

        randomItem: function(n) {
            //console.log('methods randomItem', n)

            //let vo = this

            //r, 可隨機到自己
            let r = random(n - 1)

            return r
        },

        randomItemEx: function(i, n) {
            //console.log('methods randomItemEx', i, n)

            //let vo = this

            //check
            if (n <= 1) {
                return 0
            }

            //r, 不得隨機到自己, 由其餘n-1個位置取一, 位於自己之後者順移
            let r = random(n - 2)
            return r >= i ? r + 1 : r
        },

        scrollList: function({ r }) {
            //console.log('methods scrollList', r)

            let vo = this

            //isScrollTop, r為捲動位置之比例(0至1); scroll事件不含位置, 須聽change-infor
            vo.isScrollTop = r === 0

        },

        addFiles: function (items) {
            //console.log('methods addFiles', items)

            let vo = this

            let list = []
            each(items, function(item) {
                let ext = getExt(item.name)
                if (arrHas(ext, vo.codecs)) {
                    list.push({
                        name: item.name,
                        ext,
                        src: URL.createObjectURL(item.file),
                        mouseIn: false,
                        bDrop: true,
                    })
                }
            })

            return list
        },

        addUrls: function (items) {
            //console.log('methods addUrls', items)

            let vo = this

            let list = []
            each(items, function({ name, url }) {

                //head, name可為網址, 副檔名取自查詢字串與錨點之前; 因?與#亦可為檔名之字元, 如'Song #1.mp3', 故依序試至各個?與#之前, 最後為全名, 以第一個得到音訊副檔名者為準
                let head = ''
                each(name.split(/(?=[?#])/), (v) => {
                    head += v
                    let ext = getExt(head)
                    if (arrHas(ext, vo.codecs)) {
                        list.push({
                            name: getFileName(head) + name.slice(head.length),
                            ext,
                            src: url,
                            mouseIn: false,
                            bDrop: false,
                        })
                        return false //跳出
                    }
                })
            })

            return list
        },

        changeItems: function(items) {
            //console.log('methods changeItems', items)

            let vo = this

            //list, 來自items者整批換新, 使用者拖曳加入者保留並接在其後
            let listOld = vo.list
            vo.list = concat(vo.addUrls(items), filter(listOld, 'bDrop'))

            //check, 無目前曲目時只需清除先前拖入失敗之提示
            if (vo.iPlayItem === null) {
                vo.textHint = ''
                return
            }

            //inds, 目前曲目於新清單之位置; 同一曲目重複列出時有多個, 取原本之第幾個
            let cur = listOld[vo.iPlayItem]
            let findCur = (rows) => {
                return filter(map(rows, (v, k) => k), (k) => rows[k].name === cur.name && rows[k].src === cur.src)
            }
            let inds = findCur(vo.list)
            let nth = findCur(listOld).indexOf(vo.iPlayItem)

            if (size(inds) > 0) {
                //仍在清單則繼續播放, 只更新位置
                vo.iPlayItem = inds[Math.min(nth, size(inds) - 1)]
            }
            else {
                //已不在清單則停止, 回到未選取
                vo.adReset()
                vo.iPlayItem = null
            }

        },

        dropFiles: function({ filesTree }) {
            // console.log('methods dropFiles', filesTree)

            let vo = this

            //check
            let list = vo.addFiles(filesTree)
            if (size(list) === 0) {
                vo.textHint = vo.textDropNoAudio
                return
            }

            vo.textHint = ''
            vo.list = concat(vo.list, list)

            //autoPlay, 尚未播放過則由第1首開始播放
            //chrome禁用自動播放, 須由使用者先操作過頁面: https://developers.google.com/web/updates/2017/09/autoplay-policy-changes
            if (vo.iPlayItem === null) {
                vo.adPlay(0)
            }

        },

        dropError: function(err) {
            //console.log('methods dropError', err)

            let vo = this

            //textHint, 只顯示訊息文字
            vo.textHint = cvErr(err).err

        },

    },
}
</script>

<style scoped>
.menuShadow {
    box-shadow: 0px 10px 5px -3px rgba(0, 0, 0, 0.2), 0px 0px 0px 0px #000, 0px 0px 0px 0px #000;
}
</style>
