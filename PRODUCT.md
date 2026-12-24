# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary users are warehouse floor operators. They work at workstations during live warehouse operations — inbound/receiving, outbound, picking, stocktaking, and exception handling — scanning items and containers, executing assigned tasks, and responding to real-time equipment and workflow state.

## Product Purpose

Open WES (Open Warehouse Execution System) orchestrates warehouse execution in real time. It translates orders from an upstream WMS into tasks that equipment and operators can execute, tracks execution across workstations and devices, and reports status back to business systems. Success means running real production warehouse operations reliably, not only demos (see `docs/plans/2026-12-03-go-to-market-plan.md`).

## Positioning

An MIT-licensed, self-hosted WES orchestration layer that sits below the WMS and above the WCS/PLC/equipment layer — not a cheaper WMS and not a device controller. Its defensible mechanism is open-source code plus plugin-based adaptation, so integrators can tailor workflows, device integration, and business rules without vendor lock-in.

## Operating Context

- Used in live warehouse operations, where operators work at workstations with scanners, printers, and automation equipment (conveyors, sorters, robots/AGVs). Real-time responsiveness and clear exception handling matter.
- Deployed self-hosted via Docker Compose, on-premise or in the cloud; configured through Nacos and operated through an admin console with monitoring dashboards.
- Adopted and customized by automation integrators and implementation teams for end customers, which makes extensibility and understandable configuration part of the operating context.
- Product and operations material live in-repo: README (en/zh/ja), `docs/plans/`, `docs/ops/`, `docs/standards/`.

## Capabilities and Constraints

- Domain coverage: inbound, outbound, stock, basic data, configuration, task scheduling, stocktake, algorithms, equipment/EMS proxy, printing, workstation operations, user/auth management, external API platform, monitoring, and an AI layer.
- Web frontend (`client/`) is React 17 + TypeScript + antd + AMIS schema pages + MobX; backend (`server/`) is Java 17 + Spring Boot 3.2.2 DDD modules running as gateway, WES, and station services; infrastructure is MySQL 8.0, Redis 7.2, Nacos.
- Extension mechanism: database-backed Groovy script plugins with a contract catalog, workbench, lifecycle hooks, and runtime dispatchers; the older PF4J jar-plugin path is frozen/legacy.
- UI languages: Chinese (`zh-cn`) and English (`en-us`) locale files; all user-facing strings must be translated.
- License: MIT. Self-hosted via Docker Compose; core operation does not require proprietary dependencies.
- No mobile/native app is recorded; the current platform is the web UI.

## Brand Commitments

- Name: Open WES (Open Warehouse Execution System); open-source, MIT-licensed, community-driven.
- Self-hosted and vendor-neutral — open APIs (RESTful/WebSocket) and open integration rather than vendor lock-in.
- Bilingual by default: Chinese and English UIs, with mandatory i18n for every user-facing string.
- Plugins as the customization contract: extensibility goes through the script-plugin platform, not forked code.

## Evidence on Hand

- `README.md` / `README_CN.md` / `README_JP.md` — product overview, feature list, quickstart, WMS comparison.
- `docs/plans/2026-12-03-go-to-market-plan.md` — positioning (WES orchestration layer), target integrators, adoption goals.
- `docs/plans/2026-12-03-production-readiness-plan.md` and `docs/ops/*` — production topology, credential inventory, verification baselines.
- `docs/standards/*` — backend, frontend, AMIS, Liquibase, and repository conventions.
- `docs/plugin-workbench-guide.html`, `server/modules-plugin/`, `client/src/pages/plugin_platform/` — plugin platform documentation and UI.
- Real running system and verification assets: `e2e-tests/`, `openspec/`, and a deployed instance referenced in `docs/ops/`.
- No customer testimonials, pricing, or case studies exist in the repo — do not fabricate them.

## Product Principles

1. Orchestrate, don't replace: sit between WMS and WCS, turning orders into executable work and device status back into business state.
2. Open source and self-hostable: MIT license, Docker Compose deployment, no vendor lock-in.
3. Extend without forking: new workflow and integration behavior goes through the script-plugin platform, contract catalog, and lifecycle hooks.
4. Floor-first real time: screens and flows serve operators executing tasks live at workstations, including exceptions and device state.
5. Bilingual by default: every user-facing string ships in Chinese and English through i18n.
