import { useEffect, useMemo, useRef, useState } from 'react'
import { inksOf, matchOf, PRINT_CONDITIONS } from '../../print/print-colour.js'
import { loadPrintColours } from '../../print/load.js'
import { download } from '../../export/render.js'
import { cmykLabel } from '../colours.js'
import { copyText, Field, Select } from '../ui.jsx'
import './print-colours.css'

const OWN = 'own'
const MOST = 10 * 1024 * 1024

/**
 * The palette in process inks for the paper it is printed on: a recipe for each colour, how that
 * prints beside how it looks on a screen, and which colours no recipe reaches. `onSave(brand)`,
 * where the brand can be edited, keeps the recipes of colours that have none of their own.
 */
export const PrintColours = ({ brand, entries, onSave, onClose }) => {
  const ref = useRef(null), input = useRef(null)
  const [paper, setPaper] = useState(PRINT_CONDITIONS[0].id)
  const [own, setOwn] = useState(null)
  const [press, setPress] = useState(null)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  useEffect(() => { ref.current.showModal() }, [])
  useEffect(() => {
    let live = true, made = null
    setError('')
    loadPrintColours(paper === OWN ? own.bytes : paper).then((next) => { made = next; if (live) setPress(next); else next.close() }, (problem) => { if (live) { setPress(null); setError(problem.message) } })
    return () => { live = false; made?.close() }
  }, [paper, own])
  const rows = useMemo(() => press && entries.map((entry) => {
    const written = entry.own ? null : brand.print?.cmyk?.[entry.key], recipe = inksOf(written), found = press.separate(entry.hex)
    return { entry, written: recipe && written, pantone: brand.print?.pantone?.[entry.key], found, shown: recipe ? press.proof(recipe, entry.hex) : found }
  }), [press, brand])
  const condition = paper === OWN ? { label: own.name, standard: press?.name ?? '' } : PRINT_CONDITIONS.find(({ id }) => id === paper)
  const open = rows?.filter(({ entry, written }) => !entry.own && !brand.print?.cmyk?.[entry.key] && !written) ?? []
  const choose = async (file) => {
    if (!file) return
    if (file.size > MOST) { setError('Choose a profile smaller than 10 MB.'); return }
    setOwn({ name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) })
    setPaper(OWN)
    setSaved(false)
  }
  const csv = () => [['Colour', 'Screen', 'CMYK', 'Total ink %', 'Prints as', 'Difference (dE2000)', 'Recipe from'], ...rows.map(({ entry, written, shown }) => [entry.name, entry.hex, written ?? cmykLabel(shown.inks), shown.ink, shown.printed, shown.difference.toFixed(1), written ? brand.name : `${condition.label}, ${condition.standard}`])]
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n') + '\n'
  const keep = () => {
    const recipes = Object.fromEntries(open.map(({ entry, found }) => [entry.key, cmykLabel(found.inks)]))
    onSave({ ...brand, print: { ...brand.print, cmyk: { ...brand.print?.cmyk, ...recipes } } })
    setSaved(true)
  }
  return <dialog className="share-dialog print-colours" ref={ref} aria-labelledby="print-colours-title" onClose={onClose}>
    <div className="share-dialog__body">
      <div className="share-dialog__head"><h2 id="print-colours-title">Colours in print</h2>
        <button type="button" className="share-dialog__close" aria-label="Close" onClick={() => ref.current.close()}>×</button></div>
      <Field label="Printed on"><Select aria-label="Printed on" value={paper} onChange={(value) => { setSaved(false); if (value === 'choose') input.current.click(); else setPaper(value) }}
        options={[...PRINT_CONDITIONS.map(({ id, label, standard }) => ({ value: id, label: `${label} · ${standard}` })), ...(own ? [{ value: OWN, label: own.name }] : []), { value: 'choose', label: 'Your printer’s profile…' }]} /></Field>
      <input ref={input} type="file" hidden accept=".icc,.icm,application/vnd.iccprofile" aria-label="Printer’s profile" onChange={(event) => { choose(event.target.files?.[0]); event.target.value = '' }} />
      {error && <p className="notice notice--error" role="alert">{error}</p>}
      {!rows ? !error && <p role="status">Mixing the inks…</p> : <ul className="print-colours__list" aria-label={`Recipes for ${condition.label}`}>
        {rows.map(({ entry, written, pantone, found, shown }) => {
          const match = matchOf(shown.difference), recipe = written ?? cmykLabel(shown.inks)
          return <li key={`${entry.own}-${entry.key}`}>
            <span className="print-colours__pair" role="img" aria-label={`${entry.name} on a screen ${entry.hex}, and printed about ${shown.printed}`}><i style={{ background: entry.hex }} /><i style={{ background: shown.printed }} /></span>
            <span className="print-colours__name"><strong>{entry.name}</strong>
              <button type="button" className="copyable" title="Copy" aria-label={`Copy ${entry.name} CMYK: ${recipe}`} onClick={() => copyText(recipe)}>{recipe}</button>
              {written && <small>The brand’s recipe. This paper’s: {cmykLabel(found.inks)}</small>}</span>
            <span className="print-colours__match" data-match={match.id}><strong>{match.label}</strong><small>{match.id === 'far' ? (pantone ? `Use Pantone ${pantone}` : 'Ask about a spot ink') : `${shown.ink}% ink`}</small></span>
          </li>
        })}
      </ul>}
      {rows && <div className="print-colours__foot">
        <button type="button" className="button button--quiet" onClick={() => download(csv(), `${brand.id}-print-colours.csv`)}>↓ CSV</button>
        {saved ? <span role="status">Saved with the brand.</span>
          : onSave && open.length > 0 && <button type="button" className="button button--quiet" onClick={keep}>Keep {open.length === rows.filter(({ entry }) => !entry.own).length ? 'these recipes' : `${open.length} missing ${open.length === 1 ? 'recipe' : 'recipes'}`} with the brand</button>}
      </div>}
      <p className="field__hint">Left half: on a screen. Right half: about how it prints. Check important colours on a printed proof.</p>
    </div>
  </dialog>
}
