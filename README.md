# skill-dhis2

An [Agent Skill](https://agentskills.io) for building, extending, reviewing, debugging, testing, migrating, packaging, and deploying **DHIS2 web apps and plugins**.

It teaches your coding agent the DHIS2 App Platform, App Runtime, UI library, i18n pipeline, Web API, `d2.config` files, and the plugin contracts for Capture (Form Field, Enrollment, Bulk Data Entry), Dashboard, and custom-host plugins — including version compatibility rules and safe handling of remote DHIS2 instances.

## What's inside

| Path | Purpose |
| --- | --- |
| `SKILL.md` | The workflow the agent follows: classify the task, inspect the project, load only relevant guidance, implement, validate, and report. |
| `references/apps.md` | App Platform, App Runtime, UI, i18n, Web API, configuration, and packaging guidance. |
| `references/plugins.md` | Plugin contracts and host integration (Capture, Dashboard, custom hosts). |
| `references/tracker-analytics.md` | Tracker parameter changes between versions, paging, analytics, large volumes and slow networks. |
| `references/field-notes.md` | Real problems met in production apps and plugins, with versions and dates. |
| `examples/` | Type-checked and tested code: paged query, data store, Tracker loading, Dashboard plugin, Form Field plugin. |
| `references/testing-troubleshooting.md` | Testing, diagnosis, migration, build, and deployment guidance. |
| `references/source-map.md` | Pointers to current, version-appropriate official DHIS2 documentation. |
| `scripts/inspect-dhis2-project.mjs` | Read-only inspector that reports a project's platform, versions, and configuration (`--json` supported). |
| `scripts/install.mjs` | Cross-agent installer for Codex, Cursor, and other Agent Skills–compliant tools. |

## Installation

### With the Skills CLI (recommended — works with 75+ agents)

```sh
npx skills add Ebed-meleck/skill-dhis2
```

This detects your installed agents (Claude Code, Codex, Cursor, Copilot, Windsurf, …) and installs the skill where each one expects it. Add `-g` for a global install or `-y` for non-interactive mode.

### Claude Code plugin marketplace

```shell
/plugin marketplace add Ebed-meleck/skill-dhis2
/plugin install skill-dhis2@ebed-meleck
```

The skill then loads automatically whenever you work on a DHIS2 frontend project, and `/plugin marketplace update` keeps it current.

### Manual installer

Clone this repository and run the installer:

```sh
node scripts/install.mjs --target all --scope user
```

Or install for a single agent and project:

```sh
node scripts/install.mjs --target cursor --scope project --project ../my-app
```

Use `--dry-run` to preview destinations and `--force` to replace an existing installation.

## Usage

No configuration is needed. Ask your agent anything DHIS2-frontend related, for example:

- "Create a new DHIS2 app that lists organisation units."
- "Why does my Dashboard plugin fail to build for DHIS2 2.40?"
- "Migrate this app from the old d2 library to App Runtime."
- "Review this Capture Form Field plugin before release."

The skill enforces safe behavior with remote instances: read-only inspection is allowed when access is already authorized, and any deployment or data/metadata mutation requires your explicit confirmation. Credentials are never printed, committed, or embedded.

## Development

```sh
node --test tests/*.test.mjs        # scripts, versions and internal links
node tests/check-links.mjs          # external documentation links
cd examples && npm ci && npm run typecheck && npm test
```

See [CHANGELOG.md](CHANGELOG.md) for changes. No benchmark of the skill has been published yet.

## Requirements

- Node.js 18+ (for the bundled scripts).
- An Agent Skills–compliant coding agent (Claude Code, Codex, Cursor, …).

## License

[Apache-2.0](LICENSE)
