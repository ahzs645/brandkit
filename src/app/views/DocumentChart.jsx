import { useEffect, useMemo, useRef } from 'react'
import { ChartEditor } from '@ahzs645/graph-kit/react/ChartEditor'
import { blankChart } from '@ahzs645/graph-kit/editor'
import { rasterizeSvg } from '@ahzs645/graph-kit/report-browser'
import { brandChartRenderer } from '../../recipes/graph.js'

async function writePdf(pages) {
  const [{jsPDF}, {svg2pdf}, {vectorPdf}] = await Promise.all([
    import('jspdf'), import('svg2pdf.js'), import('@ahzs645/graph-kit/print'),
  ])
  const orientation = wide => wide ? 'landscape' : 'portrait'
  return vectorPdf(pages,
    wide => new jsPDF({orientation:orientation(wide),unit:'pt',format:'letter',compress:true}),
    (doc,wide) => doc.addPage('letter',orientation(wide)),
    async (doc,svg,box) => {
      const root = new DOMParser().parseFromString(svg,'image/svg+xml').documentElement
      await svg2pdf(document.importNode(root,true),doc,box)
    }, doc => doc.output('blob'))
}

export default function DocumentChart({ ctx, chart, onInsert, onClose }) {
  const dialog = useRef(null)
  const initial = useMemo(() => chart ?? blankChart(), [chart])
  const renderer = useMemo(() => brandChartRenderer(ctx), [ctx])
  useEffect(() => {
    const box = dialog.current
    box.showModal()
    return () => box.close()
  }, [])
  async function insert(spec, svg) {
    const png = await rasterizeSvg(svg)
    const src = await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.onerror = () => reject(new Error('Could not prepare the image.'))
      reader.readAsDataURL(new Blob([png], { type: 'image/png' }))
    })
    if (!dialog.current?.open) return
    const title = spec.options.title || spec.options.yLabel || spec.series?.find(s => !s.hidden)?.name || 'Figure'
    onInsert({ chart: spec, src, caption: title, alt: spec.options.description || title, provenance: spec.source })
  }
  return <dialog ref={dialog} aria-label="Edit document chart" className="panel"
    style={{ width:'min(54rem, 95vw)', maxHeight:'90dvh', overflow:'auto', margin:'auto', position:'fixed', color:'inherit' }}
    onCancel={onClose}>
    <div style={{display:'flex', alignItems:'center', justifyContent:'space-between', gap:'1rem'}}>
      <h3>Document chart</h3><button className="button button--quiet" type="button" onClick={onClose}>Cancel</button>
    </div>
    <p className="muted">Inserting replaces the evidence image. Save Chart JSON to keep an editable copy alongside the Word file.</p>
    <ChartEditor initial={initial} writePdf={writePdf} {...renderer} onApply={insert} applyLabel="Insert into document"/>
  </dialog>
}
