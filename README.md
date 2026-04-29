# EnvGuard

**Open-source encrypted environment variable manager for development teams.**

![Build](https://img.shields.io/github/actions/workflow/status/your-org/envguard/ci.yml?style=flat-square)
![License](https://img.shields.io/badge/license-MIT-blue?style=flat-square)
![npm](https://img.shields.io/npm/v/@envguard/cli?style=flat-square)

## What is EnvGuard?

EnvGuard is a self-hostable, open-source alternative to Doppler and Infisical for managing encrypted environment variables across development teams. It lets you store secrets securely with AES-256-GCM encryption, control access per project and environment, and sync variables to your local machine or CI/CD pipeline — all without sending your secrets to a third-party service.

## Quick Start

> Coming soon.

```bash
# Install the CLI
npm install -g @envguard/cli

# Login to your EnvGuard instance
envguard login

# Pull secrets for a project
envguard pull --project my-app --env production
```

## Architecture

> Coming soon.

```
packages/
├── web/    # React SPA — dashboard for managing projects and secrets
├── api/    # Express REST API — handles auth, encryption, and storage
└── cli/    # Node.js CLI — local secret sync and developer tooling
```

## Development

```bash
# Install dependencies
pnpm install

# Start all services in development mode
pnpm dev

# Run type checking across all packages
pnpm typecheck

# Run linter
pnpm lint
```

## Self-hosting

> Coming soon.

## License

MIT © EnvGuard Contributors
