# DHIS2 app development

## Start from evidence

Inspect the existing project before choosing current App Platform patterns. Record:

- `@dhis2/cli-app-scripts`, `@dhis2/app-runtime`, `@dhis2/ui`, and i18n versions;
- `type`, entry points, namespaces, authorities, and min/max DHIS2 versions in `d2.config.*`;
- the lockfile and package scripts;
- the app's JavaScript or TypeScript convention;
- the target instance version and permissions when available.

Use package-provided types and the matching documentation. Avoid upgrading dependencies merely to make a current example compile.

## Create a new app

Use the official `create-app` scaffold. TypeScript is the default:

```sh
pnpm create @dhis2/app my-app --yes
# or: npx @dhis2/create-app my-app --yes
```

Without `--yes`, a wizard asks for the options. The older `d2 app scripts init <name> --typescript` command is still documented; keep it for projects that already depend on it. For a plugin, use the plugin template in [plugins.md](plugins.md). Let App Platform provide the shell, authentication, server discovery, build pipeline, manifest, errors, and i18n integration. Confirm current flags with `--help`.

After scaffolding:

1. define stable identity and compatibility in `d2.config.js`;
2. add only required dependencies;
3. organize features around domain behavior rather than API endpoints;
4. add tests with the first behavior change;
5. build early to expose manifest and bundling problems.

## Query and mutate data

Prefer App Runtime's declarative data engine in App Platform apps:

- define static query or mutation descriptors outside render functions;
- request only required `fields` and use paging for collections;
- pass dynamic values through variables or parameter functions;
- model loading, error, empty, and retry states explicitly;
- refetch or update local state after mutations according to the user flow;
- treat `pager.pageCount` and `pager.total` as optional;
- preserve server error details needed for diagnosis without exposing credentials.

See [OrgUnitList.tsx](../examples/src/OrgUnitList.tsx) for a paged query. For the data store, an update and a create use different shapes; [settingsStore.ts](../examples/src/settingsStore.ts) shows both, and treats only HTTP 404 as "not created yet". Treating every error as a missing key can overwrite existing settings.

Use direct HTTP calls only when the Runtime data engine cannot represent the operation or when integrating a non-DHIS2 service. Reuse the authenticated runtime client where supported instead of reconstructing authentication.

For the Web API:

- verify the endpoint in the manual matching the instance version;
- prefer personal access tokens for external scripts;
- use explicit API fields, filters, paging, and content types;
- validate identifiers and payload shapes before mutation;
- avoid direct database access for app integrations.

## UI and accessibility

Prefer `@dhis2/ui` components and established DHIS2 layout patterns. Preserve keyboard navigation, focus, labels, loading feedback, error recovery, empty states, and responsive behavior. Do not reimplement a component already supplied by the installed UI version.

Check component availability against the installed package before copying examples from the current UI site.

## Internationalization

Use the App Platform i18n pipeline and the project's established `d2-i18n` pattern. Keep user-facing strings translatable, use interpolation instead of string concatenation, preserve plural/context behavior, and run the project's extraction/generation scripts when messages change.

Do not translate API identifiers, metadata values, or logs intended for technical diagnosis.

## Configuration and security

Treat `d2.config.*` as the source for app type, entry points, compatibility, data-store namespaces, and declared authorities. Verify configuration properties against the installed App Platform version.

Keep credentials out of source and build artifacts. Do not set deprecated API-version environment variables when the platform performs server discovery. Use namespaces unique to the app, and remember that custom authorities can control UI behavior but do not themselves secure arbitrary Web API resources.

Set `minDHIS2Version` explicitly: the App Hub requires it. App Platform 12 builds with Vite, so customise the build with `viteConfigExtensions`, not a `webpack` key.

## Package and deploy

Run tests and a production build before deployment. Inspect the produced artifact and manifest, including compatibility bounds and plugin entry points. Prefer a non-production compatible instance for installation testing.

Building a ZIP is a local action. Uploading, installing, publishing, changing a data store, or deploying to an instance is a remote mutation and requires explicit confirmation.
