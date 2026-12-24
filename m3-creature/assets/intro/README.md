# 開場畫面小樣 v1

最新為 [v3：撞擊與塵浪](prompts-v3.md)，含14秒無字無聲 MP4：stone-mu-opening-v3.mp4。以下 v1／v2 為歷史畫面小樣。

目前預覽已改用 [寫實 v2 與完整提示詞](prompts-v2.md)：street-v2.png 加 meteor-layer-v2.png 透明圖層，七秒加速逼近；以下保留原 v1 的生成紀錄。

2026-12-24，內建 image_gen 工具生成，採 imagegen 技能；沒有使用 CLI/API fallback。兩張原始 PNG 已複製到專案，未重新裁切或改寫。生成檔原尺寸 1672×941，網頁以 16:9 畫框呈現。

- street-v1.png：日常街角，行人第一視角。
- meteor-v1.png：以 street-v1.png 為編輯目標，保留街道構圖，加入隕石與反光。
- 兩張圖已於工具結果目視檢查：街角、建物、行人位置大致一致；第二張改變天空與頭部姿勢。這是交叉淡入的畫面小樣，沒有逐人骨架動畫或真正 3D 城市。
- 12 秒無聲小樣在 intro-preview.html。包含行走微晃、抬頭式取景、日常到異常的淡入；可暫停、重播、拖曳進度，減少動態效果時關閉運鏡位移。未製作撞擊、風化或五千萬年後段落。

## Prompt 1（generate）

Use case: illustration-story. Asset type: 16:9 cinematic 2.5D illustrated opening background for a browser experience about Stone Mu, millions of years BEFORE its post-human habitat. Primary request: a beautifully finished cinematic painterly storyboard frame from the FIRST PERSON viewpoint of an ordinary pedestrian walking along a present-day Taiwanese city sidewalk, eye height about 1.6 m. Street-level composition looks down a modest urban street toward a central distant intersection, with weathered low and medium-rise concrete storefronts, balconies, overhead cables, a few parked scooters and understated traffic. Several small ordinary pedestrians seen from behind or side, no large foreground face, no visible protagonist body. Entire upper half is an open, pale hazy blue-gray sky framed by buildings. Peaceful unremarkable afternoon light, muted warm stone and cool shadow colors, detailed textured hand-painted illustration with natural perspective and atmospheric depth, refined and cinematic, no cartoon outlines, no pixel-art, no game HUD. Foreground pavement visible at the bottom. This is the calm opening BEFORE any disaster: no meteor, no damage, no purple fog. Exact widescreen 16:9 composition suitable for subtle forward camera motion. All signs abstract and unreadable: NO readable text, captions, logos, watermarks or borders. Single image, not a collage.

## Prompt 2（edit）

Use case: lighting-weather and precise-object-edit. Asset type: second 16:9 frame of the SAME illustrated pedestrian-view opening. EDIT the provided street frame: preserve the exact camera position, canvas dimensions, central vanishing point, all building silhouettes, storefronts, trees, pavement, vehicles and pedestrian locations, and the refined cinematic painted texture. Add ONE immense descending meteor in the open upper-central-right sky, slanting down toward the distant central horizon; irregular dark rocky core surrounded by brilliant pale-gold light and a long burning smoky trail stretching up-right. The meteor is alarming and visually dominant but still high in the sky; no impact yet, no destroyed buildings. Warm reflected glow falls subtly on road surfaces and building edges, daylight cool shadows remain. Nearby pedestrians have paused, a couple of heads tilted upward; keep their bodies and locations consistent so the two images can crossfade without a camera jump. Mood: sudden awe and dread in an otherwise ordinary day. No explosion, no gore, no text, no captions, logos, watermark or borders. Preserve the 16:9 first-person street-level composition; single image, not a collage.
