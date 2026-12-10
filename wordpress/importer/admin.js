import { limits, listDownloads, makeImport, openArchive } from './assets.js'
import { rasterise } from '../../src/export/render.js'
import { sha256 } from '../../src/pack/format.js'
import { enablePreviewPreparation } from './prepare-previews.js'

const form = document.getElementById('brandkit-import')
enablePreviewPreparation(form)
const zipInput = form.elements.archive
const brandSelect = form.elements.definition
const review = document.getElementById('brandkit-review')
const groups = document.getElementById('brandkit-choices')
const status = document.getElementById('brandkit-status')
const search = form.elements.search
const submit = form.querySelector('button[type="submit"]')
const selected = new Set()
let archive, kit, sequence = 0

function showCount() {
  submit.disabled = !selected.size || selected.size > limits.selection
  submit.textContent = selected.size ? `Import ${selected.size} download${selected.size === 1 ? '' : 's'}` : 'Import downloads'
}

function renderChoices() {
  groups.replaceChildren()
  const sections = new Map()
  const needle = search.value.trim().toLowerCase()
  for (const item of kit.choices) {
    if (!`${item.title} ${item.filename} ${item.group}`.toLowerCase().includes(needle)) continue
    let section = sections.get(item.group)
    if (!section) {
      section = document.createElement('fieldset')
      const legend = document.createElement('legend')
      legend.textContent = item.group
      section.append(legend)
      groups.append(section)
      sections.set(item.group, section)
    }
    const label = document.createElement('label')
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.value = item.key
    input.checked = selected.has(item.key)
    input.addEventListener('change', () => {
      if (input.checked) selected.add(item.key)
      else selected.delete(item.key)
      showCount()
    })
    const type = document.createElement('small')
    type.textContent = item.filename.split('.').pop().toUpperCase()
    label.append(input, document.createTextNode(item.title), type)
    section.append(label)
  }
  if (!sections.size) groups.textContent = 'No matching downloads.'
}

function selectBrand() {
  selected.clear()
  review.hidden = true
  search.value = ''
  showCount()
  try {
    kit = listDownloads(archive.entries, brandSelect.value)
    status.textContent = `${kit.pack.brand.name} · ${kit.choices.length} available downloads`
    review.hidden = false
    renderChoices()
  } catch (error) { status.textContent = error.message }
}

zipInput.addEventListener('change', async () => {
  const current = ++sequence
  const file = zipInput.files[0]
  review.hidden = true
  brandSelect.parentElement.hidden = true
  status.textContent = ''
  selected.clear()
  showCount()
  if (!file) return
  try {
    if (file.size > limits.archive) throw new Error('Choose a ZIP of up to 32 MB.')
    status.textContent = 'Reading brand kit…'
    const bytes = new Uint8Array(await file.arrayBuffer())
    if (current !== sequence) return
    archive = openArchive(bytes)
    brandSelect.replaceChildren(...archive.definitions.map(path => new Option(path, path)))
    brandSelect.parentElement.hidden = archive.definitions.length === 1
    selectBrand()
  } catch (error) { if (current === sequence) status.textContent = error.message }
})
brandSelect.addEventListener('change', selectBrand)
search.addEventListener('input', renderChoices)

let fontIndex
async function readSharedFont(path, expectedHash) {
  const base = form.dataset.assets
  if (!fontIndex) {
    const response = await fetch(base + 'fonts.json')
    if (!response.ok) throw new Error('The shared font index is unavailable.')
    fontIndex = await response.json()
  }
  if (!Object.hasOwn(fontIndex, path) || (expectedHash && fontIndex[path] !== expectedHash)) throw new Error('Unknown shared font.')
  const response = await fetch(base + 'library/' + path.split('/').map(encodeURIComponent).join('/'))
  if (!response.ok) throw new Error('The shared font is unavailable.')
  const bytes = await response.arrayBuffer()
  if (await sha256(new Uint8Array(bytes)) !== fontIndex[path]) throw new Error('The shared font checksum differs.')
  return bytes
}

form.addEventListener('submit', async event => {
  event.preventDefault()
  if (!kit || !selected.size || form.elements.controls.disabled) return
  form.elements.controls.disabled = true
  form.setAttribute('aria-busy', 'true')
  try {
    const choices = kit.choices.filter(item => selected.has(item.key))
    const bytes = await makeImport({ pack: kit.pack, choices }, {
      png: rasterise, readSharedFont,
      onProgress: (i, count, title) => { status.textContent = `Preparing ${i} of ${count} · ${title}` }
    })
    if (bytes.length > Number(form.dataset.uploadLimit)) throw new Error('This selection exceeds the site upload limit. Choose fewer downloads.')
    const data = new FormData()
    data.set('action', 'bkdl_import')
    data.set('_ajax_nonce', form.dataset.nonce)
    data.set('bundle', new Blob([bytes], { type: 'application/zip' }), 'downloads.zip')
    status.textContent = 'Saving downloads to WordPress…'
    const response = await fetch(form.dataset.ajax, { method: 'POST', body: data, credentials: 'same-origin' })
    const result = await response.json().catch(() => null)
    if (!response.ok || !result?.success) throw new Error(result?.data?.message || `WordPress could not save the import (HTTP ${response.status}).`)
    const next = new URL(location.href)
    next.searchParams.set('imported', result.data.id)
    location.assign(next)
  } catch (error) {
    status.textContent = error.message
    form.elements.controls.disabled = false
    form.removeAttribute('aria-busy')
  }
})
