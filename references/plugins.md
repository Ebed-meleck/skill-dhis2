# DHIS2 plugin development

## Shared model

Build a plugin as an App Platform application with a `plugin` entry point in `d2.config.js`. A host loads the exported React component and supplies its contract through props. The plugin is not a miniature standalone app shell.

Before coding, determine:

- the DHIS2 core version;
- the host app and host app version;
- the plugin type and extension point;
- the installed App Platform and Runtime versions;
- the host configuration and permitted fields;
- whether a local app entry point exists for mocked development.

Verify current minimum versions and experimental status in the general and type-specific documentation.

## Common implementation rules

- Treat props as the source of truth and use stable callback references where needed.
- Keep local state minimal and synchronize it deliberately when props change.
- Do not assume host routing, global state, surrounding layout, or unrestricted API/field access.
- Use the host's callbacks for host-owned state instead of mutating it indirectly.
- Handle view, edit, print, submission, loading, error, and cleanup states exposed by the actual contract.
- Use a local app wrapper with realistic mock props for fast iteration, but validate in the real host before claiming compatibility.
- Build the production plugin artifact and verify that `plugin.html` and manifest metadata are present as expected.

## Form Field plugins

Use Form Field plugins for Capture form behavior such as custom input, generated values, external lookup, or validation. The plugin operates within the fields granted through configuration.

Read the current Form Field developer contract before implementation. Map DHIS2 fields to stable plugin aliases and call host setters with those aliases, not raw assumptions about instance IDs. Validate every supported value type and surface host-provided errors or warnings appropriately.

Test at least:

- initial values and prop updates;
- mapped and unmapped aliases;
- setter payloads and validation options;
- view mode and submitted form behavior;
- option-set, date, numeric, coordinate, file, and other relevant value shapes.

## Enrollment plugins

Use Enrollment plugins to add widgets or views to Capture enrollment pages. They receive identifiers and navigation context, but do not assume they receive all required data or metadata.

Read the current Enrollment contract, request additional data through supported APIs, and honor the host navigation callback. Test missing optional event or program-stage context and transitions between enrollment pages.

Prefer the Tracker Plugin Configurator. Treat manual data-store layout editing as an advanced remote mutation requiring confirmation.

## Bulk Data Entry plugins

Use Bulk Data Entry plugins for operations across selected tracked entities. Verify the current configuration schema and props because this extension point is version-sensitive.

Test configuration identity, selected tracked entity IDs, deferred work, completion, cleanup, cached state, partial failure, large selections, and repeated entry into the workflow. Do not change the Capture data-store configuration without explicit confirmation.

## Dashboard plugins

Set the documented Dashboard plugin type and plugin entry point. Read the current Dashboard props before coding. Account for multiple instances of the same plugin, dashboard filters, view/edit/print modes, item details, and cleanup callbacks.

Test:

- no filters and changing global filters;
- view, edit, and print modes;
- multiple dashboard item IDs;
- custom title or URL updates when used;
- cleanup that may fail without blocking host removal;
- sizing and printable output.

## Custom hosts

Use the App Runtime plugin host component documented for the project's installed version. Pass a narrow, explicit prop contract and callbacks. Handle load and error states, stable prop identities, iframe sizing, and trust boundaries.

Do not depend on experimental host APIs without documenting the supported Runtime range. Test both plugin lookup by installed short name and direct source only when the use case requires them.

## Configuration and host validation

Installing the ZIP is not enough. Complete the type-specific host configuration, then validate the exact installed build in Capture, Dashboard, or the custom host on a compatible non-production instance.

Report separately:

- standalone wrapper tests;
- production build success;
- installation success;
- host configuration success;
- end-to-end host behavior.
