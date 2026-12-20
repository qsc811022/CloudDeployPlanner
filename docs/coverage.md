# P0 資料覆蓋與正式核價

目錄 `demo-20261220` 使用合成費率。三雲套用相同的示範費率供操作驗證。地區、功能映射及合成 SKU 均待逐項核對。

| 基準工作負載 | AWS 台北 ap-east-2 | Google Cloud 彰化 asia-east1 | Azure 台灣北部 taiwannorth | 仍需完成 |
| --- | --- | --- | --- | --- |
| 靜態託管 | 教育示範｜未核價 | 教育示範｜未核價 | 教育示範｜未核價 | 核對託管／儲存、HTTPS、靜態請求、流量、原站費、選用 DNS 及網域 |
| Linux VM＋受管 SQL | 部分估算｜未核價 | 部分估算｜未核價 | 部分估算｜未核價 | 核對兩種非突發 x86 VM、磁碟 IOPS／吞吐、IP、外網、同版 SQL、私網、備份、日誌與監控 |
| 受管容器＋受管 SQL | 部分估算｜未核價 | 部分估算｜未核價 | 部分估算｜未核價 | 核對 CPU／RAM、請求模式、最少副本、映像、入口、SQL、私網、備份與監控 |

每一欄須按第 15.2 節和各官方計算器比較相同配置、計價模式和用量，保存原始 SKU、來源、地區、有效期間、條款及逐項差異。可比測項的容許差異是 USD 0.50 與 1% 的較大值。教育託管的商用、配額與超量資格亦待核對。其他已列地區的 SKU 費率和供應狀態為未知。

[AWS Calculator](https://calculator.aws/) · [Google Cloud Pricing Calculator](https://cloud.google.com/products/calculator) · [Azure Pricing Calculator](https://azure.microsoft.com/pricing/calculator/)
