# Meituan CLI

## What This Is

A TypeScript CLI tool that wraps Meituan's food delivery and restaurant search functionality into command-line operations, enabling AI agents to programmatically search restaurants, browse menus, manage carts, place orders, and track deliveries. Inspired by cli-anything and cli-boss直聘, it reverse-engineers Meituan's API to provide both human-readable and JSON output.

## Core Value

An AI agent can complete a full food delivery workflow — from searching nearby restaurants to placing an order — entirely through CLI commands.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] Search nearby restaurants with filters (cuisine, rating, price)
- [ ] View restaurant details and menus
- [ ] Add items to cart and manage cart
- [ ] Place food delivery orders
- [ ] Track order/delivery status
- [ ] Fetch saved delivery addresses from Meituan account
- [ ] Authentication with Meituan account
- [ ] Human-readable default output with --json flag for machine parsing
- [ ] Restaurant discovery and comparison (ratings, delivery time, price)

### Out of Scope

- Hotel/travel booking — v1 focuses on food delivery only
- Movie tickets — not in v1
- 美团买菜 (grocery) — separate product, defer
- Mobile app — CLI only
- Browser automation approach — using reverse API only
- MCP server — may add later, v1 is pure CLI
- Payment integration — order placement uses existing Meituan payment methods

## Context

- Inspired by [cli-boss直聘](https://github.com) and cli-anything patterns
- Meituan is China's largest food delivery platform with extensive H5/App APIs
- Primary consumers are AI agents (LLM function calling, MCP tools)
- Reverse engineering approach: intercept Meituan App/H5 API endpoints
- Address handling: pull saved addresses from user's Meituan account rather than manual input
- TypeScript chosen for npm ecosystem and similarity to cli-boss直聘 approach

## Constraints

- **API Stability**: Meituan APIs are not public; endpoints may change without notice
- **Authentication**: Auth mechanism TBD — needs research on Meituan's token/session system
- **Rate Limiting**: Must respect Meituan's rate limits to avoid account bans
- **Legal**: Reverse engineering Chinese platform APIs — use for personal automation only
- **Location**: Food delivery is location-dependent; all queries need geographic context

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| TypeScript | npm distribution, cli-boss直聘 precedent, strong CLI tooling | — Pending |
| Reverse API over browser automation | Faster, lighter, more agent-friendly than Playwright | — Pending |
| Human+JSON dual output | Default human-readable, --json for agents | — Pending |
| Fetch addresses from Meituan | Simpler than manual config, leverages existing account data | — Pending |

---
*Last updated: 2026-03-17 after initialization*
