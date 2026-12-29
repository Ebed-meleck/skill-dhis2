// Paged list with dynamic variables and explicit loading, error and empty states.
import { useDataQuery } from '@dhis2/app-runtime'
import { Button, CircularLoader, NoticeBox } from '@dhis2/ui'

type OrgUnitPage = {
    orgUnits: {
        // `pageCount` and `total` are not always returned; `nextPage` is the reliable signal.
        pager: { page: number; pageCount?: number; nextPage?: string }
        organisationUnits: Array<{ id: string; displayName: string }>
    }
}

// Static: defined once, outside the component. Only `variables` change.
const query = {
    orgUnits: {
        resource: 'organisationUnits',
        params: ({ page }: Record<string, unknown>) => ({
            fields: ['id', 'displayName'],
            order: 'displayName:asc',
            pageSize: 50,
            page: page as number,
        }),
    },
}

export const OrgUnitList = () => {
    const { loading, error, data, refetch } = useDataQuery<OrgUnitPage>(query, {
        variables: { page: 1 },
    })

    if (error) {
        return (
            <NoticeBox error title="Could not load organisation units">
                <p>{error.message}</p>
                <Button small onClick={() => refetch()}>
                    Retry
                </Button>
            </NoticeBox>
        )
    }
    if (loading || !data) {
        return <CircularLoader />
    }

    const { pager, organisationUnits } = data.orgUnits
    if (organisationUnits.length === 0) {
        return <p>No organisation units found</p>
    }

    return (
        <>
            <ul>
                {organisationUnits.map(({ id, displayName }) => (
                    <li key={id}>{displayName}</li>
                ))}
            </ul>
            <Button
                disabled={pager.page <= 1}
                onClick={() => refetch({ page: pager.page - 1 })}
            >
                Previous
            </Button>
            <Button
                disabled={!pager.nextPage}
                onClick={() => refetch({ page: pager.page + 1 })}
            >
                Next
            </Button>
        </>
    )
}
