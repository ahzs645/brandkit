(function (wp) {
    const { createElement: el, Fragment, useEffect, useRef, useState } = wp.element
    const { InspectorControls, useBlockProps } = wp.blockEditor
    const { Button, ComboboxControl, Notice, PanelBody, Placeholder, SelectControl, Spinner, TextControl, ToggleControl } = wp.components
    let request

    function loadKits() {
        if (!request) {
            request = wp.apiFetch({ path: '/brandkit-downloads/v1/kits' }).catch(error => {
                request = null
                throw error
            })
        }
        return request
    }

    function AssetPreview({ asset, title }) {
        const panel = useRef(null)
        useEffect(() => {
            const controller = new AbortController()
            const url = new URL(window.bkdlEditor.url)
            url.searchParams.set('id', asset.id)
            if (asset.pages) window.bkdlViewer.preview(panel.current, { url: url.href, kind: asset.kind, pages: asset.pages, ext: asset.filename.split('.').pop().toLowerCase(), title }, controller.signal)
            else panel.current.textContent = 'An administrator can generate this preview under Media → Brand kits.'
            return () => controller.abort()
        }, [asset, title])
        return el('div', { ref: panel, className: 'bkdl-preview', role: 'region', 'aria-label': title + ' preview', contentEditable: false })
    }

    function Edit({ attributes, setAttributes }) {
        const [kits, setKits] = useState(null)
        const [error, setError] = useState('')
        const [attempt, retry] = useState(0)
        const [peek, setPeek] = useState(false)
        useEffect(() => setPeek(attributes.preview === 'open'), [attributes.assetId, attributes.preview])
        useEffect(() => {
            let active = true
            setError('')
            loadKits().then(result => { if (active) setKits(result) })
                .catch(reason => { if (active) setError(reason.message || 'Could not load brand kits.') })
            return () => { active = false }
        }, [attempt])

        const kit = kits?.find(row => row.id === attributes.kitId)
        const asset = kit?.assets.find(row => row.id === attributes.assetId)
        const props = useBlockProps(asset ? { className: 'bkdl-download' } : {})
        if (error) return el('div', props, el(Notice, { status: 'error', isDismissible: false }, error,
            el(Button, { variant: 'link', onClick: () => retry(attempt + 1) }, 'Retry')))
        if (!kits) return el('div', props, el(Spinner))

        const picker = () => el(Fragment, null,
            el(SelectControl, {
                label: 'Brand kit', value: kit?.id || '',
                options: [{ value: '', label: 'Choose a kit' }, ...kits.map(row => ({
                    value: row.id, label: [row.name, row.version, row.date, '#' + row.id].filter(Boolean).join(' · ')
                }))],
                onChange: value => setAttributes({ kitId: Number(value) || undefined, assetId: undefined, title: undefined, description: undefined })
            }),
            kit && el(ComboboxControl, {
                label: 'Download file', value: asset ? String(asset.id) : '',
                options: kit.assets.map(file => ({ value: String(file.id), label: file.title + ' · ' + file.filename })),
                onChange: value => setAttributes({ assetId: Number(value) || undefined, title: undefined, description: undefined })
            })
        )
        if (!asset) return el('div', props, el(Placeholder, { icon: 'download', label: 'Brand kit download' },
            attributes.assetId && el(Notice, { status: 'warning', isDismissible: false }, 'This file is unavailable. Choose another file or restore its kit.'),
            kits.length ? el('div', { style: { width: '100%' } }, picker()) : el('p', null, 'An administrator can import a kit under Media → Brand kits.')
        ))

        const title = attributes.title || asset.title
        const type = asset.filename.split('.').pop().toUpperCase()
        const size = asset.bytes < 1024 ? asset.bytes + ' B' : asset.bytes < 1048576
            ? (asset.bytes / 1024).toFixed(1) + ' KB' : (asset.bytes / 1048576).toFixed(1) + ' MB'
        const input = (label, name, placeholder) => el(TextControl, {
            label, value: attributes[name] || '', placeholder, onChange: value => setAttributes({ [name]: value })
        })
        return el(Fragment, null,
            el(InspectorControls, null, el(PanelBody, { title: 'Download settings' }, picker(),
                input('Display name', 'title', asset.title), input('Description', 'description', ''),
                input('Link text', 'label', 'Download'),
                asset.kind && el(SelectControl, { label: 'Preview', value: attributes.preview || 'off',
                    options: [{ value: 'off', label: 'Hidden' }, { value: 'button', label: 'Show preview button' }, { value: 'open', label: 'Show expanded preview' }],
                    onChange: preview => setAttributes({ preview }) }),
                asset.copyLabel && el(ToggleControl, { label: 'Show “' + asset.copyLabel + '” button', checked: !!attributes.showCopy,
                    onChange: showCopy => setAttributes({ showCopy }) }))),
            el('div', props,
                el('div', { className: 'bkdl-copy' }, el('strong', { className: 'bkdl-title' }, title),
                    attributes.description && el('p', { className: 'bkdl-description' }, attributes.description),
                    el('span', { className: 'bkdl-meta' }, type + ' · ' + size)),
                el('div', { className: 'bkdl-actions' },
                    asset.kind && attributes.preview !== 'off' && el('button', { type: 'button', className: 'bkdl-secondary', 'aria-expanded': peek, onClick: () => setPeek(!peek) }, peek ? 'Hide preview' : 'Preview'),
                    asset.copyLabel && attributes.showCopy && el('span', { className: 'bkdl-secondary' }, asset.copyLabel),
                    el('span', { className: 'bkdl-link' }, '↓ ', attributes.label || 'Download')),
                asset.kind && attributes.preview !== 'off' && peek && el(AssetPreview, { asset, title })
            )
        )
    }
    wp.blocks.registerBlockType('brandkit/download', { edit: Edit, save: () => null })
})(window.wp)
