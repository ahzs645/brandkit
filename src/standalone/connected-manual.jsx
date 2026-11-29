// The downloadable proof uses the application's real component and measurement engine.
// Its data and font bytes are embedded by scripts/build-connected-manual-proof.mjs.
import React, { useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { loadBrandFonts } from '../fonts/provider.js'
import { fromBase64 } from '../assets.js'
import { ConnectedManual } from '../app/views/ConnectedManual.jsx'

const host = document.getElementById('connected-manual-root')
const root = createRoot(host)

const failureMessage = (error) => error instanceof Error ? error.message : String(error)
const Failure = ({ error }) => <main className="proof-failure" role="alert">
  <h1>The connected manual could not open</h1>
  <p>{failureMessage(error)}</p>
  <p>Rebuild this proof with the original brand data, source images and all of its font files.</p>
</main>

class ProofBoundary extends React.Component {
  state = { error: null }
  static getDerivedStateFromError(error) { return { error } }
  componentDidCatch() { host.dataset.proofStatus = 'failed' }
  render() { return this.state.error ? <Failure error={this.state.error} /> : this.props.children }
}

const LoadedProof = ({ brand, fonts, sourceAssets }) => {
  useEffect(() => {
    host.dataset.proofStatus = 'ready'
    host.dataset.proofFonts = String(Object.keys(fonts.faces).length)
  }, [fonts])
  return <ConnectedManual brand={brand} fonts={fonts} sourceAssets={sourceAssets} />
}

const start = async () => {
  const payload = JSON.parse(document.getElementById('connected-manual-data').textContent)
  if (payload.schema !== 'brandkit.connected-manual-proof@1') throw new Error('This proof uses an unsupported data format.')
  if (!payload.brand || !payload.fontFiles || !payload.sourceAssets) throw new Error('The proof is missing its embedded brand, fonts or source images.')
  const fonts = await loadBrandFonts(payload.brand, async (file) => {
    const base64 = payload.fontFiles[file]
    if (typeof base64 !== 'string') throw new Error(`The font file ${file} is not embedded.`)
    return fromBase64(base64).buffer
  })
  if (fonts.failures.length) throw new Error(`Unable to load the supplied font files: ${fonts.failures.map(failure => `${failure.key}: ${failureMessage(failure.error)}`).join('; ')}`)
  if (!fonts.has('body')) throw new Error('A loaded body font is required to measure the manual.')
  root.render(<ProofBoundary><LoadedProof brand={payload.brand} fonts={fonts} sourceAssets={payload.sourceAssets} /></ProofBoundary>)
}

start().catch(error => {
  host.dataset.proofStatus = 'failed'
  root.render(<Failure error={error} />)
})
