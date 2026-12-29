// Capture form field plugin writing to one configured alias.
// d2.config.js: pluginType: 'CAPTURE_FORM_FIELD', entryPoints: { plugin: './src/Plugin.tsx' }
import { Checkbox } from '@dhis2/ui'

// Subset of the contract used here; see references/plugins.md for the other props.
export type FormFieldPluginProps = {
    values: Record<string, unknown>
    errors: Record<string, string[]>
    fieldsMetadata: Record<
        string,
        { name: string; formName: string; compulsory: boolean; disabled: boolean }
    >
    viewMode: boolean
    formSubmitted: boolean
    setFieldValue: (update: {
        fieldId: string
        value: unknown
        options?: { valid?: boolean; touched?: boolean; error?: string }
    }) => void
}

// The alias mapped in the Tracker Plugin Configurator, never a data element UID.
const ALIAS = 'hasFever'

const FormFieldPlugin = ({
    values,
    errors,
    fieldsMetadata,
    viewMode,
    formSubmitted,
    setFieldValue,
}: FormFieldPluginProps) => {
    const metadata = fieldsMetadata[ALIAS]
    if (!metadata) {
        return <p>{`Field alias "${ALIAS}" is not configured`}</p>
    }

    const messages = formSubmitted ? (errors[ALIAS] ?? []) : []

    return (
        <>
            <Checkbox
                label={metadata.formName || metadata.name}
                // BOOLEAN values are the strings 'true' and 'false'
                checked={values[ALIAS] === 'true'}
                disabled={viewMode || metadata.disabled}
                error={messages.length > 0}
                onChange={({ checked }) =>
                    setFieldValue({
                        fieldId: ALIAS,
                        value: checked ? 'true' : 'false',
                        options: { touched: true },
                    })
                }
            />
            {messages.map((message) => (
                <p key={message}>{message}</p>
            ))}
        </>
    )
}

export default FormFieldPlugin
