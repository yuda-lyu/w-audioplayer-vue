# 回饋

本檔記錄執行工作時發現、需交由自有套件、全域技能或全域設定主責處理之調整提案(一條一列),僅為紀錄與提案,不因此自行修改他套件、全域技能或全域設定.

| 日期 | 類別 | 對象 | 內容 | 依據 |
|---|---|---|---|---|
| 2026-12-30 | 自有套件 | w-package-tools-e2e(或w-package-tools) | #1 建議抽出共用之測試輔助:輸入`.vue`檔與元件對照,核對模板傳給各子元件之屬性列於其`props`、事件由其發出,回傳不符之清單.Vue對兩者寫錯皆不報錯,本套件因此7個按鈕全無畫面而未察覺;使用`w-component-vue`之其他元件套件有同樣風險 | `test/unit-interface.test.mjs`之`listUses`與第1案 |
| 2026-12-30 | 自有套件 | w-package-tools-e2e | #2 建議收錄把磁碟上之檔案或資料夾拖入頁面之函數(瀏覽器之拖放輸入):頁面內自行建構之`DataTransfer`,其項目之`webkitGetAsEntry()`為`null`,以`domDropFiles`、`WDropfiles`接收者取不到檔案,測試會誤判 | `test/tools/e2e-setup.mjs`之`dropPaths` |
| 2026-12-30 | 全域技能 | role-coder-for-test-e2e | #3 建議於場景手冊補「拖入檔案」一節:以CDP之`Input.dispatchDragEvent`依序送`dragEnter`、`dragOver`、`drop`並於`data.files`給磁碟路徑,檔案與資料夾皆可;不以頁面內建構之`DataTransfer`代替(理由同#2) | 同#2;實測合成者`webkitGetAsEntry()`為`null` |
