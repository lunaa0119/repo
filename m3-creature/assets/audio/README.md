# 石殻姆聲音素材

2026-12-09：Luna 選定三種音效，授權加入既有 M3 專案。百分比是網頁聲道增益，仍受裝置系統音量影響；未另作響度正規化或加大音量。

| 本機檔案 | 素材／作者 | 用途／預設增益 | 素材頁 |
| --- | --- | --- | --- |
| `long-rain-ambience-1247.mp3` | Long rain ambience／Mixkit，項目 1247 | 降雨環境聲／20% | <https://mixkit.co/free-sound-effects/rain/> |
| `stone-dropping-6843.mp3` | Stone dropping／alegemaate (Freesound)，Pixabay freesound_community | 觸手接觸及放石落地／17% | <https://pixabay.com/sound-effects/film-special-effects-stone-dropping-6843/> |
| `gravel-93504.mp3` | Gravel／Q.K. (Freesound)，Pixabay freesound_community | 活動爬行／25% | <https://pixabay.com/sound-effects/film-special-effects-gravel-93504/> |

## 來源與使用範圍

- 雨聲由 Mixkit 素材頁的官方播放器下載：<https://assets.mixkit.co/active_storage/sfx/1247/1247-preview.mp3>，頁面標示全長 5:35。音效授權：<https://mixkit.co/license/modal/sfxFree/>。可整合在網站作品中；不可把原始素材當作獨立音效或附來源檔重新散布，因此此檔留本機且以本目錄 `.gitignore` 排除原始碼提交。未在本輪發布網站或推送素材。
- 敲擊 MP3 透過 Pixabay 素材頁的 Free download 取得，素材頁標示 Pixabay Content License：<https://pixabay.com/service/license-summary/>。素材保留原作者歸屬，不能作為獨立素材重新散布。
- Gravel 的 Pixabay 下載停在 Downloading，因此改從作者原始 [Gravel.wav（Freesound 56305）](https://freesound.org/people/Q.K./sounds/56305/) 取得官方高品質 MP3：<https://cdn.freesound.org/previews/56/56305_91374-hq.mp3>。作者、標題、Bike／Dirt／Gravel 標籤及約 10 秒長度對應使用者選定頁；原作者描述為腳踏車經過碎石路面，原始頁標示 CC0。檔名保留選定素材的 Pixabay 編號以利對照，並非宣稱下載自 Pixabay 或已與該 MP3 逐樣本比對。
- 長雨聲採串流循環；爬行聲只用一份循環，敲擊同時最多播放一個聲音，避免多個體音量相加。敲石溝通的相遇／節奏行為仍未實作，本次只綁定現有取放石頭動作與試聽按鈕。
- 依 [MDN Web Audio 建議](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices)，點「開啟聲音」才啟動；暫停、分頁隱藏及原有無聲影片錄製期間靜音。

AI：Codex；日期：2026-12-09；Prompt 摘要：加入指定三種音檔，雨聲 20%、敲擊 17%、爬行 25%；採用範圍：素材取得、聲道與事件整合、聲音控制、測試及來源紀錄，未代寫本人反思或設計理由。

## 2026-12-09 GitHub／Pages 發布修正

Luna 接續要求推送目前版本並確認 GitHub Pages 更新。雨聲改由上述 Mixkit 官方網址串流播放，原 MP3 留作本機備份，不提交至 `main` 或 `gh-pages`；爬行與敲擊素材則作為作品的必要音效資產。官方雨聲網址回應 HTTP 200，對 GitHub Pages Origin 回應 `Access-Control-Allow-Origin: *`；播放器在設定來源前指定匿名跨來源載入，供 Web Audio 增益控制使用。音量仍是 20%／17%／25%。

網站播放雨聲需能連線 Mixkit；官方網址未來若改動，需更新 `soundscape.mjs`。本節更新前的「未發布」為上一個本機製作階段紀錄，實際發布結果見 M3 筆記。
