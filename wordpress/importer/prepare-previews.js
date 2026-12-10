import { zipSync } from 'fflate'

const MiB = 1024 * 1024

async function documentSVG(blob, config) {
  const buffer = await blob.arrayBuffer()
  return new Promise((resolve, reject) => {
    const worker = new Worker(config.assets + 'office-preview.js?ver=' + encodeURIComponent(config.version), { type: 'module' })
    const timer = setTimeout(() => finish(null, 'The document took too long to render.'), 30000)
    function finish(svg, error) {
      clearTimeout(timer)
      worker.terminate()
      if (error) reject(Error(error))
      else resolve(svg)
    }
    worker.onmessage = ({ data }) => finish(data.svg, data.error)
    worker.onerror = () => finish(null, 'The document renderer could not load.')
    worker.postMessage({ buffer, fonts: config.assets + 'library/fonts/desktop/' }, [buffer])
  })
}

// The renderer returns one SVG sheet with a group for each page and shared font definitions.
async function* pictures(blob, config) {
  const bytes = await documentSVG(blob, config)
  const sheet = new DOMParser().parseFromString(new TextDecoder().decode(bytes), 'image/svg+xml').documentElement
  const pages = Array.from(sheet.children).filter(node => node.hasAttribute('data-page'))
  if (!pages.length || pages.length > 64) throw Error('Document previews support up to 64 pages.')
  const defs = Array.from(sheet.children).filter(node => node.localName === 'defs')
  for (const group of pages) {
    const svg = sheet.cloneNode(false)
    const rect = group.firstElementChild
    const width = Number(rect?.getAttribute('width')), height = Number(rect?.getAttribute('height'))
    if (!(width > 0 && height > 0)) throw Error('The document page has no dimensions.')
    const scale = Math.min(2, 1600 / Math.max(width, height))
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height)
    svg.setAttribute('width', Math.max(1, Math.round(width * scale)))
    svg.setAttribute('height', Math.max(1, Math.round(height * scale)))
    group.removeAttribute('transform')
    svg.append(...defs.map(node => node.cloneNode(true)), group)
    yield await window.bkdlViewer.png(new Blob([new XMLSerializer().serializeToString(svg)]), 'svg', 1600)
  }
}

async function* previewFiles(blob, item, config) {
  if (item.kind === 'document') {
    yield* pictures(blob, config)
  } else if (item.kind === 'image') {
    yield await window.bkdlViewer.png(blob, item.filename.split('.').pop().toLowerCase(), 1600)
  } else {
    const text = await blob.text()
    const preview = item.kind === 'signature' ? window.bkdlViewer.signature(text).table.outerHTML
      : text.length > 20000 ? text.slice(0, 20000) + '\n…' : text
    yield new Blob([preview])
  }
}

export async function makePreviewBundle(blob, item, config) {
  const pages = {}
  let size = 0, number = 0
  for await (const page of previewFiles(blob, item, config)) {
    size += page.size
    if (page.size > 4 * MiB || size > 16 * MiB) throw Error('This file exceeds the preview size limit.')
    pages[++number] = new Uint8Array(await page.arrayBuffer())
  }
  const bundle = zipSync(pages, { level: 1 })
  if (bundle.length > Math.min(Number(config.uploadLimit), 16 * MiB)) throw Error('The preview exceeds the site upload limit.')
  return bundle
}

async function prepareFile(item, config) {
  const url = new URL(config.fileUrl)
  url.searchParams.set('id', item.id)
  const source = await fetch(url, { credentials: 'same-origin', cache: 'no-store' })
  if (!source.ok || !source.headers.get('Content-Disposition')?.startsWith('attachment')) throw Error('The original file is unavailable.')
  const bundle = await makePreviewBundle(await source.blob(), item, config)
  const data = new FormData()
  data.set('action', 'bkdl_save_previews')
  data.set('_ajax_nonce', config.prepareNonce)
  data.set('id', item.id)
  data.set('bundle', new Blob([bundle], { type: 'application/zip' }), 'previews.zip')
  const response = await fetch(config.ajax, { method: 'POST', body: data, credentials: 'same-origin' })
  const result = await response.json().catch(() => null)
  if (!response.ok || !result?.success) throw Error(result?.data?.message || 'WordPress could not save the preview.')
}

export function enablePreviewPreparation(form) {
  for (const section of document.querySelectorAll('.bkdl-preparation')) {
    const button = section.querySelector('button')
    if (!button) continue
    const status = section.querySelector('[role="status"]')
    const total = Number(section.dataset.total)
    let pending = JSON.parse(section.dataset.todo)
    async function generate() {
      if (button.disabled) return
      button.disabled = true
      const failed = [], errors = []
      for (const [i, item] of pending.entries()) {
        status.textContent = 'Preparing ' + (i + 1) + ' of ' + pending.length + ' · ' + item.title + '. Keep this tab open.'
        try { await prepareFile(item, form.dataset) }
        catch (error) { failed.push(item); errors.push(item.title + ' — ' + error.message) }
      }
      pending = failed
      status.textContent = (total - failed.length) + ' of ' + total + ' previews ready. ' + errors.join(' ')
      if (failed.length) button.disabled = false
      else button.remove()
    }
    button.addEventListener('click', generate)
    if (section.dataset.auto === '1') generate()
  }
}
