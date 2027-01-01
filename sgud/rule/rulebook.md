# 規則帳本

本檔為套件設計與開發階段之規則帳本(藍圖),為要求程式碼須長成什麼樣,或由規格產出之測試(項目/說明/流程)有哪些,包含軸、單一擁有者、已知限制、破壞性變更紀錄,以及對應是哪些測試檔案或指令等,由agent自行編列、擴充與維護.當前已做到哪些記於`sgud/state/state.md`.過長時依類型拆為`rulebook_<類型>.md`,本檔只留索引.

程式只有`src/components/WAudioplayerVue.vue`一檔,以下各條之站點皆在該檔.對外行為以README為準,本檔記程式須怎麼寫與如何驗.

## R1 傳給元件庫之屬性、事件與事件內容,須存在於已安裝版本

- **規則**:傳給`WIcon`、`WDropfiles`、`WPanelScrolly`之每個屬性須列於該元件之`props`(或為html屬性`title`),每個`@事件`須由該元件發出.Vue不檢查兩者:屬性名寫錯時不報錯而只是沒有畫面,事件名寫錯時只是收不到.`w-component-vue`升版後先跑守門測試.
- **盤點指令**:`git grep -n ":icon=" -- src`,預期7筆(7個圖示);`git grep -n ":path=" -- src`,預期0筆.
- **對應測試**:`unit-interface`第1案(以已安裝版本之真元件核對,站點數亦釘住),第2案(示範頁傳給本元件之屬性);`e2e-WAudioplayerVue`第1案(圖示有畫面、未被遮蔽、真滑鼠可按);`e2e-WAudioplayerVue`〈清單往下捲時選單區下方有陰影〉案(`WPanelScrolly`之`change-infor`事件含捲動位置`r`,`scroll`事件不含).
- **已知限制**:守門只核對名稱,不核對事件內容之欄位;新增事件處理函數時須自行查該版本之發出處,並以真瀏覽器驗一次.

## R2 `items`之更新

- **規則**:監看計算屬性`useItems`(只取有效元素之`name`與`url`),`immediate`,以`isEqual`與上次內容比較,相同即略過;不同即`changeItems`:來自`items`者(`bDrop`為false)整批換新,拖曳加入者(`bDrop`為true)保留並接在其後.目前曲目以`name`與`src`比對,仍在即只改`iPlayItem`,不在即`adReset`並回到未選取.同步執行,不經計時器.
- **理由**:①父層於模板內寫陣列字面值者每次重繪皆為新參照,不得以參照判斷,否則會補回使用者已刪除之曲目;②不直接對`items`加`deep`:Vue 2走訪使用端物件之全部欄位,任一欄位讀取時拋錯即使整頁停止更新;③其他欄位改變時不更新,理由同①.
- **刻意之界限**:使用者刪除全部後再給相同內容者不重新載入,要重新載入者先給`[]`並待更新後再給(README〈曲目清單之更新〉);同一輪內`[a]`→`[]`→`[a]`視為未變.
- **同一曲目重複列出時**:取原本之第幾個,個數不足時取最後一個.
- **盤點指令**:`git grep -n "changeItems(" -- src`,預期1筆(`useItems`之watch);`git grep -n -e setTimeout -e setInterval -- src`,預期0筆.
- **對應測試**:`unit-WAudioplayerVue`〈items之更新〉.

## R3 播放一律經`adPlay`,無此曲目時不改任何狀態

- **規則**:`wh.play`只在`adPlay`呼叫;`list[kitem]`不存在時直接返回.目前曲目於播放中與暫停中不重播,停止時(含失敗後)重播;播放按鈕於停止時經`adStart`,有選取者播該首,未選取者播第1首.拖入檔案後,只有`iPlayItem`為`null`時自動播放第1首.
- **盤點指令**:`git grep -n "vo.wh.play(" -- src`,預期1筆.
- **對應測試**:`unit-WAudioplayerVue`〈按鈕〉〈播放下一首〉〈拖入檔案〉.

## R4 失敗之提示:停在該曲目,不自動跳下一首,不改變版面高度

- **規則**:播放器`error`→`adPlayError`:`adReset`、顯示`textPlayError`、`$emit('play-error', { name, url, err })`(最後才發出,父層可能於處理函數內移除本元件).不自動播放下一首,否則全部皆無法播放時會不停循環.拖入無音訊者顯示`textDropNoAudio`,讀取失敗者只顯示訊息文字(`cvErr`),皆不輸出至console.
- **位置**:空清單時於拖曳說明之下;有清單時以絕對定位置於進度條下方原有之14px留白內,單行,超出以刪節號表示並於`title`給全文.
- **清除時點**:`adReset`(換曲、停止、刪除全部)、拖入有效檔案、無目前曲目時之`items`更新.
- **盤點指令**:`git grep -n "vo.textHint = " -- src`,預期6筆(清除3筆、給予3筆).
- **對應測試**:`unit-WAudioplayerVue`〈播放失敗〉〈拖入檔案〉;`e2e-WAudioplayerVue`第3、4案(版面座標不變,提示與上下不重疊).

## R5 刪除

- **規則**:未選取時刪除任一首仍為未選取(`null`不參與加減);刪除目前曲目時,播放中者接著播下一首,暫停或停止者先`adReset`再把選取移到下一首而不播放;刪除其前者位置減1.停止一律`wh.stop()`,不用`pause`,否則音源與計時器不釋放.
- **盤點指令**:`git grep -n "vo.wh.stop(" -- src`,預期1筆(`adReset`).
- **對應測試**:`unit-WAudioplayerVue`〈刪除〉.

## R6 副檔名

- **規則**:以`getExt`(wsemi `getFileNameExt`,去頭尾空白後轉小寫)取得,須列於`codecs`.來自`items`者由前而後依序試至各個`?`、`#`之前,最後為全名,以第一個得到音訊副檔名者為準:兩者亦為檔名之合法字元(如`Song #1.mp3`),只試第一個與全名者會漏掉`Song #1.mp3?v=1`;拖入者為真檔名,直接以全名判斷.交給播放器者為小寫,畫面顯示原名(網址則為最後一段).
- **刻意之次序**:多個切點皆得音訊副檔名者取最先者(網址之查詢字串內亦可能帶檔名,如`/a.mp3?next=b.wav`).
- **刻意之界限**:零寬字元不處理.
- **盤點指令**:`git grep -n "getExt(" -- src`,預期3筆(定義1、使用2).
- **對應測試**:`unit-WAudioplayerVue`〈副檔名〉;`unit-interface`第3案(README所列與`codecs`相同).

## R7 物件網址:先停止使用它之音源,再撤銷

- **規則**:只有`addFiles`建立,只有`revokeUrls`撤銷,且只撤銷`bDrop`為true者(來自`items`之網址屬使用端).刪除單曲、刪除全部與移除元件三處皆須呼叫,並在`adReset`或換曲之後.
- **盤點指令**:`git grep -n -e createObjectURL -e revokeObjectURL -- src`,預期2筆;`git grep -n "vo.revokeUrls(" -- src`,預期2筆(移除元件經`deleteAllItems`).
- **對應測試**:`unit-WAudioplayerVue`〈物件網址與銷毀〉;`e2e-WAudioplayerVue`第4、6案.

## R8 移除元件後不留監聽、計時器與後續動作

- **規則**:`beforeDestroy`先`wh.removeAllListeners()`再`deleteAllItems()`.播放器`wh`於`mounted`才建立,未掛載即銷毀者沒有`wh`:銷毀時會經過之兩處(`beforeDestroy`與`adReset`)先判`vo.wh`,其餘清理照做;其餘使用`wh`之處皆由掛載後之操作觸發,不判.本檔不自建計時器與DOM監聽(拖曳區與捲動面板之監聽由各元件自行移除;進度計時器由`w-howler`於`stop`清除).
- **盤點指令**:`git grep -n "vo.wh.on(" -- src`,預期3筆;`git grep -n "if (vo.wh)" -- src`,預期2筆;`git grep -n -e setTimeout -e setInterval -e addEventListener -- src`,預期0筆.
- **對應測試**:`unit-WAudioplayerVue`〈物件網址與銷毀〉(含〈建立後未掛載即銷毀者不拋錯, 其餘清理照做〉);`e2e-WAudioplayerVue`第5、6案.

## R9 隨機選曲

- **規則**:`randomItemEx`由其餘n-1個位置取一再順移,不以重抽達成;刪除目前曲目後改用`randomItem`,因同一位置已是另一首.
- **盤點指令**:`git grep -n "= random(" -- src`,預期2筆.
- **對應測試**:`unit-WAudioplayerVue`〈播放下一首〉第2案、〈刪除〉第4案.

## R10 公開文件與程式一致

- **規則**:JSDoc之`@vue-prop`、`@vue-event`,README之範例、副檔名清單與API一覽,須與程式之`props`、預設值、`codecs`相同.API一覽由發布流程重產,不手改;新增屬性時另補`src/AppLanguage.vue`(文字類)與三處語系設定(`public/index.html`、`toolg/gDistApp.mjs`、`toolg/gExtractHtml.mjs`).
- **對應測試**:`unit-interface`第2～5案(第2案含語系示範與三處語系設定須給全部文字屬性).

## R11 數值屬性之無效值取預設

- **規則**:組入樣式之數值屬性一律經計算屬性以`numOr(值, 預設, { min: 0 })`(`w-component-vue/src/js/numOr.mjs`)取得,模板不直接用屬性原值.給了而無效者(負數、`NaN`、無限大、無法轉為數字者)視同未給,取宣告之預設,不發事件、不警告;數字字串算有效.理由:無效之高度使整條樣式宣告失效,進度條高度為0而看不到.
- **全集**:數值屬性共2個,`barHeight`(6)與`itemHeightMin`(48),已套.`barWidth`為播放進度之資料而非屬性,由程式算出.
- **盤點指令**:`git grep -n "type: Number" -- src/components`,預期2筆;`git grep -n "numOr(" -- src`,預期2筆;`git grep -n -e "{barHeight}" -e "{itemHeightMin}" -- src`,預期0筆.
- **對應測試**:`unit-WAudioplayerVue`〈barHeight與itemHeightMin: 有效數字…〉案.

## e2e映射

| 項目 | 本套件之作法 |
|---|---|
| 工具 | `test/tools/e2e-setup.mjs`;元件由現行`src`編譯至`test/_tmp/`,不依賴`dist`;`E2E_SRC_DIR`可改指他版`src` |
| 服務與埠 | 只聽`127.0.0.1`,埠由系統指派;音源以程式產生 |
| 連外 | 本機服務以外之請求攔下並記錄,斷言為0 |
| 隔離 | 每案全新瀏覽器 |
| 標準圖 | 不產;畫面以語意、座標與命中斷言 |
| 拖入檔案 | 以瀏覽器之拖放輸入拖磁碟上之檔案.於頁面內自行建構之`DataTransfer`取不到檔案項目,不適用 |
| 尚未允許發聲 | 由頁面自己之腳本起播與回報,不用`page.evaluate`(視同使用者操作) |
| 起播次數 | 不計howler之試播(長度1之緩衝、無音源之audio元素) |
| 未測 | 語系僅以單元測試驗文字可指定;發布之打包檔能否載入由發布流程負責 |

| 改動範圍 | 須跑 |
|---|---|
| `src/components/WAudioplayerVue.vue`、`w-component-vue`或`w-howler`升版 | `unit-WAudioplayerVue`、`unit-interface`、`e2e-WAudioplayerVue` |
| README、JSDoc、示範頁 | `unit-interface` |
