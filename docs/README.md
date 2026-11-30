# REPOSOUL Documentation Index

Centralized documentation for the REPOSOUL Open Source Resurrection Workbench.

## Architecture
- [System Architecture](architecture/SYSTEM_ARCHITECTURE.md) — Layers, data flows, and Cloud vs Local Agent runtime boundaries

## Setup
- [Development Setup](setup/DEVELOPMENT_SETUP.md) — Prerequisites, installation, CLI, and dashboard startup
- [GitHub Authentication Setup](setup/GITHUB_SETUP.md) — PAT and OAuth token setup, scopes, and priority order
- [CLI Global Installation](setup/CLI_GLOBAL_INSTALL.md) — Installing `reposoul` globally via `npm link`
- [Kiro IDE & MCP Setup](setup/KIRO_SETUP.md) — Steering files, 12 MCP tools, and task reporting

## Deployment
- [Vercel Deployment Guide](deployment/VERCEL_DEPLOYMENT.md) — Hosting `web/` on Vercel, supported APIs, and prerequisites
- [Local Agent Deployment](deployment/LOCAL_AGENT_DEPLOYMENT.md) — Running local workspace, git, Kiro, and validation tooling
- [Environment Variables](deployment/ENVIRONMENT_VARIABLES.md) — Complete reference of required and optional variables
- [Production Readiness Checklist](PRODUCTION_READINESS_CHECKLIST.md) — Pre-deployment verification checklist

## Security
- [Security Overview](security/SECURITY_OVERVIEW.md) — Security scope, vulnerability reporting, and boundaries
- [Credential Handling](security/CREDENTIAL_HANDLING.md) — Token storage, subprocess safety, and HTTP security headers

## Guides
- [CLI Usage Examples](guides/CLI_EXAMPLES.md) — Discovery, fork analysis, ML scoring, and org scanning commands
- [Tech Debt Metrics](guides/TECH_DEBT_METRICS.md) — Formulas and thresholds for `reposoul scan`
- [Troubleshooting](guides/TROUBLESHOOTING.md) — Common issues and resolutions
- [Contributing](guides/CONTRIBUTING.md) — Code standards, branch strategy, and PR checklist

## Reports & Audits
- [Repository Cleanup Audit (Phase 0)](REPOSITORY_CLEANUP_AUDIT.md)
- [Production Cleanup Report (Phase 12)](reports/PRODUCTION_CLEANUP_REPORT.md)
- [Audits](reports/audits/) · [Implementation Reports](reports/implementation/) · [Testing Reports](reports/testing/)

