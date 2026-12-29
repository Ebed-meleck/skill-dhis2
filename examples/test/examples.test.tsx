import { CustomDataProvider } from '@dhis2/app-runtime'
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import DashboardPlugin, {
    type DashboardPluginProps,
} from '../src/DashboardPlugin'
import FormFieldPlugin, {
    type FormFieldPluginProps,
} from '../src/FormFieldPlugin'
import { OrgUnitList } from '../src/OrgUnitList'
import { fetchEnrollments, orgUnitParams } from '../src/fetchEnrollments'
import { readSettings, saveSettings } from '../src/settingsStore'

afterEach(cleanup)

type Engine = Parameters<typeof fetchEnrollments>[0]
const engineWith = (methods: Record<string, unknown>) =>
    methods as unknown as Engine
const httpError = (httpStatusCode: number) =>
    Object.assign(new Error('failed'), { details: { httpStatusCode } })

describe('OrgUnitList', () => {
    const renderWith = (organisationUnits: unknown) =>
        render(
            <CustomDataProvider data={{ organisationUnits } as never}>
                <OrgUnitList />
            </CustomDataProvider>
        )

    it('moves to the next page without pageCount', async () => {
        const resolver = vi.fn(async (_type: string, query: any) => ({
            pager:
                query.params.page === 1
                    ? { page: 1, nextPage: 'next' }
                    : { page: query.params.page },
            organisationUnits: [
                { id: 'a', displayName: `Unit page ${query.params.page}` },
            ],
        }))
        renderWith(resolver)
        await screen.findByText('Unit page 1')
        fireEvent.click(screen.getByText('Next'))
        await screen.findByText('Unit page 2')
        expect(screen.getByText('Next').closest('button')?.disabled).toBe(true)
    })

    it('shows the empty state', async () => {
        renderWith({ pager: { page: 1 }, organisationUnits: [] })
        await screen.findByText('No organisation units found')
    })

    it('shows an error with a retry', async () => {
        renderWith(async () => {
            throw new Error('Access denied')
        })
        await screen.findByText('Access denied')
        screen.getByText('Retry')
    })
})

describe('settingsStore', () => {
    it('returns defaults only when the key is missing', async () => {
        const missing = engineWith({ query: vi.fn().mockRejectedValue(httpError(404)) })
        await expect(readSettings(missing, 'ns', 'k', { a: 1 })).resolves.toEqual({ a: 1 })

        const denied = engineWith({ query: vi.fn().mockRejectedValue(httpError(403)) })
        await expect(readSettings(denied, 'ns', 'k', { a: 1 })).rejects.toThrow()
    })

    it('creates the key after a 404 and not after another error', async () => {
        const mutate = vi.fn().mockRejectedValueOnce(httpError(404)).mockResolvedValue({})
        await saveSettings(engineWith({ mutate }), 'ns', 'k', { a: 1 })
        expect(mutate.mock.calls.map(([m]) => [m.type, m.resource, m.id])).toEqual([
            ['update', 'dataStore/ns', 'k'],
            ['create', 'dataStore/ns/k', undefined],
        ])

        const denied = vi.fn().mockRejectedValue(httpError(403))
        await expect(
            saveSettings(engineWith({ mutate: denied }), 'ns', 'k', {})
        ).rejects.toThrow()
        expect(denied).toHaveBeenCalledTimes(1)
    })
})

describe('fetchEnrollments', () => {
    const row = (enrollment: string) => ({ enrollment, trackedEntity: 't', orgUnit: 'o' })
    const base = { program: 'p', orgUnit: 'o', pageSize: 2 }

    it('uses the parameter names of the server version', () => {
        expect(orgUnitParams('o', 40)).toEqual({ orgUnit: 'o', ouMode: 'DESCENDANTS' })
        expect(orgUnitParams('o', 42)).toEqual({ orgUnits: 'o', orgUnitMode: 'DESCENDANTS' })
    })

    it('reads both response shapes, stops on a short page and removes duplicates', async () => {
        const query = vi
            .fn()
            .mockResolvedValueOnce({ result: { instances: [row('1'), row('2')] } })
            .mockResolvedValueOnce({ result: { enrollments: [row('2')] } })
        const result = await fetchEnrollments(engineWith({ query }), { ...base, serverMinor: 42 })
        expect(result.rows.map((r) => r.enrollment)).toEqual(['1', '2'])
        expect(result.truncated).toBe(false)
    })

    it('reports truncation', async () => {
        const query = vi.fn().mockResolvedValue({ result: { enrollments: [row('1'), row('2')] } })
        const result = await fetchEnrollments(engineWith({ query }), {
            ...base,
            serverMinor: 42,
            maxRows: 2,
        })
        expect(result.truncated).toBe(true)
    })
})

describe('DashboardPlugin', () => {
    const props: DashboardPluginProps = {
        dashboardItemId: 'item1',
        dashboardItemFilters: { ou: [{ id: 'a', name: 'Kinshasa' }] },
        dashboardMode: 'view',
        setDashboardItemDetails: vi.fn(),
        cacheId: 'd-item1',
        isParentCached: false,
    }

    it('shows filters in view mode and sends the item details', () => {
        const setDashboardItemDetails = vi.fn()
        render(<DashboardPlugin {...props} setDashboardItemDetails={setDashboardItemDetails} />)
        screen.getByText('Kinshasa')
        expect(setDashboardItemDetails).toHaveBeenCalledWith({
            itemTitle: 'Contact follow-up',
            appUrl: '#/items/item1',
        })
    })

    it('does not treat empty filters in edit mode as a problem', () => {
        render(<DashboardPlugin {...props} dashboardMode="edit" dashboardItemFilters={{}} />)
        screen.getByText('Configure this item')
    })
})

describe('FormFieldPlugin', () => {
    const props: FormFieldPluginProps = {
        values: { hasFever: 'false' },
        errors: { hasFever: ['Required'] },
        fieldsMetadata: {
            hasFever: { name: 'Fever', formName: 'Fever', compulsory: true, disabled: false },
        },
        viewMode: false,
        formSubmitted: false,
        setFieldValue: vi.fn(),
    }

    it("treats 'false' as unchecked and writes strings to the alias", async () => {
        const setFieldValue = vi.fn()
        render(<FormFieldPlugin {...props} setFieldValue={setFieldValue} />)
        const box = screen.getByRole('checkbox') as HTMLInputElement
        expect(box.checked).toBe(false)
        fireEvent.click(box)
        await waitFor(() =>
            expect(setFieldValue).toHaveBeenCalledWith({
                fieldId: 'hasFever',
                value: 'true',
                options: { touched: true },
            })
        )
    })

    it('shows errors only after submission', () => {
        const { rerender } = render(<FormFieldPlugin {...props} />)
        expect(screen.queryByText('Required')).toBeNull()
        rerender(<FormFieldPlugin {...props} formSubmitted />)
        screen.getByText('Required')
    })

    it('explains a missing alias', () => {
        render(<FormFieldPlugin {...props} fieldsMetadata={{}} />)
        screen.getByText('Field alias "hasFever" is not configured')
    })
})
