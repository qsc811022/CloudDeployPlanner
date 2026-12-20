# 版本 2.0 資料契約

由 JavaScript 模組執行白名單驗證，瀏覽器與 Node 測試共用相同契約。JSON 檔使用 UTF-8。數字須有限，已知的零填 0，未知填 null。原始費率用十進位字串保存。

| 資料 | 驗證入口 | 主要約束 |
| --- | --- | --- |
| manifest | `validateManifest` | schema、引擎相容版本、檔名白名單、分片地區與 SHA-256 |
| 共用目錄 | `validateCatalog` | 供應商、區域、功能、服務、範本、規則和示範需求的 ID、欄位、參照與相依性 |
| 教育價格分片 | `validatePriceSlice`、`validatePrice` | 供應商／地區／服務／SKU／meter／單位、費率狀態與生效期間 |
| 需求與計價選項 | `validateRequirements`、`validateOptions` | 專案及功能 enum、範圍與單位、匯率、日期、用量、稅率 |
| 規則 | `validateCondition`、`evaluateRules` | 欄位及運算子白名單、優先級、禁止與必要效果衝突 |
| 方案快照 | `readPlanJSON`、`restorePlan` | 5 MiB、20 案、100 節點、300 邊、500 費項、禁止循環與危險 JSON 鍵，重新計價 |

正式費率的來源契約可由合成測例驗證。目前載入的目錄及可匯入快照只支援示範與缺價資料。自訂費率在快照另外記錄，重算時保留使用者來源。
