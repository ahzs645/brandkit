(function () {
    const imageTypes = { svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', ico: 'image/x-icon' }
    async function file(options, signal) {
        const response = await fetch(options.url, { credentials: 'same-origin', cache: 'no-store', signal })
        if (!response.ok || !response.headers.get('Content-Disposition')?.startsWith('attachment')) throw Error('This file is unavailable. Reload the page and try again.')
        return response.blob()
    }

    // Read imported HTML in an inert template. Rebuild only email table elements, self-contained images and safe inline styling.
    const mailTags = new Set('table tbody thead tfoot tr th td p span div br a img b strong i em u'.split(' '))
    const mailStyles = new Set('border border-top border-left border-bottom border-right border-collapse border-spacing background-color color display font-family font-size font-style font-weight height letter-spacing line-height margin margin-top margin-bottom margin-left margin-right max-width overflow-wrap padding padding-top padding-bottom padding-left padding-right text-align text-decoration text-transform vertical-align white-space width word-break'.split(' '))

    function signature(raw) {
        const inert = document.createElement('template')
        inert.innerHTML = raw
        const source = inert.content.querySelector('table[role="presentation"], table')
        if (!source) throw Error('This HTML file has no signature table. Download it to open the original.')
        function clean(node) {
            if (node.nodeType === Node.TEXT_NODE) return document.createTextNode(node.nodeValue)
            if (!mailTags.has(node.localName)) return null
            const out = document.createElement(node.localName)
            for (const name of ['width', 'height', 'colspan', 'rowspan', 'cellpadding', 'cellspacing', 'border']) {
                const value = node.getAttribute(name)
                if (value && /^\d{1,4}$/.test(value)) out.setAttribute(name, value)
            }
            for (const property of mailStyles) {
                const value = node.style.getPropertyValue(property)
                const simple = value.replace(/rgba?\([\d.,%\s/]+\)/gi, '')
                if (value && /^[\w\s.,#%'"-]*$/.test(simple)) out.style.setProperty(property, value)
            }
            if (node.localName === 'img') {
                const src = node.getAttribute('src') || ''
                if (!/^data:image\/(png|jpeg|gif|webp);base64,[a-z0-9+/=\s]+$/i.test(src)) return null
                out.src = src
                out.alt = node.getAttribute('alt') || ''
            }
            if (node.localName === 'a' && /^(https?:\/\/|mailto:|tel:)/i.test(node.getAttribute('href') || '')) out.href = node.getAttribute('href')
            if (/^(top|middle|bottom|baseline)$/i.test(node.getAttribute('valign'))) out.setAttribute('valign', node.getAttribute('valign'))
            for (const child of node.childNodes) {
                const copy = clean(child)
                if (copy) out.append(copy)
            }
            return out
        }
        const table = clean(source)
        table.setAttribute('role', 'presentation')
        const plain = table.cloneNode(true)
        plain.querySelectorAll('br').forEach(node => node.replaceWith('\n'))
        plain.querySelectorAll('p,td,tr,div').forEach(node => node.append('\n'))
        return { table, text: plain.textContent.split('\n').map(line => line.trim()).filter(Boolean).join('\n') }
    }

    function imageURL(blob, signal) {
        signal.throwIfAborted()
        const url = URL.createObjectURL(blob)
        signal.addEventListener('abort', () => URL.revokeObjectURL(url), { once: true })
        return url
    }

    function officePicture(blob, signal) {
        return new Promise((resolve, reject) => {
            signal.throwIfAborted()
            const worker = new Worker(window.bkdlPreviewConfig.worker, { type: 'module' })
            const cancel = () => finish(null, new DOMException('Closed', 'AbortError'))
            const timer = setTimeout(() => finish(null, Error('This document took too long to preview. You can still download it.')), 30000)
            function finish(result, error) {
                clearTimeout(timer)
                worker.terminate()
                signal.removeEventListener('abort', cancel)
                if (error) reject(error)
                else resolve(result)
            }
            signal.addEventListener('abort', cancel, { once: true })
            worker.onmessage = ({ data }) => finish(data.svg, data.error && Error(data.error))
            worker.onerror = () => finish(null, Error('The document viewer could not load.'))
            blob.arrayBuffer().then(buffer => {
                if (!signal.aborted) worker.postMessage({ buffer, fonts: window.bkdlPreviewConfig.fonts }, [buffer])
            }).catch(error => finish(null, error))
        })
    }

    function documentPages(panel, bytes, options, signal) {
        const xml = new DOMParser().parseFromString(new TextDecoder().decode(bytes), 'image/svg+xml')
        const sheet = xml.documentElement
        const pages = Array.from(sheet.children).filter(node => node.hasAttribute('data-page'))
        if (!pages.length) throw Error('No pages are available to preview.')
        const noun = ['pptx', 'potx'].includes(options.ext) ? 'Slide' : 'Page'
        const doc = panel.ownerDocument
        const img = doc.createElement('img')
        const toolbar = doc.createElement('div')
        toolbar.className = 'bkdl-page-toolbar'
        const name = doc.createElement('span')
        name.setAttribute('aria-live', 'polite')
        const prev = doc.createElement('button'), next = doc.createElement('button')
        prev.type = next.type = 'button'
        prev.textContent = 'Previous'
        next.textContent = 'Next'
        let index = 0, url
        function draw(i) {
            const group = pages[i].cloneNode(true)
            group.removeAttribute('transform')
            const rect = group.firstElementChild
            const svg = sheet.cloneNode(false)
            const width = rect.getAttribute('width'), height = rect.getAttribute('height')
            svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height)
            svg.setAttribute('width', width)
            svg.setAttribute('height', height)
            for (const defs of sheet.children) if (defs.localName === 'defs') svg.append(defs.cloneNode(true))
            svg.append(group)
            if (url) URL.revokeObjectURL(url)
            url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }))
            img.alt = options.title + ', ' + noun.toLowerCase() + ' ' + (i + 1)
            img.src = url
            index = i
            name.textContent = noun + ' ' + (i + 1) + ' of ' + pages.length
            prev.disabled = i === 0
            next.disabled = i === pages.length - 1
        }
        prev.onclick = () => draw(index - 1)
        next.onclick = () => draw(index + 1)
        if (pages.length > 1) toolbar.append(prev, name, next)
        else toolbar.append(name)
        signal.addEventListener('abort', () => URL.revokeObjectURL(url), { once: true })
        draw(0)
        panel.replaceChildren(img, toolbar)
    }

    function showSignature(panel, table, signal) {
        const holder = panel.ownerDocument.createElement('div')
        holder.className = 'bkdl-mail'
        panel.replaceChildren(holder)
        const shadow = holder.attachShadow({ mode: 'open' })
        const page = document.createElement('div')
        page.style.cssText = 'width:max-content;transform-origin:top left;font:16px Arial,sans-serif;color:#222;background:white'
        page.append(table)
        shadow.append(page)
        function fit() {
            const scale = Math.min(1, holder.clientWidth / Math.max(1, page.offsetWidth))
            page.style.transform = 'scale(' + scale + ')'
            holder.style.height = Math.ceil(page.offsetHeight * scale) + 'px'
        }
        const observer = new ResizeObserver(fit)
        observer.observe(holder)
        observer.observe(page)
        signal.addEventListener('abort', () => observer.disconnect(), { once: true })
        fit()
    }

    async function preview(panel, options, signal) {
        panel.textContent = 'Loading preview…'
        try {
            const blob = await file(options, signal)
            signal.throwIfAborted()
            if (options.kind === 'document') {
                const picture = await officePicture(blob, signal)
                signal.throwIfAborted()
                documentPages(panel, picture, options, signal)
            } else if (options.kind === 'image') {
                const img = panel.ownerDocument.createElement('img')
                img.alt = options.title
                img.src = imageURL(blob.slice(0, blob.size, imageTypes[options.ext]), signal)
                await img.decode()
                if (!signal.aborted) panel.replaceChildren(img)
            } else {
                const raw = await blob.text()
                signal.throwIfAborted()
                if (options.kind === 'signature') showSignature(panel, signature(raw).table, signal)
                else {
                    const pre = panel.ownerDocument.createElement('pre')
                    pre.textContent = raw.length > 20000 ? raw.slice(0, 20000) + '\n…' : raw
                    panel.replaceChildren(pre)
                }
            }
        } catch (error) {
            if (!signal.aborted) panel.textContent = error.message || 'Preview unavailable. You can still download the file.'
        }
    }

    async function png(blob, ext) {
        const img = new Image()
        const url = URL.createObjectURL(blob.slice(0, blob.size, imageTypes[ext]))
        try {
            img.src = url
            await img.decode()
            const scale = Math.min(1, 2400 / Math.max(img.naturalWidth, img.naturalHeight))
            const canvas = document.createElement('canvas')
            canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
            canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
            canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
            return await new Promise((resolve, reject) => canvas.toBlob(result => result ? resolve(result) : reject(Error('The image could not be copied.')), 'image/png'))
        } finally { URL.revokeObjectURL(url) }
    }

    function canCopy(kind) {
        return !!(window.ClipboardItem && navigator.clipboard?.write) || (kind === 'text' && !!navigator.clipboard?.writeText)
    }

    function copy(options) {
        if (!canCopy(options.kind)) return Promise.reject(Error('Clipboard access is unavailable in this browser.'))
        // Start the clipboard write in the click handler. Safari accepts promises for the representations while the download finishes.
        const blob = file(options)
        const plain = text => new Blob([text], { type: 'text/plain' })
        let representations
        if (options.kind === 'image') representations = { 'image/png': blob.then(value => png(value, options.ext)) }
        else if (options.kind === 'signature') {
            const rich = blob.then(value => value.text()).then(signature)
            representations = {
                'text/html': rich.then(value => new Blob([value.table.outerHTML], { type: 'text/html' })),
                'text/plain': rich.then(value => plain(value.text))
            }
        } else {
            const text = blob.then(value => value.text())
            if (!window.ClipboardItem || !navigator.clipboard.write) return text.then(value => navigator.clipboard.writeText(value))
            representations = { 'text/plain': text.then(plain) }
        }
        return navigator.clipboard.write([new ClipboardItem(representations)])
    }
    window.bkdlViewer = { preview, copy, canCopy }
})()
