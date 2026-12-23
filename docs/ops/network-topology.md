# Network Topology

> Phase 0 baseline for `docs/plans/2026-12-03-production-readiness-plan.md` (Task 0.2).
> Target topology; the current compose files do not enforce all of it yet (see "Current gaps").

## Target topology

```text
Internet
   │  80 / 443 only
   ▼
Edge reverse proxy (nginx + TLS, certbot)
   ├── /            → frontend static files (openwes-web / frontend:80)
   └── /gw/*        → gateway-server:8090
                         ├── /user/**, /ai/**, /mdm/**, /wms/**, /search/**,
                         │   /plugin/**, /plugin-platform/**, /api-platform/** → wes-server:9010
                         └── /station/** → station-server:9040

Internal Docker network (not routable from the Internet):
   wes-server:9010 ──► mysql.openwes.com:3306
                   ──► redis.openwes.com:6379 (db3)
                   ──► nacos.openwes.com:8848
   station-server:9040 ──► same MySQL / Redis / Nacos
   gateway-server:8090 ──► same Redis / Nacos
   Prometheus ──► wes:9010, station:9040, gateway:8090, mysql/redis/node exporters
```

## Port matrix

| From | To | Port | Protocol | Notes |
|------|----|------|----------|-------|
| Internet | edge nginx | 80/443 | HTTP/HTTPS | Only public entry point |
| edge nginx | frontend | 80 | HTTP | Static SPA |
| frontend nginx | gateway-server | 8090 | HTTP + WebSocket (`/gw/`) | `/gw/` rewrite |
| gateway-server | wes-server | 9010 | HTTP (Spring Cloud Gateway `lb://wes`) | JWT verified at gateway |
| gateway-server | station-server | 9040 | HTTP + WebSocket (`lb://station`) | JWT verified at gateway |
| wes / station | MySQL | 3306 | MySQL wire | Internal only |
| wes / station / gateway | Redis | 6379 | RESP | Internal only |
| all services | Nacos | 8848/9848/9849 | HTTP/gRPC | Internal only |
| Prometheus | app services | 9010/9040/8090 `/actuator/prometheus` | HTTP | Internal only |
| Operators | SSH | 22 | SSH | Restrict to bastion/VPN allowlist |

## Authentication boundary

- **Today:** gateway-server validates JWT (`GlobalGatewayFilter`) and forwards the username in a
  header; it blanks the `Authorization` header on the upstream request. `wes-server` has **no**
  servlet JWT filter and its `SecurityConfiguration` still uses `.anyRequest().permitAll()`, so
  the internal services trust the network boundary. Therefore publishing 9010/9040 directly
  bypasses authentication.
- **Target (SEC-01):** only 80/443 reachable from outside; internal services bound to `expose`
  or `127.0.0.1`; then add a resource-server/JWT filter on wes-server before switching
  `SecurityConfiguration` to explicit allowlist + `authenticated()`.

## Current gaps (as of 2026-12-23)

1. ~~`docker-compose.yml` / `docker-compose.prod.yml` publish 8090, 9010, 9040, 3306, 6379, 8848 on
   all interfaces.~~ Fixed in this branch: internal ports now bind to `127.0.0.1`; only port 80 is
   published publicly.
2. ~~`client/nginx.conf` proxies `/gw/` to `api-gateway:${HOST_IP}:8090` (host port).~~ Now proxies
   to the compose service `gateway-server:8090`.
3. `wes-server` now verifies the forwarded JWT itself (`JwtAuthenticationFilter`) and requires
   authentication for everything except signin/token, OAuth2 login, health/metrics and API docs;
   the gateway forwards the verified token. `station-server` still has no service-side JWT filter
   and relies on the gateway + internal network boundary.
4. Nacos auth is enabled via compose env (`NACOS_AUTH_ENABLE=true`, token and identity from `.env`), and
   app/bootstrap configs use `${NACOS_AUTH_USERNAME}` / `${NACOS_AUTH_PASSWORD}`. Still pending:
   change the seeded default Nacos console password after first start, and upgrade the server
   version beyond 2.0.0 (SEC-03). Existing data directories do not run `initdb.d` — create the
   MySQL app/migration/Nacos accounts manually and update the Nacos config placeholders.
5. The Tencent Cloud deployment (106.54.219.140) uses per-service compose projects outside this
   repo; the same ingress policy must be applied there via the `openwes-deploy` skill.

## Verification checklist

- From an external host: `nmap -Pn -p- <host>` shows only 80/443 (plus SSH allowlisted).
- Direct `curl http://<host>:9010`, `:9040`, `:3306`, `:6379`, `:8848` fails/times out.
- Login and business requests through the gateway, plus station websocket, still work.
