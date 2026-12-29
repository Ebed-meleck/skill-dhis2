# Tracker, Analytics and large data volumes

Read this before calling `/api/tracker`, `/api/analytics` or loading many rows in the browser. Confirm parameters in the manual for the target version.

## Tracker parameters changed between versions

| Purpose | 2.40 and earlier | 2.41 (both accepted) | 2.42 and later |
| --- | --- | --- | --- |
| Organisation units | `orgUnit=a;b` | `orgUnits=a,b` | `orgUnits=a,b` |
| Selection mode | `ouMode` | `orgUnitMode` | `orgUnitMode` |
| Several tracked entities | `trackedEntity=a;b` | `trackedEntities=a,b` | `trackedEntities=a,b` |
| Return everything | `skipPaging=true` | `paging=false` | `paging=false` |
| Collection key | `instances` | `trackedEntities`, `enrollments`, `events` | same as 2.41 |

**Unknown query parameters are ignored without an error.** On a 2.44 development server, `orgUnit=<non-existent id>&ouMode=DESCENDANTS` returned every accessible enrollment, while `orgUnits=<non-existent id>` correctly returned HTTP 400. A renamed filter therefore shows wrong totals, not a failure. Always test a filter with a value that must change the result.

`/api/tracker/events` is different: it keeps the **singular `orgUnit`**, with `orgUnitMode`. Results on the same 2.44 server, for the root unit of one program:

| Events request | Result |
| --- | --- |
| `orgUnit=<root>&orgUnitMode=DESCENDANTS` | 37,642 events |
| `orgUnit=<root>&ouMode=DESCENDANTS` | 0 events: the mode is ignored, so only the root itself is searched |
| `orgUnits=<root>&orgUnitMode=DESCENDANTS` | error: no organisation unit found in the request |

Do not reuse the enrollment helper for events. Check each endpoint separately.

Example: [fetchEnrollments.ts](../examples/src/fetchEnrollments.ts) selects names from the server version, reads both response shapes and reports truncation.

## Paging

- `total` and `pageCount` are absent from Tracker responses unless `totalPages=true`, which is expensive. Use `pager.nextPage` or a page shorter than `pageSize` to detect the end.
- Do not combine `paging=false` with `page`, `pageSize` or `totalPages`: recent servers return HTTP 400.
- Set a stable `order`, and de-duplicate by id: data can change between two page requests.
- When a safety limit stops loading, tell the user the result is incomplete.

## Reading values

Tracker data values and attributes may contain only the UID, without a display name. Load labels from program metadata (`programTrackedEntityAttributes`, `programStages[programStageDataElements[dataElement[id,displayName]]]`) and join by id. Never identify a field by matching its label: labels are translated and edited.

## Writing Tracker data

Use `POST /api/tracker` for creates, updates and deletes; choose the effect with `importStrategy` (`CREATE`, `UPDATE`, `CREATE_AND_UPDATE`, `DELETE`). Imports are asynchronous unless `async=false`. Run `importMode=VALIDATE` first, and read the import report: a completed request is not proof that every object was accepted. Every write needs the user's explicit confirmation.

## Analytics

- Prefer aggregated analytics over downloading Tracker rows to count them in the browser.
- Repeat the `dimension` parameter: `dimension=dx:...&dimension=pe:...&dimension=ou:...`. App Runtime repeats only `filter`: any other array, including `dimension`, is joined with commas. The joined form returned the same rows on a 2.44 aggregate query, but do not assume it for other versions, event analytics, or values that contain a comma. Compare the request and result in the network panel; when repetition is required, build the encoded query string into `resource`.
- Read columns by name from `headers`; do not hard-code positions. Row values are strings.
- Results come from analytics tables. Data entered since the last table update may be missing, so a difference with live Tracker counts is not automatically a bug.
- For descendants at a given level use `ou:<uid>;LEVEL-<n>`.

## Slow networks and large programs

- Request only the fields displayed, and load pages on demand.
- Keep the previous data visible during a refresh; show a full-page loader only on first load.
- Show progress for long operations and make retry possible per block, not only for the whole page.
- Limit parallel requests. Small batches are more reliable than dozens at once.
- If many users open the same heavy dashboard, precompute aggregates (scheduled job or administrator action) and store a small snapshot. Publish the new snapshot only when it is complete, so a failed calculation leaves the previous one usable.
- The data store does not filter inside a JSON value. Split snapshots by the keys users filter on.
- Never copy personal Tracker data into the data store by default: its sharing rules are not those of the program.
