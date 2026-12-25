# 石殼姆：樹皮、鋼筋與渲染工具比較

查閱日期：2026-12-25。這是 Codex 的技術整理與實作建議；不是 Luna 的個人反思或研究結論。

## 建議先保留 Three.js，升級近景資產再比較渲染器

目前最直接的改善是樹皮的實際起伏、剝落水泥內的鋼筋結構、葉片與環境反射。建議先完成一個「樹幹＋鋼筋殘骸＋石殼姆」近景，確認材質、光線與尺寸一致，再擴展至整張地圖。以 3A 的製作流程為參考；本次沒有完成或驗證與 3A 遊戲相同的畫質。

## 參考圖與本次採用範圍

- [樹皮參考](https://i.pinimg.com/736x/4f/36/4f/4f364f80732b6c71692980fce9db2849.jpg)：深裂縫、厚薄不一的剝落塊、枝幹交接與苔蘚。原圖只用於觀察，未收入網站。實際加入 Rob Tuytel 的 [Bark Brown 02](https://polyhaven.com/a/bark_brown_02) 掃描貼圖，依 [Poly Haven CC0 授權](https://polyhaven.com/license) 保存來源及授權。
- [鋼筋參考一](https://i.pinimg.com/736x/57/13/ac/5713acce07069937567b2943349db6b0.jpg)與[參考二](https://i.pinimg.com/736x/66/de/d3/66ded3324d8a93446c9fd0ac9883ee9f.jpg)：混凝土剝落處露出縱橫網格、竹節凸肋、鏽蝕與綁線。本次使用原創幾何生成鋼筋與凹槽，未把照片貼上模型。
- 樹幹近景使用較密網格及高度位移；遠景保留較低細分，切換加入遲滯區間。細枝、根部使用較小位移量，避免小半徑處翻折。合併幾何保留索引與共享頂點，減少細分後的重複資料。保留扭曲樹形與灰紫葉片。

## 3A 作品可以借用的做法

- 《最後生還者 Part I》：可參考環境材質師 Jonathan Benainous 的[場景製作說明](https://jonathan_benainous.artstation.com/projects/Je1y0m)，從表面材質、混合、UV、補充建模到場景配置一併處理。我建議把泥土、鏽蝕、裸露骨材與鋼筋交接做出因果關係，保持石殼姆原本難辨用途的殘骸設定。
- 《地平線 西域禁地》：Guerrilla 的[植被渲染技術分享](https://www.guerrilla-games.com/read/adventures-with-deferred-texturing-in-horizon-forbidden-west)說明植被與透明裁切幾何的效能設計。對本專案的啟發是把葉片輪廓、透光、陰影及遠近細節一起考量，不只增加樹的面數。

## GitHub 工具

| 資源 | 適合改善的地方 | 本次狀態與限制 |
|---|---|---|
| [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) | 加速相機避障、表面取樣等射線查詢 | 已加入官方 npm 0.10.1，MIT，封裝檔 SHA-512 核對通過；只對靜態殘骸和樹幾何建 BVH，不處理液體動態網格 |
| [EZ-Tree](https://github.com/dgreenheck/ez-tree) | 生成樹形、枝葉與 LOD，亦可匯出 GLB | 候選，未導入；需保留現在的扭曲姿態並確認材質、比例及授權。功能依[官方 README](https://raw.githubusercontent.com/dgreenheck/ez-tree/main/README.md)核對 |
| [postprocessing](https://github.com/pmndrs/postprocessing) | 統整抗鋸齒、景深等後處理 | 候選，未導入；需取代或整合目前自訂後處理，檢查薄膜與水面的透光 |
| [N8AO](https://github.com/N8python/n8ao) | 接觸陰影與環境遮蔽 | 候選，未導入；需要檢查版本相依、透明物件及移動時的殘影／成本 |
| [glTF Transform](https://github.com/donmccurdy/glTF-Transform) | 模型整理、重複資源去除及壓縮流程 | 候選，未導入；適合之後有更多 GLB／掃描資產時使用 |
| [realism-effects](https://github.com/0beqz/realism-effects) | SSGI、時間重投影等效果 | 研究候選，未導入；需核對版本、維護與透明材質相容性，不能假定直接支援目前透明本體 |
| [three-gpu-pathtracer](https://github.com/gkjohnson/three-gpu-pathtracer) | 比較光線追蹤的反射與全局光照 | 候選，未導入；先以鏡頭固定的小樣比較降噪時間和材質，再量測液態形變與移動場景 |

BVH 的本機單一殘片測量：1000 條射線，原生約 558 ms、建立 BVH 約 22 ms、BVH 查詢約 6 ms。這是該資料與機器上的 CPU 查詢測量，不是遊戲 FPS，也不代表整個作品有同等倍數的加速。

## 換渲染器會更好嗎？

| 選擇 | 可以帶來什麼 | 對本專案的代價／建議 |
|---|---|---|
| 現有 Three.js WebGLRenderer | 保留現在的操作、材質、霧光及 GitHub Pages 靜態發布 | 本輪沿用，先改善資產和量測瓶頸 |
| Three.js WebGPURenderer | 新的節點材質、TSL 與渲染管線 | [官方遷移說明](https://threejs.org/manual/pages/webgpurenderer)指出既有 ShaderMaterial、RawShaderMaterial、onBeforeCompile 需遷移；目前的薄膜、霧、葉片與後處理都要逐項改寫。適合另開小樣做同場景比較 |
| [Babylon.js](https://github.com/BabylonJS/Babylon.js) | 另一套整合的網頁 3D 引擎，支援 WebGL／WebGPU | 是整個渲染層的移植，模型與美術品質仍需製作；目前沒有實測足以證明會更好 |
| Unreal Engine＋Pixel Streaming | 在另一台機器渲染，再把互動畫面傳到瀏覽器 | [Epic 官方說明](https://dev.epicgames.com/documentation/unreal-engine/overview-of-pixel-streaming-in-unreal-engine)包含應用程式、訊號及網頁伺服器；需另建執行環境，GitHub Pages 本身不能執行該服務，手機／網路延遲及成本須另評估 |

## 我建議接下來優先改善

1. 葉片：縮減重複的大平面感，補自然輪廓、葉背透光與枝梢分布。
2. 光線：統一太陽、環境反射與霧光，減少整片泛白，保留陰影內的細節。
3. 石頭：增加破裂輪廓、材質及尺度差異，減少規則扁圓與重複感。
4. 接地：根、泥、苔蘚、破損水泥和鏽蝕的交界連在一起，避免裝飾像散放在表面。
5. 效能：實測桌面與手機的載入、幀率及記憶體，再決定 LOD、貼圖壓縮和後處理品質。

以上為bark7當時的後續方向。refine8已進一步實作根際接合、依細枝分布的葉片、陰影與散射修整、天空／林地環境反射、厚薄不一的缺角石形、碎裂骨材及土色過渡；葉背透射、完整全局光照、手機效能驗收與貼圖壓縮仍未完成。沒有新增其他渲染器或把上述候選全部導入，發布與驗證以README及notes.md最新紀錄為準。
