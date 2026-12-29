// Read and upsert one data store key. A missing key is a normal first run, not a failure;
// every other error (403, 500, network) must reach the caller.
import type { useDataEngine } from '@dhis2/app-runtime'

type DataEngine = ReturnType<typeof useDataEngine>
type JsonObject = Record<string, unknown>

const isNotFound = (error: unknown): boolean => {
    const details = (error as { details?: { httpStatusCode?: number } } | null)
        ?.details
    return details?.httpStatusCode === 404
}

export const readSettings = async <T extends JsonObject>(
    engine: DataEngine,
    namespace: string,
    key: string,
    defaults: T
): Promise<T> => {
    try {
        const { settings } = (await engine.query({
            settings: { resource: `dataStore/${namespace}/${key}` },
        })) as { settings: Partial<T> }
        return { ...defaults, ...settings }
    } catch (error) {
        if (isNotFound(error)) {
            return defaults
        }
        throw error
    }
}

export const saveSettings = async (
    engine: DataEngine,
    namespace: string,
    key: string,
    data: JsonObject
): Promise<void> => {
    try {
        // PUT /api/dataStore/{namespace}/{key}: updates need `id`
        await engine.mutate({
            resource: `dataStore/${namespace}`,
            id: key,
            type: 'update',
            data,
        })
    } catch (error) {
        if (!isNotFound(error)) {
            throw error
        }
        // POST /api/dataStore/{namespace}/{key}: creates take the full path
        await engine.mutate({
            resource: `dataStore/${namespace}/${key}`,
            type: 'create',
            data,
        })
    }
}
