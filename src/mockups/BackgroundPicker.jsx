import { useEffect, useState } from 'react'
import { BACKDROP_LABELS, backdrop } from './vehicle-artwork.js'
import { stageStyle } from './stage-backdrop.js'
import { SETTINGS } from './stage-settings.js'

export const backgroundLabel = (id) => BACKDROP_LABELS[id] ?? SETTINGS[id]?.label ?? id?.toUpperCase()

export const BackgroundPicker = ({ brand, value, onChange }) => {
  const custom = value?.startsWith('#')
  const [last, setLast] = useState('#e4ebf2')
  const [text, setText] = useState('')
  useEffect(() => {
    if (custom) { setLast(value); setText(value.toUpperCase()) }
  }, [value])
  return <section>
    <h2>Background</h2>
    <div className="background-options" role="group" aria-label="Background">
      {Object.entries({ ...BACKDROP_LABELS, custom: 'Custom' }).map(([id, label]) => {
        const colour = id === 'custom' ? last : id
        return <button type="button" key={id} aria-pressed={id === 'custom' ? custom : id === value} onClick={() => onChange(colour)}>
          <span style={stageStyle(backdrop(colour, brand))} />{label}
        </button>
      })}
    </div>
    {custom && <div className="mockup__row">
      <input type="color" aria-label="Background colour" value={value} onChange={(event) => onChange(event.target.value)} />
      <input type="text" aria-label="Background hex" spellCheck={false} maxLength={7} value={text}
        onChange={(event) => {
          const next = event.target.value
          setText(next)
          if (/^#?[0-9a-f]{6}$/i.test(next)) onChange('#' + next.slice(-6).toLowerCase())
        }} onBlur={() => setText(value.toUpperCase())} />
    </div>}
    <p className="field__hint">{value === 'transparent' ? 'The checkerboard marks transparent areas in the PNG.' : 'Applies to the preview, PNG and rendered review sheet.'}</p>
  </section>
}
