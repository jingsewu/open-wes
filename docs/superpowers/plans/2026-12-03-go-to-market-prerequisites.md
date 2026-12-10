# Open WES 推广前置工程实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 GTM 计划 §5「信任面 Gate」从清单变成可验证的仓库产物与线上资产：可访问的 demo/docs、可信的 README/安全页/路线图、设备兼容矩阵、GitHub/Gitee 仓库门面、状态页，以及可一键重置的演示数据。

**Architecture:** 分三层交付。第一层是仓库门面（README、CONTRIBUTING、SECURITY、ROADMAP、CHANGELOG、Issue/PR 模板、CI）；第二层是公开内容站（VitePress 构建 `docs/` 公共子集，部署到现有腾讯云服务器的宿主 nginx）；第三层是 demo 资产（`DEMO` 仓库种子数据、隔离重置脚本、Playwright 截图/录屏、Uptime Kuma 状态页）。所有线上入口统一为 `www/docs/demo/status.openwes.top`。

**Tech Stack:** VitePress 1.6.4（Node 20）、GitHub Actions、Playwright、VitePress local search、宿主 nginx 1.24 + certbot、Uptime Kuma、Node 20 + `mysql2` + `ioredis`。

**Spec:** `docs/plans/2026-12-03-go-to-market-plan.md`（主文档）与 `docs/plans/2026-12-03-production-readiness-plan.md`（P0 安全依赖）。

---

## 全局约束

以下约束对每个 Task 隐式生效：

1. **P0 安全不在本计划内，但它是发布 Gate 的硬依赖。** 本计划不修改 `SecurityConfiguration`、`JwtUtils`、AI SQL、`Chatbot.tsx` 等 P0 代码。`security.md`、demo 公网访问、状态页上线前，必须确认生产就绪计划的 Phase 0-1（SEC-01..SEC-04）已完成；未完成时仅允许内网验证。Task 15/16 在公网执行前必须显式设置 `P0_SIGNOFF=1`（或在 `docs/ops/p0-signoff.md` 留下签收记录）；`verify-trust-gate.sh` 在未确认时返回非零，而不是仅打印 `MANUAL`。
2. **禁止提交任何密钥。** GitHub Actions 一律用 `${{ secrets.* }}`；本地脚本从 `~/.openwes/env.local` 或环境变量读取。仓库内不得出现真实密码、token、私钥。
3. **文案口径：** 定位是「WMS 之下、设备之上的开源 WES」，不是「更便宜的 WMS」。禁止出现：`multi-tenant`、`零成本`、`开箱即用`、`替代 WMS`、`支持所有设备`、`30 秒部署`。统一用「单租户 / 多仓库」。
4. **文档语言：** 中文为默认 locale；英文镜像至少覆盖 landing、quickstart、deployment、architecture、api、device-integration、compatibility、security、pricing。
5. **提交规范：** Conventional Commits（`feat:`, `fix:`, `docs:`, `chore:`, `ci:`, `ops:`）。每个 Task 结束提交一次；不要把多个 Task 混在一个 commit。
6. **仓库卫生：** 新增工具产物前先更新 `.gitignore`（`website/node_modules/`、`docs/.vitepress/cache/`、`docs/.vitepress/dist/`、`docs/marketing/assets/`、`tools/demo/node_modules/`）。遵循 `docs/standards/repository.md`：Actions 固定版本、最小权限、不硬编码凭据。
7. **数据库变更：** 本计划预期不新增业务表/字段。demo 种子与重置是 DML 运维工具，不走 Liquibase；任何 schema 变更必须另开 Liquibase changeset 并遵循 `docs/standards/liquibase.md`。
8. **执行环境：** 在独立分支/worktree 上执行（建议 `feat/gtm-prerequisites`）。当前分支 `fix/inbound-accept-face` 上的 `docs/plans/2026-12-03-*.md` 是输入文档，不要修改或删除。
9. **线上服务器：** 腾讯云 `106.54.219.140` 的现有布局由 `openwes-deploy` skill 维护：`/data/workspace/openwes-{server,station,gateway,ui}`、宿主 nginx 监听 8080、`openwes-web` 容器占 80。除非 Task 15 明确说明，不要重启/改动 SCADA、conveyor、Prometheus/Grafana 容器。
10. **验收优先：** 每个 Task 先写可执行的失败检查（grep/test/curl/build），再写内容，最后跑同一检查通过。文档任务用构建 + 链接 + 禁用词检查代替单测。
11. **跨计划分工：** 本计划是 GTM 信任面交付物的唯一实现计划。`.github/workflows/ci.yml` 由 Task 5 创建，生产就绪计划 Task 2.2 只在其上追加 E2E job 与 branch protection，不另建同名 workflow；`SECURITY.md`/`ROADMAP.md`/`CHANGELOG.md`/Issue/PR 模板由 Task 3-4 创建，生产就绪 Task 4.1 只引用；`docs/guides/` 与 demo 由 Task 9-15 创建，生产就绪 Task 3.1/3.2 只验收。发现冲突时以本计划为准；生产就绪计划的引用更新由维护者线下完成，执行分支不要直接修改 `docs/plans/` 下的输入文档。

## 不在本计划内（Out of Scope）

- GTM §5 第 6 项「1 份试点案例或设计伙伴意向书」——商务动作，由维护者线下完成；`scripts/verify-trust-gate.sh` 将其标记为 `MANUAL`。
- 生产就绪计划的 P0/P1 代码修复（SEC-01..04、备份、审计、核心域测试）。
- 付费投放、展会、内容日历的日常运营。
- 多租户实现、完整 WMS 能力、移动端、K8s 化。
- 商标注册（线下 MANUAL；Task 11 只提供名称/logo 使用规范）。

## Gate 映射

| GTM §5 信任面项 | 对应 Task |
|---|---|
| Demo 可访问、种子数据、一键重置 | 12, 13, 15, 16 |
| Docs 可访问（quickstart/架构/API/设备/运维/升级/安全） | 7, 8, 9, 10, 11, 15 |
| 5 分钟视频 + 30 秒 GIF + 截图 | 14 |
| `SECURITY.md` + 安全页 | 3, 11 |
| 兼容矩阵 | 10 |
| 试点案例/意向书 | 线下（Out of Scope） |
| GitHub topics/Discussions/good first issues/模板/CI badge | 4, 5 |
| Gitee 镜像同步恢复；GVP 申请 | 6, 17 |
| 定价/支持页 | 8, 11 |
| Roadmap + release notes + changelog | 3 |
| 状态页/uptime 监控 | 15, 16 |
| 隐私政策、许可说明、商标使用规范 | 11（商标注册为线下 MANUAL，Out of Scope） |

---

## 排期建议

本计划有 18 个 Task，不要把它全部压进 GTM 计划的 W1。建议单人或 1.5 人投入：

| 阶段 | Task | 估算 | 出口 |
|---|---|---|---|
| Phase 1 仓库门面 | 1-6 | 3-5 人日 | README/CONTRIBUTING/信任文件/模板/CI/Gitee |
| Phase 2 文档站 | 7-11 | 5-8 人日 | 中英文文档站可构建，内容覆盖 Gate |
| Phase 3 Demo 资产 | 12-14 | 3-5 人日 | DEMO 种子/重置/截图/GIF |
| Phase 4 线上托管 | 15-16 | 1-2 人日 | 四域名 + 状态页（P0 签收后） |
| Phase 5 发布素材 | 17-18 | 1 人日 | launch kit + Gate 报告 |

视频拍摄/剪辑、DNS 生效、P0 修复不计入以上估算。GTM 的 W1 只能完成 Phase 1 的一部分；建议把 GTM W1 的“demo/docs 上线”顺延到 Phase 4 完成。

---

## Phase 1：仓库门面与信任文件

### Task 1: README 定位重写

**Files:**
- Modify: `README.md`
- Modify: `README_CN.md`
- Delete: `README_JP.md`
- Test: `scripts/check-readme.sh`（本 Task 创建，后续 `verify-trust-gate.sh` 复用其检查逻辑）

**Interfaces:**
- Consumes: 现有 `README.md` / `README_CN.md` 的徽章、架构图路径 `server/doc/image/architecture.png`。
- Produces: 统一的英文/中文门面，包含 `https://demo.openwes.top`、`https://docs.openwes.top`、`https://status.openwes.top`、支持/定价入口、单租户/多仓库口径。

- [ ] **Step 1: 写失败检查**

创建 `scripts/check-readme.sh`：

```bash
#!/usr/bin/env bash
set -uo pipefail
fail=0
need() { grep -q "$1" "$2" || { echo "MISSING in $2: $1"; fail=1; }; }
forbidden() { ! grep -qEi "$1" "$2" || { echo "FORBIDDEN in $2: $1"; fail=1; }; }

need "Warehouse Execution System" README.md
need "仓库执行系统" README_CN.md
for f in README.md README_CN.md; do
  need "demo.openwes.top" "$f"
  need "docs.openwes.top" "$f"
  need "status.openwes.top" "$f"
  forbidden "multi-tenant" "$f"
  forbidden "零成本" "$f"
  forbidden "开箱即用" "$f"
  forbidden "(^|[^不])替代 ?WMS" "$f"
  forbidden "支持所有设备" "$f"
  forbidden "30s" "$f"
  forbidden "30 秒" "$f"
done
! grep -q "README_JP" README.md README_CN.md || { echo "README_JP link still present"; fail=1; }
[ ! -f README_JP.md ] || { echo "README_JP.md still exists"; fail=1; }
exit $fail
```

运行：`bash scripts/check-readme.sh`
Expected: FAIL（当前 README 没有 demo/docs/status 链接，且有 `30s` 和 `README_JP`）。

- [ ] **Step 2: 重写 `README.md`**

使用以下结构（英文，约 120-160 行）：

````markdown
# Open WES

![CI](https://github.com/jingsewu/open-wes/actions/workflows/ci.yml/badge.svg)
![License](https://img.shields.io/github/license/jingsewu/open-wes)
![Release](https://img.shields.io/github/v/release/jingsewu/open-wes)
![GitHub stars](https://img.shields.io/github/stars/jingsewu/open-wes?style=social)
![Gitee stars](https://gitee.com/pigTear/open-wes/badge/star.svg?theme=social)
[![Ask DeepWiki](https://deepwiki.com/badge.svg)](https://deepwiki.com/jingsewu/open-wes)

[English](README.md) | [中文](README_CN.md) | [Docs](https://docs.openwes.top) | [Live demo](https://demo.openwes.top) | [Status](https://status.openwes.top)

**Open WES is an open-source, plugin-driven Warehouse Execution System (WES).**
It sits between your WMS and your equipment: it turns orders into executable
device tasks and turns device events back into business state. MIT licensed,
self-hosted, and extensible with Groovy script plugins and AI-assisted adapter
generation.

## Why Open WES

- **Open** — MIT, full source, self-hosted, your data stays yours.
- **Fast to adapt** — script plugins need no jar packaging or restart; AI can draft a device adapter from a protocol sample.
- **No license fee** — the community edition is free. Pay for support, implementation, and enterprise features when you need certainty.

## Where WES fits

```text
ERP / WMS          orders, inventory, owners, billing, wave strategy
   ↓
Open WES           execution orchestration: task splitting, device dispatch,
                   workstation flow, exception handling
   ↓
WCS / PLC / devices conveyors, stacker cranes, AMR/AGV, sorters, printers
```

## See it running

- Live demo: https://demo.openwes.top — seed data, reset nightly
- Documentation: https://docs.openwes.top
- 5-minute demo video: https://docs.openwes.top/en/guides/quickstart#video
- Status page: https://status.openwes.top

## Quick start (about 30 minutes)

Prerequisites: Docker 24+, Docker Compose v2, 8 GB RAM, 20 GB free disk.

```bash
git clone https://github.com/jingsewu/open-wes.git
cd open-wes
export HOST_IP=$(hostname -I | awk '{print $1}')
docker compose up -d
bash e2e-tests/scripts/wait-for-services.sh
```

Open http://localhost. The current evaluation stack uses `admin` / `123456`;
after SEC-03 this becomes a generated temporary password printed at first boot.
Change the password immediately and see the
[security guide](https://docs.openwes.top/guides/security).

Next: [quickstart](https://docs.openwes.top/guides/quickstart) ·
[production deployment](https://docs.openwes.top/guides/deployment) ·
[device integration](https://docs.openwes.top/guides/device-integration).

## What is included

| Area | Capability |
|------|------------|
| Inbound | plan orders, receiving, put-away, empty-container flows |
| Outbound | plan orders, pre-allocation, waves, picking, put wall, shipping |
| Stock | container stock, batch attributes, locks, transactions, adjustments |
| Stocktake | stocktake orders, tasks, records, profit/loss adjustment |
| Task orchestration | operation tasks, dispatch, priority, exception handling |
| Device proxy | container tasks, EMS location config, WCS/RCS callbacks |
| Workstation | receive, pick, stocktake, put-wall flows |
| Script plugins | database-backed Groovy bundles, workbench, before/after hooks |
| AI | adapter drafts from protocol samples, chat assistant (feature-flagged) |
| Operations | Liquibase, Prometheus/Grafana/Loki, alert rules |
| Quality | JUnit unit tests, 4 Playwright E2E scenarios |

## Who it is for

- **Automation integrators** who need a reusable WES base without per-project license fees.
- **Device vendors** who need software to pair with conveyors, stacker cranes, AMRs, sorters, or printers.
- **Mid-size 3PL / e-commerce warehouses** with an IT team, a WMS already in place, and a need for execution orchestration.
- **Universities** teaching logistics engineering or warehouse automation.

## Who it is not for

- Teams that need a full WMS (orders, billing, owner settlement, finance).
- Programs that require a 7x24 vendor SLA without an implementation partner.
- Projects shorter than one month or with a software budget below ¥100k.
- Deployments that cannot change code or integrate devices.

## Architecture

![Architecture](server/doc/image/architecture.png)

Open WES is a Java 17 / Spring Boot 3 microservice system with a React + AMIS
client. Domain logic follows DDD; script plugins are stored in the database and
materialized at runtime; domain events and MQ decouple long-running work.

## Commercial support

The community edition is free. Professional support, implementation, training,
and enterprise features are available. See
https://docs.openwes.top/guides/pricing or open a GitHub Discussion.

## Contributing, security, license

- Contributing: [CONTRIBUTING.md](CONTRIBUTING.md)
- Security policy: [SECURITY.md](SECURITY.md)
- License: [MIT](LICENSE)

## Community

- GitHub Discussions: questions, ideas, show-and-tell
- QQ group: [OpenWES](https://qm.qq.com/q/qNSg4RmnmM)
- Gitee mirror: https://gitee.com/pigTear/open-wes
````

Task 14 上传视频后，把视频链接加到 `docs/guides/quickstart.md` 的「视频」小节；README 始终指向该页面，不需要再次修改。

SEC-03 落地后，必须同步把 README/README_CN 的默认口令段落改为“首次启动打印临时密码”，并在 quickstart 的“登录”小节做同样修改；不要把 `admin/123456` 留成公开文档的长期承诺。

- [ ] **Step 3: 重写 `README_CN.md`**

逐节镜像 Step 2，使用以下中文标题与关键句：

- `# Open WES 开源仓库执行系统`
- 一句话：`Open WES 是开源、可插拔、AI 加持的仓库执行系统（WES），位于 WMS 与设备之间。`
- 三支柱：`开放`（MIT、可自部署、数据可控）、`快`（Groovy 脚本插件、AI 生成适配器）、`省`（社区版免费，支持/实施按需购买）。
- 场景图、在线演示、快速开始、能力表、适用/不适用人群、商业支持、贡献/安全/许可、社区。
- 快速开始命令与英文版一致；登录后立即改密。

- [ ] **Step 4: 删除日文 README**

```bash
git rm README_JP.md
```

不要保留语言切换链接；如需日文内容，后续以 `docs/en` 之外的独立页面提供，不在本期承诺。

- [ ] **Step 5: 运行检查并修复**

Run: `bash scripts/check-readme.sh`
Expected: PASS（退出码 0）。

- [ ] **Step 6: 提交**

```bash
git add README.md README_CN.md scripts/check-readme.sh
git rm README_JP.md
git commit -m "docs: reposition README as an open WES for integrators"
```

---

### Task 2: CONTRIBUTING 重写为真实贡献指南

**Files:**
- Modify: `CONTRIBUTING.md`
- Test: `scripts/check-contributing.sh`（本 Task 创建）

**Interfaces:**
- Consumes: `docs/standards/backend.md`、`docs/standards/frontend.md`、`docs/standards/amis.md`、`docs/standards/liquibase.md`。
- Produces: 可执行的开发/测试/PR 流程，明确 v1 单租户/多仓库范围。

- [ ] **Step 1: 写失败检查**

创建 `scripts/check-contributing.sh`：

```bash
#!/usr/bin/env bash
set -uo pipefail
fail=0
need() { grep -q "$1" CONTRIBUTING.md || { echo "MISSING: $1"; fail=1; }; }
for s in "Development setup" "Before you open a pull request" "Commit convention" "Testing" "Security" "Code of conduct" "Scope"; do
  need "$s"
done
! grep -qi "multi-tenant" CONTRIBUTING.md || { echo "multi-tenant claim still present"; fail=1; }
grep -q "single-tenant" CONTRIBUTING.md || { echo "missing single-tenant scope statement"; fail=1; }
exit $fail
```

Run: `bash scripts/check-contributing.sh`
Expected: FAIL（当前 CONTRIBUTING 是愿景文档，没有这些章节，且含 Multi-Tenant Support）。

- [ ] **Step 2: 重写 `CONTRIBUTING.md`**

内容结构：

````markdown
# Contributing to Open WES

Thanks for helping. This guide covers the development setup, the standards we
enforce, and the pull-request process.

## Code of conduct

By participating you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).

## Scope

Open WES v1 is **single-tenant with multiple warehouses**. Tenant isolation
(`tenant_id`, per-tenant caches, per-tenant permissions) is not implemented.
Please do not add or advertise tenant-isolation behavior without a design proposal
and maintainer approval.

## Development setup

- Java 17 (backend), Node 18+ (client and docs), Docker Compose v2.
- Backend: `cd server && ./gradlew test`
- Client: `cd client && npm install && npm run dev` (opens http://localhost:3000)
- Full stack: `HOST_IP=$(hostname -I | awk '{print $1}') docker compose up -d`
- E2E: `cd e2e-tests && npm ci && npx playwright install chromium && npx playwright test`

## Before you open a pull request

1. Read the standards for the area you change:
   - Backend: `docs/standards/backend.md`
   - Frontend: `docs/standards/frontend.md`
   - AMIS schemas: `docs/standards/amis.md`
   - Liquibase: `docs/standards/liquibase.md`
2. Add or update tests. Backend tests use JUnit 5; E2E uses Playwright.
3. Run the checks locally:
   ```bash
   cd server && ./gradlew test
   cd client && npm run lint:amis && npm run build
   ```
4. Update user-facing docs under `docs/guides/` when behavior changes.
5. Do not commit secrets, `.env` files, local IDE settings, or AI tooling artifacts.

## Commit convention

Use Conventional Commits: `feat:`, `fix:`, `docs:`, `test:`, `refactor:`,
`chore:`, `ci:`. Keep each commit focused. Reference the issue in the body.

## Testing

- Unit tests live next to the code under `src/test/java`.
- E2E scenarios live in `e2e-tests/scenarios/` and must be deterministic.
- New device integrations should include a simulator or fixture; see
  `docs/guides/device-integration.md`.

## Security

Do not open a public issue for a vulnerability. Use GitHub Security Advisories
as described in [SECURITY.md](SECURITY.md).

## Documentation and translations

Public docs are Markdown under `docs/guides/`. Chinese is the default locale;
English mirrors live under `docs/en/guides/`. Keep commands copy-pasteable and
verify them against a clean environment.

## Good first issues

Look for the `good first issue` label. Documentation fixes, compatibility-matrix
entries, and small test additions are always welcome.
````

- [ ] **Step 3: 运行检查并修复**

Run: `bash scripts/check-contributing.sh`
Expected: PASS。

- [ ] **Step 4: 提交**

```bash
git add CONTRIBUTING.md scripts/check-contributing.sh
git commit -m "docs: rewrite CONTRIBUTING as an actionable contribution guide"
```

---

### Task 3: SECURITY / CODE_OF_CONDUCT / ROADMAP / CHANGELOG / release notes

**Files:**
- Create: `SECURITY.md`
- Create: `CODE_OF_CONDUCT.md`
- Create: `ROADMAP.md`
- Create: `CHANGELOG.md`
- Create: `.github/release.yml`
- Test: `scripts/check-trust-files.sh`（本 Task 创建）

**Interfaces:**
- Consumes: v1.0.0 tag（2025-01-19）、生产就绪计划的 P0/P1/P2 阶段。
- Produces: 安全披露入口、公开路线图、release notes 分类；被 `README.md` 与 `docs/guides/security.md` 链接。

- [ ] **Step 1: 写失败检查**

创建 `scripts/check-trust-files.sh`：

```bash
#!/usr/bin/env bash
set -uo pipefail
fail=0
for f in SECURITY.md CODE_OF_CONDUCT.md ROADMAP.md CHANGELOG.md .github/release.yml; do
  [ -s "$f" ] || { echo "MISSING or empty: $f"; fail=1; }
done
grep -q "GitHub Security Advisories" SECURITY.md || { echo "SECURITY.md lacks advisory flow"; fail=1; }
grep -q "Now" ROADMAP.md || { echo "ROADMAP.md lacks Now section"; fail=1; }
grep -q "Unreleased" CHANGELOG.md || { echo "CHANGELOG.md lacks Unreleased"; fail=1; }
exit $fail
```

Run: `bash scripts/check-trust-files.sh`
Expected: FAIL（文件不存在）。

- [ ] **Step 2: 写 `SECURITY.md`**

```markdown
# Security Policy

## Supported versions

| Version | Supported |
|---------|-----------|
| 1.0.x   | Yes       |
| < 1.0   | No        |

## Reporting a vulnerability

Please **do not** open a public issue. Use GitHub Security Advisories:

1. Open https://github.com/jingsewu/open-wes/security/advisories/new
2. Describe the affected component, reproduction steps, and impact.
3. If you cannot use GitHub, contact the maintainer `@jingsewu` on GitHub and
   ask for a private channel.

We aim to acknowledge within 72 hours, provide an initial assessment within
7 days, and ship a fix or mitigation for critical issues within 30 days.

## Scope

In scope: authentication and authorization bypass, remote code execution,
SQL injection, cross-site scripting, insecure default credentials, secret
leakage, and unsafe AI-generated SQL execution.

Out of scope: issues that require a compromised host, social engineering, or
unsupported deployments that ignore the hardening checklist in
`docs/guides/security.md`.

## Safe harbor

We will not pursue legal action for good-faith research that follows this
policy, avoids privacy violations, and does not disrupt production systems.

## Hardening

Production deployments must follow
https://docs.openwes.top/guides/security. The default Docker Compose stack is
for evaluation, not for direct exposure to the internet.
```

- [ ] **Step 3: 写 `CODE_OF_CONDUCT.md`**

复制 Contributor Covenant 2.1 全文（https://www.contributor-covenant.org/version/2/1/code_of_conduct/），替换联系人为：

```markdown
## Enforcement

Instances of abusive, harassing, or otherwise unacceptable behavior may be
reported to the maintainer `@jingsewu` via GitHub. All complaints will be
reviewed and investigated promptly and fairly.
```

- [ ] **Step 4: 写 `ROADMAP.md`**

```markdown
# Roadmap

This roadmap is directional, not a contract. Priorities are reviewed quarterly.

## Now (Q4 2026)

- Production security hardening: gateway-only ingress, secret management,
  AI SQL read-only enforcement, XSS fixes.
- Public demo and documentation site.
- 3-5 design partners; first production pilot.
- Device compatibility matrix and HTTP simulator.

## Next (Q1 2027)

- Backup/restore drills and documented RTO/RPO.
- CI gates: build, unit tests, 4 E2E scenarios, AMIS lint.
- Core-domain integration tests (inbound, outbound, stock).
- Operation audit log.
- Upgrade and rollback runbooks.

## Later (2027)

- Plugin marketplace and certified adapters.
- Data import tooling (SKU, locations, opening stock).
- High-availability deployment guidance.
- Evaluate multi-tenant isolation as a separate project.

## Non-goals for v1

- Full WMS (orders, billing, owner settlement, finance).
- Multi-tenant isolation.
- Mobile client.
- Kubernetes operator.
```

- [ ] **Step 5: 写 `CHANGELOG.md`**

```markdown
# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Public documentation site and live demo.
- Device compatibility matrix and device integration guide.
- Security policy, code of conduct, roadmap, and issue/PR templates.
- Demo seed/reset tooling for the `DEMO` warehouse.
- CI workflow for backend tests, frontend build, and docs build.
- Script plugin platform with workbench and AI-assisted draft generation.
- Monitoring stack: Prometheus, Grafana, Loki, AlertManager.
- Four Playwright E2E scenarios.

### Changed

- README and CONTRIBUTING reposition Open WES as a WES between WMS and equipment.
- v1 scope is explicitly single-tenant with multiple warehouses.

## [1.0.0] - 2025-01-19

### Added

- Inbound: plan orders, receiving, put-away, empty-container flows.
- Outbound: plan orders, pre-allocation, waves, picking, put wall, shipping.
- Stock: container stock, batch attributes, locks, transactions, adjustments.
- Stocktake: orders, tasks, records, profit/loss adjustment.
- Task orchestration and EMS proxy with WCS/RCS callbacks.
- Workstation flows for receive, pick, stocktake, and put wall.
- Liquibase migrations.
```

- [ ] **Step 6: 写 `.github/release.yml`**

```yaml
changelog:
  exclude:
    labels:
      - skip-changelog
  categories:
    - title: Breaking changes
      labels:
        - breaking-change
    - title: Features
      labels:
        - feature
        - enhancement
    - title: Fixes
      labels:
        - bug
        - fix
    - title: Documentation
      labels:
        - documentation
        - docs
    - title: Device integrations
      labels:
        - device
        - integration
    - title: Security
      labels:
        - security
    - title: Other changes
      labels:
        - "*"
```

- [ ] **Step 7: 验证 YAML 与检查**

```bash
npx --yes js-yaml .github/release.yml >/dev/null
bash scripts/check-trust-files.sh
```

Expected: PASS。

- [ ] **Step 8: 提交**

```bash
git add SECURITY.md CODE_OF_CONDUCT.md ROADMAP.md CHANGELOG.md .github/release.yml scripts/check-trust-files.sh
git commit -m "docs: add security policy, roadmap, changelog, and release notes config"
```

---

### Task 4: GitHub Issue/PR 模板与仓库设置脚本

**Files:**
- Create: `.github/ISSUE_TEMPLATE/bug_report.yml`
- Create: `.github/ISSUE_TEMPLATE/feature_request.yml`
- Create: `.github/ISSUE_TEMPLATE/device_integration.yml`
- Create: `.github/ISSUE_TEMPLATE/config.yml`
- Create: `.github/PULL_REQUEST_TEMPLATE.md`
- Create: `.github/scripts/setup-repo.sh`
- Create: `docs/ops/repository-settings.md`
- Test: `npx --yes js-yaml` 解析全部 YAML

**Interfaces:**
- Consumes: `README.md`、`docs.openwes.top`、GitHub Discussions。
- Produces: 标准化 issue/PR 入口；`setup-repo.sh` 可重复执行（dry-run 默认）。

- [ ] **Step 1: 写失败检查**

```bash
for f in .github/ISSUE_TEMPLATE/bug_report.yml .github/ISSUE_TEMPLATE/feature_request.yml .github/ISSUE_TEMPLATE/device_integration.yml .github/ISSUE_TEMPLATE/config.yml .github/PULL_REQUEST_TEMPLATE.md; do
  test -s "$f" || echo "MISSING: $f"
done
```

Expected: 输出 5 个 MISSING。

- [ ] **Step 2: 写 `bug_report.yml`**

```yaml
name: Bug report
description: Report a reproducible problem in Open WES
title: "[Bug]: "
labels: ["bug", "needs-triage"]
body:
  - type: markdown
    attributes:
      value: |
        Thanks for reporting. Search existing issues first. For security issues,
        use GitHub Security Advisories, not this form.
  - type: input
    id: version
    attributes:
      label: Open WES version
      placeholder: v1.0.0 or commit SHA
    validations:
      required: true
  - type: dropdown
    id: area
    attributes:
      label: Area
      options:
        - Inbound
        - Outbound
        - Stock
        - Stocktake
        - Station
        - EMS / device
        - Plugin platform
        - AI
        - Monitoring
        - Deployment
        - Other
    validations:
      required: true
  - type: textarea
    id: steps
    attributes:
      label: Steps to reproduce
      placeholder: |
        1. ...
        2. ...
        3. ...
    validations:
      required: true
  - type: textarea
    id: expected
    attributes:
      label: Expected behavior
    validations:
      required: true
  - type: textarea
    id: actual
    attributes:
      label: Actual behavior
    validations:
      required: true
  - type: textarea
    id: logs
    attributes:
      label: Relevant logs
      render: shell
  - type: input
    id: environment
    attributes:
      label: Environment
      placeholder: "Docker Compose on Ubuntu 22.04, single node, MySQL 8.0"
```

- [ ] **Step 3: 写 `feature_request.yml`**

```yaml
name: Feature request
description: Propose a capability or an improvement
title: "[Feature]: "
labels: ["enhancement", "needs-triage"]
body:
  - type: textarea
    id: problem
    attributes:
      label: Problem
      description: What problem are you trying to solve?
    validations:
      required: true
  - type: textarea
    id: proposal
    attributes:
      label: Proposed solution
    validations:
      required: true
  - type: textarea
    id: alternatives
    attributes:
      label: Alternatives considered
  - type: dropdown
    id: scope
    attributes:
      label: Scope
      options:
        - Core WES
        - Device integration
        - Plugin platform
        - AI
        - UI / UX
        - Documentation
        - Deployment / operations
    validations:
      required: true
  - type: checkboxes
    id: contribution
    attributes:
      label: Contribution
      options:
        - label: I am willing to submit a pull request for this.
```

- [ ] **Step 4: 写 `device_integration.yml`**

```yaml
name: Device integration request
description: Ask for a new device adapter or report a compatibility result
title: "[Device]: "
labels: ["device", "integration", "needs-triage"]
body:
  - type: input
    id: vendor
    attributes:
      label: Vendor and model
      placeholder: "Example: Acme Conveyor CX-200"
    validations:
      required: true
  - type: dropdown
    id: category
    attributes:
      label: Device category
      options:
        - Conveyor
        - Stacker crane / lift
        - AMR / AGV (via RCS)
        - Sorter
        - PTL / pick-to-light
        - Printer / scanner
        - Other
    validations:
      required: true
  - type: textarea
    id: protocol
    attributes:
      label: Protocol and interface
      description: HTTP/JSON, TCP, Modbus, vendor SDK, sample requests, authentication
    validations:
      required: true
  - type: textarea
    id: status
    attributes:
      label: Current integration status
      description: Already integrated, in progress, or requesting support
  - type: checkboxes
    id: access
    attributes:
      label: Test access
      options:
        - label: I can provide a simulator or protocol sample.
        - label: I can provide a test device or remote access.
```

- [ ] **Step 5: 写 `config.yml` 与 PR 模板**

`config.yml`：

```yaml
blank_issues_enabled: false
contact_links:
  - name: Documentation
    url: https://docs.openwes.top
    about: Read the quickstart, deployment, and troubleshooting guides first.
  - name: Questions and ideas
    url: https://github.com/jingsewu/open-wes/discussions
    about: Ask usage questions and share integration experience.
  - name: Security report
    url: https://github.com/jingsewu/open-wes/security/advisories/new
    about: Report vulnerabilities privately.
```

`.github/PULL_REQUEST_TEMPLATE.md`：

```markdown
## Summary

<!-- What changes, and why? Link the issue. -->

## Type of change

- [ ] Bug fix
- [ ] Feature
- [ ] Documentation
- [ ] Refactor
- [ ] CI / build
- [ ] Device integration

## Testing

- [ ] `cd server && ./gradlew test`
- [ ] `cd client && npm run lint:amis`
- [ ] `cd client && npm run build`
- [ ] Playwright E2E (if the change touches a covered flow)

## Checklist

- [ ] No secrets, credentials, or `.env` files are committed.
- [ ] User-facing docs under `docs/guides/` are updated.
- [ ] The change respects the single-tenant / multi-warehouse v1 scope.
- [ ] New or changed SQL uses Liquibase, not ad-hoc scripts.
```

- [ ] **Step 6: 写 `.github/scripts/setup-repo.sh`**

```bash
#!/usr/bin/env bash
set -euo pipefail

REPO="jingsewu/open-wes"
APPLY="${APPLY:-0}"
run() {
  if [ "$APPLY" = "1" ]; then
    "$@"
  else
    printf '+ %s\n' "$*"
  fi
}

command -v gh >/dev/null 2>&1 || {
  echo "gh CLI is required. Install it first: winget install --id GitHub.cli -e"
  exit 1
}

run gh repo edit "$REPO" \
  --add-topic wms \
  --add-topic wes \
  --add-topic warehouse \
  --add-topic warehouse-execution-system \
  --add-topic logistics \
  --add-topic automation \
  --add-topic robotics \
  --add-topic spring-boot \
  --add-topic react \
  --add-topic plugin-system

run gh repo edit "$REPO" --enable-discussions

for label in "good first issue:7057ff:Good for newcomers" \
             "help wanted:008672:Extra attention is needed" \
             "device:1d76db:Device integration" \
             "integration:1d76db:Integration" \
             "docs:0e8a16:Documentation" \
             "security:d73a4a:Security" \
             "needs-triage:e4e669:Needs triage" \
             "feature:a2eeef:New feature" \
             "fix:d73a4a:Bug fix" \
             "breaking-change:b60205:Breaking change" \
             "skip-changelog:ffffff:Skip changelog"; do
  IFS=: read -r name color desc <<<"$label"
  run gh label create "$name" --repo "$REPO" --color "$color" --description "$desc" --force
done

create_issue() {
  run gh issue create --repo "$REPO" --title "$1" --body "$2" --label "good first issue,help wanted"
}

create_issue "Add a device compatibility entry for your device" \
  "Add one row to docs/guides/compatibility.md with the device category, vendor/model, protocol, verified version, limitations, and contact. See the device integration issue template for the fields."

create_issue "Translate one public docs page into English" \
  "Pick one page under docs/guides/ that has no English mirror under docs/en/guides/, translate it, and add it to the English sidebar in docs/.vitepress/config.mjs."

create_issue "Add an ARM64 Docker Compose note" \
  "Document the known-good ARM64 setup (images, memory, and any MySQL/Redis caveats) in docs/guides/quickstart.md."

create_issue "Add a troubleshooting case" \
  "Add one real failure mode to docs/guides/troubleshooting.md with symptom, root cause, and fix. Include the exact command or log line."

create_issue "Document the callback retry behavior" \
  "Add a section to docs/guides/api.md explaining that failed callbacks are retried every 20 seconds, up to 10 times, within 2 days, and how to inspect a_api / api log records."
```

- [ ] **Step 7: 写 `docs/ops/repository-settings.md`**

内容必须包含：

- `setup-repo.sh` 的用法：`APPLY=0 bash .github/scripts/setup-repo.sh`（预览）、`APPLY=1 ...`（执行）。
- 手动 fallback：GitHub → Settings → General → Features → Discussions 开启；Topics 逐个添加；Labels 页面创建；Issues 页面按脚本中的 5 条标题创建。
- 验收：仓库首页出现 topics；Discussions 标签页可见；`good first issue` 标签下有 5 个 issue；`.github/release.yml` 与 issue 模板引用的标签（含 `needs-triage`、`feature`、`fix`、`integration`、`breaking-change`、`skip-changelog`）全部存在。
- 所需权限：`gh auth login` 使用有 `repo` 权限的账号。

- [ ] **Step 8: 验证 YAML 与脚本语法**

```bash
for f in .github/ISSUE_TEMPLATE/*.yml .github/release.yml; do
  npx --yes js-yaml "$f" >/dev/null || exit 1
done
bash -n .github/scripts/setup-repo.sh
APPLY=0 bash .github/scripts/setup-repo.sh | head -20
```

Expected: YAML 解析无错误；脚本打印前 20 行 `+ gh ...` 命令。

- [ ] **Step 9: 提交**

```bash
git add .github/ISSUE_TEMPLATE .github/PULL_REQUEST_TEMPLATE.md .github/scripts/setup-repo.sh docs/ops/repository-settings.md
git commit -m "chore: add issue and PR templates plus repository setup script"
```

---

### Task 5: CI 门禁与 CI badge

**Files:**
- Create: `.github/workflows/ci.yml`
- Modify: `README.md`（CI badge）
- Modify: `README_CN.md`（CI badge）
- Test: 本地复跑三项检查

**Interfaces:**
- Consumes: Gradle wrapper 8.3、Java 17、Node 18、`client/package-lock.json`、`website/package-lock.json`（Task 7 产出；本 Task 的 docs job 允许在 Task 7 后首次真正运行）。
- Produces: PR/push 到 master 时运行 backend test、frontend lint/build、docs build 的 required checks。

- [ ] **Step 1: 写失败检查**

```bash
test -f .github/workflows/ci.yml || echo "MISSING: ci.yml"
grep -q "actions/workflows/ci.yml/badge.svg" README.md || echo "MISSING: CI badge (Task 1 should already add it)"
```

Expected: 至少一条 MISSING（`ci.yml`）；CI badge 由 Task 1 的 README 模板统一添加，若已存在则本 Task 不再重复添加。

- [ ] **Step 2: 写 `.github/workflows/ci.yml`**

```yaml
name: CI

on:
  pull_request:
    branches: [master]
  push:
    branches: [master]
  workflow_dispatch:

permissions:
  contents: read

concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true

jobs:
  backend:
    name: Backend tests
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-java@v4
        with:
          java-version: '17'
          distribution: temurin
      - uses: gradle/actions/setup-gradle@v4
      - name: Run unit tests
        working-directory: server
        run: ./gradlew test --no-daemon --console=plain

  frontend:
    name: Frontend lint and build
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '18'
          cache: npm
          cache-dependency-path: client/package-lock.json
      - name: Install dependencies
        working-directory: client
        run: npm ci --legacy-peer-deps --no-audit --no-fund
      - name: AMIS schema lint
        working-directory: client
        run: npm run lint:amis
      - name: Build
        working-directory: client
        env:
          NODE_OPTIONS: --max-old-space-size=6144
        run: npm run build

  docs:
    name: Docs build
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: npm
          cache-dependency-path: website/package-lock.json
      - name: Install docs dependencies
        working-directory: website
        run: npm ci --no-audit --no-fund
      - name: Build docs
        working-directory: website
        run: npm run docs:build
```

说明：`docs` job 在 Task 7 合并前会因 `website/package-lock.json` 不存在而失败。Task 7 完成前不要把 `ci.yml` 合入 master；可在 feature 分支上先提交，Task 7 完成后再推送/合并。

本 workflow 刻意不包含 Playwright E2E；生产就绪计划 Task 2.2 负责在本文件上追加 E2E job 与 branch protection，不要新建第二个 `ci.yml`。

- [ ] **Step 3: 添加 CI badge**

若 `README.md` / `README_CN.md` 尚未包含 CI badge（Task 1 的模板已包含），才在顶部徽章区加入：

```markdown
![CI](https://github.com/jingsewu/open-wes/actions/workflows/ci.yml/badge.svg)
```

不要重复插入同一徽章。

- [ ] **Step 4: 本地验证**

```bash
# Frontend
cd client
npm ci --legacy-peer-deps --no-audit --no-fund
npm run lint:amis
NODE_OPTIONS=--max-old-space-size=6144 npm run build

# Backend (if JDK 17 is available; otherwise rely on CI)
cd ../server
JDK=$(ls -d "$HOME"/.jdks/*17* 2>/dev/null | head -1)
if [ -n "$JDK" ]; then JAVA_HOME="$JDK" PATH="$JDK/bin:$PATH" ./gradlew test --no-daemon --console=plain; fi
```

Expected: `lint:amis` 0 errors；`npm run build` 生成 `client/dist/index.html`；后端测试通过。若当前机器没有 JDK 17，记录为“CI 验证”，并在合并前用 GitHub Actions 跑绿。

- [ ] **Step 5: 验证 YAML 语法**

```bash
npx --yes js-yaml .github/workflows/ci.yml >/dev/null
```

Expected: 退出码 0。

- [ ] **Step 6: 提交**

```bash
git add .github/workflows/ci.yml README.md README_CN.md
git commit -m "ci: add backend, frontend, and docs checks"
```

---

### Task 6: Gitee 镜像同步恢复与加固

**Files:**
- Modify: `.github/workflows/deploy.yml`
- Create: `docs/ops/gitee-sync.md`
- Test: `npx --yes js-yaml` + `git ls-remote` SHA 对比

**Interfaces:**
- Consumes: GitHub secrets `GITEE_USERNAME`、`GITEE_TOKEN`、`GITEE_REPO`（值为 `pigTear/open-wes`）。
- Produces: 每日定时 + push + 手动触发的同步；Gitee master 与 GitHub master SHA 一致。

- [ ] **Step 1: 写失败检查**

```bash
grep -q "workflow_dispatch" .github/workflows/deploy.yml || echo "MISSING: manual trigger"
grep -q "schedule" .github/workflows/deploy.yml || echo "MISSING: schedule trigger"
```

Expected: 两条 MISSING。

- [ ] **Step 2: 重写 `.github/workflows/deploy.yml`**

```yaml
name: Sync to Gitee

on:
  push:
    branches: [master]
  schedule:
    - cron: '0 19 * * *'
  workflow_dispatch:

permissions:
  contents: read

concurrency:
  group: gitee-sync
  cancel-in-progress: false

jobs:
  sync:
    name: Sync to Gitee
    if: github.repository == 'jingsewu/open-wes'
    runs-on: ubuntu-latest
    steps:
      - name: Checkout
        uses: actions/checkout@v4
        with:
          fetch-depth: 0

      - name: Push to Gitee with retry
        env:
          GITEE_USERNAME: ${{ secrets.GITEE_USERNAME }}
          GITEE_TOKEN: ${{ secrets.GITEE_TOKEN }}
          GITEE_REPO: ${{ secrets.GITEE_REPO }}
        run: |
          set -euo pipefail
          remote="https://${GITEE_USERNAME}:${GITEE_TOKEN}@gitee.com/${GITEE_REPO}.git"
          for attempt in 1 2 3; do
            if git push "$remote" HEAD:master --force; then
              echo "Pushed $(git rev-parse --short HEAD) to Gitee"
              break
            fi
            echo "Attempt ${attempt} failed; retrying in 10s"
            sleep 10
            if [ "$attempt" = "3" ]; then
              echo "Gitee sync failed after 3 attempts"
              exit 1
            fi
          done

      - name: Verify remote SHA
        env:
          GITEE_REPO: ${{ secrets.GITEE_REPO }}
        run: |
          set -euo pipefail
          local_sha=$(git rev-parse HEAD)
          remote_sha=$(git ls-remote "https://gitee.com/${GITEE_REPO}.git" refs/heads/master | awk '{print $1}')
          echo "local=${local_sha}"
          echo "gitee=${remote_sha}"
          test "$local_sha" = "$remote_sha"
```

- [ ] **Step 3: 写 `docs/ops/gitee-sync.md`**

必须包含：

1. **Token 生成：** Gitee → 设置 → 私人令牌 → 生成新令牌，勾选 `projects`；复制一次保存。
2. **GitHub Secrets：** Settings → Secrets and variables → Actions：
   - `GITEE_USERNAME`：Gitee 用户名
   - `GITEE_TOKEN`：上一步令牌
   - `GITEE_REPO`：`pigTear/open-wes`
3. **首次手动回填：**
   ```bash
   git remote add gitee "https://<GITEE_USERNAME>:<GITEE_TOKEN>@gitee.com/pigTear/open-wes.git"
   git push gitee HEAD:master --force
   git ls-remote https://gitee.com/pigTear/open-wes.git refs/heads/master
   ```
4. **触发 workflow：** GitHub Actions → Sync to Gitee → Run workflow；检查 `local=` 与 `gitee=` 相同。
5. **故障排查：**
   - `403`/`401`：token 过期或权限不足；重新生成。
   - `protected branch`：Gitee 仓库设置里取消 master 保护，或允许强制推送。
   - workflow 未触发：确认 Actions 已启用，且 secrets 名称完全一致。
6. **GVP 前置：** 同步追上后再提交 GVP 申请（材料见 `docs/marketing/launch-kit.md`）。

- [ ] **Step 4: 验证 YAML**

```bash
npx --yes js-yaml .github/workflows/deploy.yml >/dev/null
```

Expected: 退出码 0。

- [ ] **Step 5: 执行一次手动同步并核对 SHA**

```bash
git ls-remote https://github.com/jingsewu/open-wes.git refs/heads/master
git ls-remote https://gitee.com/pigTear/open-wes.git refs/heads/master
```

Expected: 两个 SHA 相同（允许 1-2 分钟同步延迟）。

- [ ] **Step 6: 提交**

```bash
git add .github/workflows/deploy.yml docs/ops/gitee-sync.md
git commit -m "ci: harden and schedule the Gitee mirror sync"
```

---

## Phase 2：公开文档站

### Task 7: 脚手架与站点配置

**Files:**
- Create: `website/package.json`
- Create: `website/package-lock.json`（`npm install` 生成）
- Create: `docs/.vitepress/config.mjs`
- Create: `docs/.vitepress/theme/index.js`
- Create: `docs/.vitepress/theme/custom.css`
- Create: `docs/public/logo.svg`
- Create: `docs/index.md`（landing 骨架）
- Create: `docs/en/index.md`（英文 landing 骨架）
- Move: `docs/plugin-workbench-guide.html` → `docs/public/plugin-workbench-guide.html`
- Copy: `server/doc/image/architecture.png` → `docs/public/images/architecture.png`
- Modify: `.gitignore`
- Test: `cd website && npm ci && npm run docs:build`

**Interfaces:**
- Consumes: Node 18+；`docs/` 现有内部文档（用 `srcExclude` 排除，不发布）。
- Produces: 可构建的 VitePress 站点；`docs/.vitepress/dist/index.html`；后续 Task 8-11 只新增页面并更新 sidebar。

- [ ] **Step 1: 写失败检查**

```bash
test -f website/package.json || echo "MISSING: website/package.json"
test -f docs/.vitepress/config.mjs || echo "MISSING: vitepress config"
test -f docs/public/plugin-workbench-guide.html || echo "MISSING: plugin guide asset"
```

Expected: 三条 MISSING。

- [ ] **Step 2: 创建 `website/package.json`**

```json
{
  "name": "openwes-website",
  "private": true,
  "version": "1.0.0",
  "description": "Open WES public documentation site",
  "scripts": {
    "docs:dev": "vitepress dev ../docs --host",
    "docs:build": "vitepress build ../docs",
    "docs:preview": "vitepress preview ../docs"
  },
  "devDependencies": {
    "vitepress": "1.6.4"
  },
  "engines": {
    "node": ">=18"
  }
}
```

运行：

```bash
cd website
npm install --no-audit --no-fund
```

Expected: 生成 `website/package-lock.json`。

- [ ] **Step 3: 创建 `docs/.vitepress/config.mjs`**

```js
import { defineConfig } from 'vitepress'

// Sidebar and nav entries are added incrementally in Tasks 9-11, after each
// page exists. Keeping them empty here lets Task 7 build without dead links.
const zhSidebar = []

const enSidebar = []

export default defineConfig({
  lang: 'zh-CN',
  title: 'Open WES',
  description: '开源、可插拔、AI 加持的仓库执行系统',
  cleanUrls: true,
  lastUpdated: true,
  sitemap: {
    hostname: 'https://docs.openwes.top'
  },
  head: [
    ['link', { rel: 'icon', href: '/logo.svg' }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:title', content: 'Open WES — 开源仓库执行系统' }],
    ['meta', {
      property: 'og:description',
      content: 'WMS 之下、设备之上的开源执行编排层。MIT 许可，插件化，可自部署。'
    }]
  ],
  srcExclude: [
    'standards/**',
    'superpowers/**',
    'plans/**',
    'ops/**',
    'marketing/**',
    'optimization-plan.md'
  ],
  locales: {
    root: {
      label: '简体中文',
      lang: 'zh-CN',
      themeConfig: {
        nav: [
          { text: '演示', link: 'https://demo.openwes.top' },
          { text: 'GitHub', link: 'https://github.com/jingsewu/open-wes' }
        ],
        sidebar: zhSidebar
      }
    },
    en: {
      label: 'English',
      lang: 'en-US',
      link: '/en/',
      themeConfig: {
        nav: [
          { text: 'Demo', link: 'https://demo.openwes.top' },
          { text: 'GitHub', link: 'https://github.com/jingsewu/open-wes' }
        ],
        sidebar: enSidebar
      }
    }
  },
  themeConfig: {
    logo: '/logo.svg',
    search: { provider: 'local' },
    socialLinks: [
      { icon: 'github', link: 'https://github.com/jingsewu/open-wes' }
    ],
    footer: {
      message: 'MIT Licensed. Community edition is free; support and implementation are available.',
      copyright: 'Copyright © 2022-2026 Open WES'
    },
    editLink: {
      pattern: 'https://github.com/jingsewu/open-wes/edit/master/docs/:path',
      text: '在 GitHub 上编辑此页'
    },
    lastUpdated: {
      text: '最后更新',
      formatOptions: { dateStyle: 'short', timeStyle: 'short' }
    }
  }
})
```

**注意：** `zhSidebar` / `enSidebar` 初始为空，避免引用尚未创建的页面导致 VitePress 死链构建失败。Task 9-11 每完成一组页面，再把对应 sidebar 与 nav 项加回来。

- [ ] **Step 4: 创建主题与 logo**

`docs/.vitepress/theme/index.js`：

```js
import DefaultTheme from 'vitepress/theme'
import './custom.css'

export default DefaultTheme
```

`docs/.vitepress/theme/custom.css`：

```css
:root {
  --vp-c-brand-1: #0f766e;
  --vp-c-brand-2: #0d9488;
  --vp-c-brand-3: #14b8a6;
  --vp-c-brand-soft: rgba(15, 118, 110, 0.14);
  --vp-home-hero-name-color: transparent;
  --vp-home-hero-name-background: linear-gradient(120deg, #0f766e 30%, #0ea5e9);
}

.VPFeature {
  border-radius: 12px;
}
```

`docs/public/logo.svg`：

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Open WES">
  <rect width="64" height="64" rx="14" fill="#0f766e"/>
  <path d="M14 22l7 20 7-20 7 20 7-20 6 20" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
```

- [ ] **Step 5: 移动/复制资产并更新 `.gitignore`**

```bash
mkdir -p docs/public/images
git mv docs/plugin-workbench-guide.html docs/public/plugin-workbench-guide.html
cp server/doc/image/architecture.png docs/public/images/architecture.png
```

在 `.gitignore` 增加：

```gitignore
# Docs site build output
website/node_modules/
docs/.vitepress/cache/
docs/.vitepress/dist/
docs/.vitepress/.temp/

# Large marketing source assets (uploaded externally)
docs/marketing/assets/
docs/public/images/demo/raw/
docs/public/images/demo/*.png
docs/public/images/demo/*.webm
docs/public/images/demo/demo-5min.mp4
```

- [ ] **Step 6: 创建 landing 骨架**

`docs/index.md`：

```markdown
---
layout: home
hero:
  name: Open WES
  text: 开源、可插拔、AI 加持的仓库执行系统
  tagline: WMS 之下、设备之上——把订单翻译成设备任务，把设备状态翻译回业务系统。
  image:
    src: /images/architecture.png
    alt: Open WES 架构
  actions:
    - theme: brand
      text: 在线演示
      link: https://demo.openwes.top
    - theme: alt
      text: 5 分钟快速开始
      link: https://docs.openwes.top/guides/quickstart
features:
  - title: 开放
    details: MIT 许可，全代码可改，可自部署，数据可控。
  - title: 快
    details: Groovy 脚本插件免打包、免重启；AI 按协议样例生成适配器初稿。
  - title: 省
    details: 社区版无授权费；集成商可复用插件；支持与实施按项目购买。
---
```

`docs/en/index.md`：同样的 frontmatter，英文文案：

```markdown
---
layout: home
hero:
  name: Open WES
  text: Open, extensible, AI-assisted Warehouse Execution System
  tagline: Between your WMS and your equipment — turning orders into device tasks and device events back into business state.
  image:
    src: /images/architecture.png
    alt: Open WES architecture
  actions:
    - theme: brand
      text: Live demo
      link: https://demo.openwes.top
    - theme: alt
      text: Quickstart
      link: https://docs.openwes.top/en/guides/quickstart
features:
  - title: Open
    details: MIT licensed, fully modifiable, self-hosted, data stays yours.
  - title: Fast to adapt
    details: Groovy script plugins need no jar or restart; AI drafts adapters from protocol samples.
  - title: No license fee
    details: The community edition is free; buy support and implementation when you need certainty.
---
```

- [ ] **Step 7: 构建验证**

```bash
cd website
npm ci --no-audit --no-fund
npm run docs:build
test -f ../docs/.vitepress/dist/index.html
```

Expected: 构建成功；`docs/.vitepress/dist/index.html` 存在。

- [ ] **Step 8: 提交**

```bash
git add website docs/.vitepress docs/index.md docs/en/index.md docs/public/logo.svg docs/public/images/architecture.png docs/public/plugin-workbench-guide.html .gitignore
git commit -m "docs: scaffold the VitePress public site"
```

---

### Task 8: Landing 页内容

**Files:**
- Modify: `docs/index.md`
- Modify: `docs/en/index.md`
- Test: `cd website && npm run docs:build` + 禁用词 grep

**Interfaces:**
- Consumes: Task 7 的站点外壳；`docs/public/images/architecture.png`。
- Produces: 中英文 landing 页，包含定位、适用/不适用人群、能力表、demo/docs/status/支持入口。

- [ ] **Step 1: 写失败检查**

```bash
grep -q "WES 在系统中的位置" docs/index.md || echo "MISSING: zh WES position section"
grep -q "Who it is for" docs/en/index.md || echo "MISSING: en audience section"
! grep -RqiE "multi-tenant|零成本|开箱即用|(^|[^不])替代 ?WMS|支持所有设备" docs/index.md docs/en/index.md || echo "FORBIDDEN claim found"
```

Expected: 两条 MISSING；禁用词检查通过。

- [ ] **Step 2: 写中文 landing 正文**

在 `docs/index.md` 的 frontmatter 之后加入：

````markdown
## WES 在系统中的位置

```text
ERP / WMS          订单、库存、货主、结算、波次策略
   ↓
Open WES           执行编排：任务拆分、设备调度、工位流程、异常处理
   ↓
WCS / PLC / 设备    输送线、堆垛机、AMR/AGV、分拣机、打印机
```

WES 不替代 WMS，也不替代 WCS。它把 WMS 的订单翻译成设备能执行的任务，
并把设备状态翻译回业务系统。

## 核心能力

| 领域 | 能力 |
|------|------|
| 入库 | 计划、收货、上架、空容器流程 |
| 出库 | 计划、预分配、波次、拣选、集货墙、发货 |
| 库存 | 容器库存、批次属性、锁定、流水、调整 |
| 盘点 | 盘点单、任务、记录、盘盈盘亏调整 |
| 任务编排 | 操作任务、派发、优先级、异常处理 |
| 设备代理 | 容器任务、EMS 库位配置、WCS/RCS 回调 |
| 工位 | 收货、拣选、盘点、集货墙流程 |
| 脚本插件 | 数据库存储的 Groovy 插件、工作台、前后置钩子 |
| AI | 按协议样例生成适配器初稿、聊天助手（可关闭） |
| 运维 | Liquibase、Prometheus/Grafana/Loki、告警规则 |

## 适合谁

- **自动化集成商**：需要一个可复用、无授权费的 WES 底座。
- **设备厂商**：需要配套软件，把设备做成标准插件一起交付。
- **中型 3PL / 电商仓**：已有 WMS，需要执行编排和工位流程。
- **高校 / 职院**：物流工程、供应链、仓储自动化教学与科研。

## 不适合谁

- 需要完整 WMS（订单、计费、财务、货主结算）的团队。
- 要求 7x24 原厂 SLA、但没有实施伙伴的项目。
- 周期少于 1 个月、软件预算低于 10 万元的项目。
- 不能改代码、不能做设备对接的部署。

## 开始使用

- [在线演示](https://demo.openwes.top)：预置演示数据，每晚重置。
- [快速开始](https://docs.openwes.top/guides/quickstart)：约 30 分钟在本机跑通。
- [生产部署](https://docs.openwes.top/guides/deployment)：拓扑、端口、TLS、资源规划。
- [设备接入](https://docs.openwes.top/guides/device-integration)：回调协议、任务状态、重试。
- [状态页](https://status.openwes.top)：demo/docs 可用性。

## 商业支持

社区版免费。需要 9x5/24x7 支持、实施、培训或企业版能力时，
请查看[支持与定价](https://docs.openwes.top/guides/pricing)或发起 GitHub Discussion。
````

- [ ] **Step 3: 写英文 landing 正文**

在 `docs/en/index.md` 的 frontmatter 之后加入对应英文版本，必须包含以下章节：

```markdown
## Where WES fits

## What is included

## Who it is for

## Who it is not for

## Get started

## Commercial support
```

内容与中文版逐节对应；命令、链接、表格数据保持一致。英文能力表可直接复用 README 的表格。

- [ ] **Step 4: 构建与检查**

```bash
cd website
npm run docs:build
cd ..
grep -q "WES 在系统中的位置" docs/index.md
grep -q "Who it is for" docs/en/index.md
! grep -RqiE "multi-tenant|零成本|开箱即用|(^|[^不])替代 ?WMS|支持所有设备" docs/index.md docs/en/index.md
```

Expected: 构建成功；grep 检查通过。

- [ ] **Step 5: 提交**

```bash
git add docs/index.md docs/en/index.md
git commit -m "docs: write the bilingual landing page"
```

---

### Task 9: 运维文档包（quickstart/deployment/operations/upgrade/troubleshooting）

**Files:**
- Create: `docs/guides/quickstart.md`
- Create: `docs/guides/deployment.md`
- Create: `docs/guides/operations.md`
- Create: `docs/guides/upgrade.md`
- Create: `docs/guides/troubleshooting.md`
- Create: `docs/en/guides/quickstart.md`
- Create: `docs/en/guides/deployment.md`
- Modify: `docs/.vitepress/config.mjs`（恢复/新增 zh sidebar 与 en 的两页）
- Test: `cd website && npm run docs:build`；按 quickstart 在干净环境复现

**Interfaces:**
- Consumes: `docker-compose.yml`、`e2e-tests/scripts/wait-for-services.sh`、`monitoring/`、`docs/standards/liquibase.md`。
- Produces: 新用户可在 1 小时内完成部署；运维/升级/排障有可执行步骤。

- [ ] **Step 1: 写失败检查**

```bash
for f in docs/guides/quickstart.md docs/guides/deployment.md docs/guides/operations.md docs/guides/upgrade.md docs/guides/troubleshooting.md docs/en/guides/quickstart.md docs/en/guides/deployment.md; do
  test -s "$f" || echo "MISSING: $f"
done
```

Expected: 7 条 MISSING。

- [ ] **Step 2: 写 `docs/guides/quickstart.md`**

必须包含：

````markdown
# 快速开始

约 30 分钟在本机跑通 Open WES。

## 前置条件

- Docker 24+ 与 Docker Compose v2
- 8 GB 可用内存、20 GB 可用磁盘
- 基础栈端口未被占用：80、8090、9010、9040、3306、6379、8848、9848、9849
- 同时启动监控栈时还需 9090、3000、3100、9093、9100、9104、9121、9308；端口冲突时可用 `docker compose up -d frontend gateway wes station mysql redis nacos` 跳过监控服务

## 启动

```bash
git clone https://github.com/jingsewu/open-wes.git
cd open-wes
export HOST_IP=$(hostname -I | awk '{print $1}')
docker compose up -d
```

Windows Git Bash 或 macOS 如果 `hostname -I` 不可用，手动设置本机 IP：

```bash
export HOST_IP=127.0.0.1
```

等待服务：

```bash
bash e2e-tests/scripts/wait-for-services.sh
```

## 登录

打开 http://localhost。当前评估栈使用 `admin` / `123456` 登录；SEC-03 完成后改为首次启动打印临时密码，不再存在固定默认口令。首次登录后立即修改密码，生产环境必须按[安全指南](https://docs.openwes.top/guides/security)加固。

## 前 30 分钟做什么

1. 在“基础数据”创建仓库、库区、库位、货主、SKU。
2. 创建入库计划，在收货工位完成收货与上架。
3. 创建出库计划，生成波次，在拣选工位完成拣选。
4. 在库存页面确认容器库存与批次库存。
5. 在插件平台打开工作台，查看脚本插件示例。

## 停止与清理

```bash
docker compose down          # 停止，保留数据
docker compose down -v       # 停止并删除命名卷（日志/监控）；MySQL 数据在 /data/mysql_data，是宿主路径，不会被 -v 删除
```

彻底重置 MySQL 需要停止服务后删除 `/data/mysql_data`，这会不可恢复地删除所有业务数据。

## 下一步

- [生产部署](/guides/deployment)
- [设备接入](https://docs.openwes.top/guides/device-integration)
- [故障排查](/guides/troubleshooting)
````

- [ ] **Step 3: 写 `docs/guides/deployment.md`**

必须包含：

- 目标拓扑（Mermaid）：

```mermaid
flowchart LR
  Internet --> Edge["边缘 nginx 80/443"]
  Edge --> UI["frontend / openwes-web"]
  UI --> GW["gateway 8090"]
  GW --> WES["wes 9010"]
  GW --> ST["station 9040"]
  WES --> MySQL["MySQL 8.0"]
  WES --> Redis["Redis 7.2"]
  WES --> Nacos["Nacos 2.x"]
```

- 端口矩阵：仅 80/443 对外；8090/9010/9040/3306/6379/8848 仅内网（绑定 `127.0.0.1` 或 `expose`）。
- 资源建议：生产 8C/16GB/200GB SSD；demo 4C/8GB/100GB（现有腾讯云 demo 为 4C/7.3GB，需关闭未使用的监控容器）。
- 环境变量清单（目标态）：`HOST_IP`、`MYSQL_ROOT_PASSWORD`、`REDIS_PASSWORD`、`JWT_SECRET`、`NACOS_AUTH_*`、`DEEPSEEK_API_KEY`、`AZURE_CLIENT_SECRET`、`PINECONE_API_KEY`。注明 P0 完成前不要直接公网暴露。
- 部署步骤：准备 `.env`、使用 P0 后的 hardened compose（仅 frontend 发布 80/443；内部服务 `expose`/`127.0.0.1`）启动、健康检查、登录验证。**不要直接在当前 `docker-compose.prod.yml` 上公网启动**——它仍暴露 8090/9010/9040/3306/6379/8848；P0 完成前本文档只应作为内网评估说明，并在页面开头写同样的警告。
- TLS：由边缘 nginx + certbot 终止；应用容器不直接暴露 443。
- 备份/升级/安全：链接到对应页面。
- 范围声明：v1 单租户、多仓库。

- [ ] **Step 4: 写 `docs/guides/operations.md`**

必须包含：

- 日常巡检清单：容器状态、`/actuator/health`、Prometheus targets、任务积压、磁盘、Redis 内存。
- 日志位置：`wes-logs`、`station-logs`、`gateway-logs`；Loki 查询入口。
- 备份命令（示例）：

```bash
docker compose exec -T mysql mysqldump \
  --single-transaction --routines --triggers --events --set-gtid-purged=OFF \
  -uroot -p"$MYSQL_ROOT_PASSWORD" openwes | gzip > "openwes-$(date +%F-%H%M).sql.gz"

docker compose exec -T redis redis-cli -a "$REDIS_PASSWORD" BGSAVE
```

- 恢复步骤：新机器 → 安装 MySQL/Redis → 导入 dump → 启动服务 → 校验库存汇总/订单数/用户数。
- Redis DB 3 的用途与清理注意事项。
- Nacos 配置导出/导入。
- 告警与 runbook 链接（指向 `monitoring/`）。
- 明确尚未内置的能力：自动备份、恢复演练、操作审计日志需要按本页清单另行配置；不要宣称已内置。

- [ ] **Step 5: 写 `docs/guides/upgrade.md`**

必须包含：

- 升级前：备份、阅读 changelog、在副本库跑 Liquibase、预发验证。
- 升级步骤：拉取新镜像/替换 jar → `docker compose up -d` → 健康检查 → 业务 smoke test。
- 回滚步骤：恢复上一版 jar/镜像 → 恢复数据库备份（如迁移不兼容）→ 验证。
- Liquibase 规则：不修改已发布的 changeset；ADD + MIGRATE + DROP 分三次；见 `docs/standards/liquibase.md`。
- 回滚时间目标：≤30 分钟（不含数据修复）。
- 演练记录模板（日期、版本、耗时、问题）。

- [ ] **Step 6: 写 `docs/guides/troubleshooting.md`**

至少覆盖以下条目，每条包含“现象 / 原因 / 处理”：

1. 端口被占用（80/3306/6379/8848）。
2. `HOST_IP` 为空导致前端无法访问网关。
3. 容器内无法解析 `nacos.openwes.com`（必须使用 compose alias，不要用 localhost）。
4. Nacos 启动失败或配置缺失。
5. MySQL/Redis 连接失败；Redis DB 3。
6. 工位登录后一直离线（`X-WorkStation-Id`/`stationId`）。
7. 任务卡在 NEW/PROCESSING（检查设备回调、a_api 配置、api log）。
8. 前端构建 OOM（`NODE_OPTIONS=--max-old-space-size=6144`）。
9. Liquibase checksum 错误（不要改已发布 changeset）。
10. 插件工作台打不开或 AI 生成失败（检查 `DEEPSEEK_API_KEY`、feature flag）。

**链接约束：** 本 Task 只创建 5 个运维页。任何指向 `security`、`plugin-platform`、`pricing`、`legal` 的链接先用绝对地址 `https://docs.openwes.top/guides/...`，Task 11 完成后再改为内部链接；否则 VitePress 会因死链导致构建失败。

- [ ] **Step 7: 写英文 quickstart 与 deployment**

逐节翻译 Step 2/3；命令保持不变；已存在的页面用 `/en/guides/...` 内部链接。英文快速开始必须包含默认口令警告与安全页链接；安全页在 Task 11 才创建，此处用绝对地址 `https://docs.openwes.top/en/guides/security`，Task 11 完成后再改为 `/en/guides/security`。

- [ ] **Step 8: 更新 sidebar**

在 `docs/.vitepress/config.mjs` 中恢复 `zhSidebar` 的“开始使用”和“运维”两组（仅包含本 Task 已创建的 5 页），以及 `enSidebar` 的 Quickstart/Deployment 两项；同时把 zh nav 的“文档”指向 `/guides/quickstart`、en nav 的“Docs”指向 `/en/guides/quickstart`。不要添加 Task 10/11 尚未创建的链接。

- [ ] **Step 9: 构建与复现**

```bash
cd website
npm run docs:build
```

然后在一台干净机器/新目录按 `docs/guides/quickstart.md` 执行；记录耗时与问题。
Expected: 构建成功；新环境 1 小时内到达登录页。

- [ ] **Step 10: 提交**

```bash
git add docs/guides/quickstart.md docs/guides/deployment.md docs/guides/operations.md docs/guides/upgrade.md docs/guides/troubleshooting.md docs/en/guides/quickstart.md docs/en/guides/deployment.md docs/.vitepress/config.mjs
git commit -m "docs: add quickstart, deployment, operations, upgrade, and troubleshooting guides"
```

---

### Task 10: 技术文档包（architecture/api/device-integration/compatibility）

**Files:**
- Create: `docs/guides/architecture.md`
- Create: `docs/guides/api.md`
- Create: `docs/guides/device-integration.md`
- Create: `docs/guides/compatibility.md`
- Create: `docs/en/guides/architecture.md`
- Create: `docs/en/guides/api.md`
- Create: `docs/en/guides/device-integration.md`
- Create: `docs/en/guides/compatibility.md`
- Modify: `docs/.vitepress/config.mjs`
- Test: `cd website && npm run docs:build` + 代码示例与源码一致性抽查

**Interfaces:**
- Consumes: `modules-*` 源码、`ApiTypeEnum`、`CallbackApiTypeEnum`、`ContainerTaskStatusEnum`、`AuthProperties`、`initdb.d/nacos_config.sql` 的网关路由。
- Produces: 集成商可自助完成 API 对接与设备回调；兼容矩阵可对外回答“支持哪些设备”。

- [ ] **Step 1: 写失败检查**

```bash
for f in docs/guides/architecture.md docs/guides/api.md docs/guides/device-integration.md docs/guides/compatibility.md docs/en/guides/architecture.md docs/en/guides/api.md docs/en/guides/device-integration.md docs/en/guides/compatibility.md; do
  test -s "$f" || echo "MISSING: $f"
done
```

Expected: 8 条 MISSING。

- [ ] **Step 2: 写 `docs/guides/architecture.md`**

必须包含：

- WES/WMS/WCS 分层图（复用 landing 的 text 图）。
- 模块表：

| 模块 | 职责 |
|------|------|
| `modules-wes` | 入库、出库、库存、盘点、基础数据、任务、EMS 代理、打印、算法 |
| `modules-station` | 收货/拣选/盘点工位、集货墙、工位会话 |
| `modules-user` | 认证、用户、角色、仓库权限 |
| `modules-gateway` | 目标态唯一入口；JWT 校验、路由、限流（P0 完成前直连端口仍存在） |
| `modules-plugin` | 脚本插件 API/核心/运行时；旧 PF4J jar 路径已冻结 |
| `modules-ai` | AI 对话、插件草案生成 |
| `modules-search` | Bean Searcher 动态查询 |
| `modules-api-platform` | 外部 API、回调、API 日志 |
| `modules-utils` | 公共工具、领域事件、分布式锁、调度、监控 |

- DDD 分层：Controller → IEntityApi → EntityApiImpl → Domain Service → Entity → Repository → JPA。
- 事件驱动：`addAsynchronousDomainEvents()`；同服务器 `sendAsyncDomainEvent()`；跨服务器 `MqClient.sendAsyncMessage()`。
- 脚本插件运行时：数据库存储 → materialize → registry → `PluginSdkUtils.getExtractObject`。
- 监控：Micrometer → Prometheus；日志 → Promtail → Loki。
- 部署：三进程（wes/station/gateway）+ 前端；Nacos 注册与配置。
- 架构图 `/images/architecture.png`。
- 链接到 API 与设备接入（本 Task 已创建，用 `/guides/...` 内部链接）；插件页面用绝对地址 `https://docs.openwes.top/guides/plugin-platform`，因为它在 Task 11 才创建。

- [ ] **Step 3: 写 `docs/guides/api.md`**

必须包含：

- 网关 base URL 与路由表（来自 `initdb.d/nacos_config.sql`）：

| 前缀 | 目标 |
|------|------|
| `/user/**` | wes |
| `/wms/**` | wes |
| `/mdm/**` | wes |
| `/search/**` | wes |
| `/plugin/**` | wes |
| `/plugin-platform/**` | wes |
| `/ai/**` | wes |
| `/api-platform/**` | wes |
| `/station/**` | station |

- 登录示例：

```bash
TOKEN=$(curl -s -X POST http://localhost:8090/user/api/auth/signin \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"123456"}' | jq -r '.token')
```

- 认证头：`Authorization: Bearer $TOKEN`；仓库头：`X-WarehouseID: <code>`。
- 响应格式：`{"code":"0","msg":"success","data":...}`；`code != "0"` 为失败。
- 外部 API 平台：

```bash
curl -s -X POST "http://localhost:8090/api-platform/api/execute?apiType=ORDER_INBOUND_CREATE" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d @inbound-order.json
```

- `ApiTypeEnum` 表：`SKU_CREATE`、`SKU_BATCH_ATTRIBUTE_UPDATE`、`ORDER_INBOUND_CREATE`、`ORDER_INBOUND_CANCEL`、`ORDER_OUTBOUND_CREATE`、`ORDER_OUTBOUND_CANCEL`、`ORDER_STOCKTAKE_CREATE`、`CONTAINER_COUNT_SYNCHRONIZE`、`TRANSFER_CONTAINER_RELEASE`、`ORDER_PRIORITY_ADJUST`、`SKU_STOCK_SEARCH`、`CONTAINER_ARRIVE`、`CONTAINER_LOCATION_REPORT`、`CONTAINER_TASK_STATUS_REPORT`、`PTL_REPORT`、`CUSTOM_API`。
- 回调配置：WES → WMS/RCS 的 URL/方法/头/鉴权配置存放在 `a_api`（API 管理页面）；`CallbackApiTypeEnum` 表（`CONTAINER_TASK_CREATE`、`CONTAINER_TASK_CANCEL`、`CONTAINER_TASK_IMPROVE_PRIORITY`、`CONTAINER_TASK_RELEASE`、`CONTAINER_LEAVE`、`EMPTY_CONTAINER_INBOUND_TASK_CREATE`、`INBOUND_PLAN_ORDER_COMPLETED`、`PUT_AWAY_TASK_COMPLETED`、`OUTBOUND_PLAN_ORDER_COMPLETE`、`OUTBOUND_SEAL_CONTAINER`、`STOCK_ABNORMAL_CALLBACK`、`STOCK_ADJUSTMENT_CALLBACK`、`PTL_CONTROL`、`CALL_ROBOT`、`COMMON_CALLBACK`）。
- 重试：失败回调每 20 秒重试，最多 10 次，时间窗 2 天（`CallbackScheduler`）。
- 认证现状：网关使用 JWT；API Key 管理页面存在，但未在网关过滤器中强制，接入前与维护者确认。
- 幂等：同一任务重复上报终态会被忽略；设备侧应使用 `taskCode` 去重。
- Swagger UI：wes-server 与 station-server 默认启用 springdoc；内网可访问 `http://<host>:9010/swagger-ui/index.html`，公网不暴露。

- [ ] **Step 4: 写 `docs/guides/device-integration.md`**

必须包含：

- 交互方向：

```mermaid
sequenceDiagram
  participant WMS
  participant WES
  participant API as API Platform
  participant RCS as WCS/RCS/Device
  WMS->>API: POST /api-platform/api/execute?apiType=ORDER_INBOUND_CREATE
  API->>WES: create inbound order
  WES->>API: callback CONTAINER_TASK_CREATE (HTTP)
  API->>RCS: POST task payload
  RCS->>API: POST ?apiType=CONTAINER_TASK_STATUS_REPORT
  API->>WES: updateContainerTaskStatus
```

- 设备任务类型：`INBOUND`、`OUTBOUND`、`TRANSFER`（`ContainerTaskTypeEnum`）。
- 业务任务类型：`RECEIVING`、`PUT_AWAY`、`PICKING`、`SORTING`、`RELOCATION`、`REPLENISH`、`COUNTING`、`RECHECK`、`STOCKTAKE`、`EMPTY_CONTAINER_INBOUND/OUTBOUND` 等（`BusinessTaskTypeEnum`）。
- 任务状态：`NEW` → `PROCESSING` → `WCS_SUCCEEDED`/`WCS_FAILED` → `COMPLETED`/`CANCELED`（`ContainerTaskStatusEnum`）。
- 上报示例：

```bash
curl -s -X POST "http://localhost:8090/api-platform/api/execute?apiType=CONTAINER_TASK_STATUS_REPORT" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '[{"taskCode":"CT202612030001","taskStatus":"WCS_SUCCEEDED","locationCode":"A-01-01"}]'
```

- 回调配置步骤：API 管理页面新建/编辑 `CONTAINER_TASK_CREATE-<businessTaskType>`，填写 URL、方法、头、鉴权、格式、启用、日志。
- 超时/重试/幂等/顺序：说明状态机只接受 NEW/PROCESSING 的上报；重复终态忽略；网络失败由回调重试兜底。
- 设备接入清单：协议样例、鉴权、IP/端口、心跳、异常码映射、联调环境。
- 插件方式：如果协议不是 HTTP/JSON，用 Groovy 脚本插件做报文转换，参考 `/plugin-workbench-guide.html`。
- 兼容矩阵链接。

- [ ] **Step 5: 写 `docs/guides/compatibility.md`**

必须包含一张诚实的能力矩阵：

| 设备类别 | 接口方式 | 验证状态 | 限制 | 备注 |
|---|---|---|---|---|
| 输送线 | WES → HTTP 回调；设备 → `CONTAINER_TASK_STATUS_REPORT` | 接口已实现；未接入真实设备 | 需要设备侧实现回调协议 | 品牌型号待设计伙伴补充 |
| 堆垛机/提升机 | 同上 | 接口已实现；未接入真实设备 | 库位映射需现场配置 | 需 `e_ems_location_config` |
| AMR/AGV（经 RCS） | 同上 | 接口已实现；未接入真实设备 | 依赖 RCS 的任务编排 | 需 RCS 提供回调 |
| 分拣机 | 同上 | 未验证 | 分拣格口映射待实现 | 建议插件适配 |
| PTL/电子标签 | `PTL_REPORT` / `PTL_CONTROL` | 未验证 | 需厂商协议 | 插件适配 |
| 打印机/扫码枪 | 浏览器/工位外设 | 打印模块可用 | 依赖浏览器权限 | 见打印配置 |
| 扫码枪 | 工位键盘输入 | 可用 | 需配置回车后缀 | 常见 USB HID |

并在表后写明：

- 当前 4 条 E2E 覆盖的是 UI/工位 API（含 `CONTAINER_ARRIVED`），**没有覆盖** WCS 的 `CONTAINER_TASK_STATUS_REPORT` 或真实 HTTP 设备；因此上表不写“已验证”。只有接入真实设备或生产就绪计划的 HTTP 模拟 EMS 后，才能把对应行改为“模拟器已验证/真机已验证”。
- “已验证”必须能指到具体测试（模拟器或真机），不代表某个品牌型号已认证。
- 设备厂商提交兼容条目的方式：使用 `Device integration request` issue 模板。
- 更新规则：每个设计伙伴试点完成后补一行，附版本、限制、联系人。

**链接约束：** 本 Task 只创建 architecture/api/device-integration/compatibility 四页；指向 `plugin-platform`、`security`、`pricing`、`legal` 的链接一律用绝对地址 `https://docs.openwes.top/guides/...`，Task 11 完成后再改为内部链接。

- [ ] **Step 6: 写英文镜像**

逐节翻译 architecture/api/device-integration/compatibility；代码块、表格、命令保持一致；已存在的页面用 `/en/guides/...` 内部链接，未存在的页面用绝对地址。

- [ ] **Step 7: 更新 sidebar**

在 `docs/.vitepress/config.mjs` 中把“架构与集成”4 项（zh）和对应 en 4 项加回。

- [ ] **Step 8: 构建与一致性抽查**

```bash
cd website && npm run docs:build
cd ..
# 抽查 API 类型与源码一致
grep -o '"[A-Z_]*"' docs/guides/api.md | sort -u > /tmp/doc_api_types.txt
grep -o '[A-Z_]*("' server/modules-api-platform/api-platform-api/src/main/java/org/openwes/api/platform/api/constants/ApiTypeEnum.java | tr -d '("' | sort -u > /tmp/src_api_types.txt
comm -23 /tmp/doc_api_types.txt /tmp/src_api_types.txt | head
```

Expected: 构建成功；`comm` 只显示文档中额外出现的非枚举词（如 `Authorization`），不显示拼写错误的枚举。

- [ ] **Step 9: 提交**

```bash
git add docs/guides/architecture.md docs/guides/api.md docs/guides/device-integration.md docs/guides/compatibility.md docs/en/guides/architecture.md docs/en/guides/api.md docs/en/guides/device-integration.md docs/en/guides/compatibility.md docs/.vitepress/config.mjs
git commit -m "docs: add architecture, API, device integration, and compatibility guides"
```

---

### Task 11: 信任与商业文档（plugin/security/pricing/legal）

**Files:**
- Create: `docs/guides/plugin-platform.md`
- Create: `docs/guides/security.md`
- Create: `docs/guides/pricing.md`
- Create: `docs/guides/legal.md`
- Create: `docs/en/guides/plugin-platform.md`
- Create: `docs/en/guides/security.md`
- Create: `docs/en/guides/pricing.md`
- Create: `docs/en/guides/legal.md`
- Modify: `docs/.vitepress/config.mjs`
- Modify: `docs/index.md`、`docs/en/index.md`（把支持链接指向 `/guides/pricing`）
- Test: `cd website && npm run docs:build`

**Interfaces:**
- Consumes: `SECURITY.md`、`ROADMAP.md`、`docs/public/plugin-workbench-guide.html`、GTM 定价假设（不公开具体报价）。
- Produces: 安全页/定价页/许可页可对外；插件与 AI 差异化有可读说明。

- [ ] **Step 1: 写失败检查**

```bash
for f in docs/guides/plugin-platform.md docs/guides/security.md docs/guides/pricing.md docs/guides/legal.md; do
  test -s "$f" || echo "MISSING: $f"
done
```

Expected: 4 条 MISSING。

- [ ] **Step 2: 写 `docs/guides/plugin-platform.md`**

必须包含：

- 什么是脚本插件：数据库存储的 Groovy bundle，无需 jar、无需重启。
- 契约目录：`PluginContractCatalog`；每域一个 `IPlugin` 接口，before/after 钩子。
- 工作台：`/plugin-platform/plugins`、`/plugin-platform/plugin-workbench?mode=new`、`/plugin-platform/audit`。
- AI 生成流程：选择契约 → 上传/粘贴设备协议样例 → 生成草案 → 在工作台编辑 → 测试运行 → 发布。
- 示例：一个最小的设备适配器钩子（10-20 行 Groovy，字段名与接口以 `PluginContractCatalog` 和 `modules-plugin/plugin-example` 为准）。
- 限制与安全：插件在服务端执行，必须审核；生产关闭 AI 自动发布；审计记录保留。
- 链接到 `/plugin-workbench-guide.html` 完整指南。
- 与 jar 插件的关系：旧 PF4J 路径冻结，新适配器用脚本插件。

- [ ] **Step 3: 写 `docs/guides/security.md`**

必须包含：

- 披露流程：链接 GitHub 上的 `SECURITY.md`（`https://github.com/jingsewu/open-wes/blob/master/SECURITY.md`）与 GitHub Security Advisories；不要用相对路径链接仓库根文件，避免 VitePress 把它当站点页面检查。
- 默认部署定位：Docker Compose 默认栈仅用于评估，不可直接公网暴露。
- 加固清单（checklist）：

```markdown
- [ ] 只暴露 80/443；网关是唯一入口。
- [ ] 修改默认 admin 口令；禁用/删除演示账号。
- [ ] MySQL/Redis/Nacos 仅内网；Redis 设置 requirepass；Nacos 开启鉴权。
- [ ] JWT_SECRET 使用强随机值，缺失时启动失败。
- [ ] 生产关闭 AI SQL 分析；AI 仅只读、限流、审计。
- [ ] 配置 TLS；启用 HSTS。
- [ ] 每日备份并至少完成一次恢复演练。
- [ ] 按最小权限分配仓库/角色；离职交接流程。
- [ ] 保留审计日志；按客户要求设置保留期。
```

- 已知限制（诚实）：
  - v1 单租户/多仓库，无租户隔离。
  - API Key 管理页面存在，但网关当前以 JWT 鉴权为主。
  - AI SQL 分析在生产默认关闭；开启前必须完成只读校验、限流与审计，未完成时不要在公网开启。
- 生产上线检查：在页面内用文字给出上线清单（只暴露 80/443、改默认口令、备份与恢复演练、UAT、回滚演练），不要链接内部计划文档。
- 依赖与漏洞：Dependabot/CodeQL 计划，见 Roadmap。

- [ ] **Step 4: 写 `docs/guides/pricing.md`**

必须包含：

| 层级 | 内容 | 价格 |
|------|------|------|
| Community | MIT 核心、文档、社区支持 | 免费 |
| Professional | 9x5 商业支持、升级保障、基础企业功能 | 年费，按环境/工位报价 |
| Enterprise | 24x7/现场、SSO/审计/合规、HA、定制连接器 | 年费 + 实施 |
| Implementation | 调研、部署、联调、培训、上线 | 按项目报价 |
| Training | 集成商工程师认证 | 按人报价 |
| Managed | 托管部署/运维 | 按月报价 |

说明：

- 开源版不阉割核心；付费购买的是确定性（支持、合规、责任、速度）。
- 不公开具体报价，统一“联系我们获取报价”。
- 联系方式：GitHub Discussions（https://github.com/jingsewu/open-wes/discussions）发起 `Sales / partnership` 讨论。
- 链接到支持 SLA 说明（9x5/24x7 响应时间）。

- [ ] **Step 5: 写 `docs/guides/legal.md`**

必须包含：

- 许可：MIT，链接 `https://github.com/jingsewu/open-wes/blob/master/LICENSE`；允许商用、修改、再分发，需保留版权与许可声明。
- 商标使用规范：`Open WES` 名称与 logo 的使用规则；不得暗示官方认证；合作/贴牌需书面授权。**商标注册不在本期**，属于线下 MANUAL 动作，不在本页承诺。
- 隐私：文档站不使用 Cookie/追踪；demo 会记录访问日志（IP、User-Agent），仅用于运维与安全；不收集业务数据。
- 第三方组件：Spring Boot、React、AMIS、VitePress 等许可证列表（指向各自仓库）。
- 免责声明：软件按“现状”提供；生产部署需自行完成安全加固与备份。

- [ ] **Step 6: 写英文镜像**

逐节翻译 plugin-platform/security/pricing/legal；安全清单与定价表保持一致；链接指向 `/en/guides/...`。

- [ ] **Step 7: 更新 sidebar 与 landing 链接**

- `docs/.vitepress/config.mjs`：加回“信任与商业”3 项（zh）与对应 en 3 项；nav 增加“定价”/“Pricing”链接（`/guides/pricing`、`/en/guides/pricing`）。
- `docs/index.md`：把“支持与定价”链接从 GitHub Discussion 改为 `/guides/pricing`。
- `docs/en/index.md`：同样改为 `/en/guides/pricing`。

- [ ] **Step 8: 构建与检查**

```bash
cd website && npm run docs:build
cd ..
grep -q "Security Advisories" docs/guides/security.md
grep -q "Community" docs/guides/pricing.md
! grep -RqiE "零成本|开箱即用|(^|[^不])替代 ?WMS|支持所有设备" docs/guides docs/en/guides
! grep -qi "multi-tenant" README.md README_CN.md CONTRIBUTING.md
```

Expected: 构建成功；检查通过。

- [ ] **Step 9: 提交**

```bash
git add docs/guides/plugin-platform.md docs/guides/security.md docs/guides/pricing.md docs/guides/legal.md docs/en/guides/plugin-platform.md docs/en/guides/security.md docs/en/guides/pricing.md docs/en/guides/legal.md docs/.vitepress/config.mjs docs/index.md docs/en/index.md
git commit -m "docs: add plugin, security, pricing, and legal pages"
```

---

## Phase 3：Demo 数据与资产

### Task 12: 可移植的 demo 种子工具（DEMO 仓库）

**Files:**
- Create: `tools/demo/package.json`
- Create: `tools/demo/lib/db.js`
- Create: `tools/demo/seed.js`
- Create: `tools/demo/README.md`
- Test: 在运行中的栈上跑两次种子，验证幂等与行数

**Interfaces:**
- Consumes: 运行中的 MySQL/Redis（本地 compose 或开发 VM）；`e2e-tests/scripts/seed-server-baseline.js` 与 `seed-env.js` 的列清单。
- Produces: 固定 ID 的 `DEMO` 仓库数据；`node seed.js` 可重复执行；reset（Task 13）复用同一连接层。

- [ ] **Step 1: 写失败检查**

```bash
test -f tools/demo/seed.js || echo "MISSING: tools/demo/seed.js"
mysql -h "${DB_HOST:-127.0.0.1}" -P "${DB_PORT:-3306}" -u "${DB_USER:-root}" -p"${DB_PASSWORD:-root}" -N -e \
  "SELECT COUNT(*) FROM openwes.m_warehouse_main_data WHERE warehouse_code='DEMO'" 2>/dev/null || echo "DEMO warehouse missing"
```

Expected: 脚本不存在；`DEMO` 仓库计数为 0。

- [ ] **Step 2: 创建 `tools/demo/package.json` 与连接层**

```json
{
  "name": "openwes-demo-tools",
  "private": true,
  "version": "1.0.0",
  "description": "Seed and reset the Open WES demo warehouse",
  "scripts": {
    "seed": "node seed.js",
    "reset": "node reset.js"
  },
  "dependencies": {
    "ioredis": "^5.4.1",
    "mysql2": "^3.11.0"
  },
  "engines": {
    "node": ">=18"
  }
}
```

`tools/demo/lib/db.js`：

```js
const mysql = require('mysql2/promise');
const Redis = require('ioredis');

const config = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'openwes',
  multipleStatements: false,
};

if (!config.user || !config.password) {
  throw new Error('DB_USER and DB_PASSWORD are required; do not hardcode or default credentials.');
}

async function connect() {
  const conn = await mysql.createConnection(config);
  await conn.execute("SET time_zone = '+08:00'");
  return conn;
}

function redis() {
  return new Redis({
    host: process.env.REDIS_HOST || '127.0.0.1',
    port: Number(process.env.REDIS_PORT || 6379),
    password: process.env.REDIS_PASSWORD || undefined,
    db: Number(process.env.REDIS_DB || 3),
  });
}

module.exports = { connect, redis, config };
```

- [ ] **Step 3: 写 `tools/demo/seed.js`**

固定常量：

```js
const WAREHOUSE = process.env.WAREHOUSE_CODE || 'DEMO';
const WAREHOUSE_ID = 9001;
const AREA_GROUP_CODE = '1';
const AREA_RECEIVE = { id: 9001, code: 'DEMO-RECEIVE', name: '演示收货区', type: 'STORAGE_AREA', use: 'RECEIVE', workType: 'MANUAL' };
const AREA_STORAGE = { id: 9002, code: 'DEMO-STORAGE', name: '演示存储区', type: 'STORAGE_AREA', use: 'PUT_AWAY_HOLDER', workType: 'ROBOT' };
const AREA_PICK = { id: 9003, code: 'DEMO-PICK', name: '演示拣选区', type: 'STORAGE_AREA', use: 'PICK', workType: 'ROBOT' };
const STATION_ID = 9001;
const STATION_CODE = 'DEMO-ST01';
const STATION_NAME = '演示工位';
const OWNER = { id: 9001, code: 'DEMO-OWNER', name: '演示货主' };
const PUT_WALL_ID = 9001;
const PUT_WALL_CODE = 'DEMO-PW01';
const PUT_WALL_NAME = '演示集货墙';
const CONTAINER_SPECS = [
  { id: 9001, code: 'DEMO-TOTE', name: '演示周转箱', type: 'TRANSFER_CONTAINER' },
  { id: 9002, code: 'DEMO-PWS', name: '演示集货墙规格', type: 'PUT_WALL' },
];
const SKUS = [
  { id: 9001, code: 'DEMO-SKU-001', name: '无线蓝牙耳机' },
  { id: 9002, code: 'DEMO-SKU-002', name: '智能手表' },
  { id: 9003, code: 'DEMO-SKU-003', name: '便携充电宝' },
  { id: 9004, code: 'DEMO-SKU-004', name: 'USB-C 数据线' },
  { id: 9005, code: 'DEMO-SKU-005', name: '机械键盘' },
  { id: 9006, code: 'DEMO-SKU-006', name: '办公鼠标' },
];
const CONTAINERS = [
  { id: 9001, code: 'DEMO-CTN-001', skuId: 9001, qty: 40, location: 'DEMO-A-01-01', specCode: 'DEMO-TOTE', areaId: 9003 },
  { id: 9002, code: 'DEMO-CTN-002', skuId: 9002, qty: 30, location: 'DEMO-A-01-02', specCode: 'DEMO-TOTE', areaId: 9003 },
  { id: 9003, code: 'DEMO-CTN-003', skuId: 9003, qty: 60, location: 'DEMO-A-02-01', specCode: 'DEMO-TOTE', areaId: 9003 },
  { id: 9004, code: 'DEMO-CTN-004', skuId: 9004, qty: 100, location: 'DEMO-A-02-02', specCode: 'DEMO-TOTE', areaId: 9003 },
  { id: 9005, code: 'DEMO-CTN-005', skuId: 9005, qty: 20, location: 'DEMO-A-03-01', specCode: 'DEMO-TOTE', areaId: 9003 },
  { id: 9006, code: 'DEMO-CTN-006', skuId: 9006, qty: 50, location: 'DEMO-A-03-02', specCode: 'DEMO-TOTE', areaId: 9003 },
];
```

实现要求：

1. 用事务包裹所有写入；失败回滚。
2. 幂等：每个实体先按业务键查询（仓库/库区/库位/工位/货主/SKU/容器/集货墙用 code；`w_sku_batch_stock` 用 `sku_batch_attribute_id + warehouse_area_id`；`w_container_stock` 用 `container_code`），存在则跳过或更新，不存在再 `INSERT`。
3. 列清单**必须**从以下文件复制，不要凭空造列：
   - `e2e-tests/scripts/seed-server-baseline.js`：`m_warehouse_main_data`、`w_warehouse_area`、`w_work_station`、`m_owner_main_data`、`m_sku_main_data`、`w_sku_batch_stock`。
   - `e2e-tests/scripts/seed-env.js`：容器规格、容器、`w_container_stock`、`w_put_wall`/`w_put_wall_slot`、批次属性等。
   - 特别：`w_container_spec.container_slot_specs`、`w_container.container_slots` 必须是合法 JSON 且非 NULL；`seed-env.js:78-83` 已注明 NULL 会在 `Container` 构造器/`queryContainerLayout` 处 NPE。
4. 写入顺序：仓库 → 库区 → 库位 → 工位 → 货主 → SKU → 批次属性 → 批次库存 → 容器规格 → 容器 → 容器库存 → 集货墙 → 集货墙格口 → `e_ems_location_config`。
5. 库区/库位：
   - `w_warehouse_area.warehouse_area_type` 只能是 `STORAGE_AREA/STORAGE_CACHE/PICKING_STORAGE_CACHE/ABNORMAL_AREA`；`warehouse_area_use` 只能是 `RECEIVE/PUT_AWAY_HOLDER/PICK`；`warehouse_area_work_type` 只能是 `MANUAL/ROBOT`。不要写 `RECEIVE`/`PICK` 到 `warehouse_area_type`。
   - 三个库区都写 `warehouse_group_code=AREA_GROUP_CODE`；`AREA_RECEIVE` 用 `use='RECEIVE'`，`AREA_STORAGE` 用 `use='PUT_AWAY_HOLDER'`，`AREA_PICK` 用 `use='PICK'`；`AREA_STORAGE`/`AREA_PICK` 用 `workType='ROBOT'`。
   - 9 个库位：`DEMO-A-01-01` 到 `DEMO-A-03-03`，`warehouse_area_id=AREA_PICK.id`，`location_type='RACK'`，`location_status='PUT_AWAY_PUT_DOWN'`；需要与容器 `location_code`/`shelf_code` 对应，具体列从 `seed-env.js` 复制。可拣库存、容器、库位必须在同一库区（9003），否则预分配/拣选会找不到。
6. 工位：`DEMO-ST01`，`station_name=STATION_NAME`，`enable=1`，`allow_work_station_modes` 为 `["PICKING","RECEIVE"]`，`work_station_mode` 初始 `PICKING`，`work_station_status` `OFFLINE`，`warehouse_area_id=AREA_PICK.id`；`position` 可写 `{}`；`work_locations` 使用 `seed-env.js` 的 `WORK_LOCATIONS` JSON（至少一个 `ROBOT` 工作位），不要留空，否则工位拣选流程可能没有工作位。
7. 集货墙：`DEMO-PW01`，`put_wall_name=PUT_WALL_NAME`，`put_wall_status='IDLE'`，`enable=1`，`container_spec_code='DEMO-PWS'`；4 个格口（id 9001-9004，`work_station_id=9001`，`put_wall_id=9001`，`face='LEFT'`，`enable=1`，`ptl_tag`/`level`/`bay`/`loc_level`/`loc_bay` 按 `seed-env.js` 的 slot DTO 补全），初始 `IDLE`；其余列按 `seed-env.js` 的 put wall DTO 补全（如 `display_order`）。
8. 容器规格：创建 `DEMO-TOTE`（`TRANSFER_CONTAINER`）和 `DEMO-PWS`（`PUT_WALL`），必须填写 `container_spec_name`、`container_slot_num`、`volume`/`height`/`width`/`length` 和合法 `container_slot_specs` JSON；容器 `DEMO-CTN-*` 使用 `DEMO-TOTE`。
9. 批次与库存：批次属性 id 9001-9006 与 SKU 一一对应；`w_sku_batch_stock.warehouse_area_id` 必须是 `AREA_PICK.id`（9003），否则预分配找不到可拣库存；`w_container.warehouse_area_id` 也使用 9003；`w_sku_batch_stock` 和 `w_container_stock` 使用同一 `sku_batch_attribute_id` / `sku_batch_stock_id`；容器库存 id 使用 9001-9006。每个 SKU 的批次库存数量必须等于其容器库存数量之和（当前每个 SKU 一个容器，直接使用 `CONTAINERS[].qty`），否则预分配会锁到无容器的批次。
10. 固定 ID 9001-9006 只属于 DEMO：插入前先断言同 ID 行不存在或 code 一致；如果 ID 已被其他仓库占用，直接失败并提示改用环境变量覆盖的 ID 段，不要静默覆盖。
11. 仓库权限：把 `DEMO` 追加到演示账号所属角色的 `u_role.warehouse_codes`（JSON 数组），只追加、不去重删除其他仓库：
   ```sql
   UPDATE u_role
   SET warehouse_codes = JSON_ARRAY_APPEND(warehouse_codes, '$', 'DEMO')
   WHERE id IN (
     SELECT role_id FROM u_user_role
     WHERE user_id = (SELECT id FROM u_user WHERE account = 'admin')
   )
   AND JSON_CONTAINS(warehouse_codes, '"DEMO"') = 0;
   ```
   否则登录后仓库选择器看不到 `DEMO`。
12. 结束打印：

```text
[seed] DEMO warehouse=9001 areas=3 locations=9 stations=1 owners=1 skus=6 containers=6
[seed] done
```

- [ ] **Step 4: 写 `tools/demo/README.md`**

必须包含：

- 用途：为 demo 环境创建 `DEMO` 仓库，不影响其他仓库。
- 环境变量表：`WAREHOUSE_CODE`（默认 `DEMO`）、`DB_HOST`、`DB_PORT`、`DB_USER`、`DB_PASSWORD`、`DB_NAME`、`REDIS_HOST`、`REDIS_PORT`、`REDIS_PASSWORD`、`REDIS_DB`。
- 使用：

```bash
cd tools/demo
npm ci
DB_HOST=127.0.0.1 DB_PORT=3306 DB_USER=root DB_PASSWORD=root DB_NAME=openwes node seed.js
```

`DB_USER`/`DB_PASSWORD` 没有默认值；上面的 root/root 仅用于本地 compose。demo 服务器请使用最小权限账号，不要把 root 口令写进文档或 CI。

- 幂等说明：重复执行不会重复插入。
- 验证 SQL：

```sql
SELECT warehouse_code, warehouse_name FROM m_warehouse_main_data WHERE warehouse_code='DEMO';
SELECT station_code, work_station_mode FROM w_work_station WHERE warehouse_code='DEMO';
SELECT sku_code, sku_name FROM m_sku_main_data WHERE warehouse_code='DEMO';
SELECT container_code, available_qty FROM w_container_stock WHERE warehouse_code='DEMO';
```

- 下一步：`node reset.js`（Task 13）。

- [ ] **Step 5: 安装依赖并运行**

```bash
cd tools/demo
npm install --no-audit --no-fund
DB_HOST=127.0.0.1 DB_PORT=3306 DB_USER=root DB_PASSWORD=root DB_NAME=openwes node seed.js
DB_HOST=127.0.0.1 DB_PORT=3306 DB_USER=root DB_PASSWORD=root DB_NAME=openwes node seed.js
```

Expected: 两次输出 `[seed] done`；第二次不产生重复行。

- [ ] **Step 6: 验证行数**

```bash
mysql -h 127.0.0.1 -P 3306 -uroot -proot openwes -N -e "
SELECT 'warehouse', COUNT(*) FROM m_warehouse_main_data WHERE warehouse_code='DEMO'
UNION ALL SELECT 'areas', COUNT(*) FROM w_warehouse_area WHERE warehouse_code='DEMO'
UNION ALL SELECT 'locations', COUNT(*) FROM w_location WHERE warehouse_code='DEMO'
UNION ALL SELECT 'stations', COUNT(*) FROM w_work_station WHERE warehouse_code='DEMO'
UNION ALL SELECT 'owners', COUNT(*) FROM m_owner_main_data WHERE warehouse_code='DEMO'
UNION ALL SELECT 'skus', COUNT(*) FROM m_sku_main_data WHERE warehouse_code='DEMO'
UNION ALL SELECT 'containers', COUNT(*) FROM w_container_stock WHERE warehouse_code='DEMO';"
```

Expected: `warehouse=1, areas=3, locations=9, stations=1, owners=1, skus=6, containers=6`。

再登录一次，调用 `GET /user/api/currentUser/getAuth`（带 `Authorization: Bearer $TOKEN`），确认返回的 `warehouses` 包含 `DEMO`。如果缺失，回到 Step 3 的第 9 条检查角色 JSON。

- [ ] **Step 7: 提交**

```bash
git add tools/demo/package.json tools/demo/package-lock.json tools/demo/lib/db.js tools/demo/seed.js tools/demo/README.md
git commit -m "feat(demo): add portable DEMO warehouse seed tooling"
```

---

### Task 13: Demo 重置脚本与一键 workflow

**Files:**
- Create: `tools/demo/reset.js`
- Create: `.github/workflows/demo-reset.yml`
- Create: `docs/ops/demo-environment.md`
- Test: seed → 创建测试订单 → reset → 验证 DEMO 恢复且其他仓库不变

**Interfaces:**
- Consumes: Task 12 的 `lib/db.js` 与 `seed.js`；GitHub secrets `SSH_HOST`、`SSH_USER`、`SSH_PASSWORD`、`DEMO_DB_USER`、`DEMO_DB_PASSWORD`、`DEMO_DB_NAME`、`DEMO_REDIS_PASSWORD`。
- Produces: `node reset.js` 清空并重建 `DEMO` 仓库；GitHub Actions 手动/每日 03:00（CST）重置。

- [ ] **Step 1: 写失败检查**

```bash
test -f tools/demo/reset.js || echo "MISSING: reset.js"
test -f .github/workflows/demo-reset.yml || echo "MISSING: demo-reset workflow"
```

Expected: 两条 MISSING。

- [ ] **Step 2: 写 `tools/demo/reset.js`**

删除顺序（子表在前；`?` 绑定 `WAREHOUSE`）：

```sql
-- 出库
DELETE FROM w_operation_task WHERE warehouse_code=?;
DELETE FROM w_picking_order_detail WHERE picking_order_id IN (SELECT id FROM w_picking_order WHERE warehouse_code=?);
DELETE FROM w_picking_order WHERE warehouse_code=?;
DELETE FROM w_outbound_wave WHERE warehouse_code=?;
DELETE FROM w_outbound_pre_allocated_record
  WHERE outbound_plan_order_id IN (SELECT id FROM w_outbound_plan_order WHERE warehouse_code=?);
DELETE FROM w_outbound_plan_order_detail WHERE outbound_plan_order_id IN (SELECT id FROM w_outbound_plan_order WHERE warehouse_code=?);
DELETE FROM w_outbound_plan_order WHERE warehouse_code=?;

-- 入库（下游任务先删，再删上游单据）
DELETE FROM w_put_away_task_detail WHERE put_away_task_id IN (SELECT id FROM w_put_away_task WHERE warehouse_code=?);
DELETE FROM w_put_away_task WHERE warehouse_code=?;
DELETE FROM w_accept_order_detail WHERE accept_order_id IN (SELECT id FROM w_accept_order WHERE warehouse_code=?);
DELETE FROM w_accept_order WHERE warehouse_code=?;
DELETE FROM w_inbound_plan_order_detail WHERE inbound_plan_order_id IN (SELECT id FROM w_inbound_plan_order WHERE warehouse_code=?);
DELETE FROM w_inbound_plan_order WHERE warehouse_code=?;

-- 盘点
DELETE FROM w_stocktake_record WHERE warehouse_code=?;
DELETE FROM w_stocktake_task_detail WHERE stocktake_order_id IN (SELECT id FROM w_stocktake_order WHERE warehouse_code=?);
DELETE FROM w_stocktake_task WHERE stocktake_order_id IN (SELECT id FROM w_stocktake_order WHERE warehouse_code=?);
DELETE FROM w_stocktake_order_detail WHERE stocktake_order_id IN (SELECT id FROM w_stocktake_order WHERE warehouse_code=?);
DELETE FROM w_stocktake_order WHERE warehouse_code=?;

-- 库存异常与调整
DELETE FROM w_stock_abnormal_record WHERE warehouse_code=?;
DELETE FROM w_stock_adjustment_detail
  WHERE stock_adjustment_order_id IN (SELECT id FROM w_stock_adjustment_order WHERE warehouse_code=?);
DELETE FROM w_stock_adjustment_order WHERE warehouse_code=?;

-- 空容器订单
DELETE FROM w_empty_container_inbound_order_detail
  WHERE empty_container_inbound_order_id IN (SELECT id FROM w_empty_container_inbound_order WHERE warehouse_code=?);
DELETE FROM w_empty_container_inbound_order WHERE warehouse_code=?;
DELETE FROM w_empty_container_outbound_order_detail
  WHERE empty_container_outbound_order_id IN (SELECT id FROM w_empty_container_outbound_order WHERE warehouse_code=?);
DELETE FROM w_empty_container_outbound_order WHERE warehouse_code=?;

-- 设备任务（e_container_task 没有 warehouse_code；同时覆盖 DEMO- 前缀与 DEMO 仓库容器）
-- 必须先于 w_container 删除，否则子查询查不到容器
DELETE FROM e_container_task_and_business_task_relation
  WHERE task_id IN (SELECT id FROM e_container_task
                    WHERE container_code LIKE 'DEMO-%'
                       OR container_code IN (SELECT container_code FROM w_container WHERE warehouse_code=?));
DELETE FROM e_container_task
  WHERE container_code LIKE 'DEMO-%'
     OR container_code IN (SELECT container_code FROM w_container WHERE warehouse_code=?);
DELETE FROM e_ems_location_config WHERE warehouse_code=?;

-- 库存与容器
DELETE FROM w_container_stock_transaction WHERE warehouse_code=?;
DELETE FROM w_container_stock WHERE warehouse_code=?;
DELETE FROM w_sku_batch_stock WHERE warehouse_code=?;
DELETE FROM w_sku_batch_attribute
  WHERE sku_id IN (SELECT id FROM m_sku_main_data WHERE warehouse_code=?);
DELETE FROM w_transfer_container_record WHERE warehouse_code=?;
DELETE FROM w_transfer_container WHERE warehouse_code=?;
DELETE FROM w_container WHERE warehouse_code=?;

-- 基础配置
DELETE FROM w_put_wall_slot WHERE put_wall_id IN (SELECT id FROM w_put_wall WHERE warehouse_code=?);
DELETE FROM w_put_wall WHERE warehouse_code=?;
DELETE FROM w_work_station_config
  WHERE work_station_id IN (SELECT id FROM w_work_station WHERE warehouse_code=?);
DELETE FROM w_work_station WHERE warehouse_code=?;
DELETE FROM w_location WHERE warehouse_code=?;
DELETE FROM w_warehouse_area WHERE warehouse_code=?;
DELETE FROM m_sku_main_data WHERE warehouse_code=?;
DELETE FROM m_owner_main_data WHERE warehouse_code=?;
DELETE FROM m_warehouse_main_data WHERE warehouse_code=?;
-- demo 专用容器规格（共享 TOTE_SPEC 等不要删）
DELETE FROM w_container_spec WHERE container_spec_code LIKE 'DEMO-%' AND warehouse_code=?;
```

实现要求：

1. 每次删除用 `conn.execute(sql, params)`；`e_container_task` 两条 SQL 各有两个 `?`，传 `[WAREHOUSE, WAREHOUSE]`；其余传 `[WAREHOUSE]`。如果某个表没有 `warehouse_code` 且子查询列名不匹配，先按对应 PO 类确认外键列名（`OutboundPlanOrderDetailPO.outboundPlanOrderId`、`PickingOrderDetailPO.pickingOrderId`、`AcceptOrderDetailPO.acceptOrderId`、`PutAwayTaskDetailPO.putAwayTaskId`、`StocktakeOrderDetailPO.stocktakeOrderId`、`ContainerTaskAndBusinessTaskRelationPO.taskId`）。
2. 用事务包裹；失败回滚。
3. 清 Redis（demo 工位 ID 9001）：

```js
const keys = [
  'WorkStation:9001',                                     // station-server Redisson @RedisHash
  '_station:work:put:wall:cache::9001',                   // station-server Spring Cache
  '_station:work:put:wall:slot:cache::workStation:9001',  // station-server Spring Cache
  '_wms:basic:work:station:cache::9001',                  // wes-server Spring Cache
  '_station:work:config:cache::9001',                     // station-server config cache
];
await redis.del(...keys);
```

   如果租户前缀不是 `_`（非空 tenantId），用 `redis.keys('*wms:basic:work:station:cache*')` 等模式定位实际键再删；不要假设固定前缀。

4. 调用 `seed.js` 的导出函数（把 `seed.js` 改为导出 `seed(conn)`，并在 `require.main === module` 时执行）；或 `child_process.execFileSync('node', ['seed.js'])`。推荐前者。
5. 结束打印：

```text
[reset] cleared DEMO warehouse
[seed] done
[reset] demo ready
```

- [ ] **Step 3: 本地验证**

1. 运行 `node seed.js`。
2. 通过 API 创建一个 `DEMO` 仓库的出库计划（或手动插入一条 `w_outbound_plan_order`），记录行数。
3. 运行 `node reset.js`。
4. 验证：

```bash
mysql -h 127.0.0.1 -P 3306 -uroot -proot openwes -N -e "
SELECT COUNT(*) FROM w_outbound_plan_order WHERE warehouse_code='DEMO';
SELECT COUNT(*) FROM m_warehouse_main_data WHERE warehouse_code='DEMO';
SELECT COUNT(*) FROM w_container_stock WHERE warehouse_code='DEMO';"
```

Expected: 出库订单 0；DEMO 仓库 1；容器库存 6。
5. 验证其他仓库未受影响：

```bash
mysql ... -N -e "SELECT warehouse_code, COUNT(*) FROM m_warehouse_main_data GROUP BY warehouse_code;"
```

Expected: 非 DEMO 仓库的数量与 reset 前一致。
6. 通过 API 创建 DEMO 出库计划，执行预分配 → 波次 → 拣选，确认库存扣减与任务状态；仅行数正确不代表 demo 可用。

- [ ] **Step 4: 写 `.github/workflows/demo-reset.yml`**

```yaml
name: Reset demo data

on:
  schedule:
    - cron: '0 19 * * *'
  workflow_dispatch:
    inputs:
      warehouse:
        description: Demo warehouse code
        required: false
        default: DEMO

permissions:
  contents: read

concurrency:
  group: demo-reset
  cancel-in-progress: false

jobs:
  reset:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: npm
          cache-dependency-path: tools/demo/package-lock.json
      - name: Install demo tools
        working-directory: tools/demo
        run: npm ci --no-audit --no-fund
      - name: Open SSH tunnel
        env:
          SSH_HOST: ${{ secrets.SSH_HOST }}
          SSH_USER: ${{ secrets.SSH_USER }}
          SSH_PASSWORD: ${{ secrets.SSH_PASSWORD }}
        run: |
          set -euo pipefail
          sudo apt-get update
          sudo apt-get install -y sshpass
          sshpass -p "$SSH_PASSWORD" ssh -f -N \
            -o StrictHostKeyChecking=no \
            -o UserKnownHostsFile=/dev/null \
            -o ExitOnForwardFailure=yes \
            -o ServerAliveInterval=30 \
            -L 13306:127.0.0.1:3306 \
            -L 16379:127.0.0.1:6379 \
            "$SSH_USER@$SSH_HOST"
      - name: Backup before reset
        env:
          DB_USER: ${{ secrets.DEMO_DB_USER }}
          DB_PASSWORD: ${{ secrets.DEMO_DB_PASSWORD }}
          DB_NAME: ${{ secrets.DEMO_DB_NAME || 'openwes' }}
        run: |
          set -euo pipefail
          sudo apt-get install -y mysql-client
          mysqldump -h 127.0.0.1 -P 13306 -u"$DB_USER" -p"$DB_PASSWORD" \
            --single-transaction --no-tablespaces --set-gtid-purged=OFF "$DB_NAME" | gzip > demo-backup.sql.gz
      - name: Keep backup for 7 days
        uses: actions/upload-artifact@v4
        with:
          name: demo-backup
          path: demo-backup.sql.gz
          retention-days: 7
      - name: Reset demo warehouse
        working-directory: tools/demo
        env:
          WAREHOUSE_CODE: ${{ inputs.warehouse || 'DEMO' }}
          DB_HOST: 127.0.0.1
          DB_PORT: 13306
          DB_USER: ${{ secrets.DEMO_DB_USER }}
          DB_PASSWORD: ${{ secrets.DEMO_DB_PASSWORD }}
          DB_NAME: ${{ secrets.DEMO_DB_NAME || 'openwes' }}
          REDIS_HOST: 127.0.0.1
          REDIS_PORT: 16379
          REDIS_PASSWORD: ${{ secrets.DEMO_REDIS_PASSWORD }}
          REDIS_DB: 3
        run: node reset.js
      - name: Verify demo health
        run: |
          set -euo pipefail
          for i in $(seq 1 20); do
            if curl -fsS -m 5 https://demo.openwes.top/gw/actuator/health | grep -q '"status":"UP"'; then
              exit 0
            fi
            sleep 3
          done
          echo "demo health check failed"
          exit 1
```

说明：`schedule` 使用 UTC；`0 19 * * *` 等于北京时间 03:00。仓库没有 GitHub 部署 workflow（部署由 `openwes-deploy` skill 本地执行），所以这里的 `SSH_HOST/SSH_USER/SSH_PASSWORD` 是新建的独立 secrets；建议改用受限 SSH key，并让 `DEMO_DB_USER` 只拥有 demo 库所需的最小权限。备份 artifact 只保留 7 天；如果仓库是公开的，确认 demo 库只含演示数据，不要把客户数据带进 artifact。

- [ ] **Step 5: 写 `docs/ops/demo-environment.md`**

必须包含：

- demo 域名、服务器、warehouse code、工位 code。
- 数据范围：只重置 `DEMO`；不触碰用户、字典、其他仓库。
- 手动重置（本地/隧道）：
  ```bash
  ssh -N -L 13306:127.0.0.1:3306 -L 16379:127.0.0.1:6379 ubuntu@106.54.219.140
  cd tools/demo
  DB_HOST=127.0.0.1 DB_PORT=13306 DB_USER=... DB_PASSWORD=... DB_NAME=openwes \
  REDIS_HOST=127.0.0.1 REDIS_PORT=16379 REDIS_PASSWORD=... REDIS_DB=3 node reset.js
  ```
- GitHub Actions 手动触发步骤与每日计划。
- 故障排查：SSH tunnel 失败、MySQL 权限、Redis 密码、DEMO 仓库不存在。
- 演示前检查：登录、DEMO 仓库可选、工位在线、库存数量。

- [ ] **Step 6: 验证 workflow YAML**

```bash
npx --yes js-yaml .github/workflows/demo-reset.yml >/dev/null
```

Expected: 退出码 0。

- [ ] **Step 7: 提交**

```bash
git add tools/demo/reset.js tools/demo/seed.js tools/demo/README.md .github/workflows/demo-reset.yml docs/ops/demo-environment.md
git commit -m "feat(demo): add warehouse-scoped reset and scheduled workflow"
```

---

### Task 14: Demo 截图、30 秒 GIF 与 5 分钟视频

**Files:**
- Create: `e2e-tests/scripts/capture-demo-assets.js`
- Create: `docs/marketing/demo-script.md`
- Create: `docs/public/images/demo/*.webp`、`docs/public/images/demo/demo-30s.gif`
- Modify: `README.md`、`README_CN.md`、`docs/index.md`、`docs/en/index.md`（视频/截图链接）
- Test: `ffprobe`、文件大小、截图数量

**Interfaces:**
- Consumes: Task 12/13 的 DEMO 数据；`e2e-tests/utils/ui-login.js`、`navigate.js`；Playwright Chromium。
- Produces: 至少 8 张 WebP 截图、1 个 ≤5MB 的 30 秒 GIF、1 个 5 分钟 MP4（外链，不提交）、`demo-script.md`。

- [ ] **Step 1: 写失败检查**

```bash
test -f e2e-tests/scripts/capture-demo-assets.js || echo "MISSING: capture script"
test -f docs/marketing/demo-script.md || echo "MISSING: demo script"
```

Expected: 两条 MISSING。

- [ ] **Step 2: 写 `e2e-tests/scripts/capture-demo-assets.js`**

```js
/**
 * Capture demo screenshots and a raw video from a running Open WES demo.
 *
 * Usage:
 *   BASE_URL=https://demo.openwes.top \
 *   DEMO_USER=admin DEMO_PASS=... DEMO_WAREHOUSE=DEMO DEMO_STATION_ID=9001 \
 *   OUT_DIR=../docs/public/images/demo \
 *   node capture-demo-assets.js
 */
const { chromium } = require('@playwright/test');
const path = require('path');
const fs = require('fs');
const { uiLogin } = require('../utils/ui-login');
const { navigateTo } = require('../utils/navigate');

const BASE_URL = process.env.BASE_URL || 'https://demo.openwes.top';
const OUT_DIR = path.resolve(process.env.OUT_DIR || path.join(__dirname, '..', '..', 'docs', 'public', 'images', 'demo'));
const VIDEO_DIR = path.resolve(process.env.VIDEO_DIR || path.join(__dirname, '..', '..', 'docs', 'marketing', 'assets', 'raw'));
const WAREHOUSE = process.env.DEMO_WAREHOUSE || 'DEMO';
const STATION_ID = process.env.DEMO_STATION_ID || '9001';

// uiLogin() reads TEST_USERNAME / TEST_PASSWORD; map the demo-specific names.
process.env.TEST_USERNAME = process.env.DEMO_USER || 'admin';
process.env.TEST_PASSWORD = process.env.DEMO_PASS || process.env.TEST_PASSWORD || '123456';

async function shot(page, name) {
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(1200);
  const file = path.join(OUT_DIR, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  console.log(`[shot] ${file}`);
}

(async () => {
  fs.mkdirSync(VIDEO_DIR, { recursive: true });
  const browser = await chromium.launch();
  const context = await browser.newContext({
    baseURL: BASE_URL,
    viewport: { width: 1920, height: 1080 },
    recordVideo: { dir: VIDEO_DIR, size: { width: 1920, height: 1080 } },
  });
  const page = await context.newPage();

  await uiLogin(page);
  await page.evaluate(({ warehouse, stationId }) => {
    localStorage.setItem('warehouseCode', warehouse);
    localStorage.setItem('stationId', stationId);
  }, { warehouse: WAREHOUSE, stationId: STATION_ID });

  await page.reload();
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(1500);
  await shot(page, '01-dashboard');

  await navigateTo(page, '/wms/data-center/inbound/inbound-plan-order');
  await shot(page, '02-inbound-plan');

  await page.evaluate(() => document.querySelector('a[href="/wms/workStation"]')?.click());
  await page.waitForTimeout(2500);
  await shot(page, '03-receive-station');

  await navigateTo(page, '/wms/data-center/outbound/outbound-plan-order');
  await shot(page, '04-outbound-plan');

  await page.evaluate(() => document.querySelector('a[href="/wms/workStation"]')?.click());
  await page.waitForTimeout(2500);
  await shot(page, '05-pick-station');

  await navigateTo(page, '/wms/data-center/stock/container-stock');
  await shot(page, '06-stock');

  await navigateTo(page, '/wms/data-center/stock/stocktake');
  await shot(page, '07-stocktake');

  await navigateTo(page, '/plugin-platform/plugins');
  await shot(page, '08-plugin-platform');

  const video = page.video();
  await context.close();
  const videoPath = await video.path();
  const target = path.join(VIDEO_DIR, 'raw-demo.webm');
  fs.copyFileSync(videoPath, target);
  console.log(`[video] ${target}`);
  await browser.close();
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
```

注意：本脚本只产出截图和一段短的原始录屏，不负责 5 分钟成片。`/wms/workStation` 的跳转依赖工位在线状态；执行前必须把 `DEMO-ST01` 上线，并在拍 `03-receive-station` 前切到 `RECEIVE` 模式、拍 `05-pick-station` 前切到 `PICKING` 模式（可在工位 UI 操作，或调用工位上线 API）。如果无法在自动化过程中切换模式，03/05 改为手动截取，不要用错误页面的截图冒充。若某个页面选择器变化，先用 `npx playwright codegen` 修正，不要用固定 sleep 掩盖。

- [ ] **Step 3: 在 demo 上执行**

```bash
# 首次安装
cd e2e-tests
npm ci
npx playwright install chromium

# 采集
BASE_URL=https://demo.openwes.top \
DEMO_USER=admin DEMO_PASS='<demo-password>' \
DEMO_WAREHOUSE=DEMO DEMO_STATION_ID=9001 \
OUT_DIR=../docs/public/images/demo \
node scripts/capture-demo-assets.js
```

`DEMO_PASS` 从 `~/.openwes/env.local` 或密码管理器读取，不写进仓库。5 分钟成片用 OBS/Playwright 手动录屏 + 讲解完成，按 `demo-script.md` 的分镜在每个关键页面停留 20-40 秒；`capture-demo-assets.js` 的原始录屏只用于素材，不要用 ffmpeg 慢放伪造时长。

**5 分钟成片：** 用 OBS 按 `demo-script.md` 录制 1920×1080 带讲解的完整流程，保存为 `docs/marketing/assets/raw/demo-manual.mkv`。截图脚本不负责这一段。

- [ ] **Step 4: 生成 WebP、GIF、MP4**

```bash
# 生成 WebP 截图
cd docs/public/images/demo
for f in 0*.png; do
  ffmpeg -y -i "$f" -vf "scale=1600:-1" -quality 80 "${f%.png}.webp"
done

# 回到仓库根目录；OBS 手动录屏保存为 docs/marketing/assets/raw/demo-manual.mkv
# （capture-demo-assets.js 产出的 raw-demo.webm 只是短片段，不用于 5 分钟成片）
cd "$(git rev-parse --show-toplevel)"
mkdir -p docs/marketing/assets
ffmpeg -i docs/marketing/assets/raw/demo-manual.mkv \
  -c:v libx264 -crf 23 -preset medium -movflags +faststart \
  docs/marketing/assets/demo-5min.mp4

# 30 秒 GIF（调色板优化；GIF 进仓库，MP4 留在 gitignored 的 marketing/assets）
# 从 5 分钟成片的高光段截 30 秒（示例从 1:00 开始；按 demo-script.md 调整）
ffmpeg -ss 00:01:00 -i docs/marketing/assets/demo-5min.mp4 -t 30 \
  -vf "fps=10,scale=640:-1:flags=lanczos,palettegen" /tmp/palette.png
ffmpeg -ss 00:01:00 -i docs/marketing/assets/demo-5min.mp4 -i /tmp/palette.png -t 30 -lavfi \
  "fps=10,scale=640:-1:flags=lanczos[x];[x][1:v]paletteuse" \
  docs/public/images/demo/demo-30s.gif
```

验收：

```bash
ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 docs/marketing/assets/demo-5min.mp4
ls -lh docs/public/images/demo/demo-30s.gif docs/marketing/assets/demo-5min.mp4
```

Expected: MP4 时长 240-360 秒；GIF ≤5 MB（超过则降到 480px/8fps，不要提交大 GIF）。

- [ ] **Step 5: 写 `docs/marketing/demo-script.md`**

必须包含：

- 30 分钟销售 demo 脚本（沿用 GTM §8.5）：

| 时间 | 内容 | 目的 |
|------|------|------|
| 0-5 min | 定位：WES 在 WMS 与设备之间 | 对齐认知 |
| 5-15 min | 入库：计划 → 收货 → 上架 → 库存 | 业务闭环 |
| 15-25 min | 出库：订单 → 波次 → 工位拣选 → 发货 | 核心价值 |
| 25-28 min | 插件/AI：生成一个设备适配器 | 差异化 |
| 28-30 min | 案例/合作方式/下一步 | 转化 |

- 5 分钟视频分镜：每个镜头对应的页面、操作、讲解要点、目标时长。
- 演示前检查清单：`DEMO` 仓库存在、库存数量正确、工位在线、插件工作台可打开、AI key 有效（若演示 AI）。
- 重置命令：`node tools/demo/reset.js` 或 GitHub Actions → Reset demo data。
- 录屏环境：1920×1080、浏览器 100% 缩放、隐藏书签栏、中文界面；英文视频另录或加字幕。

- [ ] **Step 6: 更新 README 与 landing**

- `README.md` / `README_CN.md`：在“See it running”加入 30 秒 GIF 的 GitHub 链接（`docs/public/images/demo/demo-30s.gif`）；视频入口保持指向 `https://docs.openwes.top/guides/quickstart`。
- `docs/guides/quickstart.md` 与 `docs/en/guides/quickstart.md`：新增「视频 / Video」小节，写入上传后的 Bilibili/YouTube 真实链接。
- `docs/index.md` / `docs/en/index.md`：hero 图改为 `/images/demo/01-dashboard.webp`；增加“30 秒预览”GIF 与视频入口（指向 `/guides/quickstart#视频`，英文指向 `/en/guides/quickstart#video`）。
- `docs/marketing/assets/` 用于存放 5 分钟 MP4 源文件，已被 `.gitignore` 排除；上传后把链接写入上述页面。

- [ ] **Step 7: 验证**

```bash
ls docs/public/images/demo/*.webp | wc -l
test -f docs/public/images/demo/demo-30s.gif
test -f docs/marketing/assets/demo-5min.mp4
ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 docs/marketing/assets/demo-5min.mp4
cd website && npm run docs:build
```

Expected: 至少 8 张 WebP；GIF/MP4 存在；视频 240-360 秒；站点构建成功。

- [ ] **Step 8: 提交**

```bash
git add e2e-tests/scripts/capture-demo-assets.js docs/marketing/demo-script.md docs/public/images/demo README.md README_CN.md docs/index.md docs/en/index.md
git commit -m "docs: add demo capture script, screenshots, GIF, and demo script"
```

注意：不要提交 `docs/public/images/demo/demo-5min.mp4`（文件大）；若要提交，先确认单文件 <20 MB 并使用 Git LFS。`docs/public/images/demo/*.png` 已被 `.gitignore` 排除，提交只包含 WebP/GIF。

---

## Phase 4：线上托管与状态页

### Task 15: 公网托管（宿主机 nginx + TLS + docs 部署）

**Files:**
- Create: `deploy/nginx/openwes.conf`
- Create: `scripts/deploy-website.sh`
- Create: `docs/ops/public-hosting.md`
- Modify: `client/nginx.conf`（补 `client_max_body_size 250m;`，避免容器内 nginx 先返回 413）
- Test: `curl -I` 四个域名 + 网关健康检查

**Interfaces:**
- Consumes: 腾讯云 `106.54.219.140`、宿主 nginx 1.24、现有 `openwes-web` 容器（80）、`~/.openwes/env.local`、Aliyun DNS。
- Produces: `https://www.openwes.top`、`https://docs.openwes.top`、`https://demo.openwes.top`、`https://status.openwes.top` 可用；`/data/workspace/nginx/docs/build` 为站点根。

- [ ] **Step 0: P0 硬门禁**

```bash
if [ "${P0_SIGNOFF:-0}" != "1" ]; then
  echo "P0 security gate not signed off. Complete production-readiness SEC-01..SEC-04 first, or export P0_SIGNOFF=1 after manual verification."
  exit 1
fi
```

不要在公网主机上跳过此步；P0 未签收时只允许内网验证。

- [ ] **Step 1: 写失败检查**

```bash
for u in https://www.openwes.top https://docs.openwes.top https://demo.openwes.top; do
  echo -n "$u -> "; curl -s -o /dev/null -w '%{http_code}\n' -m 10 "$u" || true
done
```

Expected: `000` 或连接失败（域名 NXDOMAIN/未配置）。

- [ ] **Step 2: 写 `deploy/nginx/openwes.conf`**

```nginx
# /etc/nginx/sites-available/openwes
# 80 端口：IP / localhost / demo 默认入口；www/docs 静态站；status 反代。
# certbot --nginx 会在此文件追加 443 server 块与跳转。

server {
    listen 80 default_server;
    listen [::]:80 default_server;
    server_name _;
    client_max_body_size 250m;

    location / {
        proxy_pass http://127.0.0.1:8081;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 300s;
    }
}

server {
    listen 80;
    listen [::]:80;
    server_name demo.openwes.top;
    client_max_body_size 250m;

    location / {
        proxy_pass http://127.0.0.1:8081;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 300s;
    }
}

server {
    listen 80;
    listen [::]:80;
    server_name www.openwes.top docs.openwes.top;
    root /data/workspace/nginx/docs/build;
    index index.html;
    client_max_body_size 10m;

    location / {
        try_files $uri $uri.html $uri/ =404;
    }

    location ~* \.(css|js|png|jpg|jpeg|gif|ico|svg|webp|woff|woff2|ttf|eot)$ {
        expires 7d;
        add_header Cache-Control "public";
    }
}

server {
    listen 80;
    listen [::]:80;
    server_name status.openwes.top;

    location = / {
        return 302 /status/openwes;
    }

    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

说明：`default_server` 处理 IP 与 localhost（保留 openwes-deploy 的健康检查），`demo.openwes.top` 有独立 server 块以便 certbot 为它签发 443 证书；`www/docs/demo/status` 四个名字都在 certbot 的 `-d` 列表中。现有 `/etc/nginx/sites-enabled/default` 监听 8080，保持不动；Task 15 只新增 80 站点。`client_max_body_size` 必须与 `client/nginx.conf` 同步为 250m，否则容器内 nginx 会先返回 413。

- [ ] **Step 3: 写 `scripts/deploy-website.sh`**

```bash
#!/usr/bin/env bash
# Build the VitePress site and publish it to the Tencent Cloud host.
set -euo pipefail

REPO="${OPENWES_REPO:-D:/open-wes}"
ENV_FILE="${OPENWES_ENV_FILE:-$HOME/.openwes/env.local}"
SSH_USER="${OPENWES_DEPLOY_USER:-}"
HOST="${OPENWES_DEPLOY_HOST:-}"

[[ -f "$ENV_FILE" ]] || { echo "missing $ENV_FILE"; exit 1; }
# shellcheck disable=SC1090
source "$ENV_FILE"
HOST="${HOST:-${TENCENT_SSH_HOST:-}}"
SSH_USER="${SSH_USER:-${TENCENT_SSH_USER:-ubuntu}}"
[[ -n "$HOST" ]] || { echo "TENCENT_SSH_HOST not set"; exit 1; }
[[ -n "${TENCENT_SSH_PASSWORD:-}" ]] || { echo "TENCENT_SSH_PASSWORD not set"; exit 1; }
export TENCENT_SSH_PASSWORD

ASKPASS="$HOME/.openwes/askpass.sh"
if [[ ! -x "$ASKPASS" ]]; then
  printf '#!/bin/sh\nprintf "%%s\\n" "$TENCENT_SSH_PASSWORD"\n' > "$ASKPASS"
  chmod +x "$ASKPASS"
fi
export SSH_ASKPASS="$ASKPASS" SSH_ASKPASS_REQUIRE=force DISPLAY=:0
SSH_OPTS=(-o PreferredAuthentications=password -o PubkeyAuthentication=no -o ConnectTimeout=15 -o StrictHostKeyChecking=accept-new)
sshx() { ssh "${SSH_OPTS[@]}" "$SSH_USER@$HOST" "$@"; }
scpx() { scp "${SSH_OPTS[@]}" "$@"; }

cd "$REPO/website"
npm ci --no-audit --no-fund
npm run docs:build
DIST="$REPO/docs/.vitepress/dist"
[[ -f "$DIST/index.html" ]] || { echo "docs build missing index.html"; exit 1; }

WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
tar -czf "$WORK/site.tar.gz" -C "$DIST" .
scpx "$WORK/site.tar.gz" "$SSH_USER@$HOST:/tmp/openwes-site.tar.gz"

sshx 'set -e
  sudo mkdir -p /data/workspace/nginx/docs/backup
  if [ -d /data/workspace/nginx/docs/build ] && [ "$(ls -A /data/workspace/nginx/docs/build)" ]; then
    ts=$(date +%Y%m%d-%H%M%S)
    sudo tar -czf "/data/workspace/nginx/docs/backup/site-$ts.tar.gz" -C /data/workspace/nginx/docs/build .
    sudo find /data/workspace/nginx/docs/backup -name "site-*.tar.gz" -mtime +14 -delete
  fi
  sudo rm -rf /data/workspace/nginx/docs/build
  sudo mkdir -p /data/workspace/nginx/docs/build
  sudo tar -xzf /tmp/openwes-site.tar.gz -C /data/workspace/nginx/docs/build
  rm -f /tmp/openwes-site.tar.gz
  sudo nginx -t
  sudo systemctl reload nginx'

echo "website deployed: https://www.openwes.top"
```

- [ ] **Step 4: 写 `docs/ops/public-hosting.md`**

必须包含：

1. **DNS（Aliyun）**：四条 A 记录指向 `106.54.219.140`，TTL 600：
   - `www`
   - `docs`
   - `demo`
   - `status`
2. **安全组**：入站放行 80/443；22 仅维护者 IP；关闭 3306/6379/8848/8090/9010/9040 公网（P0 范围，至少 demo 前完成 80/443 收敛）。关闭 8090 后外部 E2E/API 将不可直连；用 SSH 隧道（`-L 18090:127.0.0.1:8090`）或仅放行维护者 IP。
3. **把 UI 容器从 80 迁到 127.0.0.1:8081**（一次性，带备份）：

```bash
ssh ubuntu@106.54.219.140
cd /data/workspace/openwes-ui
cp docker-compose.yml docker-compose.yml.bak
sed -i 's/"80:80"/"127.0.0.1:8081:80"/' docker-compose.yml
docker compose up -d
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8081/
```

   同步把 `client/nginx.conf` 与服务器 `/data/workspace/openwes-ui/nginx.conf` 的 `client_max_body_size` 改为 `250m`，重建/重启 UI 容器；否则插件包/导入文件会在容器内 nginx 被 413。

4. **启用宿主 nginx 站点**：

```bash
scp deploy/nginx/openwes.conf ubuntu@106.54.219.140:/tmp/openwes.conf
ssh ubuntu@106.54.219.140 'sudo install -m 644 /tmp/openwes.conf /etc/nginx/sites-available/openwes && sudo ln -sf /etc/nginx/sites-available/openwes /etc/nginx/sites-enabled/openwes && sudo nginx -t && sudo systemctl reload nginx'
```

5. **签发证书**：

```bash
ssh ubuntu@106.54.219.140 'sudo apt-get update && sudo apt-get install -y certbot python3-certbot-nginx'
ssh ubuntu@106.54.219.140 'sudo certbot --nginx -d www.openwes.top -d docs.openwes.top -d demo.openwes.top -d status.openwes.top --agree-tos -m admin@openwes.top --redirect'
```

6. **部署站点**：`bash scripts/deploy-website.sh`。
7. **验证**：

```bash
curl -I https://www.openwes.top
curl -I https://docs.openwes.top
curl -I https://demo.openwes.top
curl -fsS https://demo.openwes.top/gw/actuator/health
```

Expected: 200/301；健康检查 `{"status":"UP",...}`。
8. **回滚**：
   - 先删除 `/etc/nginx/sites-enabled/openwes` 并 `sudo nginx -t && sudo systemctl reload nginx`，释放 80。
   - 再恢复 `openwes-ui/docker-compose.yml.bak` 并 `docker compose up -d`，确认 `curl -I http://localhost/` 返回 200。
   - 恢复上一份站点备份：`tar -xzf /data/workspace/nginx/docs/backup/site-<ts>.tar.gz -C /data/workspace/nginx/docs/build`。

- [ ] **Step 5: 执行 DNS、UI 迁移、nginx、certbot**

按 Step 4 顺序执行。每步后用 `curl` 验证；不要在证书未签发前把 demo 链接发出去。

- [ ] **Step 6: 部署站点并验证**

```bash
bash scripts/deploy-website.sh
curl -I https://www.openwes.top
curl -I https://docs.openwes.top
```

Expected: 站点返回 200，页面标题包含 `Open WES`。

- [ ] **Step 7: 提交**

```bash
git add deploy/nginx/openwes.conf scripts/deploy-website.sh docs/ops/public-hosting.md client/nginx.conf
git commit -m "ops: add host nginx, TLS, and website deployment"
```

---

### Task 16: Uptime Kuma 状态页

**Files:**
- Create: `deploy/uptime-kuma/docker-compose.yml`
- Create: `docs/ops/status-page.md`
- Test: `curl -I https://status.openwes.top` + 模拟一次故障

**Interfaces:**
- Consumes: Task 15 的 nginx `status.openwes.top` 反代到 `127.0.0.1:3001`。
- Produces: 公开状态页，监控 www/docs/demo/demo 健康检查；故障通知。

- [ ] **Step 0: P0 硬门禁**

```bash
if [ "${P0_SIGNOFF:-0}" != "1" ]; then
  echo "P0 security gate not signed off; status page must not go public."
  exit 1
fi
```

- [ ] **Step 1: 写失败检查**

```bash
curl -s -o /dev/null -w '%{http_code}\n' -L -m 10 https://status.openwes.top || true
```

Expected: `000` 或 502。

- [ ] **Step 2: 写 `deploy/uptime-kuma/docker-compose.yml`**

```yaml
services:
  uptime-kuma:
    image: louislam/uptime-kuma:1
    container_name: uptime-kuma
    volumes:
      - uptime-kuma-data:/app/data
    ports:
      - "127.0.0.1:3001:3001"
    restart: unless-stopped

volumes:
  uptime-kuma-data:
```

- [ ] **Step 3: 在服务器启动**

```bash
scp deploy/uptime-kuma/docker-compose.yml ubuntu@106.54.219.140:/tmp/uptime-kuma-compose.yml
ssh ubuntu@106.54.219.140 'mkdir -p /data/workspace/openwes-status && cp /tmp/uptime-kuma-compose.yml /data/workspace/openwes-status/docker-compose.yml && cd /data/workspace/openwes-status && docker compose up -d'
```

- [ ] **Step 4: 配置监控与状态页**

在 `https://status.openwes.top` 完成：

1. 创建管理员账号（强密码，保存到密码管理器，不写仓库）。
2. 添加 4 个 HTTP(s) 监控：
   - `https://www.openwes.top`，关键字 `Open WES`，间隔 60s。
   - `https://docs.openwes.top`，关键字 `Open WES`，间隔 60s。
   - `https://demo.openwes.top`，HTTP 200，间隔 60s。
   - `https://demo.openwes.top/gw/actuator/health`，关键字 `"status":"UP"`，间隔 60s。
3. 创建状态页：slug `openwes`，标题 `Open WES Status`，分组 `Public sites`，公开。
4. 配置通知：SMTP 邮件或 webhook（飞书/钉钉/Slack），保存凭据在 Uptime Kuma UI，不写仓库。
5. 验收：状态页显示 4 个监控均为 Up。

- [ ] **Step 5: 故障演练**

```bash
# 停止站点容器
ssh ubuntu@106.54.219.140 'docker stop openwes-web'
# 等待 1-2 分钟，状态页应显示 Down，并触发通知
ssh ubuntu@106.54.219.140 'docker start openwes-web'
```

Expected: 状态页在 2 分钟内变 Down，收到通知；恢复后变 Up。

- [ ] **Step 6: 写 `docs/ops/status-page.md`**

必须包含：

- 组件位置：`/data/workspace/openwes-status`，端口 3001，卷 `uptime-kuma-data`。
- 监控列表、间隔、关键字。
- 状态页 slug 与访问地址。
- 通知配置步骤（不记录真实凭据）。
- 故障演练步骤与恢复。
- 备份：`docker run --rm -v openwes-status_uptime-kuma-data:/data -v $PWD:/backup alpine tar czf /backup/uptime-kuma-$(date +%F).tar.gz -C /data .`（按实际卷名调整）。
- 升级：`docker compose pull && docker compose up -d`。

- [ ] **Step 7: 提交**

```bash
git add deploy/uptime-kuma/docker-compose.yml docs/ops/status-page.md
git commit -m "ops: add Uptime Kuma status page"
```

---

## Phase 5：上线材料与总验收

### Task 17: 渠道申请与发布素材包

**Files:**
- Create: `docs/marketing/launch-kit.md`
- Test: grep 必需章节 + 禁用词检查

**Interfaces:**
- Consumes: README、docs、demo、Gitee 同步（Task 6）、GitHub 设置（Task 4）。
- Produces: Gitee GVP、HelloGitHub、OSChina、DeepWiki、awesome lists 的可提交文案；中文/英文发布稿；good first issue 列表。

- [ ] **Step 1: 写失败检查**

```bash
test -f docs/marketing/launch-kit.md || echo "MISSING: launch-kit.md"
grep -q "Gitee GVP" docs/marketing/launch-kit.md 2>/dev/null || echo "MISSING: GVP section"
```

Expected: 两条 MISSING。

- [ ] **Step 2: 写 `docs/marketing/launch-kit.md`**

必须包含以下章节与内容：

```markdown
# Launch kit

## Gitee GVP 申请

- 项目名称：Open WES
- 项目地址：https://gitee.com/pigTear/open-wes
- 一句话：开源、可插拔、AI 加持的仓库执行系统（WES），位于 WMS 与设备之间。
- 项目简介（300 字）：覆盖入库、出库、库存、盘点、任务编排、设备代理、工位、脚本插件、AI 生成、监控；MIT 许可；Java 17 + Spring Boot 3 + React/AMIS。
- 亮点（5 条）：
  1. 开源 WES 定位，不做完整 WMS，专注执行编排。
  2. Groovy 脚本插件，数据库存储，免打包免重启。
  3. AI 按设备协议生成适配器初稿，工作台可编辑/测试/发布。
  4. 微服务 + DDD 架构，中英双语文档。
  5. 4 条 Playwright E2E 与 Prometheus/Grafana/Loki 监控。
- 维护计划：每周 issue/PR 处理；每月 release；季度 roadmap 复盘。
- 申请入口：Gitee 项目页 → 申请 GVP（同步追上 GitHub 后提交）。

## HelloGitHub 推荐

- 提交方式：https://github.com/521xueweihan/HelloGitHub 的 issue 模板「推荐项目」。
- 标题：Open WES — 开源仓库执行系统（WES）
- 正文：项目地址、一句话、3 个亮点、demo/docs 链接、截图 1 张。
- 注意：先确认最新一期收录范围与格式，再提交。

## OSChina / DeepWiki / awesome lists

- OSChina：https://www.oschina.net/project 提交项目，分类「企业应用/物流」。
- DeepWiki：保持 README 与文档站可索引；badge 已在 README。
- awesome lists：在 GitHub 搜索 `awesome-wms`、`awesome-logistics`、`awesome-warehouse`，按各仓库 CONTRIBUTING 提 PR，一条一行：项目名 + 链接 + 一句话。

## 中文发布稿（公众号/知乎/掘金）

标题：《WES 不是更便宜的 WMS：开源仓库执行系统能解决什么问题》
结构：定位 → WMS/WES/WCS 分层 → demo → 插件/AI 差异化 → 设计伙伴招募。
首段：Open WES 是 MIT 开源的 WES，位于 WMS 与设备之间，帮集成商把订单编排到输送线/堆垛机/AMR，插件化对接设备，无授权费。

## 英文发布稿（LinkedIn / Show HN / Reddit r/warehousing）

Title: "Open WES: an open-source Warehouse Execution System between WMS and equipment"
Body: problem → what it does → demo/docs → plugin/AI differentiator → design partner call.
避免： "WMS replacement", "zero cost", "works with every device".

## 发布前检查

- [ ] demo/docs/status 三个域名可访问（status 根路径允许 302）。
- [ ] README 与文档站口径一致（单租户/多仓库）。
- [ ] Gitee master 与 GitHub master SHA 一致。
- [ ] 至少 5 个 good first issue。
- [ ] 30 秒 GIF 与 5 分钟视频可用。
```

- [ ] **Step 3: 检查**

```bash
grep -q "Gitee GVP" docs/marketing/launch-kit.md
grep -q "HelloGitHub" docs/marketing/launch-kit.md
grep -q "英文发布稿" docs/marketing/launch-kit.md
! grep -RqiE "multi-tenant|零成本|开箱即用|(^|[^不])替代 ?WMS|支持所有设备" docs/marketing/launch-kit.md
```

Expected: 全部通过。

- [ ] **Step 4: 提交**

```bash
git add docs/marketing/launch-kit.md
git commit -m "docs: add channel application and launch kit"
```

---

### Task 18: 信任面 Gate 总验收脚本

**Files:**
- Create: `scripts/verify-trust-gate.sh`
- Test: 脚本自身运行；所有 Gate 项通过

**Interfaces:**
- Consumes: Task 1-17 的全部产物。
- Produces: 一条命令输出 Gate 报告；非零退出表示未达标。

- [ ] **Step 1: 写失败检查**

```bash
test -f scripts/verify-trust-gate.sh || echo "MISSING: verify script"
```

Expected: MISSING。

- [ ] **Step 2: 写 `scripts/verify-trust-gate.sh`**

```bash
#!/usr/bin/env bash
# Verify the GTM section 5 trust gate. Exit 0 only when every automated check passes.
set -uo pipefail

fail=0
pass=0
check_file() {
  if [ -s "$1" ]; then echo "PASS file $1"; pass=$((pass+1)); else echo "FAIL file $1"; fail=$((fail+1)); fi
}
check_http() {
  local url="$1" expect="${2:-200}"
  local code
  code=$(curl -s -o /dev/null -w '%{http_code}' -m 15 "$url" || true)
  if [ "$code" = "$expect" ] || { [ "$expect" = "200" ] && { [ "$code" = "301" ] || [ "$code" = "302" ]; }; }; then
    echo "PASS http $url ($code)"; pass=$((pass+1))
  else
    echo "FAIL http $url ($code, expected $expect)"; fail=$((fail+1))
  fi
}
check_forbidden() {
  if grep -RqiE "$1" README.md README_CN.md CONTRIBUTING.md docs/index.md docs/en/index.md docs/marketing/launch-kit.md docs/guides docs/en/guides 2>/dev/null; then
    echo "FAIL forbidden phrase: $1"; fail=$((fail+1))
  else
    echo "PASS no forbidden phrase: $1"; pass=$((pass+1))
  fi
}

echo "== Files =="
for f in README.md README_CN.md CONTRIBUTING.md SECURITY.md CODE_OF_CONDUCT.md ROADMAP.md CHANGELOG.md \
         .github/ISSUE_TEMPLATE/bug_report.yml .github/PULL_REQUEST_TEMPLATE.md \
         .github/release.yml .github/workflows/ci.yml .github/workflows/deploy.yml \
         docs/marketing/launch-kit.md \
         docs/guides/quickstart.md docs/guides/deployment.md docs/guides/architecture.md \
         docs/guides/api.md docs/guides/device-integration.md docs/guides/compatibility.md \
         docs/guides/operations.md docs/guides/upgrade.md docs/guides/troubleshooting.md \
         docs/guides/security.md docs/guides/pricing.md docs/guides/legal.md \
         docs/guides/plugin-platform.md docs/en/guides/plugin-platform.md \
         docs/en/guides/quickstart.md docs/en/guides/deployment.md \
         docs/en/guides/architecture.md docs/en/guides/api.md \
         docs/en/guides/device-integration.md docs/en/guides/compatibility.md \
         docs/en/guides/security.md docs/en/guides/pricing.md docs/en/guides/legal.md \
         website/package.json docs/.vitepress/config.mjs \
         tools/demo/seed.js tools/demo/reset.js \
         deploy/nginx/openwes.conf deploy/uptime-kuma/docker-compose.yml \
         scripts/deploy-website.sh e2e-tests/scripts/capture-demo-assets.js \
         docs/marketing/demo-script.md docs/public/images/demo/demo-30s.gif \
         docs/public/images/demo/01-dashboard.webp; do
  check_file "$f"
done

echo "== Forbidden claims =="
check_forbidden "multi-tenant"
check_forbidden "零成本"
check_forbidden "开箱即用"
check_forbidden "(^|[^不])替代 ?WMS"
check_forbidden "支持所有设备"

echo "== Public endpoints =="
check_http https://www.openwes.top
check_http https://docs.openwes.top
check_http https://demo.openwes.top
check_http https://status.openwes.top
check_http https://demo.openwes.top/gw/actuator/health

echo "== Docs build =="
if (cd website && npm ci --no-audit --no-fund >/dev/null 2>&1 && npm run docs:build >/dev/null 2>&1); then
  echo "PASS docs build"; pass=$((pass+1))
else
  echo "FAIL docs build"; fail=$((fail+1))
fi

echo "== Gitee mirror =="
github_sha=$(git ls-remote https://github.com/jingsewu/open-wes.git refs/heads/master | awk '{print $1}')
gitee_sha=$(git ls-remote https://gitee.com/pigTear/open-wes.git refs/heads/master | awk '{print $1}')
if [ -n "$github_sha" ] && [ "$github_sha" = "$gitee_sha" ]; then
  echo "PASS Gitee mirror ($github_sha)"; pass=$((pass+1))
else
  echo "FAIL Gitee mirror github=$github_sha gitee=$gitee_sha"; fail=$((fail+1))
fi

echo "== P0 dependency =="
if [ "${P0_SIGNOFF:-0}" = "1" ]; then
  echo "PASS P0 sign-off (manual confirmation via P0_SIGNOFF=1)"; pass=$((pass+1))
else
  echo "FAIL P0 sign-off not confirmed; set P0_SIGNOFF=1 only after SEC-01..SEC-04 verification"; fail=$((fail+1))
fi
echo "MANUAL: confirm a design partner LOI or anonymized pilot case exists (GTM section 5 item 6)."

echo
echo "Summary: pass=$pass fail=$fail"
[ "$fail" -eq 0 ]
```

- [ ] **Step 3: 运行并修复缺口**

```bash
P0_SIGNOFF=1 bash scripts/verify-trust-gate.sh
```

Expected: 初次运行会列出未完成项；逐项回到对应 Task 修复。所有自动项通过后输出 `Summary: pass=<n> fail=0`。`P0_SIGNOFF=1` 只能在生产就绪计划 SEC-01..SEC-04 验收后设置。

- [ ] **Step 4: 记录 Gate 结果**

在 `docs/marketing/launch-kit.md` 增加“Gate 结果”小节：

```markdown
## Gate 结果

- 运行日期：执行当天日期
- 命令：`P0_SIGNOFF=1 bash scripts/verify-trust-gate.sh`
- 结果：粘贴脚本输出的 `Summary: pass=<n> fail=0`
- 人工确认：P0 安全完成（是/否）；设计伙伴意向书（是/否）
```

- [ ] **Step 5: 提交**

```bash
git add scripts/verify-trust-gate.sh docs/marketing/launch-kit.md
git commit -m "chore: add trust gate verification script"
```

---

## 验收映射（Definition of Done）

全部 Task 完成后，以下条件必须同时成立：

- [ ] `bash scripts/verify-trust-gate.sh` 输出 `fail=0`。
- [ ] `https://www.openwes.top`、`https://docs.openwes.top`、`https://demo.openwes.top`、`https://status.openwes.top` 均可访问。
- [ ] `docs/.vitepress/dist` 由 CI 的 `Docs build` job 验证；`docs/guides/` 的 12 页文档（quickstart/deployment/architecture/api/device-integration/compatibility/operations/upgrade/troubleshooting/security/pricing/legal）齐全。
- [ ] `tools/demo/reset.js` 可在不影响其他仓库的前提下重建 `DEMO`；GitHub Actions 可手动/每日重置。
- [ ] `docs/public/images/demo/` 至少 8 张截图 + 30 秒 GIF；5 分钟视频已上传并链接。
- [ ] Gitee master 与 GitHub master SHA 一致；GVP 申请材料已准备。
- [ ] GitHub Discussions 开启，topics 已设置，5 个 `good first issue` 已创建。
- [ ] README/CONTRIBUTING/文档站统一口径：单租户/多仓库；无禁用词。
- [ ] 人工确认：生产就绪计划 Phase 0-1（P0 安全）完成；有 1 份设计伙伴意向书或匿名试点案例。

## 风险与回滚

| 风险 | 影响 | 应对 |
|------|------|------|
| P0 未完成就公开 demo | 安全事件，信任崩塌 | Task 15/16 Step 0 硬门禁 + `verify-trust-gate.sh` 失败；未确认前只在内网验证 |
| 域名/DNS 未生效 | 所有链接 404 | Task 15 先做 DNS，TTL 600，逐域名 curl |
| certbot 失败 | 无 HTTPS | 保留 80 访问；检查 80/443 安全组与 DNS；回滚 UI 到 80 |
| UI 改端口导致部署健康检查失败 | 部署脚本误判 | 先迁 UI 并验证 `http://localhost/` 经 nginx 返回 200，再改其他 |
| demo 重置误删其他仓库 | 演示数据/客户数据丢失 | reset 只按 `warehouse_code='DEMO'`；重置前 `mysqldump` 并保留 7 天 artifact；先在本地验证；GitHub Actions 仅手动/定时 |
| 文档站死链 | 构建失败 | VitePress 默认检查死链；每个内容 Task 结束跑 `npm run docs:build` |
| Gitee token 过期 | 镜像停更 | 每日 schedule + 失败重试；`docs/ops/gitee-sync.md` 记录轮换步骤 |
| 截图/视频选择器失效 | 素材缺失 | 用 `npx playwright codegen` 修正；不要用固定 sleep 掩盖 |
| 5 分钟 MP4 过大 | 仓库膨胀 | 不提交 MP4；仅提交 GIF/WebP；MP4 上传 Bilibili/YouTube |

---

**执行提示：** 先做 Task 1-6（纯仓库文件，可并行审阅），再做 Task 7-11（文档站），然后 Task 12-14（demo 数据与素材），最后 Task 15-18（线上托管与总验收）。Task 15 会改动线上服务器端口映射，执行前先跑 `bash ~/.claude/skills/openwes-deploy/scripts/deploy.sh --dry-run` 确认当前部署健康，并记录 `docker compose` 备份文件路径。
