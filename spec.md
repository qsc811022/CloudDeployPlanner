CloudDeploy Planner — Cloud Architecture & FinOps 雲端架站規劃平台
文件資訊	內容
版本	2.0.0
日期	2026-12-20（Asia/Taipei）
狀態	開發規格／方案 C 完整範圍
技術	HTML5、CSS3、Vanilla JavaScript (ES Modules)、JSON、SVG
部署	GitHub Pages（免費教育／個人作品集工具）
介面	繁體中文優先，支援英文、USD/TWD
資料與隱私	瀏覽器計算、免登入；僅本機儲存使用者選擇保存的非敏感方案
前版	spec(8).md v1.0；本文件完整取代 v1.0，保留既有規劃並擴充
重要提醒	服務選型與估價為規劃輔助，不保證實際帳單、容量、SLA、資格或可部署性
開發者必讀：此文件是完整產品藍圖，不等於所有功能必須同一版上線。P0、P1、P2、P3 為有依賴關係的交付階段。不得把未完成、示範或有缺價的功能冒充正式資料。所有數字範例是測試用假設，並非正式報價。

1. 產品願景、對象與非目標
1.1 核心問題
想架站的使用者通常不知道：
- 只寫 HTML/CSS/JS 時是否需要主機、資料庫、API、網域或 CDN。
- Node.js、Python、PHP、ASP.NET、Java、Docker、AI 應用應該使用何種託管模式。
- AWS、Google Cloud、Azure 的產品名稱不同，功能類似也不代表計價與 SLA 相同。
- 預算固定時哪些功能不能省、哪些服務可替代，是否有免費／低成本路徑。
- 公網流量、NAT、IP、監控、備份、授權、維運人力等費用如何增加。
- 設計完架構後如何部署、加固、維運及移轉。
產品將需求 → 工作負載 → 可行架構 → 成本明細 → 比較 → 部署與維運文件連成單一路徑；使用者可回到各階段修改需求並重新計算。不是只提供價目表。
1.2 使用者
Persona	目的	預設入口
初學者／學生	架作品集、部落格、學習網站	需求精靈，低成本優先
個人開發者／接案者	選擇技術與月預算	技術堆疊推薦、預算反推
中小企業 IT	比較架設會員、電商、ERP/API 的成本與風險	成本比較、資安檢查、報告
Infra／DevOps／SRE	評估 VM、容器、資料庫、可用性與維運	自訂架構、TCO、IaC
AI 開發者	AI API 與自架 GPU 的成本權衡	AI 工作負載、容量與 TCO
1.3 目標與成功條件
- 用 3–5 分鐘完成一個基本方案；每項服務展示「用途／為何選／計價基礎／能否替代」。
- 同一組工作負載可比較三大公有雲；低成本供應商與免費方案可獨立比較。
- 所有費用可追溯到地區、SKU、單位、資料日期、來源或使用者手動輸入。
- 完整結果可重現：匯出的方案包含需求、架構、價格快照、計算規則版本與假設。
- 不登入、不要求金鑰，基本使用不需要任何第三方 API。
- 使用者能看見成本區間、缺失項、不可比較的原因，不能以假精準數字取代資訊不足。
1.4 非目標與邊界
不提供實際下單、雲端帳號登入、資源建立／刪除、遠端 SSH、帳單同步、支付、會員、多人協作、即時機房庫存、真實漏洞掃描、即時 SLA 保證或自動執行 Terraform。產生的內容僅為待審核範本。無 AI 模型依賴；「智慧」是可解釋的規則引擎。網站屬免費教育／展示專案，不能將 GitHub Pages 當作商業 SaaS、交易或敏感資料收集平台。若未來商業化，另評估託管與服務條款。
2. 系統架構與技術決策
- 靜態前端 SPA：index.html 負責語意結構；CSS design tokens、Grid、Flexbox；JavaScript 原生 ES modules；相對路徑與 hash 路由（例如 #/planner/step/2），避免 GitHub Pages 專案子路徑 404。
- 資料層：版本化 JSON 靜態目錄；catalog loader 依供應商、地區、服務分批載入。核心計價及規則不得依賴 DOM、網路、LocalStorage，為可測試純函式。
- 互動圖：原生 SVG 與 CSS；架構圖非地理地圖。圖表提供表格備案；不需 UI framework、CDN script、Node runtime 或 build step。
- 儲存：使用者主動保存才寫入 LocalStorage；app settings、saved plans 分開，儲存空間不足／禁用時可正常使用並提示匯出。
- 計算：前端使用固定 catalog snapshot；手動修正單價獨立標記。資料載入失敗保留已輸入需求，允許重試、匯入本機資料或離線 demo；不可悄悄混用版本。
- 可選維護工作：GitHub Actions 僅供開發者抓價、驗證、PR／發布；部署仍是純靜態，不是網站後端。允許 Dev 工具測試；不增加瀏覽器端依賴。
- 預設為隨需／零合約折扣、USD 未稅；可輸入匯率，不即時抓取；以 TWD 顯示，保留 USD 精度。
- 嚴格區分本工具託管與使用者規劃的網站託管需求：GitHub Pages 不執行使用者的 API、資料庫或容器。
```mermaid
flowchart TD
  U[使用者] --> W[需求精靈／自訂架構]
  W --> V[需求正規化與限制驗證]
  V --> R[規則與候選方案引擎]
  C[版本化服務、地區、價格 Catalog] --> R
  C --> P[計價引擎]
  R --> P
  P --> B[預算、比較、FinOps、TCO]
  R --> D[架構圖與資安檢查]
  B --> X[報告、部署範本、維運清單]
  D --> X
  X --> S[本機存檔或下載]
```
3. 資訊架構與路由
ID	路由	頁面及必要行為	階段
HOME	#/	簡介、快速試算、依網站類型開始、上次方案（有保存才顯示）、資料日期	P0
WIZ	#/planner	多步需求精靈、驗證、上一頁／下一頁、完成後生成候選	P0
ARCH	#/architecture	架構圖、服務清單、服務理由、依賴與替代方案	P0；編輯 P2
COST	#/calculator	自訂計價項目、用量、單價、幣別、月年費與缺項	P0
COMP	#/compare	三大雲／其他平台比較、等效性過濾、明細差異	P0/P2
REGION	#/regions	台灣及亞洲區域、可用服務、限制、資料主權選擇、價格差異	P0/P1
BUDGET	#/budget	依預算、功能限制、地區找可行架構與降本建議	P1
GROW	#/growth	流量低／中／高情境、容量假設、成長與成本曲線	P1
TCO	#/tco	1／3／5 年成本、雲端 vs VPS vs 自建、切換假設	P2
LIB	#/services	類別、供應商、搜尋、用途、計價單位、官方文件	P0
DEPLOY	#/deployment	架站 SOP、步驟教學、版本、範本預覽／下載	P1/P2
SECURITY	#/security	架構規則檢查、例外及待辦事項，不做掃描	P1
IAC	#/iac	支援模板清單、參數、Terraform 預覽／下載與限制	P3
PLANS	#/plans	多個本機方案、新增／複製／刪除／匯入／匯出	P0
REPORT	#/report	需求、架構、成本、風險、資料來源、列印 PDF	P0/P1
SETTINGS	#/settings	語言、匯率、價格日期、版本、手動覆寫、清除本機資料	P0
導航分組：架站規劃、成本管理、技術資源、我的方案。未上線功能不得連到空頁，應可隱藏或標明尚未提供；404/hash 不合法導回首頁，保留草稿。所有路由看板共用目前方案，改需求會使舊結果標記待重算。
4. 需求精靈與輸入資料
4.1 七步流程
1. 專案用途：靜態、內容管理、電商、會員／預約、API、企業內部、影音／檔案、AI／LLM；選既有技術或不確定。
2. 功能：是否需要伺服器端邏輯、登入、資料庫、持久檔案、交易、寄信、快取、背景任務、自訂網域、即時連線。
3. 工作負載：月瀏覽、平均頁面傳輸、API 次數、尖峰 RPS、執行時間、使用者、儲存、讀寫、日誌等。初學者可選預設小型／中型／大型「示範假設」，逐項列出而非聲稱行業標準。
4. 區域：台灣優先、指定國家／區域、全球／不敏感；備份及日誌是否同區；可接受替代地域；選供應商。
5. 可靠性與安全：是否可停機、目標 RPO/RTO、HA、網路隔離、WAF、私有資料庫、備份、監控及稽核。
6. 預算與管理能力：月預算（硬／軟上限）、預算是否含稅／人力／年度費用、偏好自管或受管、維運時數、技術熟悉度。
7. 確認：列出未知項、假設、限制、幣別、資料版本與「生成方案」。可回上一步，不丟資料。
4.2 欄位與驗證
key	類型／單位	預設及規則
projectType	enum	static；切換時建議預設，覆寫前確認
stack	enum[]	html-js；詳 §5
features	boolean/unknown map	無動態功能；未知值 null
pageviews	integer/月	10000；0–1e12
pageSizeMB	number MB（10^6 B）	1；0–100000
apiRequests	integer/月	動態範本推估或 null；0–1e12
apiResponseKB	number KB（10^3 B）	null；可為 0
peakRps	number req/s	null；0–1e9
avgDurationMs / p95Ms	number ms	null；不從瀏覽量直接假定
cacheHitRatio	ratio 0–1	靜態與動態分開；null = 不知道
cpuSecondsPerReq	number seconds	null；用戶／壓測提供
measuredRpsPerInstance	number req/s	null；壓測時需記錄配置與目標利用率
vm	object	count: integer≥0, vcpu≥1, ramGiB>0, hours 0–744, os/arch 需選；730h 為平均月
diskGiB / diskIops	number	null；依方案可選
db	object	engine, sizeGiB, replicas, hours, iops, reads/writes, backupGB；無需求時不計
storage	object	avgGBMonth, ingressGB, egressGB, readOps, writeOps, retrievalGB；5 GB 為示範
networking	object	publicIPCount, natGB, crossAZGB, crossRegionGB, lbUnits, dnsQueries；未啟用不計，已啟用但未知則 null
availability	enum	single-zone / multi-zone / multi-region
rpoHours / rtoHours	number/null	非負，表示規劃目標，不是承諾
loggingGB / logRetentionDays	number	null；保留計價與日誌擷取分開
backup	object	enabled, averageStoredGB, retentionDays, restoreGB, restoreTests
ai	object	mode, model, inputTokens, outputTokens, cachedTokens, gpuType, gpuCount, gpuHours, utilization, vramGiB
compliance	object	dataResidency, allowedCountries, pii, auditReq；不要求填入實際敏感資料
budget	object	currency、amount、hardLimit、scope（月度 recurring／月均含年約／TCO）
fx	object	USD→TWD 正數，例 32 為示範；asOf；來源 manual
taxRate	decimal/null	使用者設定或 null；未知僅提供未稅費用
growth	object	trafficAnnualPct, storageAnnualPct, priceAnnualPct, fxScenarios
ops	object	setupHours, monthlyHours, payPerHour, currency, supportPlan
pricingMode	enum	on-demand 預設；reserved/spot 另案，不能混為一談
所有必填值缺失須指明欄位，禁止將空字串當 0。整數、非負有限數值、合法日期、enum、範圍與單位全面驗證；運行時間與實際月份選擇相符；負成長可允許至 -100%（TCO），匯入大小／節點／項目上限見 §19。進階欄位收合但若已啟用服務而缺用量，列入未計項。使用者可將假設標為 user/default/derived/measured，來源可查。
4.3 預設範本（全部是可編輯示範假設）
範本	核心用量	必備與選配
個人作品集	10k views/月 × 0.7 MB、2 GB 靜態檔	Static hosting、HTTPS；網域選配
餐廳菜單／公司展示	50k × 1 MB、5 GB	Static、HTTPS、CDN 視平台；聯絡連結不代表需 DB
WordPress	100k × 1.2 MB、1 VM 或 PaaS、20 GiB DB	PHP runtime、DB、persistent storage、backup
會員預約系統	100k views、300k API/月、20 GiB SQL	Web/API、Auth、DB、TLS、backup、log
中小電商	200k views、1M API、50 GiB DB、100 GB 物件	API、DB、Auth、金流外部服務、備份、監控；WAF/LB 視風險
低頻 FastAPI	100k API/月、200ms 平均、1 GB	Serverless／managed container；若持久狀態則 DB/Storage
企業 HA	工作負載自訂、2+ 應用副本與 DB HA	LB、分區、副本、私網、備份、監控、稽核
AI Chatbot	100k input tokens、25k output tokens；使用 API	Web/API、model API、保護金鑰之後端、日誌；向量庫選配
自架推論	自訂 GPU 型號、時數、模型、記憶體、吞吐	GPU runtime、模型儲存、API、監控、容量驗證
初學者對不確定之需求以「我不知道」進入保守假設與警告，不轉為已確定成本。
5. 技術堆疊與部署模式推薦
技術／需求	優先候選	替代／限制
HTML/CSS/JS	靜態託管	若只顯示資料可不設 DB/VM；商用限制須檢查
React/Vue/Angular SPA	靜態 build artifact	SSR 需 runtime，Hash routing 或 host rewrite
Next.js/Nuxt SSR	受管 app 或容器	Static export 才能靜態部署；API routes 不直接在 Pages 執行
PHP/WordPress	受管 CMS／PaaS／VM + SQL	上傳需持久儲存，勿將 DB 公開
Node.js/Express	受管容器／app／VM／functions	長連線和背景任務需檢查 timeout
Python/FastAPI/Django	容器／VM／app	本地文件不一定持久
ASP.NET Core	App Service／容器／VM	Windows 授權、SQL 授權另評估
Java/Spring Boot	容器／VM／app	記憶體、啟動時間、JVM profile
Docker	受管容器、VM + Docker Compose	不自動推薦 Kubernetes
Kubernetes	EKS/GKE/AKS 或自建	control plane、node、LB、volume、維運皆須計
MySQL/PostgreSQL/SQL Server	受管 SQL 或自管 DB	版本、擴充套件、授權、備援與磁碟相容性
JS + BaaS	靜態 + Firebase/Supabase 等	認證、DB quota、權限、出站費；不在前端置入秘密
WebSocket／直播	支援長連線的 app/container/VM、媒體服務	檢查連線數、時長、頻寬、計費
RAG／LLM API	API backend + 模型 API／向量儲存	tokens、embedding、稽核；不可把模型金鑰放前端
自架 AI inference	GPU VM／GPU 容器	VRAM、模型授權、吞吐、顯存與 CUDA driver 相容性待驗證
模式定義：static、vm-single、vm-ha、paas、container-managed、functions、kubernetes、baas-hybrid、gpu-selfhost、ai-api、onprem。每種模板有可選供應商、相容堆疊、資源依賴、可用性、資格限制及必備計價元件。
6. 供應商與服務百科
6.1 範圍與發布策略
群組	候選供應商／服務	發布
三大公有雲	AWS、GCP、Microsoft Azure	P0 核心
免費／靜態託管	GitHub Pages、Cloudflare Pages、Vercel、Netlify	P0 教育替代；P2 各方案計價
VPS	DigitalOcean、Vultr、Akamai Cloud/Linode、Hetzner、AWS Lightsail	P2
PaaS	Render、Railway、Fly.io	P2
BaaS／資料庫	Supabase、Firebase、Neon	P2
自建	家用／辦公室、機房 Colocation、既有設備、租賃	P2
進階 AI/K8s	三雲模型 API、GPU、K8s 服務	P3
依公開價格及商用條款可驗證程度逐供應商上線；不承諾所有方案皆可在台灣託管、免費或可商用。「百科可閱讀」與「可估價」為不同 capability。任何尚未完成的計價行必須標示 missing，不以不完整候選排名。
6.2 三雲功能映射（功能對照，非精確 SKU 對等）
capability	AWS	GCP	Azure
Static	S3 + CloudFront／Amplify Hosting	Cloud Storage + HTTPS LB／Firebase Hosting	Static Web Apps／Blob 靜態網站
VM	EC2 / Lightsail	Compute Engine	Virtual Machines
Disk	EBS	Persistent Disk / Hyperdisk	Managed Disks
App/PaaS	Elastic Beanstalk／App Runner	App Engine	App Service
Managed containers	ECS on Fargate	Cloud Run	Container Apps
Kubernetes	EKS	GKE	AKS
Functions	Lambda	Cloud Run functions	Azure Functions
Registry	ECR	Artifact Registry	Container Registry
SQL	RDS / Aurora	Cloud SQL	Azure SQL Database / Azure Database for PostgreSQL/MySQL
NoSQL	DynamoDB	Firestore	Cosmos DB
Cache	ElastiCache	Memorystore	Azure Managed Redis
Object	S3	Cloud Storage	Blob Storage
File	EFS／FSx	Filestore	Azure Files
CDN/edge	CloudFront	Cloud CDN	Front Door
DNS	Route 53	Cloud DNS	Azure DNS
LB L7/L4	ALB/NLB	Cloud Load Balancing	Application Gateway/Load Balancer
API gateway	API Gateway	API Gateway	API Management
Network/VPC	VPC	VPC	Virtual Network
NAT/IP	NAT Gateway / public IP	Cloud NAT / external IP	NAT Gateway / Public IP
WAF/DDoS	AWS WAF / Shield	Cloud Armor	Azure WAF / DDoS Protection
Auth	Cognito	Identity Platform/Firebase Authentication	Microsoft Entra External ID
IAM	IAM	IAM	Azure RBAC／Microsoft Entra ID
KMS/secrets	KMS / Secrets Manager	Cloud KMS / Secret Manager	Key Vault
TLS	ACM	Certificate Manager	App Service／Key Vault 憑證等
Queue/events	SQS / EventBridge	Pub/Sub / Cloud Tasks	Service Bus / Event Grid
Monitor/logs	CloudWatch	Cloud Monitoring / Cloud Logging	Azure Monitor / Log Analytics
Backup/DR	AWS Backup／service snapshots	Backup and DR／service backups	Azure Backup／service backups
AI model/inference	Bedrock / SageMaker AI	Vertex AI	Azure AI／Azure Machine Learning
GPU	EC2 GPU	Compute Engine GPU	GPU VMs
服務百科欄位：serviceId、名稱、功能群、描述、用途、何時必需、何時不需、依賴、支援區域／版本、計價 meters、免費資格、替代服務、常見隱藏費用、官方 docs/pricing、驗證日、生命週期。實際產品更名或退役須更新資料；未查證不得宣稱 GA。
7. 區域、可用性與台灣優先比較
- 篩選國家／城市、Region ID、支援 zone、服務及 SKU、資料駐留、帳號可用性、GA/preview/restricted/unknown、驗證日。先判斷可用與合規，才計價；僅標注地理接近，不用距離直接推斷延遲。
- 台灣候選：AWS Taipei（ap-east-2，官方已公告區域）、GCP 台灣彰化（asia-east1）、Azure Taiwan North（taiwannorth；依官方區域及個別服務／帳號的可用狀態查核）。Azure Taiwan Northwest 等限制區域不當成普遍可用。即使區域存在，也不表示所有 VM、GPU、DB SKUs 都可用。
- 次要候選：日本東京／大阪、新加坡、香港、韓國首爾與美國；逐供應商維護實際 region code、支援服務及 pricing source，無資料先標 unknown。全球 CDN 是 global，不等同資料儲存地域。
- 若「資料不可出境」，備份、日誌、模型服務、CDN origin、跨區複寫也查核，不自動切換海外；沒有可行方案即列明原因與需確認項。
- Region 頁顯示相同規格的費用、來源及是否同等；延遲欄預設 unavailable，允許使用者填自己的量測 RTT，註明時間與來源。禁止憑空製造 latency/庫存/SLA。
- HA：multi-zone 至少不同 zone 的應用副本或供應商等效受管功能，LB 可達性、DB 與 storage failover 狀態、備份與恢復須獨立評估。multi-region 需額外流量、複寫、DNS failover、容災演練；不可將 2 台同 zone 等同多區。
8. 可解釋架構推薦與預算反推
8.1 決策流程
1. validate + normalize，保留每個欄位的來源；unknown 以 null 表示。
2. 依用途、技術、功能選 template；每個 template 以 capability 定義，不直接硬編供應商產品。
3. 過濾強制限制：執行環境、地域、資料駐留、DB 引擎／版本、長連線、HA、存儲持久性、商用資格；不合格拒絕並記原因，未知則 pending。
4. 依地區與 mode 展開 provider service + SKU，檢查 dependency graph，避免缺鏈；區域性服務須有明確 region。
5. 加入必需、條件式必需、選配與不適用，為每項保留 rule IDs、理由、替代品與 usage derivation。
6. 按實際用量計費；結果包括未計價必需項、未知資格、使用者覆寫、過期價格與容量假設。
7. 分出可行完整、可行但未完整估價、待確認與不符合；不得把後三類排成「最便宜」。
8. 在等效性群組內，可用排序：月 recurring、月均、TCO、管理負擔（公開自管／受管定性規則）、價格完整度；並列按 providerId/templateId 穩定排序。
9. 允許使用者選低成本／易維運／高可用三種取向，不自動捏造百分制效能、安全或可靠性評分。
8.2 最低規則清單
Rule ID	條件	動作與理由
R001	靜態且無 SSR/API/登入/DB	推 static，排除 VM/DB 作預設
R002	SSR 或伺服器端邏輯	加 runtime；純 GitHub Pages 不可獨立執行
R003	有登入／會員	加認證、權限控管、使用者資料持久化選型
R004	有交易／金流	加 TLS、DB、備份，金流費列外部，自站不碰卡號；必要時 WAF
R005	有檔案上傳	加持久物件或檔案儲存；非持久 container filesystem 不可代替
R006	要 SQL	依 engine/版本選 self-managed 或 managed DB；備份與加密檢查
R007	有 API	計算 API 次數及傳輸，runtime 必需；Gateway 視需求
R008	尖峰／容錯需多副本	依壓測假設或 HA 下限加副本與 LB
R009	multi-zone	避免單點，分 zone 並計算 HA DB／replica、流量
R010	multi-region	複寫、跨區流量、全域路由/DR；若違反居留拒絕
R011	私網主機需對外連線	比較 NAT、private endpoint、無公網出口；不可預設所有皆需 NAT
R012	公開 Web	TLS、最小暴露、DNS（自訂網域才加對應費用）、監控
R013	高風險公開交易／合規	提醒／條件要求 WAF、存取稽核、加密、備份
R014	有 DB／持久資料	備份策略、保留、restore 驗證；備份不可當 HA
R015	有 cache 需求	加 cache，需估算 hit rate、容量、流量
R016	長連線／背景任務	排除不相容 serverless 模式，或拆成 worker/queue
R017	Docker 且無 orchestrator 需求	managed container／VM 先於 Kubernetes
R018	確認需 K8s	加 control plane（依方案）、nodes、registry、storage、LB、log、ops
R019	AI API	加 token metering、應用後端、模型存取／隱私
R020	自架 GPU	計 GPU/VM、disk、model storage、network；VRAM／吞吐不足時 pending 或 reject
R021	剛性預算	成本未完整不可標符合；保留必要安全／備援
R022	免費方案	檢查用途、資格、配額、到期、超量行為；unknown ≠ free
R023	台灣資料駐留	所有儲存／複寫／日誌等地區皆須確認
R024	無預算／不確定技術	並列靜態、低成本及動態可行路徑，提醒假設
R025	高資料庫 IO／高網路量	明列 IOPS、吞吐、傳輸 meter，不只計 VM
R026	基礎可用服務有版本／區域限制	不透明替代禁止，列差異並要求確認
規則以 JSON 條件 AST（allow-listed operators: eq, in, gt, gte, lt, exists, all, any, not）執行；不得 eval/Function 或執行匯入字串。安全和硬限制優先，deny > required > conditional > optional；衝突顯示 blocked 並保留所有命中規則。規則排序 priority 數值升冪、同 priority 按 ID。最後作固定點 dependency resolution，循環或無法解析即錯誤，不無限擴張。
8.3 預算反推
- 預算輸入：0、500、1000、3000、10000、50000+ TWD 按鈕為預設輸入捷徑，並非保證對應產品價格。自訂金額與幣別；含稅、月均年度費用或 TCO 比較範圍必須明示。
- 候選搜尋：遍歷相容模板、provider、region、可比較 SKU 檔位、運行時數與選配組合；必需功能不可關閉。初始枚舉限制每次 500 個候選，若截斷要顯示「僅搜尋列出的方案」並提供篩選／分批查詢。
- 建議同時顯示 under-budget、over-budget、unknown、blocked；符合 = 完整成本 <= 預算且硬條件驗證通過且資格已確認。
- 超支建議依可預估節省：切換到等效低成本 region（符合居留）、調整 VM 規格（容量需確認）、使用 scale-to-zero（相容才可）、改用免費靜態（功能符合才可）、減少非必要選配、調整儲存層、提高 CDN hit rate（明示假設）、受管／自管替代。不得取消必需 TLS、備份、HA 或安全限制來假裝符合預算。
- 若全不符合：列最接近的可行且完整方案及超出金額、未完成估價、需放寬的軟限制；請使用者決定，禁止自動改硬限制。
8.4 架構圖
基礎模板示意：
- static: Browser → DNS/CDN/HTTPS → static origin；管理與監控以旁支表示。
- vm-single: Browser → HTTPS/Reverse proxy → Web/API VM → DB/private storage；監控、備份以虛線。
- managed-containers: Browser → ingress/API gateway（視需求）→ container replicas → DB/cache/object。
- HA: public edge → LB → Web 1/2 狀態區隔 → DB primary/standby；備份不在使用者主路徑上。
- AI: Web → API/auth → model API 或 GPU inference；RAG data flow / object / vector store 視需求。
- 顯示 provider、region/zone、網路邊界、節點角色與成本完整度；主流量、管理、備份、複寫用不同線型＋文字。禁止把監控畫成使用者必要流經的服務。
- P2 編輯器：拖曳節點、加入／刪除／連線、zoom/pan、重設佈局、undo/redo（最近 30 次）；鍵盤及表單可完成同樣動作。更動後計價重算並呈現違規依賴。限制 100 nodes、300 edges；迴圈流量需人工定義，不自行無限遞迴。
- 節點選取同步費用項和百科；SVG 匯出不含外部圖片／腳本，另提供可讀文字／表格。
9. 工作負載與容量模型
此功能輔助規格估算，不可宣稱能由流量精確算出機器規格；容量仍需壓測。
- pageDataGB = pageviews × meanPageMB / 1000（十進位）。
- apiDataGB = apiRequests × meanResponseKB / 1,000,000；若已含在頁面流量，則不得重複相加。流量輸入需標明 direct/derived，手動覆寫優先。
- avgRPS = reqPerMonth / (hoursInMonth × 3600)；只有 API/HTTP request count，不能把 pageviews 視為 requests 或活躍使用者。尖峰需手填或假設 peakFactor，顯示假設。
- concurrencyApprox = requestsPerSecond × avgDurationSec（穩態近似，非最大連線數）。p95 另顯示，不能代替平均。
- measured instance capacity 使用「已達指定目標延遲及利用率的 sustainedRps」，instances = ceil(peakRPS/sustainedRps)；若輸入最大壓測容量而非安全容量，先乘以 targetUtilization。HA 最小副本數另取 max；N+1 需求需額外副本並驗證失去一台後容量。
- 若有 cpuSecondsPerReq，可估 CPU cores ≈ peakRps × cpuSecondsPerReq / targetUtilization；仍需驗證 RAM、IO、連線、架構／核心效能。沒有壓測數據僅列候選規格，不標容量已驗證。
- 流量成長：低、中、高三情境預設 0.5/1/2 倍，明示可調整；固定費不隨流量倍增，DB/storage、API、logs 分量調整；越過容量／tier 門檻時重新選 SKU 或標需調整，不能用整張帳單線性乘。
- AI：模型權重／KV cache、batch、量化與框架會影響 VRAM／吞吐；無實測不自動配 GPU。AI API 的 token estimate 可手填平均每次 prompt/output tokens × requests，將 embedding、cached input、向量儲存及外部模型費獨立。
10. 計價引擎（核心）
10.1 計價模型與狀態
一個 resource 可對應多個 meter（CPU、RAM、disk、IO、data transfer 等）。費用由「已啟用資源、用量、SKU/meter、幣別、價格模式、tier aggregation scope、時間」決定。先形成 usage lines，再依 meter aggregationKey 合併用量、套用費率與免費額度，避免把帳單級免費額度／階梯重複套用至每個副本。

每個 line item 有 quantity、unit、unitQuantity、rate/tier、subtotalUSD、meterId、source、period、status、reason、scope、billableUsage、exclusion。period = monthly, annual, one-time；不同週期不可混加。status = verified/user/demo/missing/inapplicable；另外 stale、qualified、partial、requiresReview flags。沒有費率、未知用量、region 不相容、tier 不支援時 amount = null（不是 0），列明原因；inapplicable 才從總計排除。

公式中 USD 為基準；非 USD 資料須有該幣別對 USD 的明確換算來源與日期，無匯率即缺價。保留至少小數 6 位計算（或以十進位固定精度表示，測試容差 1e-6）；以 USD 2 位、TWD 0 或 2 位顯示，不逐項提前四捨五入後再累加。禁止 NaN/Infinity。
10.2 用量基本公式
C_fixed = count × monthlyFixedUSD（按被定義的 scope 收費）
C_linear = billableUsage / unitQuantity × rateUSD
C_VM = count × billedHours × hourlyRate + disk + licenses + IP + dataTransfer + extras
C_disk = avgProvisionedGiB × unitRate + provisionedIOPS/throughput 的額外 meter
C_annualizedMonthly = monthlyRecurring + annualRecurring/12（不含一次性）
C_year1 = monthlyRecurring × 12 + annualRecurring + oneTime（假定 12 個等效月，具成長時用 TCO）
invoiceEstimate = providerRecurring + providerAnnual + providerOneTime + applicableTax；外部成本、人力分開小計再統合 TCO。

時間：平均月 730h；另允許月實際天數或使用者輸入，保留 monthHours。只在對應 SKU 支援時依秒／分鐘／小時取整。billing quantum q、minimumDuration、execution count 用 provider-specific 規則，例如 billedDuration = ceil(max(duration,minimumDuration)/q)×q，需逐請求／逐啟動數估算；不能任意統一。未提供持續時間分布時，平均用量估計須揭示誤差假設。
10.3 計價維度
項目	需納入 meter 或判斷
VM/Compute	instance-hours 或 vCPU-hours + RAM GiB-hours；兩模式不可對同計價單位重複加；OS/授權、啟停
Serverless	request units + CPU seconds + GiB-seconds + provisioned concurrency／minimum instance，分 request/instance billing；idle 若計價
Container/PaaS	CPU/RAM/instance-hours、requests、最低副本、runtime mode、附帶 storage/network
Kubernetes	cluster management fee（若適用）、nodes／serverless pods、registry、LB、disk、logs、外部流量與維運
SQL/NoSQL	instance-hours 或 request/compute units、storage、IO、backup、replica、licensing、transfer
Cache	instance/GB-hours、replication、data transfer
Object	GB-month by class、PUT/GET/LIST、retrieval、最低儲存天數、delete／early deletion、replication
File storage	容量或 provisioned throughput、備份、網路
CDN	end-user egress、region、requests、invalidation、origin egress（依 meter/豁免）
DNS/Domain	zone-month、queries、domain renewal annual/TLD、首年促銷另列
LB	hourly base、capacity unit/processed bytes/requests；若供應商使用 max dimension，依規則取 max 而非相加
API gateway	requests、messages、connection minutes、egress（支援長連線之 SKU）
NAT	gateway-hours + processedGB；若按 IP、connections 則依 SKU；對外出口費另計
Public IP	active/idle IP-hours，免費資格依 SKU
VPC/Private Endpoint	只有相應付費功能計入，subnet/route 不假定均免費
Network	internet egress、ingress（不假定所有免費）、inter-zone、inter-region、data processing、VPN/Direct Connect
WAF	ACL/policy、rules、requests、managed rule sets、premium features
Auth	MAU、SMS、MFA、enterprise federation 等外部費
KMS/Secrets	keys/secrets、operations、rotation、HSM 若需
Monitor/logs	ingestion、retention storage、query/scanned bytes、custom metrics/alarm、traces
Backup/DR	實際平均備份容量、cross-region copy、restore、restore compute/test；不要直接以保留天數×完整 DB 硬算
Queue	ops/messages、payload increments、transfer
Registry/CI	image storage、transfer、build minutes、runner；GitHub Actions 維護不混到使用者網站
GPU	GPU hours 或已含 GPU 的 instance rate（不能兩次計），CPU/RAM、disk、idle、interconnect
AI API	input/output/cached/embedding tokens、requests、model tier、provisioned throughput
Support & third party	plan base 或 tiered %、金流/簡訊/Email/外部 API、授權
Labour/on-prem	§13，自管與受管分開，不納入 provider 帳單
10.4 網路與 CDN 明細
先建 data flow ledger：source, target, direction, sourceRegion, destRegion, bytesGB, flowType, meterKeys, provenance。visitorGB = pageGB + apiGB（排除重疊）。cdnToUserGB = cacheableVisitorGB + nonCacheableRoutedGB。originToCDNGB = cacheableVisitorGB × (1 - hitRatio) + nonCacheableRoutedGB + refreshGB；直連流量另列。
同一資料流可能觸發合法的多種 meter（例如 NAT processing + internet egress），但相同 meter key + flow segment 只能出現一次。區域轉送、CDN origin 優惠、provider free ingress 需以官方 meter rule 確認。來源 region 或方向未知則該 meter 缺量，不把所有流量算成公網出口。
10.5 階梯、免費額度與承諾
- graduated tiers：cost = Σ max(0, min(q, upper_i) - lower_i) / unitQuantity_i × rate_i。最後 upper 為 null 表示無限；驗證由 0 起、連續、不重疊。volume tier 依 q 所在階層決定單價 × 全用量；如供應商使用不同模式必須選對，不混淆。
- fixed charge 與 minimum charge 以 scope 計算；例如 C = fixedFee + max(minUsageFee, usageCost)，如 provider 規則另有 minimumAppliesToTotal 則 max(minTotal, fixedFee + usageCost)。未知順序不支援，標 missing。
- free allowance 只在 confirmed eligibility、有效日、區域、產品、帳號層級用量已知時作用；預設未啟用。帳戶其他消耗未知時以額外情境估計，不當正式節省。超量付費／停用／限流必須明列。一次性 credit 不從正常 recurring 長期扣除。
- quota 是用量限制，不等於免費額度。超過 hard cap 標不適用，軟 cap 標風險。
- 應區分 on-demand、Spot、Reserved、Savings Plan／CUD：commitment 含預付、期限、每小時承諾、未用仍付、超額隨需；Spot 可能中斷，不用於不可中斷需求。P3 若沒有完整 SKU 和承諾規則，提供 user scenario 以手動假設、非 verified。
- 付費訂閱 bundle 如 VPS 含內含流量，按 base + exceeded quantity × overage；同 scope 只套一次額度。
- 稅：只有已標 taxable + taxRate 已填時估算各項費用稅金；未知 taxRate 顯示未稅及稅未計。匯率可調，不假定最終發票匯率。月均費用、實際付款週期、setup/one-time 分列。
10.6 正確性與信任等級
- 結果物件：knownRecurringSubtotal、knownAnnualSubtotal、knownOneTimeSubtotal、requiredMissingCount、optionalMissingCount、totalMonthlyUSD、totalYear1USD、totalTWD、exclusions、costStatus、coverage。
- 只要已選定且影響結果的任何費用為 null（包括已啟用選配），相應期間總計 = null；可顯示已知小計作「下限／部分估算」。不要以缺價小計排名、標符合預算或算節省百分比。
- demo 與 user overrides 可算完整數字但顯示「示範／自訂」而非官方費率；預算比較也使用相同標記，不和正式結果混排。過期資料只作「歷史估算」、須更新再列為正式推薦。
- 需區分結構性費用覆蓋率（已驗證必需 meters / 全部必需 meters）與價格準確度，不能拿覆蓋率當誤差百分比。對 0 項分母用不適用，不能可視化成 100%。
- 公式快照包含 engineVersion、priceCatalogVersion、asOf、fx、assumptions、usage ledger、region/price mode；可重現舊方案或由使用者明示用新版本重估。
11. 比較、免費與低成本模式
11.1 同等比較與差異
ComparisonKey = workloadHash + featureSet + geographyGroup + availabilityTier + capacityTarget + managedResponsibility + billingMode + priceScope + period + taxMode + currencySnapshot。相同地域群指使用者同意的等效區域；不同 region 的數據主權、實際可用性、網路延遲差異需醒目說明，不保證嚴格等效。VM CPU 架構與性能不可只用 vCPU/RAM 判定相等，缺壓測時標近似。
- 首選同 provider 多方案與三雲相同需求並列：一欄月費/年費、費用拆解（compute/db/storage/network/security/ops）、管理負擔、可用性、資料日期、風險。
- 等效且完整、相同信任等級才可排序／節省：delta=costA-costB；percent=delta/costA × 100%；costA=0 則顯示絕對差額，不除零。正負皆標明比較基準。
- 不等效方案可展示，但分組，顯示差異原因（地區、SLA、功能、管理工時、硬體效能、缺價）；不標最便宜。使用者可以選擇手動比較不同 SLA，仍顯示非等效。
- 每列可展開 usage、費率、數量、來源、是否必需、未計費；勾選顯示隱藏費來源。
- 免費方案頁同時展示用途限制、免費流量、容量、請求數、runtime 限制、信用卡需求（有證據才填）、超量行為與續期；免費 ≠ 永久無成本。GitHub Pages 教育/展示用途、服務限制必須顯示，不推薦作交易或商業 SaaS 主機。
- VPS 與受管比較額外顯示自管 OS、DB、patching、backup、monitoring 的工時與責任；套餐可能含 bandwidth/disk，但費用相同不代表服務等價。
12. FinOps 與情境工具
- 類別成本占比、Top 3 drivers（完整結果才用 total 分母；部分估算只標已知小計）。
- 成本敏感度：逐個修改 traffic、cacheHit、disk、GPU hours、FX 等，重新跑引擎，列邊際差額。
- 預算告警為本頁本地計算，非背景帳單監控；用綠/黃/紅之外加文字「符合／近上限／超支／無法判定」。近上限預設 80% 可調。沒有即時帳單或推播。
- 降本規則：rightsizing 需壓測、schedule stop 要核對持續需求、reserved/commitment 要做使用率與 break-even、儲存生命週期及 backup retention 要核對合規；顯示來源假設與副作用。用戶需確認才更新方案。
- 成長圖 X 月份，Y USD/TWD；切換 traffic/storage growth、固定/變動成本、低中高情境、FX ±10% 等。所有數字可讀表格備份。
- 可存多方案，版本差異比較（需求／架構／用量／價格版本），過去報告不可靜默變更。
13. TCO 與自建伺服器
13.1 成本欄位
類型	雲端	自建／Colocation
初始	移轉/開發部署/設定工時、初始資料運輸	伺服器、GPU、儲存、網路、UPS、機櫃、安裝
每月／變動	服務帳單、支援、網域、維運、備份、資安	電費、網路/固定 IP、機房機櫃、維運、備份、保固、零件
每年／週期	授權、網域續約、稽核、承諾與續訂	維護合約、軟體授權、電池／磁碟更換
期末	資料匯出、移轉費用（可選）	設備殘值、退場處理、遷移
風險	匯率、egress、規格擴充、vendor lock-in	停電、備件、網路單點、設備故障、空間
公式：
- month m 的 traffic = traffic0 × (1+annualGrowth) ^ ((m-1)/12)；容量及價格成長同理，逐月重算，不用整張帳單乘成長率。實際容量需按 SKU step function／擴容規則。
- labourMonthly = opsHours × hourlyCost；增加 24x7 維運需求需手動設工時，不暗自等同全職人員。
- powerKWh = averageWatts/1000 × runningHours × PUE（若平均功耗已含機房/冷卻則 PUE=1）；powerCost = kWh × tariff；PUE、電價、設備 idle/peak 均由使用者填寫或 demo。
- capex(一次性) = 買設備+安裝；TCO 累積現金流不再加會計折舊；折舊方案另做 per-month amortized view。若使用既有設備，可選 sunk cost 0 或以機會成本表示，說明假設。
- TCO(N months)= setup + Σ recurring(m) + Σ annualFees(dueMonth) + Σ replacements + exitCosts - residualValue；不得同時計入年度費月均與實際到期付款。
- 年度費用在 month 1/13/25 等或由付款週期決定，月均費用另顯示。
- 可選名目/NPV，比較時使用相同 discountRate 與貨幣，NPV = cashflow0 + Σ cashflow_m/(1+d)^ (m/12)。不提供投資建議。
- Break-even：累積現金流差由正轉負之第一月，可能有多次交叉，顯示交叉時間及假設；無交叉標無交叉。部分成本缺失不可結論。
- 1、3、5 年表格及曲線；提供自建同等 HA、備份、環境責任比較，若自建未含 redundancy 而雲端有 HA 則非等效。
14. 資料契約與版本管理
所有 JSON 使用 UTF-8、camelCase、schemaVersion、固定 ID（lowercase kebab-case 或 provider 官方 ID）、不可重複 ID，資料檔不放可執行 JS。未知 = null，已知零 = 0；不適用以 status 標示。時間 ISO 8601 UTC，日期顯示轉本地；人類文字用 locale key。所有金額的原始幣別保存，price 定義使用 decimal string 以避免來源精度遺失；計算時嚴格轉換。不得保存 JSON prototype keys (proto, constructor, prototype)，不得信任任何匯入 HTML。
14.1 檔案清單／主鍵
file	root/type	主鍵／參照與要求
manifest.json	object	schemaVersion、catalogVersion、publishedAt、engineCompatibility、files[]、sha256、coverageByRegion、lastAttempt
providers.json	{items: Provider[]}	providerId、type、nameKey、homepage、docsUrl、pricingUrl、termsUrl、capabilities、verification
regions.json	{items: Region[]}	providerId+regionId；countryCode、location、zone IDs 或 zoneCount、availabilityStatus、serviceAvailability refs、source
services.json	{items: Service[]}	serviceId；providerId、capabilityIds、compatibleModes、dependencies、pricingMeterIds、verification
availability/*.json	{items: Availability[]}	provider+region+service+sku；status、zones、restriction、source、verifiedAt
skus/*.json	{items: SKU[]}	skuKey（provider+region+SKU 配置）；serviceId、providerSkuId、specs、os、arch、purchaseModel、availability、meterIds
prices/*.json	{items: Price[]}	priceId；skuKey、meterId、region、unit、rate model、currency、source
plans/free-tiers.json	{items: Allowance[]}	allowanceId；meter/scope、includedQty、eligibility、window、reset、overage、terms、verification
templates.json	{items: Template[]}	templateId；modes、supportedStacks、nodes、edges、requirements、required capabilities
rules.json	{items: Rule[]}	ruleId；priority、when、effects[]
presets.json	{items: Preset[]}	presetId；requirements defaults、assumption text、template hints
security-rules.json	{items: SecurityRule[]}	checkId；condition、severity、reason、remediation、source
deployment/*.json	{items: DeployTemplate[]}	deployTemplateId；compatible providers/modes、versions、requiredVars、steps、supportedFiles、testStatus
i18n/zh-TW.json, en.json	key-value objects	每個 UI key 皆可 fallback zh-TW
schemas/*.schema.json	JSON schema or equivalent	contract version、required/types/enums、additional properties constraints
Provider verification, region/product availability and price verification are separate. price 的 verified 不代表產品目前可購買。URL 限 https，外部連結顯示目的網域；不信任匯入的 link source。
14.2 價格 record 示例（虛構 demo，不能當 AWS、GCP、Azure 的真實價格）
{
  "schemaVersion": "2.0",
  "priceId": "demo-vm-hour",
  "providerId": "demo",
  "serviceId": "demo-compute",
  "skuKey": "demo-tw-small-linux",
  "providerSkuId": "DEMO-SKU-001",
  "meterId": "instance-hour",
  "regionId": "demo-tw",
  "currency": "USD",
  "unit": "instance-hour",
  "unitQuantity": 1,
  "purchaseModel": "on-demand",
  "period": "monthly",
  "rateModel": "linear",
  "rate": "0.020000",
  "tiers": [],
  "aggregationKey": "demo-compute-instance-scope",
  "aggregationScope": "resource",
  "fixedFee": null,
  "minimumFee": null,
  "quantum": null,
  "allowanceIds": [],
  "effectiveFrom": "2026-12-20",
  "effectiveTo": null,
  "verifiedAt": null,
  "source": {
    "kind": "demo",
    "url": null,
    "rawSku": null,
    "retrievedAt": null,
    "notes": "Synthetic fixture; not a vendor quote"
  },
  "status": "demo",
  "taxable": null
}
- rateModel enum: linear/graduated/volume/bundle/fixed/unsupported。固定費量級需有付費週期與 count scope，不支援的規則返回 missing。
- tiers[]: {lower:number, upper:number|null, rate:decimal-string, unitQuantity:positive number}，graduated/volume 必須有 tiers、rate=null；linear 無 tiers 且 rate 必填（missing 除外）。
- fixedFee/minimumFee 可為 {amount, basis: resource/account/meter, period, appliesTo: usage/total}；bundle 構成 baseFee、includedQuantity、overage tiers；量化欄位 {unit, increment, minDuration, aggregation: perInvocation/perResource/period}。
- aggregationScope = resource/account/region/service（需完整 aggregationKey）。同 scope、同期間、同價格規則才合併，跨幣別禁止直接加。
- verified 必須 provider 官方來源、raw SKU/meter、有效日、verifiedAt、非空價格／有效 tiers、地區、billing terms。demo source 不得 verified。status user 只用本機覆寫；missing rate=null，不允許偽造 0；0 是可追溯的有效費率或已驗證不收費情境。
- 有效日須檢查 asOf，catalog 中同 SKU+meter+purchaseModel+currency+期段不得有重疊的有效價格。超過 freshnessDays（預設 30 天，可設定）顯示 stale；到期或未開始適用即不可作當前正式 estimate。
14.3 方案資料示例（最小骨架，其他選擇以明確 null/空陣列表示）
{
  "schemaVersion": "2.0",
  "planId": "plan-001",
  "title": "Demo portfolio",
  "createdAt": "2026-12-20T00:00:00Z",
  "updatedAt": "2026-12-20T00:00:00Z",
  "engineVersion": "2.0.0",
  "catalogVersion": "demo-20261220",
  "requirements": {
    "projectType": "static",
    "stack": ["html-js"],
    "features": {"serverRuntime": false, "auth": false, "database": false},
    "pageviews": 10000,
    "pageSizeMB": 1,
    "apiRequests": 0,
    "apiResponseKB": null,
    "peakRps": null,
    "cacheHitRatio": null,
    "availability": "single-zone",
    "regionPreference": {"countries": ["TW"], "hardResidency": false},
    "budget": {"currency": "TWD", "amount": 500, "hardLimit": false, "scope": "monthly-recurring"},
    "assumptions": [{"field": "pageSizeMB", "source": "default", "value": 1}]
  },
  "options": {
    "currency": "TWD",
    "fx": {"usdToTwd": "32", "asOf": "2026-12-20", "source": "demo"},
    "taxRate": null,
    "monthHours": 730,
    "pricingMode": "on-demand",
    "freeAllowanceEnabled": false,
    "includeOps": false
  },
  "architecture": {
    "templateId": "static",
    "providerId": "demo",
    "nodes": [
      {"nodeId": "user", "capabilityId": "client", "serviceId": null, "skuKey": null, "role": "external", "regionId": null, "necessity": "required", "x": 40, "y": 80, "ruleIds": ["R001"]},
      {"nodeId": "origin", "capabilityId": "static-host", "serviceId": "demo-static", "skuKey": "demo-static-basic", "role": "resource", "regionId": "demo-tw", "necessity": "required", "x": 240, "y": 80, "ruleIds": ["R001"]}
    ],
    "edges": [{"edgeId": "e-user-origin", "from": "user", "to": "origin", "type": "request", "usageRef": "visitor-data"}]
  },
  "overrides": [],
  "priceSnapshot": [],
  "notes": [],
  "result": null
}
匯出：除核心 fields 外包含所有已引用的 price records、availability/規則/模板版本、usage ledger 與 lineItems、calculation result、warnings。若有結果必須含完整使用到的 price snapshot；如缺失 import 後可恢復草稿但不可聲稱重現。匯入舊版本先驗證、備份原檔、migrateV1ToV2 後展示差異；未知未來版本拒絕並說明。不得信任 result 快取，使用快照重新計算。
14.4 規則與計價項目介面（示例）
{
  "ruleId":"R001",
  "priority":100,
  "when":{"all":[{"field":"projectType","op":"eq","value":"static"},{"field":"features.serverRuntime","op":"eq","value":false},{"field":"features.auth","op":"eq","value":false},{"field":"features.database","op":"eq","value":false}]},
  "effects":[{"action":"require","capabilityId":"static-host"},{"action":"excludeDefault","capabilityId":"virtual-machine"}],
  "reasonKey":"rules.staticNoVm"
}
安全限制：field 必須在 requirements field allow-list；不允許任意 object path 或字串 eval。Template nodes 亦需 dependency validation。
{
  "lineId":"demo-compute-1",
  "nodeId":"app-1",
  "priceId":"demo-vm-hour",
  "quantity":1460,
  "unit":"instance-hour",
  "unitQuantity":1,
  "rate":"0.020000",
  "billableUsage":1460,
  "amountUSD":"29.200000",
  "period":"monthly",
  "status":"demo",
  "necessity":"required",
  "missingReason":null
}
Line 的 status 和 verified source 引用不可被 UI 擅自變更。任何 custom usage/price 變動需追加 override，記原值、新值、修改時間、原因、scope；還原可回到同版官方值。
14.5 本機方案儲存
LocalStorage keys: clouddeploy:v2:settings、clouddeploy:v2:plans:index、clouddeploy:v2:plan:<id>；每案建議 ≤ 1 MiB、最多 20 案，實際可保存量受各瀏覽器 quota 影響。寫入失敗不覆蓋舊方案，必須提示下載。提供新建、rename、clone、delete（確認）、export all、clear all（僅本專案 namespace）。不要存真實 credentials、私人 IP/主機名、個資或客戶資料；清楚提示勿填敏感內容。
15. 官方價格、資料更新與發布品質
15.1 資料來源（入口已查閱；每個 SKU 尚需逐項驗證）
平台	官方計算器／價目入口	自動化維護來源
AWS	https://calculator.aws/ / https://aws.amazon.com/pricing/	AWS Price List Bulk API / service index（官方公開檔案），https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/index.json
Google Cloud	https://cloud.google.com/products/calculator / https://cloud.google.com/pricing	Cloud Billing Catalog API，services 與各 service 的 skus；需 API key/啟用 API，不可放前端
Azure	https://azure.microsoft.com/pricing/calculator/ / https://azure.microsoft.com/pricing/	Azure Retail Prices API，https://prices.azure.com/api/retail/prices
其他供應商	各 provider 官方 pricing、usage limits、terms、region docs	核可的公開資料來源，遵守條款；無穩定來源採人工更新
- AWS：對公開 price list 選對 offer、region、product attributes、OnDemand/Reserved terms、price dimensions、start/end ranges；服務 API endpoint region 不等於資源 region。免費方案、促銷、部分特殊費率需另查。
- GCP：按 serviceId + SKU 分頁取得公開 catalog；對 usageUnit、baseUnit、conversionFactor、pricingExpression tieredRates、serviceRegions 和有效時間正規化。API key 放開發者維護環境或 GitHub Actions Secret；不得顯示於 log / artifacts。合約特價不等同公開 catalog。
- Azure：按 armRegionName、serviceName、skuName/armSkuName、meterId、priceType、currency 篩選，處理 continuation/NextPageLink，排除與目標 OS、Spot/Reservation、dev/test 不相容的 meter；核對 unitOfMeasure 與生效時間。
- 上述 API 只供維護價格快照，網站計算不得直連雲端私密 billing account。所有 API 的 terms、限流、版本、計價與可用性需在實作前核對。
- 其他：VPS/靜態/BaaS 的 bundle、超量、商用限制常不一致；先收錄服務百科，確認資料後才開放該模板的估價。
- 跨供應商一律保留 raw SKU/meter、region、時間、計價模式、原始單位、source URL、normalized rule、驗證者（維護者標記），不可只存「每月主機費」。
15.2 P0 首次資料覆蓋範圍（release gate）
每大雲至少要完成以下同等核心案例，優先台灣；當地某服務無法使用即明確標不可用並提供使用者允許的亞洲替代區域。
- 靜態託管：hosting/storage、必要 HTTPS/edge、流量/request、DNS（若選域名）。
- 單機 Linux on-demand：至少兩種具可比 vCPU/RAM 檔位、磁碟、公網 IP、公開網路流量；不要選 burstable/ARM 當完全等同一般 x86，需標差異。
- 受管容器／app：至少一種明確 runtime mode 的 CPU/RAM 時間與請求計費，必要固定條件。
- 一種共同 SQL engine/相容版本（優先 PostgreSQL 或 MySQL）：運算、容量、備份與網路，明列 HA 是否適用。
- 域名、監控基礎、備份等必要／啟用費用若無完整價格，即 blocked 正式排名。缺資料仍可展示模型及官方連結。
- 最少 3 個基準工作負載 × 3 大雲的資料覆蓋與驗證表（靜態 / VM+DB / 容器+DB），每案和同配置官方 calculator 核算、保存來源、日期、用量與費用構成；目標誤差 ≤ max(0.50 USD, 1%) 對完全有相同 meters 的可比測試，差異必須逐項解釋，不能調整費率湊數。未達者非 verified estimate。
- 無法收齊資料時可先發「教育 demo」供操作，但首頁、報告及數字旁均顯示示範；不得稱完整實時價格比較。正式資料未包含在本文件。
15.3 更新機制
P0：維護者手動填寫小型 JSON，雙重核對來源配置，commit + checkout 回復。
P2/P3：選配每週 GitHub Actions、workflow_dispatch，fetch→raw staging（不發布大型 raw catalog）→normalize→schema validate→unit/golden test→checksum→產生 coverage/diff report→開 PR→人工 review/merge→部署 manifest 與檔案。
- 每次對每個 SKU 保留 fetchedAt, effectiveFrom, verifiedAt, source；抓取成功不代表已驗證。
- 檔案 schema、單位、梯度、日期、孤兒引用、空目錄、價格劇烈變動（預設 >20%，僅提示）需檢查；變動與刪除均要呈現 diff、確認而非直接覆蓋。只發布經核准 snapshot。
- API timeout、429、分頁中斷、限額不足、credential 失效：bounded retry/backoff（例如最多 3 次），保留上一版完整 catalog 並更新 lastAttempt/maintenance report；不將部分下載視為全部刪除，不顯示假更新成功。
- manifest 與資料檔版本一致，價格檔按 provider/region/service 分割，完整檔案 checksum；失配保留草稿並停止此次計價。無法檢查 checksum 欄位則報錯或標 demo，不能靜默略過正式驗證。
- 保留至少前兩版精簡快照或 release tag，方便 rollback。使用者選擇更新已保存方案，顯示新舊價差後才替換。
- 維護 scripts 可採 JavaScript 與 GitHub Actions YAML；若需 Python 等維護工具屬選配且不影響網站「HTML/CSS/JS」限制，預設不導入。網站不依賴維護 workflow 才能執行。
16. 架站教學與部署文件產生器
每個支援的模板應提供：Prerequisites（帳號/服務權限/地區/CLI 版本/費用風險）、架構清單及順序、配置、部署步驟、驗證、監控、備份、回復、清理／停止收費、官方文件與驗證日期。只提供文字與下載，不執行。
模板	SOP 核心（實際命令依已驗證產品及版本提供）
GitHub Pages 靜態	repository、相對路徑、Pages branch/path 或 workflow、HTTPS、設定網域、測試 URL、回滾
三雲 Static	bucket/static artifact private origin 或受管 static 託管、CDN/HTTPS/DNS、cache policy、權限及清理
Linux VM	VPC/subnet、最小權限 SSH（指定來源）、建立 VM、更新、反向代理、啟用 TLS、部署 app、監控備份
Docker Compose VM	app image、compose 環境變數示例、healthcheck、persistent volumes、反向代理、限制 port、log rotate
受管容器	registry、image tag/digest、service identity、port、CPU/RAM、scaling、secret reference、private DB、healthcheck、部署 rollback
Managed SQL	engine/version、私有網路、權限、備份、恢復測試、TLS、連線池；不輸出真實密碼
WordPress	PHP+DB+持久 storage、更新、權限、備份與恢復
自建	網路/DNS/TLS、電源、維運 SOP、備份、外部可達性與 ISP 限制
AI API/GPU	API backend、模型存取/授權、秘密管理、token 限額或 GPU 運算配置、容量與成本監控
K8s	namespaces、images、requests/limits、probes、RBAC、network/storage、Ingress/Gateway、監控、rollback（進階模板）
P1 先完成相容模板的步驟清單、sample commands（只含 placeholders）、清理指引；P2 增加檔案生成；P3 IaC 與 K8s/AI。各範本需 templateId、version、supportedVersions、supportedRegion/mode、requiredVars schema、commands with placeholders、testStatus (draft/validated/unsupported)、validationEvidence、officialSources、knownLimitations。
- 可生成（有對應已實作模板才顯示）：
  - deployment.md、architecture.svg、cost-report.csv、security-checklist.md、maintenance.md
  - docker-compose.yml、nginx.conf、.env.example、README-deploy.md
  - Terraform：main.tf、variables.tf、outputs.tf、terraform.tfvars.example、README-terraform.md（P3）
- 輸入的 projectName、port、domain、CIDR、region、imageTag 等先按 allow-list/schema 嚴格驗證；不得將任意資料拼接成 shell 指令、YAML、HCL。保留 placeholders（例如 YOUR_DOMAIN），不接受任意 raw shell。命令預覽必須可複製，下載用 UTF-8 text Blob；多檔可逐一下載，ZIP 非必要。
- 安全預設：private DB、安全群組最小權限、無 0.0.0.0/0 SSH/RDP/DB 規則、無 hardcoded credentials、無 public bucket 除經確認的靜態公開內容、TLS。公共 Web 只能暴露必要 port，明示責任。
- Terraform：供應商版本約束、typed variables、必要參數無秘密 default、secret references／外部認證、plan review、資源清單與成本風險、state 敏感資訊與安全保存；不在瀏覽器執行 init/apply/destroy。清理命令不得自動執行或默認 auto-approve；明示可能刪除資料、產生費用。
- 未經 terraform fmt/validate 及隔離環境 plan 或按規格檢查的模板標 draft；需明示未實際部署驗證。對每一個 claimed validated template 保存工具版本、驗證範圍與測試日，不把 syntax validation 冒充端到端成功。
- 不提供完整商業系統的業務邏輯；它只是基礎設施及部署規劃。
17. 資安架構檢查與維運
此為設計規則比對，而不是對雲端帳號實際掃描。結果 severity = blocker/high/medium/info；state=pass/fail/unknown/notApplicable；unknown 不算通過。每項列理由、影響、補救方式與來源。可標 acceptedRisk，需原因與確認，但原 fail 保留。
Check	條件／要求
SEC-01 TLS	公開 Web 必須有 HTTPS 設計
SEC-02 IAM	管理身份最小權限、MFA、服務身份，不共用 root/owner
SEC-03 Secrets	secret manager/環境變數引用；JS public bundle 無 secret
SEC-04 DB exposure	DB 私有網路；若有明確特殊需要則記錄替代控管
SEC-05 network	SSH/RDP 來源限制、最小 port、NAT/endpoint 設計
SEC-06 encryption	at-rest/in-transit 規劃與責任，金鑰管理
SEC-07 backups	持久資料的備份、保留期限、復原與異地（若合法合規）
SEC-08 recovery	RPO/RTO 與 restore test；RPO/RTO 只是目標，需量測
SEC-09 logs	不記敏感資料、日誌有存取權、保留、預估容量
SEC-10 monitoring	uptime/latency/error、CPU/MEM/DISK/DB、告警責任
SEC-11 WAF/rate	公開高風險 API／交易按需求有 WAF/Rate limiting
SEC-12 patching	OS/app/dependency/container 更新、基礎鏡像修補
SEC-13 residency	服務與備份／模型皆符合地域，未知則確認
SEC-14 HA	zone/site 故障的關鍵單點與容量驗證
SEC-15 cost guard	成本預算與雲端帳務告警建議；本工具不發遠端告警
SEC-16 compliance	使用者自述資料分類／外部法規與服務條款；不宣稱法律合規認證
維運 SOP：每日觀測狀態與告警、每週備份檢查／錯誤及成本、每月更新與權限審閱／容量預測、定期演練復原（依業務風險自訂）、事件回應（偵測→確認→緩解→恢復→RCA→改善）。每個步驟 owner、頻率、驗證證據與 escalation 欄位。產出 checklist，未執行不標完成。
18. UI/UX 與互動規格
18.1 版面
- Desktop ≥ 1024px：左側 220–250px 導航；內容區 12-column grid；需求精靈主欄 + 右側 sticky cost summary；比較頁三欄、同類 meter 對齊；大表獨立水平 scroll。
- Tablet 768–1023px：可收合導航，2 欄；成本摘要可以展開。
- Mobile 360–767px：單欄、menu drawer、step progress、底部不遮擋內容的 summary/action；比較卡按供應商切換，保留同一張明細表。至少驗證 360px、768px、1440px。
- 色彩中性背景、深藍／靛色重點；狀態文字／圖示+顏色，provider 標示不得誤認官方產品。使用清楚中文，服務名稱可保留英文。避免無意義徽章或冗贅裝飾。
- Light/dark（P2，可依 prefers-color-scheme）、支援 reduced-motion；WCAG 2.2 AA 作為設計目標（鍵盤操作、focus、form label/description/error、對比、跳至主要內容、可讀圖表）。
- 頁首：品牌、當前方案、語言、幣別。主要 CTA 「開始規劃」；次要「快速試算」「服務百科」。不要強迫註冊。
18.2 核心畫面與交互
[CloudDeploy Planner]       [繁中] [TWD] [我的方案]
[開始架站規劃] [直接計算成本] [服務百科]
──────────────────────────────────────────────
需求精靈  2/7: 技術與功能         目前成本（預估）
[HTML/CSS/JS] [Node] [Python]    已知：USD …
[需要登入?] [需要 DB?]          未計價：…項
[地區、用途提示]                 假設與資料日期
[上一步]           [下一步]
──────────────────────────────────────────────
結果層級：摘要（月費、年費、預算差、缺價數）→ 可行性／資料狀態 → 架構圖 → 服務清單（必要/選配/不需）→ meter 明細 → 降本與風險 → 報告/部署。每項服務有 hover/focus/展開說明，不依 hover 才能取得。
- COST：每列 service + SKU dropdown、region、數量、用量、單位、費率、來源、期間、狀態，按 add/remove；刪除必要服務標 architecture invalid 並阻止「可行」狀態。表格計算即時更新（輸入 debounce 約 150ms），錯誤輸入保留上次有效值但明示「待修正」，不把舊費用當目前結果。
- COMP：選 provider, region, mode、currency、scope，列等效群組、比較基準、價格版本、排除項；展開差異；不可比較警告常駐。
- REPORT：列專案資料、輸入、假設、服務、架構、ARIA 文字替代、圖表、費用小計、未計項、資料日期、匯率、稅、風險、維運／部署建議、版本。印表不隱藏警告。
- REGION/LIB：filter、搜尋、無結果原因、清除篩選；不以機房 Logo/國旗推斷可用性。
- Empty/loading/error/partial/ready/stale/demo 模式：皆有能解決問題的操作（重試、修正、切換區域、下載草稿），不顯示空白或假編造費用。
- Confirm：離開有未保存草稿、清除、刪除、重估、替換匯入等，僅對破壞性操作跳確認。手機支援結構化表單而非只靠拖曳。
18.3 語系與格式
繁體中文所有核心功能完整；英文翻譯 P1 交付。用 Intl.NumberFormat / Intl.DateTimeFormat，單位 GB/GiB、MB/MiB、requests/mo、vCPU、GiB-seconds 保持一致，不把不同單位混加。官方貨幣原值、換算日期顯示。價格小數與稅計算保留精度；資料日期與 effective date 不混為一談。
19. 模組、目錄、狀態與非功能要求
19.1 目錄（無 build step）
clouddeploy-planner/
├── index.html
├── 404.html
├── .nojekyll
├── README.md
├── spec.md
├── LICENSE
├── assets/
│   └── icons/
├── css/
│   ├── tokens.css
│   ├── base.css
│   ├── layout.css
│   ├── components.css
│   ├── responsive.css
│   └── print.css
├── js/
│   ├── app.js
│   ├── router.js
│   ├── state.js
│   ├── core/
│   │   ├── validate.js
│   │   ├── normalize.js
│   │   ├── catalog.js
│   │   ├── rules.js
│   │   ├── candidates.js
│   │   ├── capacity.js
│   │   ├── usage.js
│   │   ├── pricing.js
│   │   ├── tiers.js
│   │   ├── budget.js
│   │   ├── compare.js
│   │   ├── finops.js
│   │   ├── tco.js
│   │   └── security.js
│   ├── ui/
│   │   ├── wizard.js
│   │   ├── architecture.js
│   │   ├── diagram.js
│   │   ├── calculator.js
│   │   ├── comparisons.js
│   │   ├── regions.js
│   │   ├── services.js
│   │   ├── growth.js
│   │   ├── report.js
│   │   ├── deployment.js
│   │   ├── settings.js
│   │   └── plans.js
│   ├── infra/
│   │   ├── storage.js
│   │   ├── migration.js
│   │   ├── export.js
│   │   └── i18n.js
│   └── generators/
│       ├── deployment.js
│       ├── compose.js
│       ├── nginx.js
│       └── terraform.js
├── data/
│   ├── manifest.json
│   ├── providers.json
│   ├── regions.json
│   ├── services.json
│   ├── templates.json
│   ├── rules.json
│   ├── presets.json
│   ├── security-rules.json
│   ├── availability/
│   ├── skus/
│   ├── prices/
│   ├── plans/
│   └── deployment/
├── schemas/
├── locales/
│   ├── zh-TW.json
│   └── en.json
├── tests/
│   ├── index.html
│   ├── runner.js
│   ├── unit/
│   ├── fixtures/
│   ├── golden/
│   └── acceptance.md
├── scripts/                  # 選配維護，不由瀏覽器執行
│   └── update-catalog.mjs
└── .github/workflows/        # 選配部署、價格更新
    └── catalog-update.yml
未啟用的 P2/P3 模組不必事先建立空檔。依功能逐階段導入；tests 的 HTML runner 和 app 同樣可由本地 HTTP server 讀取 ES modules，不需安裝 npm dependencies。
19.2 公開函式介面
模組	函式契約	錯誤與責任
validate	validateRequirements(input) -> {ok, errors[], warnings[]}	不動 DOM、不修正值
normalize	normalizeRequirements(input, defaults) -> {requirements, assumptions, errors}	正規化單位、null，保留 provenance
catalog	loadCatalog(manifestURL) -> Promise<Catalog>; lookupSku(query,catalog) -> {matches,status}	fetch timeout/版本不符/空結果；嚴格 region
rules	evaluateRules(requirements, rules, template) -> {effects, traces, conflicts}	只允許 AST，deterministic
candidates	recommendArchitectures(requirements,catalog,constraints) -> {plans, rejected, pending, truncated}	不符合必需條件列原因
capacity	estimateCapacity(requirements, profile) -> {counts, assumptions, warnings, validated:false}	無測量不得宣稱精準容量
usage	deriveUsage(plan, requirements) -> {usageLines, flows, missingUsage, assumptions}	canonical units，ledger 去重
tiers	calculateTierCharge(quantity, tiers, mode) -> {amount, breakdown}	不支援模式／非法 tiers error
pricing	estimateCost(plan, usage, catalog, options) -> CostResult	不碰 DOM，missing 不當 0
budget	solveBudget(requirements, catalog, options) -> {within, over, unknown, blocked, suggestions}	有截斷或未知旗標
compare	comparePlans(plans,scope) -> {groups, differences, exclusions}	不等效禁止排名
finops	simulateScenarios(plan, assumptions) -> {results, sensitivities, warnings}	重跑 usage/pricing
tco	computeTco(plan,months,assumptions) -> {cashflows, total, npv, missing, crossings}	N=12/36/60，逐月計價
security	inspectArchitecture(plan, rules) -> {checks, blockers, unknowns}	不實際網路掃描
diagram	buildLayout(nodes,edges,mode) -> layout; renderDiagram(container,layout)	須支援鍵盤／替代文字
state	getState(); dispatch(action); subscribe(listener) -> unsubscribe	central data flow
storage	savePlan(plan); loadPlan(id); listPlans(); removePlan(id); clearProjectData()	quota/error return，避免破壞舊檔
migration	migratePlan(raw, from, to) -> {plan, warnings, errors}	allow-list, no unknown future import
export	makeJSON(plan); makeCSV(result); makeSVG(layout); printReport(); downloadText(fileName,text,type)	source snapshot、安全編碼、revoked URL
generators	generateFiles(template, variables, plan) -> {files, warnings, status, errors}	不執行命令／輸入 injection
核心函式純化：同一 normalized input + catalog snapshot + options + engineVersion，必須產生相同輸出；日期透過 asOf 參數注入，不能依 Date.now() 未標記改變結果。UI 只能由 CostResult 讀取費用，禁止再算另一套價格。
19.3 狀態與資料流
AppState = {route, draft, activePlanId, catalogStatus, catalogVersion, candidates, activeArchitecture, usage, costResult, comparisons, settings, uiStatus, dirty, errors, lastComputedRevision}。
dispatch SET_FIELD → revision++ → validate → recommend 或 reprice → 更新 UI。架構、費率、用量或設定改變後 invalidate 依賴結果。非同步 catalog loading 採 request ID / abort controller，忽略較舊回應避免覆蓋新選擇。計算量大則分批／Web Worker（選配，不允許漏結果或凍結 UI）；若使用 worker 必須可取消並回報進度。
19.4 效能目標與相容
- 首次載入核心 HTML/CSS/JS 原始檔合計目標 ≤ 500 KiB（不含價格檔），初始必要 JSON ≤ 500 KiB；按選擇 lazy load region/catalog，不在首頁拉取整個雲端價目表。
- 用性能測試記錄裝置與網路條件；基準方案 100 計價項重新計算 p95 < 200ms（中階近年桌機、100 次），候選搜尋 500 案 < 2s 或以進度/分批處理，避免卡死；目標非保證所有裝置實測相同。
- 支援近兩個主要版本 Chrome/Edge/Firefox；Safari 當前主版本、Android/iOS mobile 照主要流程驗收。瀏覽器缺 LocalStorage/下載可提供明確替代。
- 匯入單檔 ≤ 5 MiB、最多 20 plans、100 nodes/300 edges、500 pricing lines/plan、字串長度≤ 2048（長內容獨立受限），錯誤輸入拒絕。依 catalog size 與環境測試調整，不信任檔案類型／內容。
- 依賴不得使用外部追蹤 SDK、analytics、remote font 減少隱私與載入問題。使用本地資產、自製圖示或合規授權，來源記錄。網站可用本地 JS/CSS/JSON 檔案，不聲稱完整離線 PWA。
20. 前端安全、隱私、資料匯出
- 免登入；不要求使用者輸入 AWS access key、GCP service account、Azure client secret、SSH private key、真實帳號、付款卡或個資；不可將雲端憑證提交 public repo。Hosting provider 仍可能有基本網路日誌，不能承諾完全沒有 IP/log。
- 預設不發送輸入與保存方案至伺服器（只有靜態資源請求）。禁止第三方追蹤；外站連結需使用者主動開啟。
- 以 createElement/textContent 設文字；不把資料填入 innerHTML、SVG 外部 URL、inline handler 等危險位置；不 eval 或動態執行模板。輸入 URL allow-list scheme/domain as appropriate，外連 rel=noopener noreferrer。
- 檢查 JSON 結構、資料大小、有限數、日期、引用、prototype pollution、路徑跳脫，reject invalid/unknown fields for security-critical fields；不自動從匯入 URL 抓取資源。
- CSP 可用 meta policy（例如 default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'；style/img/connect 適配實際本地資產），不聲稱 GitHub Pages 提供自訂 response header；能在 HTML 及部署測試中核對的措施才宣稱。
- CSV 遵守 quotation/embedded newline/escape；防 spreadsheet formula injection：可控文字去除 leading whitespace 檢查 =,+,-,@ 或控制字元；以單引號文字化、不破壞合意數字欄；UTF-8 BOM 可選。SVG 只生成合法節點屬性與純文字，無 script、foreignObject、external links。
- Print PDF 使用瀏覽器列印對話框＋print stylesheet，非伺服器生成 PDF。報告檔名可 sanitize，避免路徑穿越；Blob URL 用完 revoke。
- 明確免責：成本僅估算、實際帳單依供應商與資格、促銷、使用量、匯率／稅、支援方案與服務條款；模板需獨立驗證，不構成代部署／合規認證。
- 任何所謂資安檢查只分析使用者方案，不主動掃描第三方主機。
21. 測試、驗收與 Golden Cases
所有算例皆為 synthetic fixture，不是對 AWS/GCP/Azure 的報價。單元測試以 ES module + 自製 assert/fixtures 於 tests/index.html 執行，必要時 CI 可用 JS runtime 跑純函式測試但網站沒有任何 build step。
21.1 計價數值驗收
Test	輸入	預期
P01 VM	2 × 730h × $0.02/h	$29.20
P02 tiers	前 100 GB $0.10/GB，後 50 GB $0.05/GB，150 GB	$12.50（graduated）；若 volume $7.50
P03 requests	2,000,000 次；每 1M $0.40	$0.80
P04 storage	100 GB-month × $0.02 + 10,000 GET × $0.004/1k	$2.04
P05 data units	100,000 pageviews × 1 MB	100 GB（十進位）
P06 CDN	100 GB cacheable，hit=0.8，origin refresh=0	end user 100 GB；origin 20 GB，不是 120 GB end user
P07 NAT	100GB × $0.05 + 730h × $0.04	$34.20；若另有合法 egress meter，另計一次
P08 serverless	1M requests × 200ms，1 GiB，200,000 GiB-s；$0.00001/GiB-s + $0.20/1M requests	$2.20；非 CPU meter 的額外假設不計
P09 AI	2M input × $1/1M + 0.5M output × $4/1M	$4.00
P10 GPU	2 GPU × 100h × $1/h + VM $50，GPU 非內含	$250；若整機含 GPU 不重複加
P11 eligible free	q=150GB，已確認同 scope 100GB free，$0.10/GB	$5；eligible unknown/default off = $15
P12 aggregate	同 account meter 2 resource 各 80GB；共享 100GB free	$6（160−100=60GB × $0.10），非 $0
P13 fixed/min	fixed=$2, usage=$1, minUsageFee=$5	$7；若 minTotal=$5 則 $5
P14 missing	確定 $10 VM + 未知必要 egress	已知小計 $10、total=null、不能排名
P15 explicit zero	Verified 免費服務條件成立且 rate=0	成本為 0，非 missing
P16 inactive	未啟用 DB 且無 DB 需求	無 DB line 或 inapplicable，不列缺價
P17 zero & fixed	0 使用量，但有 $8 monthly fixed	$8，非 $0
P18 scope	monthly $20、annual $12、one-time $100	月均 $21；第一年 $352；不可重複計
P19 currency/tax	未稅 $10、FX=32、已知 taxable 5%（示範）	稅後 $10.50 / TWD336；稅未知顯示未稅
P20 capacity	600 peak RPS，實測安全 250 RPS/instance	3 instances；N+1 容錯需要能失去一台仍滿足負載
P21 TCO	setup $500 + 12×$100 + annual $12，month1 到期	第一年 $1712；同假設 36 月 $4136、60 月 $6560
P22 power	200W × 730h × PUE1.2 × $0.1/kWh	$17.52
P23 tier validation	tiers overlap、負值、unit mismatch	reject；不回傳假金額
P24 stale	verifiedAt 超過 freshnessDays	stale 歷史估算，非正式排名
P25 expiration	price 生效日未到或過期	不能當有效報價
P26 zero base compare	base $0，另一方案 $10	絕對差 $10，percent 不適用
P27 partial optional	選配 WAF 已啟用但缺價	total=null；若明確未選不算
P28 duplicate flow	同 meter + 同 flow segment 兩次輸入	dedupe 或 validation error，不雙計
P29 free quota exceeded	free quota=100GB、hard cap=100GB、需求150	blocked，不推薦可行免費
P30 cached AI	1M normal input、0.5M cached 各不同 meter	分別計費；總 input 定義避免重複
P08 註：1M × 0.2 秒 × 1 GiB = 200,000 GiB-seconds，按指定測試費率，不含任何其他 meter；實際 serverless 仍依各平台 schema。P30 以一般輸入 $1/1M、cached $0.20/1M 作 fixture，預期 $1.10（無 output）。
21.2 功能與安全驗收（Given / When / Then）
ID	Given / When	Then
A01	靜態 HTML 需求、按生成	不配置 VM/DB，顯示 HTTPS 與適用託管
A02	React SSR／Node 動態會員	需 runtime/auth/DB 或明確替代，不能把純 Pages 推為完整方案
A03	DB persistent、container	加持久服務，顯示 backup
A04	Multi-zone 與指定台灣	分 zone、HA 相關付費；區域服務未知則 pending，不自動出境
A05	相同 workload，三雲同 tier	完整且同等可比較；展開 meter 及資料來源
A06	不同區域/HA/CPU 架構或 user vs verified	顯示差異，不能直接正式排名
A07	$0 預算，選動態需要 DB	不宣稱免費；列資格／缺價，需確認
A08	剛性預算不足	列超支及可行替代，不刪必要安全/HA
A09	修改流量 2×	固定費不乘 2；階梯重新分段
A10	增加/刪除圖節點	dependency 檢查，費用與圖同步，undo 回一致
A11	輸入量 blank/-1/NaN/Infinity	明確錯誤；不變成 0、不恢復過期總價
A12	無 catalog/404/corrupt manifest	錯誤與重試，草稿仍在；不假裝價格已載入
A13	兩次快速切區域	舊非同步回應不能覆蓋新選擇
A14	儲存、reload、clone、delete	數據正確，刪除確認，保留其他應用 storage
A15	LocalStorage disabled/full	可試算並匯出；明確未保存
A16	匯出 JSON 再匯入	需求、價格快照、結果重現，版本一致；舊版本可 migration
A17	未知 schema／循環／過大檔／prototype keys	拒絕與明確提示，不覆蓋既有計畫
A18	輸入 HTML/JS、惡意 SVG、CSV 公式	不執行、不外連，CSV 文字化
A19	下載 deployment.md／Compose	僅支援的模板、placeholder、清理和費用警示；無秘密
A20	Terraform 範本不支援所選 region	不生成可直接部署的假範本；顯示 unsupported
A21	DB 公開、安全檢查	fail/high 或 blocker；unknown 不算 pass
A22	360px/768px/1440px、鍵盤操作	無主頁 horizontal overflow；表格獨立捲動；所有核心流程可用
A23	EN locale 切換與 print	欄位與費用不遺失、報告警示保留、單位一致
A24	GitHub Pages repository subpath	靜態資產、JSON、hash links、重整、深層分享 URL 正常
A25	無登入、封鎖第三方 network	核心計算、保存／匯出仍正常（本網站 assets 除外）
A26	官方 catalog 過期、API更新失敗	舊版保留、stale 明示；不套錯地區與 SKU
A27	任何 verified SKU	source/region/date/原始單位及計算過程可追溯
A28	TCO on-prem 缺電價或人力	顯示已知現金流、總 TCO null，不宣稱更便宜
A29	免費託管商業資格未知	pending，不標合格；顯示條款限制
A30	GPU 需求但未知 VRAM/吞吐或配額	pending；禁止保證容量、庫存與 SLA
A31	命令注入字串作 domain、port、CIDR	拒絕；輸出下載檔不含任意命令
A32	調整價格 override	顯示 user status，還原可回原 snapshot；不可竄改 verified 原值
A33	P0 三種基準 × 三雲官方 calculator	同配置、同幣別、同用量逐項核對，差異有證據或標未完成
A34	匯出報告含缺價、未稅或 demo	所有未知項與 flags 於列印／CSV/JSON 保存
A35	切換語言／區域／幣別	保留資料意義，重新估價且顯示 FX 日期，不把美元數字當台幣
A36	P2 拖曳與鍵盤等效操作	兩種操作皆可完成節點、連線與修改，圖與費用一致
驗收記錄包含測試 ID、版本、輸入 fixture、期望／實際、PASS/FAIL/BLOCKED、日期、環境、證據。不能只寫「已完成」而沒有執行結果。所有 P0 核心測試通過、無 critical/high blocker、至少 3 種螢幕驗證、官方資料與 demo 清楚分離才允許 release。
22. 開發順序、里程碑與交付物
階段	目標與功能清單	完成定義
P0-A foundation	repo、HTML shell、CSS responsive、routing、state、data schemas/fixtures、core tests	hash route、catalog、strict validation、有可重現 demo
P0-B architecture	需求精靈、技術堆疊、AWS/GCP/Azure core mappings、台灣區域、static/VM/managed app/container/SQL、免費教育替代、SVG	核心規則與整合測試通過，理由可追溯
P0-C cost/release	基礎全部必要 meters、linear/tiers/fixed/bundle/free eligibility、missing/verified status、比較、存檔、JSON/CSV/報告列印、GitHub Pages	§15.2 覆蓋與官方核對成功才可正式價格版；否則清楚 Demo release
P1	預算反推、CDN/WAF/LB/NAT/backup/auth/monitoring 細化、HA、流量與容量、FinOps、資安檢查、基礎部署 SOP、英文	P1 驗收，必需成本不能省略，region 與 HA 正確
P2	VPS/PaaS/BaaS 與免費 host 擴充、On-prem、1/3/5 年 TCO、拖曳設計器、部署範本（Compose/Nginx）、進階報告、價格維護試行	各新增 provider 以實際可驗證覆蓋逐個開放；TCO、圖、範本完整測試
P3	AI/GPU/K8s、承諾/Spot、Terraform、GitHub Actions catalog 更新、進階服務	經專屬 pricing models/模板驗證；能回滾並通過更新中斷測試
P0 原則：就算基礎成本頁只實作核心服務，選中的架構仍必須列出所有必需但未支援的 meter，總成本不得忽略。正式價格一項不全就標 partial；不為了達成「P0」簡化不符合的需求。
每一階段交付：完整可執行靜態 source、資料/schema、測試、README、change log、驗收矩陣、未完成問題與假設清單、依賴及素材授權清單。對使用者友善而非只輸出開發文件。
建議開發節奏：完成單元測試／fixture → 核心引擎 → UI → 真實資料 → integration/mobile/Pages 執行 → review。每個 PR 聚焦單一目的，不允許引入後端或擅自更換框架。
23. GitHub Pages 部署與維護
1. 建立公開 repository（名稱建議 clouddeploy-planner），放相對 import/asset paths，不使用以 / 開頭的專案資源 URL。加入 .nojekyll；可用 404.html 指引至 index.html，不用重寫特定 server 路由。
2. 本機測試：在 repository root 執行 python -m http.server 8000（只是本機靜態伺服器，可用其他靜態 server），瀏覽 http://localhost:8000/ 及 tests/index.html。ES module/fetch 不用 file://。
3. GitHub Settings → Pages → Deploy from a branch → main / root（或使用官方 Pages workflow）；避免提交完整巨型 raw price catalog。
4. 部署網址格式 https://<user>.github.io/clouddeploy-planner/；檢查 hash 深層連結/重整、JSON MIME/載入、瀏覽器 Console 無新錯誤、HTTPS、mobile。替換 <user> 不是要求使用者分享帳號密碼。
5. 透過 Git tag/release 記錄 catalog/engine 版本；若部署失敗 revert 到已驗證 commit。更新資料時確保 asset/cache 版本，避免 manifest 與舊 JSON 混合，遇 mismatch 顯示重試。
6. GitHub Pages 有靜態網站大小／流量／發布限制，不能用於商業 SaaS／交易或敏感資料；本專案定位免費教育或作品集，若超限／商用需更換合適主機。不要將限制當永久免費或保證無費用。
7. README：用途、功能、安全/隱私聲明、資料日期、demo vs verified、部署、如何編輯 JSON 新增供應商、如何跑測試、已知限制、報告 bug 與官方參考。
24. 官方資料與參考入口
查閱日期：2026-12-20（規劃文件；非逐 SKU 查價）。網站中各服務與費率仍應逐項附官方來源與核對日。
- GitHub Pages limits：https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
- AWS Taipei Region：https://aws.amazon.com/blogs/aws/now-open-aws-asia-pacific-taipei-region/
- AWS Price List Bulk API：https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/using-the-aws-price-list-bulk-api.html
- AWS public price files：https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/using-the-aws-price-list-bulk-api-fetching-price-list-files-manually.html
- AWS price dimensions：https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/finding-prices-in-service-price-list-files.html
- Google Compute Engine locations：https://docs.cloud.google.com/compute/docs/regions-zones
- Google Cloud Billing Catalog API：https://docs.cloud.google.com/billing/v1/how-tos/catalog-api
- Google Cloud SKU list：https://docs.cloud.google.com/billing/docs/reference/rest/v1/services.skus/list
- Azure region list：https://learn.microsoft.com/en-us/azure/reliability/regions-list
- Azure Retail Prices API：https://learn.microsoft.com/en-us/rest/api/cost-management/retail-prices/azure-retail-prices
- 各雲官方 calculator 入口見 §15.1；其餘服務與供應商需開發時核實。
25. AI Coding 工作指令與最終 Definition of Done
將以下內容連同本文件給 Codex、Claude Code 或其他 AI coding assistant：
依照 spec.md v2.0 實作 CloudDeploy Planner。這是個獨立的免費教育/作品集純前端規劃工具，不是實際雲端管理 SaaS。只使用 HTML/CSS/原生 JavaScript ES Modules/JSON/SVG，支援 GitHub Pages 子路徑；不可增加 React/Vue/Node 後端、資料庫、登入、收集資料、付費 API 或雲端憑證依賴。先讀完整規格，列出 P0-A/B/C 的功能需求與驗收對照，再建專案目錄。先做 JSON contract、demo fixtures、嚴格驗證、cost/rules 純函式及數值測試，再實作 UI 與架構圖；不能只產生漂亮的靜態 mockup。所有價格明列來源、日期、SKU、region、unit、status；未查證價格用 demo/missing，禁止編造供應商報價。任何必要費用或已選費用未知，總額 null，不可排名或聲稱符合預算。所有表單、比較、下載及本機保存皆要真的可用。建立 README、測試 runner、驗收記錄，從 P0 開始逐階段提交；測試通過並輸出結果後才進後續階段。每階段說明實作、限制、未完成項和下一步，不刪減必要驗收條件。真實價格資料需逐筆核對且完成 §15.2；未能驗證則先保留明顯 demo 模式。不得在此工具中執行雲端部署、下載密鑰、建立付費資源或自動運行產出的命令。

完成條件：
- [ ] 需求 → 可行架構／理由 → 成本 → 四種結果狀態 → 比較 → 方案保存／報告，核心流程完整。
- [ ] P0 AWS/GCP/Azure 各核心案例有資料覆蓋矩陣，已核對或明確 demo/missing。
- [ ] 台灣優先區域、SKU 可用性、地域限制與用量缺失正確處理。
- [ ] 正式與 demo／手動／過期／部分估算視覺上可辨，所有價格可追溯。
- [ ] 費用與架構同步、所有必要與選配服務均計入或標未計。
- [ ] 階段相關 golden/acceptance tests 有實際記錄；安全輸入及 mobile/keyboard 檢查通過。
- [ ] 可在 GitHub Pages 執行，無需要另架 API/server、無秘密金鑰、無個資收集。
- [ ] P1–P3 功能按照里程碑逐項交付，不將待做、draft 或未驗證能力寫成已完成。
本版本取捨：採用方案 C 的完整功能藍圖，且先交付三雲基礎 P0，再擴充 VPS/自建、FinOps、IaC 與 AI；不是一次開發所有服務。AWS/GCP/Azure、其它供應商的即時價格與配額未在此文件內完整驗證，應依發佈品質門檻建立正式資料。所有例價與匯率均僅供開發測試；平台正式帳單依實際條件為準。