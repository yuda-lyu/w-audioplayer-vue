# 狀態(現況)

本檔記錄當前已開發功能之最新狀態,只記現況,不寫過程(過程寫入`sgud/exp/experience.md`).規則帳本為藍圖(`sgud/rule/rulebook.md`),兩者比對即知尚未做到者.

| 功能 | 做到哪裡 | 規則帳本 | 測試 |
|---|---|---|---|
| 按鈕與圖示 | 播放、暫停、循環、單曲、隨機、刪除全部、刪除單曲皆有圖示且可按;停止時按播放即播目前或第1首 | R1、R3 | `unit-interface`、`unit-WAudioplayerVue`、`e2e-WAudioplayerVue` |
| `items`之更新 | 內容改變時來自`items`者整批換新,拖曳加入者保留,目前曲目仍在則繼續;內容相同不更新 | R2 | `unit-WAudioplayerVue` |
| 拖入檔案與資料夾 | 未選取時自動播放第1首;皆非音訊者顯示`textDropNoAudio` | R3、R4 | `unit-WAudioplayerVue`、`e2e-WAudioplayerVue` |
| 播放失敗 | 停在該曲目,顯示`textPlayError`,發出`play-error`,不跳下一首 | R4 | 同上 |
| 刪除 | 播放中者接播下一首,暫停或停止者只移動選取 | R5 | 同上 |
| 副檔名 | 不分大小寫,依序試至各個`?`、`#`之前再試全名,無副檔名者不列入 | R6 | `unit-WAudioplayerVue`、`unit-interface` |
| 數值屬性 | `barHeight`、`itemHeightMin`給了而無效者取預設 | R11 | `unit-WAudioplayerVue` |
| 資源釋放 | 物件網址、監聽、計時器於刪除或移除元件時釋放;未掛載即銷毀者不拋錯 | R7、R8 | `unit-WAudioplayerVue`、`e2e-WAudioplayerVue` |
| 隨機播放 | 取其餘曲目之一,不重抽 | R9 | `unit-WAudioplayerVue` |
| 選單區陰影 | 清單離開頂端時顯示,回到頂端或清單換新後消失 | R1 | `e2e-WAudioplayerVue` |

## 已知缺口與待辦

- 無.

## 最近一次驗證

- 2027-01-01(sc2072),版本晚於2.0.120:數值屬性之無效值、名稱有多個`?`或`#`、未掛載即銷毀.全套64案通過(`unit-WAudioplayerVue`51、`unit-interface`5、`e2e-WAudioplayerVue`8),標準圖未變;新增之3案對改前之`src`皆紅,逐項改回11項皆轉紅;`addUrls`新舊對拍40萬個名稱,刻意改變者外0不同;改動行之機械變異67項,存活1項為等價.改後行為見README〈Breaking changes〉,經過見經驗〈2027-01-01〉.
- 2026-12-30(ap1772),版本晚於2.0.119:外審發現之修正輪.改動行之機械變異280項,存活4項皆為等價.發布前以另寫之模型隨機操作400輪、12,485步(更新清單、拖入、點擊、刪除、播畢、失敗、暫停與續播),清單、目前曲目、播放器音源與未撤銷之物件網址逐步相符.
