# Testing, troubleshooting, migration, and deployment

## Validation ladder

Use the project's package manager and existing scripts. Run the narrowest useful checks first:

1. reproduce the issue or define the expected behavior;
2. run focused unit/component tests;
3. run type checking and linting;
4. run the broader suite;
5. create a production build;
6. validate on a compatible non-production host.

Do not rewrite snapshots or apply broad autofixes unless the task requires it. Distinguish unavailable checks from passing checks.

## App test scenarios

Cover loading, error, empty, populated, permission-denied, pagination, retry, and mutation outcomes. Mock at the App Runtime boundary or use the project's established test utilities. Assert user-visible behavior rather than internal implementation details.

For i18n changes, run extraction/generation and test interpolation-sensitive messages. For API changes, validate the actual request resource, parameters, payload, and error response expected for the target DHIS2 version.

## Plugin test scenarios

Build a local wrapper that supplies representative props and callbacks. Verify rerenders when props change and record callback payloads. Add type-specific cases from `plugins.md`.

A wrapper cannot prove host integration. On a compatible non-production instance, verify:

- installation and discovery;
- host configuration and permissions;
- real prop values and callback effects;
- resizing, navigation, modes, and cleanup;
- browser console and network failures;
- behavior after rebuilding or upgrading the plugin.

## Diagnostic order

When a project fails, inspect evidence in this order:

1. exact command, exit status, stack trace, browser error, or network response;
2. Node and package-manager versions;
3. lockfile and installed DHIS2 package versions;
4. `d2.config.*`, entry points, and environment variable names;
5. target DHIS2 and host-app versions;
6. API permissions and plugin host configuration;
7. a minimal reproduction using the same versions.

Common classes of failure include mismatched documentation and dependencies, missing plugin entry points, invalid manifest metadata, incorrect field aliases, unsupported props, authentication/authority errors, stale host data-store configuration, multiple lockfiles, and a build created for a different DHIS2 compatibility range.

Explain the causal chain. Do not label a symptom as the root cause without evidence.

## Migration workflow

1. Record the current core, host app, Node, package manager, App Platform, Runtime, UI, and plugin versions.
2. Define the target versions and read their official migration/release documentation.
3. Identify breaking API, configuration, build, and prop-contract changes.
4. Update in small compatible steps, preserving the lockfile strategy.
5. Run focused tests and a production build after each meaningful step.
6. Update `minDHIS2Version` or `maxDHIS2Version` when compatibility changes.
7. validate the built artifact in the target host.

Do not combine a framework migration with unrelated feature work unless the user explicitly requests it.

## Deployment safety

Before any remote mutation, state:

- instance URL and environment classification;
- artifact/version being installed;
- authentication method without the credential;
- expected mutation and rollback path;
- checks completed locally.

Request explicit confirmation. Prefer PATs or environment variables and never pass secrets in committed files or report them in output.

After an authorized deployment, verify the installed app version, loading, permissions, relevant API calls, plugin discovery/configuration, and a focused user flow. Report rollback or recovery steps when validation fails.
