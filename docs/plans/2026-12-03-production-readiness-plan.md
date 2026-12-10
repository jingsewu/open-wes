# Open WES 生产就绪计划

> **文档类型：** 战略与执行计划（非代码实现计划）
> **版本：** v1.0
> **日期：** 2026-12-03
> **适用仓库：** `jingsewu/open-wes`（核对分支：`fix/inbound-accept-face`）
> **关联文档：** [Open WES 推广计划](./2026-12-03-go-to-market-plan.md)

**目标：** 在 8-10 周内把 Open WES 从"可演示"推进到"可交付第一个真实生产客户"，并建立可复用的上线方法。

**范围：** 安全、可靠性、质量、产品化、组织信任五条线。**不包含**新业务功能开发（多租户、完整 WMS、移动端、K8s 化均不在本期）。

**投入假设：** 1-2 名熟悉代码的工程师全职投入；外部依赖（客户现场、设备、DNS）按 1 周缓冲计算。

**证据基线（2026-12-03）：**

- GitHub：337 stars / 44 forks / 7 open issues / 最新 release `v1.0.0`。
- Gitee 镜像：7 stars / 10 forks，最后推送 2026-08-15（落后 GitHub 约 3 个月）。
- `www.openwes.top` 与 `docs.openwes.top`：阿里 DNS 与 doh.pub 均返回 NXDOMAIN。
- 后端测试类 95 个，其中 `modules-plugin` 38 个、`modules-wes` 26 个；`modules-gateway`、`modules-search` 为 0。
- `.github/workflows/` 仅 3 个 workflow，无 build/test 流水线；`e2e-tests/README.md` 提到的 `smoke-test.yml` 不存在。

---

## 1. 结论

核心业务链路已经具备：入库（计划/收货/上架）、出库（计划/波次/拣选）、库存、盘点、任务、设备代理、打印、工位、脚本插件、AI 生成、监控、Liquibase、4 条 E2E。项目不是"能不能用"，而是"敢不敢让客户把库存和生产押上去"。

真正的差距集中在三件事：

1. **安全边界**：网关可被绕过、AI 生成 SQL 直接执行、默认口令和密钥、聊天窗 XSS。
2. **运维保障**：没有备份/恢复演练、没有 CI 测试门禁、核心域测试薄、没有操作审计、没有升级/回滚制度。
3. **信任材料**：demo/docs 域名不可用、仓库内没有用户/部署/设备接入文档、多租户宣传与实现不一致。

**执行顺序：P0 → P1 → 设计伙伴 → P2 → 规模化。** 功能继续加，边际收益低于把这三层补齐。

### 1.1 生产就绪定义（Definition of Done）

一个客户可以上生产，必须同时满足：

- [ ] 外部只暴露 80/443；网关是唯一入口；直连内部端口不可达。
- [ ] 没有默认口令/硬编码密钥；AI 生成 SQL 不可执行写操作；XSS 已修复。
- [ ] 每日备份 + 至少一次成功的恢复演练；RTO/RPO 有书面承诺。
- [ ] CI 在 PR 上必跑 build + 单测 + 4 条 E2E；核心域金路径有集成测试。
- [ ] 有操作审计、升级/回滚手册、监控告警与 runbook。
- [ ] demo 与 docs 可访问；quickstart 在干净机器上可复现。
- [ ] 有 1 个设计伙伴 + 1 份上线/回滚 SOP + 1 份 UAT 记录。

### 1.2 时间表

| 阶段 | 周期 | 工作量（人日） | 出口条件 |
|------|------|----------------|----------|
| Phase 0 准备 | Day 0-1 | 2-3 | 部署拓扑、密钥清单、`.env.example` 确定 |
| Phase 1 P0 安全 | Week 1-2 | 8-12 | 外部扫描/绕过/注入/XSS/密钥扫描全部通过 |
| Phase 2 P1 可靠性 | Week 3-5 | 17-26 | 恢复演练成功、CI 绿、核心域测试通过 |
| Phase 3 P2 产品化 | Week 6-9 | 20-30 | demo/docs 在线、文档包、设备矩阵、导入工具 |
| Phase 4 P3 组织与首客 | Week 10+ | 持续 | 设计伙伴上线、案例、治理文件 |

---

## 2. 现状盘点

### 2.1 已具备的能力

| 能力 | 证据 | 成熟度 |
|------|------|--------|
| 入库 | `InboundPlanOrder`、`AcceptOrder`、`PutAwayTask` | 可用，E2E 覆盖收货 |
| 出库 | `OutboundPlanOrder`、`OutboundWave`、`PickingOrder` | 可用，E2E 覆盖管理与工位拣选 |
| 库存 | `wes-stock`、容器/库位/批次 | 可用，缺并发/幂等回归 |
| 盘点 | `StocktakeOrder/Task/Record` | 可用，E2E 覆盖 |
| 任务编排 | `wes-task`、`OperationTaskTypeEnum` | 可用 |
| 设备代理 | `wes-ems-proxy`、`ContainerTask`、`EmsLocationConfig` | 可用，缺设备兼容矩阵 |
| 打印 | `wes-printer`、打印配置/模板/记录 | 可用 |
| 工位 | `modules-station`、收货/拣选/盘点工位 | 可用 |
| 脚本插件 | `script-plugin-api/core/runtime`、workbench | 可用，差异化能力 |
| AI | `modules-ai`、DeepSeek 接入、AI 生成插件 | 可用，安全未收口 |
| 监控 | Prometheus/Grafana/Loki/AlertManager | 已接入，告警未演练 |
| 数据库迁移 | Liquibase changelog | 规范，缺回滚演练 |
| E2E | 4 条 Playwright 场景 | 可用，未进 CI |
| 国际化 | zh-cn / en-us | 可用，README 有 ja 但 UI 无 |

### 2.2 生产就绪自评

| 维度 | 状态 | 依据 |
|------|------|------|
| 安全 | 红 | 网关可绕过、AI SQL 直执行、默认口令、XSS |
| 可靠性 | 红 | 无备份/恢复演练、单点、无 HA |
| 质量 | 黄 | 有测试与 E2E，但无 CI 门禁，核心域覆盖薄 |
| 交付 | 红 | demo/docs 不可用，无用户/部署/设备文档 |
| 组织 | 红 | 巴士因子=1，无 SECURITY.md/roadmap/支持模式 |

---

## 3. 差距清单（Gap Register）

### 3.1 P0：不修不能对外部署

> 下表列出的默认口令仅用于定位问题；修复完成后应从文档、仓库和镜像中移除。

| ID | 差距 | 证据 | 风险 | 修复方向 | 验收标准 | 工作量 |
|----|------|------|------|----------|----------|--------|
| SEC-01 | 网关可被绕过 | `docker-compose.prod.yml` 暴露 wes:9010、station:9040、mysql:3306、redis:6379、nacos:8848；`SecurityConfiguration.java:54` 为 `.anyRequest().permitAll()` | 任何人直连 9010/9040 绕过登录与权限；数据库/缓存/Nacos 裸奔 | 只暴露 80/443；内部端口绑 `127.0.0.1` 或删除 `ports`；网关唯一入口；网络分段 | 外部扫描仅 80/443；直连 9010/9040/3306/6379/8848 超时/拒绝 | 2-3d |
| SEC-02 | AI 生成 SQL 直接执行 | `DatabaseSchemaServiceImpl.java:86` 把模型输出交给 `jdbcTemplate.queryForList`；`AiChatServiceImpl.java:130` 调用 | 提示注入可 `DROP`/拖库/写数据 | JSqlParser 仅 SELECT；只读 DB 账号；30s 超时；1000 行上限；生产可关闭 | `DROP/DELETE/UPDATE/INSERT/INTO OUTFILE/多语句` 全部拒绝；正常 SELECT 可用 | 2-3d |
| SEC-03 | 默认口令与密钥 | `JwtUtils.java:23` 兜底密钥；`initdb.d/nacos_config.sql` 与 compose 中 MySQL `root/root`、Nacos `nacos/nacos`、Redis 无密码；`User.java:53` 默认密码 `123456`；`UserController.java:71` 重置为 `123456`；`init_user.sql` 初始化 admin | 被扫描即失守；客户数据泄露 | 全部走环境变量/Secret；启动 fail-fast；MySQL 最小权限业务账号；Redis `requirepass`；Nacos 开鉴权并升级；强制首登改密 | 仓库内 grep 默认密钥为空；`admin/123456` 登录失败；gitleaks/trufflehog 通过 | 2-3d |
| SEC-04 | 聊天窗 XSS + token 可被 JS 读取 | `Chatbot.tsx:102` 对用户消息用 `dangerouslySetInnerHTML`；`requestInterceptor.ts:21` 从 localStorage 取 JWT | XSS 可窃取 token、冒充用户 | ReactMarkdown + rehype-sanitize；移除 `dangerouslySetInnerHTML`；加 CSP；评估 httpOnly cookie | `<img src=x onerror=alert(1)>` 按文本渲染；CSP 生效；XSS 用例进 E2E | 1-2d |

### 3.2 P1：能上线，但撑不住真实运营

| ID | 差距 | 证据 | 风险 | 修复方向 | 验收标准 | 工作量 |
|----|------|------|------|----------|----------|--------|
| OPS-01 | 无备份/恢复/HA | 仓库无备份脚本；单 MySQL/Redis/Nacos standalone | 数据丢失不可恢复；单点故障停线 | 每日全量+binlog；异地存放；Redis AOF；主备；季度恢复演练 | 恢复演练成功；RTO≤2h、RPO≤15min 有记录 | 3-5d |
| CI-01 | 无测试门禁 | `.github/workflows/` 仅 3 个；`deploy.yml` 是同步 Gitee；无 build/test | 回归靠人肉，合并即风险 | PR 跑 build+单测+4 E2E+`lint:amis`；master 必需检查 | PR 失败即阻断；README 有 CI badge | 2-3d |
| QA-01 | 核心域测试薄 | 95 个测试类，plugin 38、wes 26；gateway/search 0 | 库存扣减/分配/幂等出错即事故 | 补入库/出库/库存金路径集成测试；并发/重复请求用例 | 核心域行覆盖≥60%；金路径测试进 CI | 5-8d |
| OPS-02 | 操作审计缺失 | 业务域无通用 OperationLog/AuditLog；仅插件平台有审计 | 无法追责/等保不过 | 统一审计切面/事件；落库+查询页 | 增删改/取消/重置密码均有记录 | 3-4d |
| OPS-03 | 升级/回滚无制度 | 有 Liquibase，无 release/回滚演练 | 升级失败无法快速恢复 | 语义化版本；迁移演练；回滚脚本；灰度 | 预发演练通过；回滚≤30min | 2-3d |
| OPS-04 | 监控告警未收口 | 仓库 compose 中没有 kafka 服务，但 `kafka-exporter` 指向 `kafka:9092`；无告警演练 | 故障发现靠客户电话 | 修 target；加服务/5xx/DB/Redis/任务积压告警；写 runbook | 测试告警能触发；runbook 可执行 | 2-3d |

### 3.3 P2：产品化与交付

| ID | 差距 | 证据 | 风险 | 修复方向 | 验收标准 | 工作量 |
|----|------|------|------|----------|----------|--------|
| PROD-01 | demo/docs 不可用 | `www.openwes.top`、`docs.openwes.top` NXDOMAIN | 新用户无法验证，推广无落地页 | 恢复域名或换新域名；部署 demo+docs；uptime 监控 | demo/docs 200；quickstart 可复现 | 3-5d |
| PROD-02 | 文档不在仓库 | `docs/` 只有内部规范 | 交付依赖个人；伙伴无法自助 | quickstart/deployment/device/operations/upgrade/troubleshooting | 新工程师 1h 内部署成功 | 5-8d |
| PROD-03 | 多租户宣传与实现不一致 | `CONTRIBUTING.md` 写 multi-tenant；`modules-wes` 无 tenantId/租户过滤（`u_user` 仅有 tenant_name） | 客户预期错位；售前承诺无法交付 | v1 明确"单租户/多仓库"；或补 tenant_id 隔离 | README/CONTRIBUTING 口径一致 | 0.5d 或 2-3w |
| PROD-04 | 无设备兼容矩阵/模拟器 | `ems-proxy` 有，但无认证清单/模拟器 | 售前无法回答"支持哪些设备"；测试依赖真机 | 列协议/品牌/版本/限制；提供 HTTP 模拟 EMS | 模拟器进 demo/E2E；矩阵可对外 | 3-5d |
| PROD-05 | 无数据迁移/报表工具 | 无旧 WMS/ERP 导入工具；报表弱 | 上线周期长；客户不信任 | CSV/Excel 模板+校验+幂等导入；基础报表 | 1 万 SKU/库位/库存 5min 内导入 | 5-8d |
| PROD-06 | i18n 与宣传不一致 | `client/src/locales/` 仅 zh-cn/en-us；README 有日文 | 海外客户体验落差 | 补 ja/ko 或删除宣传；检查硬编码文案 | locale 覆盖率检查通过 | 2-3d |

### 3.4 P3：组织与商业信任

| ID | 差距 | 证据 | 风险 | 修复方向 | 验收标准 |
|----|------|------|------|----------|----------|
| ORG-01 | 巴士因子=1 | 553 次提交中 543 次为 Kinser；contributors 4 人 | 客户担心项目停更 | 2-3 名维护者；公开 roadmap；治理规则 | 至少 1 名外部 maintainer；roadmap 公开 |
| ORG-02 | 无安全披露/依赖治理 | 无 `SECURITY.md`、Dependabot、SBOM；Spring Boot 3.2.2、Nacos 2.0.0、React 17 偏旧 | 漏洞响应慢；供应链风险 | SECURITY.md；Dependabot；CycloneDX SBOM；升级计划 | 披露流程上线；依赖扫描无 critical |
| ORG-03 | 无支持/SLA 模式 | 仅 QQ 群/Issue | 生产客户夜间无人响应 | 社区支持 vs 商业支持分层；SLA/升级路径 | 支持页/报价单可对外 |

---

## 4. 执行计划

### Phase 0：准备（Day 0-1）

**Task 0.1 建立生产基线清单**

- 盘点所有对外端口、账号、密钥、定时任务、外部依赖（Nacos、MySQL、Redis、Kafka、AI API、OAuth）。
- 产出：`docs/ops/production-inventory.md`（不提交真实密钥，只写变量名/来源）。
- 验收：每个密钥都有 owner、轮换周期、存放位置。

**Task 0.2 确定部署拓扑**

- 目标拓扑：`Internet → 443/80 反代 → gateway:8090 → wes/station（内网）`；MySQL/Redis/Nacos 仅内网。
- 产出：拓扑图 + 防火墙/安全组规则 + 端口矩阵。
- 验收：任何人能按图说清"哪个端口对谁开放"。

**Task 0.3 建立 `.env.example` 与配置校验**

- 新增 `.env.example`，列出 `MYSQL_ROOT_PASSWORD`、`MYSQL_APP_PASSWORD`、`REDIS_PASSWORD`、`JWT_SECRET`、`NACOS_AUTH_*`、`AZURE_CLIENT_SECRET`、`DEEPSEEK_API_KEY` 等占位符。
- 在启动脚本/配置类加 fail-fast：检测到默认值或空值直接拒绝启动。
- 验收：`docker compose --env-file .env.example up` 因占位符未替换而明确报错。

### Phase 1：P0 安全（Week 1-2）

#### Task 1.1 收敛网络暴露（SEC-01）

**Files:**
- Modify: `docker-compose.prod.yml`
- Modify: `docker-compose.yml`
- Create/Modify: `deploy/nginx/openwes.conf`（或现有前端 nginx 配置）
- Create: `docs/ops/network-topology.md`

**Steps:**

1. 删除 `mysql`、`redis`、`nacos`、`wes-server`、`station-server` 的宿主机 `ports` 映射；需要被同网络服务访问的改用 `expose`。
2. 仅保留 `frontend` 的 `80:80`（生产再加 `443:443`）；由 nginx 将 `/gw`、`/api` 反代到 `gateway-server:8090`。
3. 若工位客户端必须直连 `station-server`，改为 VPN/专线/内网 VLAN，不暴露公网。
4. 在云安全组/主机防火墙只放行 80/443 和运维白名单（SSH 限 IP）。
5. 把 `SecurityConfiguration.java:54` 改为显式白名单 + `anyRequest().authenticated()`，作为网关之外的纵深防御；先盘点内部服务调用，避免误伤 Dubbo/健康检查。**注意：** 如果 wes-server 目前没有 JWT 过滤器，直接开 `authenticated()` 会导致全站 401；应先以网络隔离为主，再补 resource-server/JWT filter，最后切换。
6. 用外部机器执行端口扫描，记录结果。

**Acceptance:**

- 外部 `nmap` 仅见 80/443。
- 直连 `http://host:9010`、`:9040`、`:3306`、`:6379`、`:8848` 全部超时/拒绝。
- 通过网关的登录、业务请求、工位请求均正常。

#### Task 1.2 密钥与默认口令（SEC-03）

**Files:**
- Modify: `server/modules-user/user-api/src/main/java/org/openwes/user/api/utils/JwtUtils.java:23`
- Modify: `server/server/wes-server/src/main/resources/bootstrap.yml`
- Modify: `initdb.d/nacos_config.sql`（仅把默认口令改为占位符；该文件只在 MySQL 首次初始化时生效，存量环境通过 Nacos 控制台或迁移脚本更新）
- Modify: `docker-compose.yml`、`docker-compose.prod.yml`
- Modify: `server/server/wes-server/src/main/resources/db/sql/init/user/init_user.sql`
- Modify: `server/modules-user/user/src/main/java/org/openwes/user/domain/entity/User.java:53`
- Modify: `server/modules-user/user/src/main/java/org/openwes/user/controller/controller/UserController.java:71`

**Steps:**

1. `JwtUtils` 去掉 `: sanandxuan` 默认值，改为 `@Value("${JWT_SECRET}")`；为空/长度不足直接启动失败。
2. MySQL：root 只用于初始化/迁移；应用使用 `openwes_app` 账号，仅授予 `openwes` 库的 `SELECT/INSERT/UPDATE/DELETE`；Liquibase 用独立迁移账号（或启动时临时提权），不要让运行时账号长期持有 DDL。
3. Redis：`command: redis-server --requirepass ${REDIS_PASSWORD}`；所有 Nacos/Redisson 配置改用 `${REDIS_PASSWORD}`。
4. Nacos：开启鉴权，修改默认 `nacos/nacos`；升级到受支持的 2.x/3.x 版本；只在内网。
5. 默认 admin：首次登录强制改密；`resetPassword` 改为生成随机临时密码并强制下次修改；初始化 SQL 不再写死默认密码哈希。
6. 轮换历史泄露的 Azure / ZhipuAI / Pinecone key（确认旧 key 已失效，不只替换占位符）。
7. 加入 gitleaks/trufflehog 到 CI。

**Acceptance:**

- `grep -R "sanandxuan\|root/root\|nacos/nacos\|password: null"` 在部署配置中无命中。
- 新环境用 `admin/123456` 无法登录；首次登录必须改密。
- gitleaks 扫描通过。

#### Task 1.3 AI SQL 安全（SEC-02）

**Files:**
- Modify: `server/modules-ai/ai-core/src/main/java/org/openwes/ai/core/service/impl/DatabaseSchemaServiceImpl.java:86`
- Modify: `server/modules-ai/ai-core/src/main/java/org/openwes/ai/core/service/impl/AiChatServiceImpl.java:130`
- Create: `server/modules-ai/ai-core/src/main/java/org/openwes/ai/core/validation/SqlSafetyValidator.java`
- Modify: `server/modules-ai/ai-core/build.gradle`（加 JSqlParser）
- Modify: `server/modules-ai/ai-core/src/main/java/org/openwes/ai/core/controller/AiChatController.java`

**Steps:**

1. 新建 `SqlSafetyValidator`：用 JSqlParser 解析，仅允许单条 `SELECT`；拒绝 `INSERT/UPDATE/DELETE/DROP/ALTER/TRUNCATE/CREATE/GRANT/REVOKE/CALL/LOAD_FILE/INTO OUTFILE/INTO DUMPFILE`；拒绝多语句。
2. `executeSql` 先校验再执行；新增只读 `DataSource`/`JdbcTemplate`（独立账号，只有 `SELECT`），不要复用业务数据源。
3. 设置 `JdbcTemplate.setQueryTimeout(30)` 与 `setMaxRows(1000)`；捕获超时并返回可读错误。
4. 对 `/ai/**` 加限流（如 10 次/分钟/用户）；记录 SQL 审计日志（用户、问题、SQL、是否拒绝）。
5. 加 feature flag：`ai.sql-analysis.enabled`，生产默认关闭，需要时显式开启。
6. 测试用例：`DROP TABLE`、`DELETE`、`UPDATE`、`INSERT`、`SELECT ... INTO OUTFILE`、`SELECT 1; DROP TABLE`、注释绕过、大小写混淆。

**Acceptance:**

- 所有恶意 SQL 被拒绝且不触达数据库。
- 正常 `SELECT` 返回结果；超时/行数上限生效。
- 生产 profile 默认关闭 AI 分析。

#### Task 1.4 XSS 与 Token（SEC-04）

**Files:**
- Modify: `client/src/components/Chatbot.tsx:102`
- Modify: `client/src/utils/requestInterceptor.ts:21`
- Modify: nginx 配置加 CSP

**Steps:**

1. 用户消息改用 `ReactMarkdown` + `rehype-sanitize`；移除 `dangerouslySetInnerHTML`。
2. 加 CSP：`default-src 'self'; script-src 'self'; object-src 'none'; frame-ancestors 'self'`（按实际资源调整）。
3. 评估把 JWT 放 httpOnly + Secure + SameSite Cookie；若短期保留 localStorage，至少确保 XSS 已封堵并加 CSP。
4. 加 E2E：在聊天框输入 `<img src=x onerror=alert(1)>`，断言按文本显示、无弹窗。

**Acceptance:**

- XSS 用例通过；CSP 在响应头可见。
- 401 自动登出、token 过期处理仍正常。

#### Task 1.5 P0 验收

- 外部端口扫描报告。
- 未认证直连 wes/station 的 401/拒绝截图。
- AI SQL 恶意用例测试报告。
- XSS E2E 通过。
- gitleaks/trufflehog 报告。
- **Gate：以上全部通过，才允许公网 demo。**

### Phase 2：P1 可靠性与质量（Week 3-5）

#### Task 2.1 备份与恢复（OPS-01）

**Files:**
- Create: `scripts/ops/mysql-backup.sh`
- Create: `scripts/ops/mysql-restore.sh`
- Create: `scripts/ops/redis-backup.sh`
- Create: `docs/guides/backup-restore.md`
- Create: systemd timer / cron 示例

**Steps:**

1. `mysqldump --single-transaction --routines --triggers --events --set-gtid-purged=OFF`；gzip；文件名带时间戳。
2. 保留 30 天本地 + 90 天对象存储（腾讯云 COS/阿里云 OSS）；上传后校验大小/哈希。
3. Redis 开 AOF `everysec`，每日 `BGSAVE` 并复制 RDB。
4. Nacos 配置定期导出（`/nacos/v1/cs/configs` 或数据库 dump）。
5. 写恢复手册：新机器 → 装 MySQL/Redis → 恢复 → 启动 → 校验（库存汇总、订单数、用户数）。
6. 每季度做一次恢复演练并记录耗时。

**Acceptance:**

- 在干净环境恢复成功；关键表行数与备份时一致。
- RTO ≤ 2h、RPO ≤ 15min（按客户要求调整并写入合同/手册）。

#### Task 2.2 CI 门禁（CI-01）

**Files:**
- Create: `.github/workflows/ci.yml`
- Modify: `README.md` 加 badge
- Optional: `.gitee/workflows/ci.yml`

**Steps:**

1. `backend-test`：Java 17 + `./gradlew test`；需要 MySQL/Redis 的测试用 service containers 或 Testcontainers。
2. `frontend-build`：Node 18 + `npm ci` + `npm run lint:amis` + `npm run build`。
3. `e2e`：`docker compose up -d` + `wait-for-services.sh` + `npx playwright test`；失败上传 trace/screenshot。
4. 在 GitHub 分支保护把以上设为 required checks；master 合并前必须绿。
5. 修掉当前失败的测试；`ignoreFailures` 已是 `false`，确认没有跳过。

**Acceptance:**

- 故意提交一个失败测试，PR 被阻断。
- CI 时长控制在 20 分钟内（缓存 Gradle/npm）。

#### Task 2.3 核心域测试（QA-01）

**Files:**
- Create: `server/modules-wes/wes-inbound/src/test/java/org/openwes/wes/inbound/InboundFlowIntegrationTest.java`
- Create: `server/modules-wes/wes-outbound/src/test/java/org/openwes/wes/outbound/OutboundFlowIntegrationTest.java`
- Create: `server/modules-wes/wes-stock/src/test/java/org/openwes/wes/stock/StockLedgerTest.java`

**Scenarios:**

1. 入库：创建计划 → 收货 → 上架 → 库存增加 → 容器/库位状态正确。
2. 出库：创建计划 → 分配 → 波次 → 拣选 → 发货 → 库存扣减。
3. 并发：同一库存被两个订单同时分配，只有一个成功或按策略拆分。
4. 幂等：重复提交同一收货/发货请求，不重复记账。
5. 盘点：盘盈/盘亏生成调整记录，库存与台账一致。
6. 异常：取消订单/异常上报后，任务与库存回滚正确。

**Acceptance:**

- 金路径测试在 CI 稳定通过。
- 核心域行覆盖 ≥ 60%（用 JaCoCo 统计并设阈值）。

#### Task 2.4 操作审计（OPS-02）

**Files:**
- Create: `server/modules-wes/wes-common/src/main/java/org/openwes/wes/common/audit/OperationLog.java`（若 `wes-common` 没有 JPA 依赖，则新建 `modules-utils/audit` 模块）
- Create: `OperationLogAspect.java`、`OperationLogService.java`、`OperationLogRepository.java`
- Create: Liquibase changeset `db.changelog-20261203.xml`
- Create: 查询 API + 客户端页面（可先只做 API）

**Fields:** `id, user_id, account, warehouse_code, action, resource_type, resource_id, before_json, after_json, ip, user_agent, trace_id, create_time`。

**Steps:**

1. 定义 `@OperationLog` 注解（action/resource）。
2. 切面拦截增删改、取消、重置密码、权限变更；异步落库，避免影响主流程。
3. 敏感字段脱敏（密码、密钥）。
4. 查询接口支持按用户/资源/时间过滤；保留 180 天（可配置）。
5. 补 Liquibase changeset，遵循 `docs/standards/liquibase.md` 的 ADD+MIGRATE+DROP 规则（如涉及）。

**Acceptance:**

- 创建/修改/取消订单、重置密码均产生记录。
- 审计日志不可被普通业务账号修改/删除。

#### Task 2.5 升级与回滚（OPS-03）

**Files:**
- Create: `docs/guides/upgrade.md`
- Create: `docs/guides/rollback.md`
- Create: `docs/ops/release-checklist.md`

**Steps:**

1. 语义化版本；每个 release 附 changelog、迁移说明、已知问题。
2. 生产升级前：备份 → 在副本库跑 Liquibase → 对比关键表 → 预发验证 → 生产灰度。
3. 无状态服务（gateway/wes/station）可滚动；数据库迁移采用向前兼容（先加列、双写/回填、再删列）。
4. 回滚触发条件、回滚步骤、数据回滚边界写清楚；每季度演练一次。

**Acceptance:**

- 在预发完成一次升级+回滚演练，记录耗时与问题。
- 回滚 ≤ 30 分钟（不含数据修复）。

#### Task 2.6 监控告警收口（OPS-04）

**Files:**
- Modify: `monitoring/prometheus/prometheus.yml`、`monitoring/prometheus/alerts.yml`
- Modify: `monitoring/alertmanager/alertmanager.yml`
- Modify: `docker-compose.yml`、`docker-compose.prod.yml`（kafka-exporter）
- Create: `docs/ops/runbook.md`

**Steps:**

1. 删除 `kafka-exporter` 或补 Kafka 服务；不要让 target 永久 down。
2. 加告警：服务 down、5xx 比例、P95 延迟、DB 连接池、Redis 内存/命中率、任务积压、入库/出库超时、磁盘/内存。
3. 每个告警关联 runbook 链接（现象、排查、止损、升级）。
4. 在测试环境触发一次告警，验证 AlertManager → webhook。

**Acceptance:**

- 告警能触发并送达；runbook 可执行。
- Prometheus targets 全部 up（或明确标注外部依赖）。

### Phase 3：P2 产品化（Week 6-9）

#### Task 3.1 恢复 demo 与 docs（PROD-01）

- 恢复 `openwes.top` 域名或启用新域名；部署 demo 环境（优先复用现有演示服务器，见运维记录）。
- demo 预置可重置的种子数据（仓库/库位/SKU/容器/工位）。
- docs 用 VitePress/Docusaurus 部署到 `docs.<domain>`；加 uptime 监控。
- 录 5 分钟 demo 视频 + 30 秒 GIF；README 首屏放 demo/docs 链接。
- **Acceptance:** demo/docs 返回 200；新用户按 quickstart 30 分钟内跑通。

#### Task 3.2 文档包（PROD-02）

在 `docs/guides/` 新增：

- `quickstart.md`：Docker Compose 30 分钟部署。
- `deployment.md`：生产拓扑、TLS、Nacos/MySQL/Redis、资源规划。
- `device-integration.md`：EMS/WCS/AMR/输送线/打印机接入；协议、鉴权、重试、幂等。
- `operations.md`：日常巡检、备份、扩容、日志、常见故障。
- `upgrade.md` / `rollback.md`：升级与回滚。
- `troubleshooting.md`：端口、Nacos、Dubbo、Redis、任务卡住等。
- `security.md`：账号/权限/审计/密钥管理。

**Acceptance:** 新工程师 1 小时内完成部署；伙伴按文档能接一台模拟设备。

#### Task 3.3 设备矩阵与模拟器（PROD-04）

- `docs/guides/device-matrix.md`：设备类型、品牌/型号、协议、已验证版本、限制、联系人。
- `tools/device-simulator/`：HTTP mock EMS，支持容器任务下发/回报；用于 demo、E2E、伙伴培训。
- 至少覆盖：容器任务、输送线、提升机/堆垛机、AMR/AGV、打印机/扫码枪。
- **Acceptance:** 模拟器在 demo/E2E 中跑通；矩阵对外可查。

#### Task 3.4 数据迁移工具（PROD-05）

- `tools/import/`：SKU、库位、容器、期初库存、订单的 CSV/Excel 模板。
- 校验：必填、枚举、重复、引用完整性、库存平衡；输出错误报告。
- 幂等：按业务主键 upsert；支持 dry-run。
- **Acceptance:** 1 万条 SKU/库位/库存 5 分钟内导入；dry-run 报告可读。

#### Task 3.5 多租户决策（PROD-03）

- 推荐 v1：**单租户/多仓库**；在 README、CONTRIBUTING、销售材料统一口径。
- 若客户必须多租户：单独立项，设计 `tenant_id`、数据隔离、缓存 key、Dubbo 上下文、权限模型；不要在半成品上承诺。
- **Acceptance:** 对外文档一致；售前 FAQ 有标准答案。

#### Task 3.6 i18n 收口（PROD-06）

- 统计硬编码中文/英文；补 `ja`/`ko` 或删除 README 中的日文承诺。
- AMIS schema 的文案走 `t()`；`npm run lint:amis` 通过。
- **Acceptance:** en 界面无中文（品牌名除外）；locale 文件键一致。

### Phase 4：P3 组织与首个客户（Week 10+）

#### Task 4.1 开源治理

- 新增 `SECURITY.md`（漏洞披露邮箱/SLA）、`CODE_OF_CONDUCT.md`、Issue/PR 模板、`ROADMAP.md`、`CHANGELOG.md`。
- 开启 Dependabot、CodeQL、CycloneDX SBOM；每月依赖巡检。
- 指定 2-3 名 maintainer，明确合并权限与发布权限。

#### Task 4.2 支持模式

- 社区支持：GitHub Issues、QQ/微信群、文档；响应时间"尽力而为"。
- 商业支持：9x5 / 24x7、远程/现场、升级保障、培训认证；写进支持页与合同。
- 建立升级路径：P1 停线 → 2 小时响应；P2 功能异常 → 1 个工作日；P3 咨询 → 3 个工作日。

#### Task 4.3 设计伙伴

- 目标 3-5 家自动化集成商；免费深度支持换真实项目、案例、需求优先级。
- 选择标准：有在谈项目、有设备集成能力、愿意联合宣传、能提供反馈。
- 签署 NDA/试点协议；定义成功标准（上线、吞吐、缺陷数、满意度）。

#### Task 4.4 首个客户上线

使用第 5 节检查清单；上线后 2 周 hypercare；第 4 周复盘并产出案例。

---

## 5. 首个客户上线检查清单

### A. 商务与范围

- [ ] 项目范围、成功标准、验收方式书面确认。
- [ ] 双方责任人、升级路径、会议节奏确定。
- [ ] 许可/支持/实施边界清楚（哪些免费、哪些收费）。
- [ ] 数据保密/NDA/案例授权签署。

### B. 基础设施

- [ ] 服务器/网络/存储/UPS/时间同步满足最低配置。
- [ ] 域名/证书/反代/防火墙按拓扑配置。
- [ ] MySQL/Redis/Nacos 内网隔离；监控接入。
- [ ] 备份任务、保留策略、异地存储配置完成。

### C. 安全

- [ ] 所有默认口令已改；密钥入 Secret 管理。
- [ ] 账号/角色/仓库权限最小化；离职/交接流程。
- [ ] 审计日志开启；保留周期符合客户要求。
- [ ] 外部端口扫描仅 80/443；渗透/漏洞扫描无高危。

### D. 数据

- [ ] 主数据（仓库/库位/SKU/容器/货主）导入并校验。
- [ ] 期初库存导入，账实一致；差异有签字确认。
- [ ] 旧系统/WMS/ERP 接口联调通过。
- [ ] 切换窗口、冻结规则、回滚数据快照确定。

### E. 设备

- [ ] 设备清单、协议、IP/端口、鉴权方式确认。
- [ ] 模拟器/真机 FAT 通过；异常/超时/重试策略验证。
- [ ] 打印机/扫码枪/工位外设可用。
- [ ] 设备厂商联系人、备件、远程支持方式确定。

### F. 测试

- [ ] UAT 脚本覆盖入库/出库/盘点/异常/取消。
- [ ] 峰值吞吐/并发测试达到合同指标。
- [ ] 故障演练：Redis/MySQL/网关/设备掉线。
- [ ] 升级/回滚演练通过。

### G. 培训

- [ ] 管理员培训（配置/权限/字典/打印）。
- [ ] 操作员培训（收货/上架/拣选/盘点/异常）。
- [ ] 运维培训（监控/备份/日志/重启/升级）。
- [ ] 培训材料/视频/FAQ 交付。

### H. 上线

- [ ] 上线计划、时间窗、责任人、通讯录确定。
- [ ] 回滚触发条件与决策人明确。
- [ ] 上线前备份 + 快照。
- [ ] 上线后 smoke test（登录/入库/出库/打印/库存）。
- [ ] War room / hypercare 排班。

### I. 上线后

- [ ] 每日巡检（服务/任务积压/库存异常/告警）。
- [ ] 第 1 周每日复盘；第 2 周隔日；第 4 周正式复盘。
- [ ] 缺陷分级与修复 SLA。
- [ ] 案例/证言/数据（吞吐、准确率、成本）收集。
- [ ] 移交清单与知识库归档。

---

## 6. 资源与排期

| 阶段 | 周期 | 人力 | 主要交付 |
|------|------|------|----------|
| Phase 0 | 1 天 | 1 人 | 拓扑、密钥清单、`.env.example` |
| Phase 1 | 2 周 | 1-2 人 | 端口收敛、认证纵深、密钥、AI SQL、XSS |
| Phase 2 | 3 周 | 1-2 人 | 备份、CI、核心测试、审计、升级、告警 |
| Phase 3 | 4 周 | 1-2 人 | demo/docs、文档包、设备矩阵、导入工具 |
| Phase 4 | 持续 | 1 人 + 伙伴 | 治理、支持、设计伙伴、首客上线 |

**关键路径：** P0 完成 → 公网 demo → 设计伙伴试点 → P1/P2 并行补齐 → 生产上线。不要等 P2 全部完成才找客户；设计伙伴可以在 P1 期间启动。

---

## 7. 风险与决策记录

| ID | 风险/决策 | 说明 | 应对 |
|----|-----------|------|------|
| R1 | 单人维护 | 553 次提交中 543 次为同一人 | 培养 2-3 名 maintainer；文档化；伙伴共建 |
| R2 | MIT 变现 | 不能靠授权费 | open core + 支持/实施/培训/托管 |
| R3 | AI 功能风险 | 提示注入、数据泄露、成本 | 只读+限流+审计+可关闭；默认生产关闭 |
| R4 | 依赖偏旧 | Spring Boot 3.2.2、Nacos 2.0.0、React 17 | 有测试网后升级；先 Nacos 安全版本 |
| R5 | 多租户范围 | 宣传与实现不一致 | v1 明确单租户/多仓库；多租户单独立项 |
| R6 | demo 域名失效 | 影响信任与转化 | 立即恢复/换域名；uptime 监控 |
| D1 | 部署拓扑 | 网关唯一入口 | 见 Task 1.1 |
| D2 | 认证模型 | 网关鉴权 + 服务端纵深防御 | 见 Task 1.1/1.2 |
| D3 | AI SQL | 默认关闭，按需开启 | 见 Task 1.3 |
| D4 | 多租户 | v1 不做 | 见 Task 3.5 |
| D5 | 支持模式 | 社区免费 + 商业 SLA | 见 Task 4.2 |

---

## 8. 验收指标

| 维度 | 指标 | 目标 |
|------|------|------|
| 安全 | 外部暴露端口 | 仅 80/443 |
| 安全 | 未认证直连内部服务 | 全部拒绝 |
| 安全 | critical/high 漏洞 | 0 |
| 安全 | 默认口令/硬编码密钥 | 0 |
| 可靠性 | 备份恢复演练 | 每季度 1 次，成功 |
| 可靠性 | RTO / RPO | ≤2h / ≤15min（按客户调整） |
| 质量 | CI 通过率 | ≥95% |
| 质量 | 核心域行覆盖 | ≥60% |
| 质量 | E2E | 4 条稳定通过 |
| 交付 | demo/docs 可用性 | ≥99.5%（月度） |
| 交付 | quickstart 复现 | 新机器 ≤1h |
| 业务 | 设计伙伴 | 3-5 家 |
| 业务 | 生产案例 | 1-3 个 |

---

## 9. 附录

### A. 关键文件

| 用途 | 路径 |
|------|------|
| 安全配置 | `server/modules-user/user/src/main/java/org/openwes/user/config/security/SecurityConfiguration.java` |
| 网关鉴权 | `server/modules-gateway/gateway-core/src/main/java/org/openwes/gateway/filter/GlobalGatewayFilter.java` |
| JWT | `server/modules-user/user-api/src/main/java/org/openwes/user/api/utils/JwtUtils.java` |
| AI SQL | `server/modules-ai/ai-core/src/main/java/org/openwes/ai/core/service/impl/DatabaseSchemaServiceImpl.java` |
| 聊天窗 | `client/src/components/Chatbot.tsx` |
| 生产编排 | `docker-compose.prod.yml` |
| CI | `.github/workflows/` |
| E2E | `e2e-tests/` |
| 监控 | `monitoring/` |
| 后端规范 | `docs/standards/backend.md` |
| Liquibase 规范 | `docs/standards/liquibase.md` |
| 既有优化清单 | `docs/optimization-plan.md` |

### B. 命令速查

```bash
# 外部端口扫描（从另一台机器）
nmap -Pn -p- <host>

# 密钥扫描
gitleaks detect --source . --verbose

# 后端测试
cd server && ./gradlew test

# 前端 lint/build
cd client && npm run lint:amis && npm run build

# E2E
cd e2e-tests && npx playwright test

# 备份（示例）
mysqldump --single-transaction --routines --triggers --events \
  -h "$DB_HOST" -u "$DB_USER" -p"$DB_PASSWORD" openwes | gzip > openwes-$(date +%F).sql.gz
```

### C. 参考

- `docs/optimization-plan.md`（2026-05-15 的安全/质量优化清单，部分已完成）
- `docs/standards/backend.md`
- `docs/standards/frontend.md`
- `docs/standards/liquibase.md`
- `docs/standards/repository.md`
- `docs/plans/2026-07-02-e2e-smoke-test-skill-plan.md`

---

**下一步：** 先执行 Phase 0 + Phase 1（P0），完成后用第 5 节检查清单启动第一个设计伙伴。推广动作见 [Open WES 推广计划](./2026-12-03-go-to-market-plan.md)。
