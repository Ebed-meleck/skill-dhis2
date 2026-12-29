// Dashboard plugin: contract types, item details, modes and filters.
// d2.config.js: pluginType: 'DASHBOARD', entryPoints: { plugin: './src/Plugin.tsx' }
import { NoticeBox } from '@dhis2/ui'
import { useEffect } from 'react'

type FilterItem = { id: string; name: string; path?: string }

// No package exports these types: each plugin defines its own.
export type DashboardPluginProps = {
    dashboardItemId: string
    /** Keyed by 'ou', 'pe' or a dimension id. Always {} in edit and new modes. */
    dashboardItemFilters: Record<string, FilterItem[]>
    dashboardMode: 'view' | 'edit' | 'new' | 'print' | 'print-layout'
    setDashboardItemDetails: (details: {
        itemTitle?: string
        appUrl?: string
        onRemove?: () => void
    }) => void
    cacheId: string
    isParentCached: boolean
}

const DashboardPlugin = ({
    dashboardItemId,
    dashboardItemFilters,
    dashboardMode,
    setDashboardItemDetails,
}: DashboardPluginProps) => {
    useEffect(() => {
        setDashboardItemDetails({
            itemTitle: 'Contact follow-up',
            // Send appUrl on every call: a call without it resets the link.
            appUrl: `#/items/${dashboardItemId}`,
        })
    }, [dashboardItemId, setDashboardItemDetails])

    if (dashboardMode === 'edit' || dashboardMode === 'new') {
        return <p>Configure this item</p>
    }

    const orgUnits = dashboardItemFilters.ou ?? []
    if (orgUnits.length === 0) {
        return (
            <NoticeBox title="No organisation unit selected">
                Add an organisation unit filter to the dashboard.
            </NoticeBox>
        )
    }

    return <p>{orgUnits.map(({ name }) => name).join(', ')}</p>
}

export default DashboardPlugin
