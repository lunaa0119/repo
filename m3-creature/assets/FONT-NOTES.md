# 源雲明體網頁子集

`stone-mu-notes.woff2` 由本目錄既有 `GenWanMin2TW-R.otf` 製作，保留網站現有字元、輪廓、排版與 hinting，字型外觀仍為使用者指定的源雲明體。以獨立內部名稱 Stone Mu Field Notes 區分修改的子集，沿用 [SIL Open Font License](SIL_Open_Font_License_1.1.txt)，保留原版與授權。

重建：安裝建置工具 `fonttools` 與 `brotli` 後，執行 `python m3-creature/prepare-webfont.py`。工具不在瀏覽器執行。原始檔 22,772,928 bytes，本輪子集 292,736 bytes；程式確認來源中所有網站字元皆留在輸出 cmap。未包含的未來新字會使用系統 serif，新增文案後應重新執行。

工具來源：https://fonttools.readthedocs.io/en/latest/subset/index.html
