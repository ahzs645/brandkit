import { createRoot } from 'react-dom/client'
import DocumentChart from '../../src/app/views/DocumentChart.jsx'
import { loadBrandFonts } from '../../src/fonts/provider.js'

export async function mount({brand, files}) {
  const fonts = await loadBrandFonts(brand, async name => Uint8Array.from(atob(files[name]), x => x.charCodeAt(0)).buffer)
  const root = createRoot(document.body.appendChild(document.createElement('main')))
  root.render(<DocumentChart ctx={{brand,fonts}} onClose={() => root.unmount()} onInsert={figure => {window.inserted = figure}}/>)
}
