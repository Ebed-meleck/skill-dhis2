# DHIS2 source map

Use this file to find the current authoritative page. Treat URLs as navigation, not as a frozen copy of the contract.

## Source priority

1. The version-matched DHIS2 Developer Portal or Developer Manual.
2. Official DHIS2 package documentation and type definitions installed in the project.
3. Official DHIS2 repositories and maintained examples.
4. Project-local tests and established integration behavior.
5. Clearly labeled field notes, limited to the versions they document.

When sources disagree, prefer the source matching the deployed DHIS2 version and installed package version. State the disagreement instead of silently combining incompatible examples.

## Platform and app development

- Extensibility overview: https://developers.dhis2.org/docs/overview/all-features/
- App Platform overview: https://developers.dhis2.org/docs/app-platform/getting-started/
- Web app quickstart (`create-app`): https://developers.dhis2.org/docs/quickstart/quickstart-web/
- Older `init` command: https://developers.dhis2.org/docs/app-platform/scripts/init/
- `d2.config.js` reference: https://developers.dhis2.org/docs/app-platform/config/d2-config-js-reference/
- Extending the Vite config: https://developers.dhis2.org/docs/app-platform/config/extending-vite-config/
- Environment variables: https://developers.dhis2.org/docs/app-platform/config/environment/
- App Runtime: https://developers.dhis2.org/docs/app-runtime/getting-started/
- Data queries: https://developers.dhis2.org/docs/app-runtime/guides/using-dataquery/
- DHIS2 UI: https://developers.dhis2.org/docs/ui/webcomponents/
- DHIS2 UI live demo: https://developers.dhis2.org/demo/
- Tracker API (replace `master` with, for example, `242`): https://docs.dhis2.org/en/develop/using-the-api/dhis-core-version-master/tracker.html
- Analytics API: https://docs.dhis2.org/en/develop/using-the-api/dhis-core-version-master/analytics.html
- Data store API: https://docs.dhis2.org/en/develop/using-the-api/dhis-core-version-master/data-store.html
- Web API developer manual: https://docs.dhis2.org/en/full/develop/dhis-core-version-master/developer-manual.html

Replace `master` with the relevant core version when a versioned manual exists. Do not copy an endpoint example from a different version without checking compatibility.

## Plugins

- General plugin guide: https://developers.dhis2.org/docs/plugins/general-plugin-guide/
- App Runtime `Plugin` component: https://developers.dhis2.org/docs/app-runtime/components/Plugin
- Capture plugin introduction: https://developers.dhis2.org/docs/capture-plugins/developer/getting-started/
- Capture plugin configuration: https://developers.dhis2.org/docs/capture-plugins/developer/configure-a-capture-plugin/
- Form Field contract: https://developers.dhis2.org/docs/capture-plugins/developer/form-field-plugins/developer-details/
- Enrollment contract: https://developers.dhis2.org/docs/capture-plugins/developer/enrollment-plugins/developer-details
- Bulk Data Entry configuration: https://developers.dhis2.org/docs/capture-plugins/developer/bulk-data-entry-plugin/manual-setup/
- Reference form field plugin: https://github.com/dhis2/reference-form-field-plugin
- Dashboard plugin implementation: https://developers.dhis2.org/docs/dashboard-plugins/developer/implement-a-dashboard-plugin/

Plugin support is experimental and version-sensitive. Verify the minimum core version, host-app version, configuration method, and current props on these pages before implementation.

## Build and deployment

- App Platform scripts: https://developers.dhis2.org/docs/app-platform/scripts/
- Build: https://developers.dhis2.org/docs/app-platform/scripts/build/
- Deploy: https://developers.dhis2.org/docs/app-platform/scripts/deploy/
- Publish: https://developers.dhis2.org/docs/app-platform/scripts/publish/

Read command help from the project's installed CLI when it differs from the live documentation.

## Field notes policy

Field notes live in [field-notes.md](field-notes.md). Add field experience only after the official baseline works. Record:

- the observation and practical recommendation;
- the DHIS2 core, host app, and package versions;
- the source or reproduction steps;
- whether it supplements or contradicts official documentation;
- the date last verified.

Never present an implementation-specific workaround as a universal DHIS2 contract.
