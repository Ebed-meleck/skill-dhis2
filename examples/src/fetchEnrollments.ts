// Load Tracker enrollments page by page, with the parameter names the server understands.
// Get `serverMinor` from `useConfig().serverVersion?.minor` (e.g. 42 for 2.42).
import type { useDataEngine } from '@dhis2/app-runtime'

type DataEngine = ReturnType<typeof useDataEngine>
type Enrollment = { enrollment: string; trackedEntity: string; orgUnit: string }
type EnrollmentPage = { instances?: Enrollment[]; enrollments?: Enrollment[] }

type Options = {
    program: string
    orgUnit: string
    serverMinor: number
    pageSize?: number
    maxRows?: number
    onProgress?: (loaded: number) => void
}

// Never send the old names to a recent server: unknown parameters are ignored
// without an error, so the org unit filter would silently disappear.
// For enrollments and tracked entities only: /tracker/events uses `orgUnit` with `orgUnitMode`.
export const orgUnitParams = (
    orgUnit: string,
    serverMinor: number
): Record<string, string> =>
    serverMinor >= 41
        ? { orgUnits: orgUnit, orgUnitMode: 'DESCENDANTS' }
        : { orgUnit, ouMode: 'DESCENDANTS' }

export const fetchEnrollments = async (
    engine: DataEngine,
    {
        program,
        orgUnit,
        serverMinor,
        pageSize = 200,
        maxRows = 10000,
        onProgress,
    }: Options
): Promise<{ rows: Enrollment[]; truncated: boolean }> => {
    // Keyed by id: rows can move between pages while data is being entered.
    const rows = new Map<string, Enrollment>()

    for (let page = 1; ; page += 1) {
        const { result } = (await engine.query({
            result: {
                resource: 'tracker/enrollments',
                params: {
                    program,
                    ...orgUnitParams(orgUnit, serverMinor),
                    fields: 'enrollment,trackedEntity,orgUnit',
                    order: 'createdAt:asc',
                    page,
                    pageSize,
                },
            },
        })) as { result: EnrollmentPage }

        // 2.40 and earlier return `instances`; later versions return `enrollments`.
        const items = result.enrollments ?? result.instances ?? []
        items.forEach((item) => rows.set(item.enrollment, item))
        onProgress?.(rows.size)

        if (items.length < pageSize) {
            return { rows: [...rows.values()], truncated: false }
        }
        if (rows.size >= maxRows) {
            // Tell the user the result is incomplete; do not show it as a total.
            return { rows: [...rows.values()], truncated: true }
        }
    }
}
