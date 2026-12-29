# Field notes

Problems met while building real DHIS2 apps and plugins. They supplement the official documentation and never replace it. Check that the versions are comparable before applying a fix.

Format: symptom, cause, fix, versions, date verified.

## "NY is not a constructor" when a plugin starts

- **Symptom:** the production plugin crashes at startup with a minified name and `is not a constructor`.
- **Cause:** `@dhis2/pwa` imports `EventEmitter` from the Node.js `events` module. Vite externalised it in the browser build, leaving `EventEmitter` undefined.
- **Fix:** add the `events` npm package as a dependency, then in `d2.config.js`:

```js
viteConfigExtensions: {
    resolve: { alias: { events: 'events' } },
    optimizeDeps: { include: ['events'] },
},
```

- **Versions:** `@dhis2/cli-app-scripts` 12.8, `@dhis2/pwa` 12.11.1, pnpm. July 2026. Apply only if the error appears.

## "The plugin needed to display this item is not available"

- **Symptom:** the app is installed, but the Dashboard item shows this message.
- **Cause:** `d2.config.js` had a plugin entry point and no `pluginType`, so the manifest had no `plugin_type`.
- **Fix:** set `pluginType: 'DASHBOARD'`, rebuild, and check `plugin_type` and `plugin_launch_path` in the built manifest before installing.
- **Versions:** `@dhis2/cli-app-scripts` 12.11.3. July 2026. The current documentation says plugins without a type are also listed; set it anyway.

## A select field crashes when its options are still loading

- **Symptom:** `SingleSelectField` or `MultiSelectField` throws in development.
- **Cause:** `selected` contained a value with no matching option, because options were loading or a saved object had been deleted.
- **Fix:** derive `selected` from the options actually available, and tell the user when a saved value no longer exists.
- **Versions:** `@dhis2/ui` 10.16. July 2026.

## The interface freezes after a filter returns nothing

- **Symptom:** clicks stop responding after selecting an organisation unit without data.
- **Cause:** an empty fallback object was created on every render and used as a hook dependency, which caused an endless load and render loop.
- **Fix:** define empty fallbacks outside the component or memoise them.
- **Versions:** React 18. July 2026.

## Progress disappears when settings are saved

- **Symptom:** a long operation runs, but its progress panel vanishes.
- **Cause:** the app replaced the page with a global loader on every refetch, which unmounted the panel.
- **Fix:** show the global loader only when `loading && !data`.
- **Versions:** `@dhis2/app-runtime` 3.17. July 2026.

## Installing the app times out on one server only

- **Symptom:** "Read timed out" in production, while the same ZIP installs in staging.
- **Likely cause:** slow upload or extraction, or a reverse proxy timeout. This was not proven.
- **What helped to test it:** a ZIP without source maps was about half the size (736 KB instead of 1.5 MB). Keep the full build for debugging. Also check proxy timeouts, disk space and server logs.
- **Versions:** `@dhis2/cli-app-scripts` 12.11.3. July 2026.

## Import alias `@/` does not resolve

- **Symptom:** the build cannot resolve `@/...` although TypeScript can.
- **Cause:** `paths` in `tsconfig.json` informs TypeScript only.
- **Fix:** set the alias in `viteConfigExtensions` too, as the current official template does. A `webpack` key in `d2.config.js` is not a documented property. On App Platform versions without `viteConfigExtensions`, use relative imports.
- **Versions:** App Platform 12. Checked against the official template in December 2026.

## Adding a note

Add a note only for a problem you reproduced. Record versions and date, and say when a cause is not proven. Remove instance addresses, credentials, and any personal or health data.
