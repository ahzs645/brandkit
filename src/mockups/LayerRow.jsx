import { useEffect, useRef } from 'react'
import { DrawnIcon } from './DrawnControls.jsx'

const Mark = ({ d }) => <svg aria-hidden="true" width="17" height="17" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round"><path d={d} /></svg>
const EYE = 'M1.5 9S4.2 4 9 4s7.5 5 7.5 5S13.8 14 9 14 1.5 9 1.5 9ZM9 6.9a2.1 2.1 0 1 0 0 4.2 2.1 2.1 0 0 0 0-4.2'
const LOCK = 'M4 8.5h10v6.5H4zM6 8.5V6a3 3 0 0 1 6 0'

/**
 * One line of a mockup's list of artwork: what it is, where it is and how wide, with a button each to
 * hide and to lock it. The chosen one has an even outline all round.
 */
export const LayerRow = ({ id, name, detail, type = 'logo', visible, locked, selected, unplaced, disabled, onSelect, onVisible, onLock }) => {
  const row = useRef(null)
  // Artwork chosen on the stage comes into view in the list, without moving the page.
  useEffect(() => {
    const list = selected && row.current?.parentElement
    if (!list) return
    const [at, box] = [row.current.getBoundingClientRect(), list.getBoundingClientRect()]
    if (at.top < box.top) list.scrollTop += at.top - box.top - 2
    else if (at.bottom > box.bottom) list.scrollTop += at.bottom - box.bottom + 2
  }, [selected])
  return <div ref={row} role="listitem" className={`mockup__layer${selected ? ' is-selected' : ''}`} data-layer-id={id} data-hidden={!visible || undefined}>
    <button type="button" className="mockup__layer-select" aria-pressed={selected} disabled={disabled} onClick={onSelect}>
      <DrawnIcon type={type} />
      <span><strong>{name}</strong><small>{unplaced && <b>Unplaced · </b>}{detail}</small></span>
    </button>
    <button type="button" className="mockup__layer-toggle" aria-label={`${visible ? 'Hide' : 'Show'} ${name}`} title={visible ? 'Hide' : 'Show'} data-on={!visible || undefined} disabled={disabled} onClick={onVisible}><Mark d={visible ? EYE : `${EYE}M2.5 15.5l13-13`} /></button>
    <button type="button" className="mockup__layer-toggle" aria-label={`${locked ? 'Unlock' : 'Lock'} ${name}`} title={locked ? 'Unlock' : 'Lock'} data-on={locked || undefined} disabled={disabled} onClick={onLock}><Mark d={locked ? LOCK : 'M4 8.5h10v6.5H4zM6 8.5V6a3 3 0 0 1 5.8-1'} /></button>
  </div>
}
