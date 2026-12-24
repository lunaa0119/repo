# 開場 v3：撞擊後的塵浪

2026-12-24，使用 imagegen 技能與內建 image_gen 編輯既有 street-v2.png，未使用 CLI fallback。原 PNG 存為 dust-v3.png，既有 v1/v2 保留。

- 參考方向：Greenland 的遠方撞擊與衝擊波到達、Deep Impact 的災難尺度；依既有原創街景設計，沒有下載或嵌入電影畫面與音軌。
- 來源閱讀：https://www.deepfocusreview.com/reviews/greenland/ 、https://www.vfxhq.com/1998/deepimpact.html 。參考結構，不宣稱看過或重製原片完整分鏡。
- 時間軸為14秒：日常、抬頭、隕石、一次撞擊亮光、延遲塵浪、震動與倒地、黑場。後續風化及五千萬年後仍待製作。
- 原始畫面已目視檢查，MP4六個時間點解碼檢查通過，1280×720、30fps、14秒，無字、無聲。人物及紙屑是生成的影像內容，運動以圖層與運鏡呈現，不是人群骨架或流體模擬。
- 網頁版可暫停、重播、拖曳進度並尊重減少動態效果；MP4是固定鏡頭版本。使用相同 JS 時間軸，但CoreImage與瀏覽器色彩合成可能略有差異。
- 重製輸出：`node m3-creature/export-intro.mjs /完整路徑/新檔名.mp4`，需要macOS和Xcode Command Line Tools，使用Objective-C/CoreImage/AVFoundation。Codex沙盒不能存取本機編解碼器，需允許後執行。

## Dust prompt（edit）

Use case: precise-object-edit, photorealistic cinematic disaster scene. EDIT this exact ordinary Taiwanese street movie frame into the same shot about one second before a distant impact shockwave reaches the pedestrian camera. Preserve the precise camera position, pavement, scooters, building silhouettes, vanishing point and daylight visual continuity. In the distant central intersection a huge dense rolling wall of gray-beige pulverized concrete dust surges toward the camera, engulfing the far buildings first. Wind whips loose paper and dust along the road. A few pedestrians at the original positions are now recoiling or turning to flee, natural human anatomy, no close-up faces. Foreground storefronts and parked scooters remain recognizable and mostly intact; dust begins passing their edges. Show frightening scale and impending impact using atmospheric depth, physically detailed airborne debris and lighting, rather than an oversized fireball. Sky remains daylight, muted warm reflected light from a distant unseen impact, no visible asteroid in this frame. High-end live-action cinema realism, realistic filmed textures, restrained grain, no painterly brushwork, no videogame rendering, no cartoon, no gore. 16:9, single original cinematic frame, NO captions, legible text, branding, borders or watermark. Do not imitate any specific existing movie shot; this shot must remain our supplied original street.

