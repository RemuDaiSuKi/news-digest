---
name: 新聞日報
description: 一個人的繁中晨間剪報簿
colors:
  kraft-ground: "#E4DDD0"
  panel-paper: "#FAF7F0"
  clipping-paper: "#FFFFFF"
  press-ink: "#1F201E"
  faded-ink: "#5C564C"
  pencil-rule: "#CFC5B2"
  control-border: "#B8AD99"
  masking-tape: "#E5B84B"
  tape-ink: "#1F201E"
  tape-edge: "#9A6B16"
  tape-underline: "#C69A42"
  label-ink: "#F7F3EA"
  correction-red: "#B3261E"
  night-ground: "#181512"
  night-panel: "#231F1A"
  night-paper: "#2F2922"
  night-ink: "#F0EAE0"
  night-faded: "#B2A898"
  night-rule: "#3F382E"
  night-control-border: "#5A5043"
  header-ink-bar: "#242320"
  night-header-bar: "#100E0C"
typography:
  display:
    fontFamily: "Noto Serif TC, Source Han Serif TC, Songti TC, PMingLiU, serif"
    fontSize: "1.9rem"
    fontWeight: 900
    lineHeight: 1.25
    letterSpacing: "0.04em"
  masthead:
    fontFamily: "Noto Serif TC, Source Han Serif TC, Songti TC, PMingLiU, serif"
    fontSize: "1.35rem"
    fontWeight: 900
    letterSpacing: "0.08em"
  body:
    fontFamily: "system-ui, -apple-system, Noto Sans TC, PingFang TC, Microsoft JhengHei, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.75
  headline:
    fontFamily: "system-ui, -apple-system, Noto Sans TC, PingFang TC, Microsoft JhengHei, sans-serif"
    fontSize: "17px"
    fontWeight: 700
    lineHeight: 1.75
  label:
    fontFamily: "system-ui, -apple-system, Noto Sans TC, PingFang TC, Microsoft JhengHei, sans-serif"
    fontSize: "0.82rem"
    fontWeight: 400
    fontFeature: "tnum"
rounded:
  paper: "0px"
  control: "2px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "32px"
components:
  topic-label:
    backgroundColor: "{colors.clipping-paper}"
    textColor: "{colors.press-ink}"
    typography: "{typography.display}"
    padding: "6px 16px 8px"
  clipping:
    backgroundColor: "{colors.clipping-paper}"
    textColor: "{colors.press-ink}"
    rounded: "{rounded.paper}"
    padding: "12px 4px 12px 14px"
  date-tab:
    backgroundColor: "{colors.clipping-paper}"
    textColor: "{colors.faded-ink}"
    padding: "2px 16px"
    height: "36px"
  date-tab-current:
    backgroundColor: "{colors.masking-tape}"
    textColor: "{colors.press-ink}"
  button-primary:
    backgroundColor: "{colors.press-ink}"
    textColor: "{colors.clipping-paper}"
    rounded: "{rounded.control}"
    padding: "8px 14px"
  button-secondary:
    backgroundColor: "{colors.clipping-paper}"
    textColor: "{colors.press-ink}"
    rounded: "{rounded.control}"
    padding: "8px 14px"
  bookmark:
    textColor: "{colors.faded-ink}"
    size: "44px"
  bookmark-saved:
    textColor: "{colors.tape-edge}"
  icon-link:
    textColor: "{colors.press-ink}"
    rounded: "{rounded.pill}"
    size: "44px"
  header:
    backgroundColor: "{colors.header-ink-bar}"
    textColor: "{colors.label-ink}"
    height: "56px"
---

# Design System: 新聞日報

## Overview

**Creative North Star: "早晨的剪報簿"**

每天早上翻開一本自己的剪報簿：牛皮紙頁上，領域名稱是一條從報紙剪下來、貼歪一點的大標題，當天的總結直接寫在頁面上，每個領域是一張大頁紙，新聞在紙上用虛線分開一列列排下來，想留下的那則就多貼一條黃色紙膠帶。整個介面只有紙、墨和膠帶三種材料，靠它們分出層次，不靠漸層、玻璃或彩色色塊。

這是一個閱讀頁面。剪報簿的世界只出現在外框：頁首、領域標題紙條、紙片的邊緣和陰影、膠帶。閱讀欄保持安靜：正常的內文字級、足夠的對比、一欄到底，不旋轉紙片、不在文字後面放任何花樣。拒絕的樣子：一般新聞 App 的白底圓角卡片、彩色分類標籤、拍立得或手帳式的可愛裝飾。

**Key Characteristics:**
- 牛皮紙底、大頁紙、剪下來的報紙標題、黃色紙膠帶。
- 一種標題、一種區塊、兩種按鈕：越少樣式越安靜。
- 收藏用膠帶表示，不用顏色。
- 頁首固定在最上方，只有圖示。
- 深色模式是夜裡的剪報簿：深褐底、暗紙片、淺墨色字。

## Colors

整套顏色是紙、墨、膠帶：低彩度的米褐色系，唯一帶點顏色的是黃色紙膠帶。

### Primary
- **Masking Tape**（#E5B84B，淺色 78% / 深色 #D4A13E 85%）：收藏的膠帶、選取文字、注意事項的底色；上面的文字一律用深墨色（Tape Ink）維持高對比。
- **Tape Edge**（#9A6B16，深色 #E0B14A）：已收藏的書籤圖示、焦點框（淺深皆通過 WCAG AA 3:1）。

### Neutral
- **Kraft Ground**（#E4DDD0）：頁面底色，略微收斂黃濁感，讓紙張層次更乾淨。
- **Panel Paper**（#FAF7F0）：每個領域的大頁紙，與底色拉開清楚的亮度階梯。
- **Clipping Paper**（#FFFFFF）：標題紙條、輸入框、往前翻的日期膠帶。
- **Press Ink**（#1F201E）：內文、標題、領域標題的雙底線。
- **Faded Ink**（#5C564C）：來源、日期、說明文字、未收藏的書籤。
- **Pencil Rule**（#CFC5B2）：分隔虛線。
- **Control Border**（#B8AD99，深色 #5A5043）：細框按鈕與輸入框邊線，比分隔虛線更清楚。
- **Tape Underline**（#C69A42）：新聞標題連結的底線。
- **Correction Red**（#B3261E）：只用在錯誤訊息和刪除按鈕。
- **Header Ink Bar**（#242320，深色模式 #100E0C）：固定頁首的底色，跟下面捲動的牛皮紙分開。

### Named Rules
**The Tape Rule.** 黃色只能是膠帶：收藏、選取、注意事項。不拿它當按鈕或標題的顏色。

**The Two Themes Rule.** 每個顏色都用 `light-dark()` 成對定義，深色版本是夜裡的同一本剪報簿（#181512 底、#231F1A 大頁紙、#2F2922 標題紙條、#F0EAE0 墨）。不能只寫淺色值。

## Typography

**Display Font:** 明體（Noto Serif TC → Source Han Serif TC → Songti TC → 新細明體），只用在刊頭和領域標題，900 字重，像報紙標題的粗明體。
**Body Font:** 裝置內建的黑體（system-ui → Noto Sans TC → PingFang TC → 微軟正黑體），所有閱讀內容都用它。

### Hierarchy
- **Masthead**（900，1.35rem，字距 0.08em）：頁首的「新聞日報」「設定」「收藏」。
- **Display**（900，1.9rem，行高 1.25）：領域標題紙條。
- **Headline**（700，17px）：新聞標題連結，加 2px 膠帶色底線、偏移 5px。
- **Body**（400，17px，行高 1.75，總結最寬 65ch）：總結和一句話說明（一句話說明為 0.95rem）。
- **Label**（400，0.82rem，等寬數字）：來源和日期。

## Layout

單欄，最寬 42rem 置中，左右各 16px。頁首 56px 高、固定在最上方，捲動定位會預留頁首高度。頂部順序：今天的日期膠帶與星期、往前翻的一排小膠帶（橫向滑）、今日目錄（一行文字索引，用虛線上下框住）。大頁紙之間隔 34px，新聞列上下各 14px。所有可點的東西至少 44px 高。

## Elevation & Depth

只有兩層深度：大頁紙貼在牛皮紙上，標題紙條貼在大頁紙上。新聞列不再有自己的紙和陰影（不做卡片裡的卡片）。

**Shadow Vocabulary**
- **Panel**（`0 1px 2px rgb(60 40 10 / 0.14), 0 6px 18px rgb(60 40 10 / 0.14)`）：大頁紙（領域、延伸推薦、收藏清單、設定面板）。
- **Clipping**（`0 1px 2px rgb(60 40 10 / 0.14), 0 3px 8px rgb(60 40 10 / 0.14)`）：標題紙條。
- **Tab**（`0 1px 2px rgb(60 40 10 / 0.14)`）：日期籤。

### Named Rules
**The Paper Rule.** 深度只來自「紙貼在紙上」。不用玻璃、模糊、彩色光暈或硬邊位移陰影。

## Shapes

紙都是剪刀剪的直角（0px）。按鈕和輸入框幾乎是直角（2px）。只有頁首圖示的按下範圍是圓的。會旋轉的只有標題紙條（-1°）和今天的日期膠帶（-2°），其他都不旋轉。

## Components

### 領域面板
每個領域是一張貼在牛皮紙上的大頁紙（#FAF7F0，深色 #231F1A），四周較深的陰影（`0 1px 2px` 加 `0 6px 18px`），領域標題紙條從上緣凸出 14px。標題、總結、精讀、快訊、底部收起鈕都在同一張紙上；收起後只剩一條窄紙條。

### 領域標題（Signature）
像從報紙剪下來的標題：白色紙條上的 900 明體（1.9rem），下緣 3px 雙底線，紙片陰影，向左歪 1°。點整列可以收合；右邊的箭頭在展開時朝上。收合後標題淡到 70%。

### 新聞列
大頁紙上的一列，上緣一條虛線。左邊是標題（700，1px 膠帶色底線）、一句話說明、來源日期，右邊是書籤鈕。快訊列內距較小，標題用 500 字重。

### 收藏膠帶與書籤鈕（Signature）
書籤鈕 44×44px：沒收藏是空心、Faded Ink；收藏後實心、Tape Edge，那一列上緣中間多貼一條 72×18px、歪 -2° 的黃色紙膠帶。

### 底部收起鈕
每個領域最後一顆，靠右，細邊框加向上箭頭和「收起」兩字；收起後頁面捲回這個領域的標題。

### 頁首
墨色長條、紙色字，底色滿版、內容跟閱讀欄對齊，下緣一層柔和陰影，固定在最上方。日報頁的「新聞日報」刊頭可點擊，平滑捲回畫面最頂端；設定頁、收藏頁左邊是返回圖示和刊頭，右邊是收藏、設定圖示，都是 44px 按下範圍，各自有讀屏用的文字標籤。

### 日期膠帶（Signature）
正在看的那天是一大段黃色紙膠帶（900 明體 2rem，兩端鋸齒撕口，歪 -2°），右邊用 Faded Ink 寫「星期五・05:37 更新」。其他天收成一排半透明白色小膠帶，不換行、可以橫向滑、不旋轉。

### 今日目錄
一行文字索引列出當天所有領域，字和字之間隔 20px，上下各一條虛線。點了跳到那個大頁紙，收起來的會自動展開。

### 按鈕和輸入框
按鈕只有兩種：大部分是細框（鉛筆線邊框、透明底、墨色字，滑過時邊框變墨色），送出表單（儲存、新增）才是墨色實心。快訊的展開列、底部收起、延伸推薦的「＋ 加入」、重／輕開關都是細框。刪除用 Correction Red 邊框。輸入框用白紙底、鉛筆線邊框。焦點一律是 2px Tape Edge 外框。

## Do's and Don'ts

### Do:
- **Do** 把新的內容區塊做成大頁紙（#FAF7F0，Panel 陰影），標題用報紙紙條，區塊裡的項目用虛線分開。
- **Do** 用膠帶表示「被留下來的」東西，例如收藏。
- **Do** 圖示用同一種 1.8 線寬的 SVG 遮罩，顏色跟著文字。
- **Do** 每個新顏色都同時給淺色和深色值。

### Don't:
- **Don't** 旋轉或裝飾閱讀中的文字和紙片，世界感只放在領域標題、頁首和膠帶。
- **Don't** 加圓角卡片、卡片裡的卡片、彩色分類標籤、漸層文字或玻璃效果。
- **Don't** 新增第三種標題、區塊或按鈕樣式。
- **Don't** 用 emoji 或 Unicode 符號當圖示。
- **Don't** 從外部載入字型（會變成外部服務，要先問使用者）。
