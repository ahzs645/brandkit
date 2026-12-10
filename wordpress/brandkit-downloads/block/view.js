(function () {
    function init() {
        for (const row of document.querySelectorAll('.bkdl-download[data-bkdl-kind]')) {
            const link = row.querySelector('a.bkdl-link')
            if (!link || row.dataset.bkdlReady) continue
            row.dataset.bkdlReady = 'true'
            const options = { kind: row.dataset.bkdlKind, ext: row.dataset.bkdlExt, pages: Number(row.dataset.bkdlPages), title: row.querySelector('.bkdl-title').textContent, url: link.href }
            const toggle = row.querySelector('[data-bkdl-preview]')
            if (toggle) {
                let controller
                const panel = row.querySelector('.bkdl-preview')
                function setOpen(open) {
                    controller?.abort()
                    panel.replaceChildren()
                    panel.hidden = !open
                    toggle.setAttribute('aria-expanded', String(open))
                    toggle.textContent = open ? 'Hide preview' : 'Preview'
                    toggle.setAttribute('aria-label', toggle.textContent + ' — ' + options.title)
                    if (open) {
                        controller = new AbortController()
                        window.bkdlViewer.preview(panel, options, controller.signal)
                    }
                }
                toggle.hidden = false
                toggle.onclick = () => setOpen(panel.hidden)
                setOpen(toggle.dataset.bkdlPreview === 'open')
            }
            const copy = row.querySelector('[data-bkdl-copy]')
            if (copy && window.bkdlViewer.canCopy(options.kind)) {
                const status = row.querySelector('.bkdl-feedback')
                copy.hidden = false
                copy.setAttribute('aria-label', copy.textContent + ' — ' + options.title)
                copy.onclick = async () => {
                    copy.disabled = true
                    status.textContent = 'Copying…'
                    try {
                        await window.bkdlViewer.copy(options)
                        status.textContent = { signature: 'Signature copied.', image: 'Image copied as PNG.', text: 'Text copied.' }[options.kind]
                    } catch {
                        status.textContent = 'Could not copy. Check clipboard permissions in your browser, or download the file.'
                    } finally { copy.disabled = false }
                }
            }
        }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true })
    else init()
})()
