# 第七史詩 工具網（Yi_e7tool）

個人製作的「第七史詩」(Epic Seven) 角色圖鑑＋隊伍紀錄靜態網站。非商業性質玩家工具。

- Repo: https://github.com/ian51312tw/Yi_e7tool
- 公開網站: https://ian51312tw.github.io/Yi_e7tool/
- GitHub Issues 追蹤所有技術性待辦: https://github.com/ian51312tw/Yi_e7tool/issues

## 技術架構

純靜態網站，無後端：HTML/CSS/JS + `data/*.json`，透過 GitHub Pages（從 `main` 分支根目錄部署）發布。

`admin/` 是本機限定的資料編輯後台，用 File System Access API 直接讀寫專案的 `data/` 與 `icons/` 資料夾。**僅支援 Chrome/Edge，必須透過 `http://localhost` 開啟**（不能雙擊 html 檔案，也不會、不能放上公開網站）。

本地測試用 `dev-server.py`（會強制 `Cache-Control: no-store` 等 no-cache headers，避免瀏覽器快取舊版本）；`.claude/launch.json` 有設定好的 `static-server` 設定可直接啟動。

## 專案管理規則

- GitHub Issues：管理跟程式碼直接綁定的技術性任務，commit message 盡量對應 issue 編號，完成後 `gh issue close <編號>`。
- Notion：使用者維護的視覺化專案總覽/協作文件，我沒有直接存取權。**每次做出重大決策或完成重要進度時，主動提醒使用者「這個是不是也要同步更新到 Notion」**，並在更新這份 CLAUDE.md 的同時，順手整理一份「可直接貼去 Notion」的文字版本給使用者。
- 兩邊（GitHub / Notion）不做自動同步，靠使用者人工搬運資訊，兩邊各自負責哪個區塊要先講好，避免互相覆蓋。
- 協作模式：使用者會分別跟 claude.ai 網頁版（規劃/schema討論/整理記錄）與 Claude Code（實際程式開發，也就是我）對話，兩邊不即時互通，需要使用者主動告知或請對方查閱 GitHub/Notion。**對方回報的進度可能有時間差，遇到進度報告要先對照 repo 實際狀態逐點確認，不要照單全收。**
- 遇到自然的檢查點（完成一個功能模組、修完一個 bug、要切換去做下一個不相關任務之前），主動提醒使用者「這是一個適合執行 /compact 的時間點」，並簡短說明這次要保留的重點，讓使用者自己決定要不要下指令。

## 資料 Schema

### data/characters.json（目前 229/386 隻，持續匯入中）

```json
{
  "id": "英文slug，用於檔名跟去重比對key，例：genesis-ras",
  "name": "中文顯示名稱",
  "element": "光明｜寒氣｜火焰｜自然｜黑暗",
  "class": "射手｜戰士｜盜賊｜精靈師｜騎士｜魔導士",
  "rarity": "3｜4｜5（星級數字，0代表未確認；僅記原生星等，角色因覺醒/換裝提升的星等不反映在這個欄位）",
  "availability": "常駐｜本家限定｜聯動限定（2026-08-01新增，預設常駐；本家限定＝劇情特殊角色或季節活動限定的自家角色特別版，聯動限定＝跨IP聯動角色，目前尚無聯動限定資料）",
  "tags": ["自由文字標籤，用於搜尋，例：速度陣、PVP常用"],
  "icon": "icons/characters/{id}.png",
  "skills": [
    { "id": "skill1", "name": "技能名稱", "icon": "icons/skills/{id}/1.png", "description": "" }
  ],
  "imprint": {
    "self": { "statType": "自身刻印影響數值，例：攻擊力" },
    "open": { "statType": "開放型刻印影響數值", "affectedSlots": ["上","下","前","後"的子集"] }
  },
  "exclusiveWeapon": { "available": false, "description": "", "icon": "(可選)" },
  "recommendedArtifacts": ["artifacts.json 的 id 參照"],
  "recommendedSets": ["sets.json 的 id 參照"],
  "buildGuides": ["自由文字培養方向"],
  "versionHistory": {
    "releaseDate": "YYYY-MM-DD（角色首次推出時間）",
    "patches": [
      { "date": "YYYY-MM-DD", "note": "本次平衡調整簡述", "sourceUrl": "STOVE官方貼文連結（選填）" }
    ]
  },
  "note": "半自動抓取備註，標記哪些欄位還待人工補完"
}
```

**注意**：`versionHistory` 是 2026-07-28 新增的選填欄位（角色版本紀錄，前台燈箱「版本紀錄」展開按鈕用），沒有資料的角色不會有這個 key（admin 表單全部清空存檔時會整個移除，不留空殼）。STOVE 官方沒有公開角色上線時間表 API，`releaseDate` 只能人工查證後在 admin 手動輸入。目前 schema 仍然**沒有** `counters`（克制關係）欄位，只是規劃中。`imprint` 是 `self`/`open` 兩個獨立物件並存，不是單一刻印欄位。

去重比對規則（批次匯入新角色時務必遵守）：用「英文名 slugify 後是否已存在於現有 id」判斷是否已收錄，**不能只比中文名**——同一角色的覺醒/換裝版本，STOVE 官方資料裡的中文短名可能跟舊資料用字不同（例如「創世拉斯」vs 官方現在的「起源拉斯」），比中文名會誤判成新角色重複建檔。

角色資料抓取來源：`https://static-pubcomm.onstove.com/gameRecord/epic7/epic7_hero.json`（全角色 code/星級/職業/屬性/中英名對照的官方主資料檔）＋ `https://e7api.onstove.com/gameApi/getHeroAnalysis?hero_code=...&season_code=pvp_rta_ss20&grade_code=master&lang=zh-TW`（POST，取得推薦技能名稱）。頭像/技能圖示用固定網址規律直接下載：`{code}_s.png`、`sk_{code}_{n}.png`。

**`code` 前綴規律（2026-08-01 發現，不完全可靠，僅供輔助判斷）**：`c5xxx` 大多是換裝/主題限定角色（`availability: 本家限定`），`c2xxx`／`c6xxx` 常見於覺醒/傳說進化型態，但劇情本身即限定推出、沒有換裝主題描述的角色（例如 Lethe、Aram、Hecate）仍可能用 `c1xxx`／`c5xxx` 開頭卻沒有規律可循，**不能單靠 code 前綴自動判斷 `availability`，實際玩家知識判斷後人工標記較可靠**。

目前分布：5★168／4★56／3★5；火焰64／自然55／寒氣52／黑暗34／光明24；戰士49／魔導士44／射手35／盜賊35／騎士33／精靈師33；常駐197／本家限定28／聯動限定4。

### data/artifacts.json（神器，目前 1 筆）
```json
{ "id": "", "name": "", "icon": "", "applicableClass": "留空代表全職業通用", "rarity": 0, "tags": [], "effect": "", "note": "" }
```

### data/sets.json（裝備套裝，24 筆官方套裝已建立）
```json
{ "id": "", "name": "", "icon": "", "effect2": "2件套效果", "effect4": "4件套效果", "tags": [], "note": "" }
```

### data/statusEffects.json（狀態效果字典，中程規劃，尚未建立，2026-07-28 定案 schema）
```json
{ "id": "confuse", "name": "迷惑", "type": "debuff", "description": "" }
```
用途：技能描述裡提到的效果（迷惑、命中率減少等）統一定義，UI 上點擊效果名稱可彈出說明，不用每個角色技能重複寫一次。優先度低於角色資料匯入（#1）跟隊伍紀錄功能（#2），尚未排入近期待辦。

### data/equipment.json（裝備部位敘述，中程規劃，尚未建立，2026-07-28 定案 schema）
```json
{ "id": "", "name": "", "description": "" }
```
用途：個別裝備部位的描述文字。內容由使用者自行陸續手動補，不急，先備妥資料結構即可。優先度同上，尚未排入近期待辦。

### data/greetings.json（首頁招呼語，後台可管理）
```json
{ "text": "招呼語內容", "updatedAt": "YYYY-MM-DD" }
```
前台首頁招呼區用打字機效果輪播顯示，逐字打出/刪除、隨機速度模擬真人打字，下方同步顯示 `updatedAt`。

### data/changelog.json（網站更新日誌，非個別角色版本紀錄）
```json
{
  "version": "v1.1",
  "date": "2026-07-27",
  "entries": [ { "type": "新增角色", "items": ["角色名", "..."] } ]
}
```
後台新增/編輯/刪除角色時會自動彙整成當天的一條版號紀錄（同一天算同一條）。前台（獨立頁面 `changelog.html` 或首頁燈箱）預設手風琴收合，只顯示版號/日期/自動彙整綱要，點擊才展開詳細清單。**這是網站整體的更新日誌，不是個別角色的版本紀錄**（後者是 `characters.json` 裡的 `versionHistory` 欄位，見上方角色 schema，兩者概念不要混淆）。

### data/news.json（STOVE 更新公告，目前是佔位假資料）
`{date, title, preview, url}`，首頁顯示最新5條+看更多連結，獨立頁面 `news.html` 每頁10條。真正串接 STOVE 官方資料需要排程機制（可能是 GitHub Actions），尚未實作。

## 已完成功能

- Admin 後台（`admin/index.html`）：角色/神器/套裝/招呼語 CRUD，圖片上傳，更新日誌自動記錄
- 首頁：常駐玻璃擬態導覽列＋搜尋、大型搜尋欄、更新訊息區塊＋獨立頁面、招呼語打字機效果、更新日誌功能
- 深色/淺色模式切換（右上角開關，`localStorage` 記憶）
- 圖鑑區：星級/屬性/職業複選篩選、模糊搜尋（含簡稱比對，見下方演算法說明）、搜尋下拉候選（顯示命中的tag）、卡片版面（頭像+基本資訊左欄、tag右欄且統一列高，超過5個tag顯示「...」）、載入更多分頁（20張一批，篩選時顯示全部符合結果不受限）、新增角色排最前面
- 角色詳情燈箱：「版本紀錄」展開按鈕（收合時只顯示按鈕，展開後第一列首次推出時間、其餘列出每次平衡調整＋可點擊連到STOVE官方貼文），沒有資料的角色不顯示按鈕。render function（`app.js` 的 `renderVersionHistorySection`）刻意寫成共用元件，之後神器資訊燈箱要用同一套邏輯可以直接呼叫（神器燈箱本身尚未建立）
- 響應式設計統一在 640px 斷點

**模糊搜尋演算法**（`app.js` 的 `fuzzyMatch`）：先試完整子字串比對，再試雙向子序列比對（處理「速度陣」⊃「速陣」這種刪減型簡稱），最後試最長連續共同子字串比例（處理「百貫」⊂「貫通」這種字面差異較大但語意相關的簡稱，同時避免「PVP常用」誤配對「GVG常用」這種只是共同字尾的假陽性）。

## 進行中 / 待辦（詳見 GitHub Issues）

- #1 繼續匯入剩餘角色資料（約157隻待補，imprint/專屬武器/推薦神器套裝目前留空待後續人工補完；奧芙(aube)因角色太新STOVE尚未開放RTA分析資料，技能名稱也待補）
- #2 隊伍紀錄功能（副本/PVP/公會戰，下一個主要功能）
- #3 Mercedes 異體版本補完
- #4 圖鑑區排序方式選單
- #5 熱門/異動角色 highlight 外框（手動版）
- #6 搜尋涵蓋神器（等神器圖鑑頁面做好）
- #7 STOVE 新聞真實資料串接
- #8 日夜模式切換開關自訂圖示
- #9 圖鑑區角色/神器分頁切分（考慮中）
- #10 後台角色列表版面空間優化

## 中長程／遠期構想（範圍尚未定案，定案後再開 issue）

公會招生留言板+Discord webhook、使用者回饋區、速度計算器、收藏進度儀表板、分享連結、克制關係/陣容推薦系統（本質是查表比對非戰鬥模擬）、截圖辨識養成數據（需後端+AI視覺辨識API，有金錢成本，待核心功能穩定後再評估）。

**STOVE 官方貼文自動比對＋輔助帶入角色資料**（2026-07-28 提出）：讀取 STOVE 官方更新貼文內容，比對文字中提及的角色/神器，偵測技能敘述調整、平衡技改日期、新增專屬武器等資訊，輔助帶入後台。建議做成「半自動審核佇列」而非全自動覆寫——貼文文字比對（角色簡稱、多角色共用一篇公告等）有誤判風險，技能敘述/專武是人工核對過的內容，不該被背景自動覆寫，應該是「比對出建議修改內容 → 後台顯示待審核 → 人工逐筆確認才寫入」的流程。**前提依賴 #7（STOVE 新聞真實資料串接）先完成**，要先能抓到貼文全文才有東西可比對。範圍/規格尚未定案，待跟 claude.ai 討論後再評估是否開 issue。

## 明確排除

- 不存放/散布完整立繪或大圖美術素材，只用小型頭像 icon，並附版權聲明
- 不做圖片打包下載功能
- 不放廣告、不做商業化
- 不做抽卡模擬器類功能
- `currentEquipment`（個人實際裝備）不放入圖鑑主表，屬於未來個人養成紀錄功能的資料，跟角色圖鑑資料分開
