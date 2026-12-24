# Production Inventory

> Phase 0 baseline for `docs/plans/2026-12-03-production-readiness-plan.md`.
> Contains variable names and owners only — never real secret values.

## Public ports

| Service | Container port | Host mapping today | Intended exposure |
|---------|----------------|--------------------|-------------------|
| frontend (nginx) | 80 | `80:80` | Public 80/443 only |
| gateway-server | 8090 | `127.0.0.1:8090:8090` | Internal only (frontend nginx proxies to `gateway-server:8090` over the compose network) |
| wes-server | 9010 | `127.0.0.1:9010:9010` | Internal only |
| station-server | 9040 | `127.0.0.1:9040:9040` | Internal/VLAN only |
| mysql | 3306 | `127.0.0.1:3306:3306` | Internal only |
| redis | 6379 | `127.0.0.1:6379:6379` | Internal only |
| nacos | 8848/9848/9849 | `127.0.0.1:...` | Internal only |
| prometheus | 9090 | `127.0.0.1:9090:9090` | Ops/VPN only |
| grafana | 3000 | `127.0.0.1:3000:3000` | Ops/VPN only |
| loki / alertmanager | 3100 / 9093 | `127.0.0.1:...` | Internal only |
| exporters | 9100/9104/... | `127.0.0.1:...` | Prometheus only |

> `docker-compose.yml` and `docker-compose.prod.yml` bind every non-80 port to `127.0.0.1`
> (localhost-only, reachable through SSH tunnels for local tools/E2E). The Tencent Cloud
> deployment uses per-service compose projects outside this repo; apply the same policy there.
> `wes-server` now verifies the forwarded JWT itself (`JwtAuthenticationFilter`) and requires
> authentication on every non-public endpoint. `station-server` still relies on the gateway and
> internal network boundary (see `docs/ops/network-topology.md`, gap 3).

## Secrets and credentials

| Variable | Consumed by | Source / storage | Owner | Rotation | Status |
|----------|-------------|------------------|-------|----------|--------|
| `JWT_SECRET` | wes-server (sign), gateway-server (verify) | gitignored `.env` / deploy env | maintainer | on suspicion | Required at startup since 2026-12-23 (>= 32 chars) |
| `AZURE_CLIENT_SECRET` | wes-server OAuth2 client (via Nacos `${AZURE_CLIENT_SECRET}`) | gitignored `.env` | maintainer | rotate | Real Azure secret leaked in git history; rotation pending |
| `DEEPSEEK_API_KEY` | wes-server / ai (`${DEEPSEEK_API_KEY}`) | gitignored `.env` | maintainer | on suspicion | Placeholder in repo |
| `PINECONE_API_KEY` | wes-server (`${PINECONE_API_KEY:}`) | gitignored `.env` | maintainer | rotate | Old key leaked in git history; rotation pending |
| `MYSQL_ROOT_PASSWORD` | mysql container (init, migrations grant, exporters) | gitignored `.env`, required by compose | maintainer | on suspicion | Externalized; compose fails fast when empty |
| `MYSQL_APP_USER` / `MYSQL_APP_PASSWORD` | wes/ai runtime datasource via Nacos `${MYSQL_APP_USER}` / `${MYSQL_APP_PASSWORD}` | `.env`; created by `initdb.d/zz_create_app_users.sh` with DML-only privileges on `openwes.*` | maintainer | on suspicion | Externalized (fresh data directory); existing volumes need manual account creation |
| `MYSQL_MIGRATION_USER` / `MYSQL_MIGRATION_PASSWORD` | Liquibase (`spring.liquibase.user/password`) | `.env`; created by the init script with DDL on `openwes.*` | maintainer | on suspicion | Externalized |
| `MYSQL_NACOS_USER` / `MYSQL_NACOS_PASSWORD` | Nacos server datasource | `.env`; created by the init script with all privileges on `nacos_config.*` | maintainer | on suspicion | Externalized |
| `REDIS_PASSWORD` | redis container (`--requirepass`), redis-exporter, Nacos Redisson `${REDIS_PASSWORD}` | gitignored `.env`, required by compose | maintainer | on suspicion | Externalized; AOF enabled |
| `NACOS_AUTH_USERNAME` / `NACOS_AUTH_PASSWORD` | gateway/station/wes Nacos client (bootstrap + discovery) | `.env`; must match the Nacos console account | maintainer | on suspicion | Externalized; Nacos server auth enabled (`NACOS_AUTH_ENABLE=true`) |
| `NACOS_AUTH_TOKEN` | Nacos server auth token key (base64, >= 32 bytes) | `.env` (`openssl rand -base64 32`) | maintainer | on suspicion | Externalized; required by compose |
| `NACOS_AUTH_IDENTITY_KEY` / `NACOS_AUTH_IDENTITY_VALUE` | Nacos server-to-server identity | `.env` | maintainer | on suspicion | Externalized |
| Nacos console default password | `nacos_config.users` seed (bcrypt hash of default `nacos`) | seeded from `initdb.d/nacos_config.sql` | maintainer | — | **Still the default**; change it in the Nacos console after first start and update `NACOS_AUTH_PASSWORD` |
| `AI_SQL_ANALYSIS_READONLY_DB_PASSWORD` | wes-server AI SQL executor | Nacos `ai.sql-analysis.readonly-db-password` | maintainer | on suspicion | Optional SELECT-only account used when `ai.sql-analysis.enabled=true` |
| `GRAFANA_ADMIN_PASSWORD` | grafana container | `.env`, required by compose | maintainer | on suspicion | Externalized; compose fails fast when empty |
| Initial app admin password | `u_user` row 1 (`init_user.sql`) | bcrypt hash of default password | maintainer | — | Seed hash is still the historical default; Liquibase flags it `must_change_password=1` so the first login forces a change. New users get an admin-set initial password (>= 8 chars) and resets return a random 12-char temporary password, both flagged for forced change |

## External dependencies

| Dependency | Used for | Configured in | Failure impact |
|------------|----------|---------------|----------------|
| Nacos 2.0.0 | service discovery + config for wes/station/gateway/ai (auth enabled; server version upgrade still pending) | compose / server env | Startup failure, no discovery |
| MySQL 8.0 | business data, Nacos config store | Nacos datasource config | Full outage |
| Redis 7.2 | cache (db3), locks, session token cache | Nacos Redisson config | Login/session and station cache failures |
| Kafka | event streaming (referenced by `kafka-exporter` target; no broker in repo compose) | monitoring config | Exporter target permanently down (OPS-04) |
| DeepSeek API | AI chat / adapter draft generation | `DEEPSEEK_API_KEY` | AI features unavailable |
| Azure AD OAuth | optional SSO login | `AZURE_CLIENT_SECRET` | SSO unavailable; local login still works |
| Pinecone | AI RAG vector store | `PINECONE_API_KEY` | AI RAG unavailable; startup fails if key empty |
| Grafana / Prometheus / Loki / AlertManager | monitoring | `monitoring/` | Observability loss |

## Scheduled / background work

| Job | Where | Notes |
|-----|-------|-------|
| Demo simulator (`openwes-mock`) | Tencent Cloud `/data/workspace/openwes-mock` | Not part of this repo; stop before deterministic E2E |
| Liquibase migrations | wes-server startup | Changelogs under `server/server/wes-server/src/main/resources/db/changelog/` |
| Domain event outbox / MQ consumers | wes-server, station-server | See `modules-utils/domain-event` |

## Verification commands

```bash
# Which ports are published by the repo compose files
grep -n "ports:" -A4 docker-compose.yml docker-compose.prod.yml

# Secrets accidentally committed (should only show placeholders / examples)
grep -RIn "sanandxuan\|root/root\|nacos/nacos\|client-secret:" \
  --exclude-dir=.git --exclude-dir=node_modules --exclude-dir=build .
```
