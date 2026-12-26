# CloudDeploy Planner

[English](#english) · [繁體中文](#繁體中文)

## English

**CloudDeploy Planner** is a zero-dependency, static web app that helps people plan a website deployment and estimate its cloud cost across **AWS, Google Cloud and Microsoft Azure**. A seven-step requirements wizard turns plain-language needs (site type, traffic, login, database, region, budget) into a feature-equivalent architecture for each provider, then breaks down every billable meter with its usage, rate source and any missing prices.

> **Status: P0 educational demo.** All SKUs and prices are synthetic sample data for demonstrating the engine. Official price verification against each provider's calculator is tracked in [docs/coverage.md](docs/coverage.md).

### Highlights

- **Requirements → architecture → cost → comparison → saved plan**, end to end in the browser, with no backend and no third-party runtime libraries.
- **Rule engine** that selects services from requirements and records *why* each service was chosen, its dependencies and alternatives (static hosting, VM, managed app, containers, managed SQL).
- **Pricing engine** supporting linear, tiered, fixed and bundled pricing, free tiers, minimum charges, billing periods, tax and USD/TWD conversion. Missing prices are flagged and shown as partial subtotals instead of a misleading total.
- **Fair comparison**: only like-for-like plans with complete, non-demo pricing are eligible for ranking.
- **Data integrity**: versioned JSON catalogs, cross-file reference checks and SHA-256 verification on load; price shards are lazy-loaded per provider and region.
- **Privacy by default**: data stays in the browser; plans are saved to LocalStorage only on explicit action, and can be exported/imported as JSON, CSV or a printable report.
- **Bilingual UI (Traditional Chinese / English)**: switch from the toolbar or Settings; the choice is remembered, and `?lang=en` opens the English UI directly. The English layer is a dictionary overlay, so the hash-verified data catalogs stay unchanged.
- **Accessible, responsive UI**: keyboard-navigable architecture diagram (exportable as SVG), verified at 360 / 768 / 1440 px.
- **Tested**: 42/42 unit, integration, golden pricing and translation-coverage tests pass in Node.js; p95 of ~0.6 ms for 100 pricing items.

### Tech stack

HTML · CSS · vanilla JavaScript (ES Modules) · JSON · SVG · hash routing · GitHub Pages–ready static hosting.

### Run locally

```bash
python -m http.server 8000 --bind 127.0.0.1
# open http://localhost:8000/        (app)
# open http://localhost:8000/tests/  (browser test runner)
node tests/runner.js                 # optional, Node.js 24+
```

### Roadmap

- **P1**: budget-driven reverse planning, traffic & capacity sizing, high availability, security checklist, deployment guides.
- **P2**: TCO, plan designer, more hosting services, advanced reports.
- **P3**: AI/GPU workloads, Kubernetes, committed-use pricing, IaC export.

See the [development log](docs/development-log.md) and [acceptance matrix](tests/acceptance.md) for details (Traditional Chinese).

---

## 繁體中文

CloudDeploy Planner 是繁體中文的架站規劃與成本試算工具。以七步需求精靈建立 AWS、Google Cloud 或 Microsoft Azure 的功能對照架構，查看每個費項的用量、費率來源與缺項，再將結果保存於本機或下載。

**目前版本使用教育示範資料。** 三雲樣本 SKU 與費率是假設值。可用區、個別服務及帳號資格待確認。缺少已選費項時只呈現已知小計及缺項，相應期間無完整總額。

## 執行

專案使用 HTML、CSS、原生 JavaScript ES Modules、JSON 和 SVG。瀏覽器直接讀取靜態檔。

```powershell
python -m http.server 8000 --bind 127.0.0.1
```

開啟 <http://localhost:8000/>。使用 HTTP 本機站點或 HTTPS，讓 ES Modules、fetch 與 Web Crypto 的 SHA-256 校驗可用。

## 試用流程

1. 在首頁套用「個人作品集」，檢視靜態架構和用量不足時的部分估算。若要查看完整的合成費率示範，在需求精靈選「公司展示／餐廳菜單」。
2. 在架構頁檢視服務用途、選用原因、依賴和替代，並可下載 SVG。VM、受管應用與容器的樣本明細會保留待確認及未計項目。
3. 在試算頁檢視費用週期、變更用量、手動覆寫 USD 費率或加入自訂費目。比較頁可切換週期，符合條件的同等方案才具備排名資格。
4. 在「我的方案」手動保存、複製或下載 JSON，或匯入同版本快照重算。報告能用瀏覽器列印或另存 PDF，試算頁另有 CSV。

## 介面語言

介面支援繁體中文與英文。可從工具列或設定頁切換，選擇會保存在瀏覽器；網址加上 `?lang=en` 可直接開啟英文介面。首次造訪時，非中文瀏覽器預設使用英文。

英文採字典覆寫：繁中為原文，[js/locales/en.js](js/locales/en.js) 提供逐句與樣式翻譯，由 [js/i18n.js](js/i18n.js) 套用於畫面、CSV 與 SVG 匯出。資料目錄與 SHA-256 不變。新增或修改介面文字或目錄內容時，請同步加入英文，`I03`、`I04` 測試會檢查遺漏的翻譯。

## 資料與隱私

- 資料日期、引擎版本與目錄版本記於 `data/manifest.json`。應用程式首先載入小型共用目錄，生成方案時才載入選定供應商及區域的費率檔。
- 匯率預設為示範值 32 TWD/USD，可在設定輸入手動匯率與日期。實際帳單、稅、容量、資料駐留及供應商資格須獨立核對。
- 預設只請求網站靜態檔案。使用者明確保存才寫入本網站的 LocalStorage，清除操作限專案命名空間。方案欄位適合規劃用量和假設，請避免填入個資、金鑰與私人主機資料。
- GitHub Pages 供應商仍可能保留網站存取紀錄。服務百科的官方文件連結由使用者主動開啟。

## 編輯資料

參考 [資料契約](schemas/README.md) 和 [官方核對矩陣](docs/coverage.md)。新增教育目錄項目時，依序加入供應商、區域、功能及服務對照，使用穩定 ID，並在費率分片加上地區參考、示範 SKU、原單位和來源。同步更新資料版本、清單與檔案 SHA-256。更新後執行驗證，檢查跨檔參照、同地區 SKU、費率單位及期間。現有 loader 只接受教育示範目錄。

## 測試與 Pages

- 瀏覽器測試入口為 <http://localhost:8000/tests/index.html>。
- 如已安裝支援 ES Modules 的 Node.js 24，可執行 `node tests/runner.js`。Node 只供開發驗證。
- GitHub Pages 可由主分支根目錄供檔。專案使用相對路徑、`#/…` 路由和 `.nojekyll`。發布後應在 repository 子路徑測試直接開啟與重新整理深層路由。
- 可重現證據、未完成的驗收項目及後續功能見 [驗收矩陣](tests/acceptance.md)。問題紀錄請附路由、瀏覽器、引擎及目錄版本，以及能重現的非敏感需求。

本次實作、驗收結果與待辦項目見 [開發紀錄](docs/development-log.md)。參考入口見原始規格第 24 節及各服務頁。素材與依賴見 [來源清單](docs/assets-and-dependencies.md)。
