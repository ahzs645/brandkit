import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { colour, colourName } from '../../engine/brand.js'
import { GUIDANCE_TOPICS, guidanceOf, guidanceProblems, markOptions } from '../../engine/guidance.js'
import { SECTION_IDS, guideBook } from '../../engine/guidebook/index.js'
import { bookOf } from '../../engine/guidebook/model.js'
import { useShared } from '../share.jsx'
import { Field, Select } from '../ui.jsx'
import { LazyPage } from './GuidebookPages.jsx'
import './guidebook.css'

// The guidebook section that shows each topic, for its preview.
const SHOWN_IN = { strategy: 'strategy', voice: 'voice', naming: 'naming', clearSpace: 'clear-space', minimumSizes: 'minimum-size', marks: 'marks', placement: 'placement', partners: 'partners', files: 'files', palette: 'palette', proportions: 'proportions', pairs: 'pairs', type: 'hierarchy', grids: 'grid', device: 'device', icons: 'icons', illustration: 'illustration', photography: 'photography', motion: 'motion', accessibility: 'accessibility', decision: 'decision', faq: 'faq', checklist: 'checklist', more: 'more', legal: 'legal' }
const PLURAL = { clearSpace: ['clear-space', 'clear-space-versions'], voice: ['voice', 'messages', 'words'], type: ['hierarchy', 'type-use'], strategy: ['strategy', 'personality'] }
const LABELS = { text: 'Introduction', do: 'Do', dont: 'Don’t', use: 'Words we use', avoid: 'Words we avoid', items: 'Entries', yes: 'If yes', no: 'If no', mm: 'Print, mm', px: 'Screen, px', by: 'Measured by', caps: 'All capitals', ratio: 'Every side', measure: 'In words', grounds: 'Goes on', line: 'Line height', ratio: 'Space, as a share of the logo’s height (0.25 is a quarter)', measure: 'The same space in words' }
// Inside an entry the same keys mean something narrower.
const IN_ENTRY = { text: 'Text', use: 'Use for' }
const labelOf = (key) => LABELS[key] ?? key.replace(/^\w/, (letter) => letter.toUpperCase())
const groups = [...new Set(GUIDANCE_TOPICS.map((topic) => topic.group))]
const empty = (value) => value == null || value === '' || (Array.isArray(value) && !value.length) || (typeof value === 'object' && !Array.isArray(value) && !Object.keys(value).length)
/** `object` with `key` set, or without it when the value is empty. */
const put = (object, key, value) => {
  const next = { ...object }
  if (empty(value)) delete next[key]
  else next[key] = value
  return next
}

/** Lines as they are typed: blank ones are kept in the box and left out of the brand. */
const Lines = ({ value, onChange, separator = '\n', ...props }) => {
  const joined = (value ?? []).join(separator === ',' ? ', ' : '\n')
  const read = (text) => text.split(separator).map((line) => line.trim()).filter(Boolean)
  const [typed, setTyped] = useState(joined)
  useEffect(() => { setTyped((now) => (read(now).join('\n') === (value ?? []).join('\n') ? now : joined)) }, [joined])
  const type = (event) => { setTyped(event.target.value); onChange(read(event.target.value)) }
  return separator === ',' ? <input type="text" value={typed} onChange={type} {...props} /> : <textarea rows={Math.max(2, Math.min(8, typed.split('\n').length + 1))} value={typed} onChange={type} {...props} />
}

const Numeric = ({ value, onChange }) => {
  const [typed, setTyped] = useState(value ?? '')
  useEffect(() => { setTyped((now) => (Number(now) === value ? now : value ?? '')) }, [value])
  return <input type="number" step="any" inputMode="decimal" value={typed} onChange={(event) => { setTyped(event.target.value); onChange(event.target.value === '' ? null : Number(event.target.value)) }} />
}

const Picks = ({ label, options, value = [], onChange }) => <fieldset className="rule-picks" data-wide>
  <legend className="field__label">{label}</legend>
  {options.map((option) => <button key={option.value} type="button" className="rule-pick" aria-pressed={value.includes(option.value)}
    onClick={() => onChange(value.includes(option.value) ? value.filter((entry) => entry !== option.value) : [...value, option.value])}>
    {option.hex && <i style={{ background: option.hex }} />}{option.label}
  </button>)}
</fieldset>

const plain = (values) => values.map((value) => ({ value, label: labelOf(value.replaceAll('-', ' ')) }))
const Column = ({ column: [key, kind, details], value, onChange, choices, label = IN_ENTRY[key] ?? labelOf(key) }) => {
  if (kind === 'flag') return <label className="field"><span className="field__label">{label}</span><input type="checkbox" checked={Boolean(value)} onChange={(event) => onChange(event.target.checked || null)} /></label>
  if (kind === 'colours') return <Picks label={label} options={choices.colours} value={[value ?? []].flat()} onChange={onChange} />
  if (['choice', 'colour', 'font', 'logo', 'mark'].includes(kind)) {
    const options = { choice: () => plain(details), colour: () => choices.colours, font: () => choices.fonts, logo: () => choices.logos, mark: () => choices.marks }[kind]()
    return <Field label={label}><Select value={value ?? ''} onChange={onChange} options={[{ value: '', label: 'Not set' }, ...options]} /></Field>
  }
  const wide = kind === 'long' || kind === 'lines'
  return <div data-wide={wide || undefined}><Field label={label}>
    {['number', 'share'].includes(kind) ? <Numeric value={value} onChange={onChange} />
      : kind === 'lines' ? <Lines value={value} onChange={onChange} />
        : kind === 'list' ? <Lines separator="," value={value} onChange={onChange} />
          : kind === 'long' ? <textarea rows={2} value={value ?? ''} onChange={(event) => onChange(event.target.value)} />
            : <input type="text" value={value ?? ''} onChange={(event) => onChange(event.target.value)} />}
  </Field></div>
}

const PAIR = [['title', 'text'], ['text', 'long']]
const Items = ({ label, columns, value = [], onChange, choices }) => {
  const items = value.map((entry) => (typeof entry === 'string' ? { title: entry } : entry))
  const swap = (from, to) => { const next = [...items]; [next[from], next[to]] = [next[to], next[from]]; onChange(next) }
  return <fieldset className="rule-items">
    <legend className="field__label">{label}</legend>
    {columns.some(([, kind]) => kind === 'share') && <p className="muted">Clear space is a share of the mark’s height: 0.5 is half. Fill in a side only where it differs.</p>}
    {items.map((entry, index) => <div key={index} className="rule-item" role="group" aria-label={`${label} ${index + 1}`}>
      {columns.map((column) => <Column key={column[0]} column={column} value={entry[column[0]]} choices={choices} onChange={(next) => onChange(items.map((item, at) => (at === index ? put(item, column[0], next) : item)))} />)}
      <div className="rule-item__actions">
        <button type="button" className="button button--quiet icon-button" aria-label={`Move entry ${index + 1} up`} disabled={!index} onClick={() => swap(index, index - 1)}>↑</button>
        <button type="button" className="button button--quiet icon-button" aria-label={`Move entry ${index + 1} down`} disabled={index === items.length - 1} onClick={() => swap(index, index + 1)}>↓</button>
        <button type="button" className="button button--quiet button--small" onClick={() => onChange(items.filter((item, at) => at !== index))}>Remove</button>
      </div>
    </div>)}
    <div><button type="button" className="button button--quiet button--small" onClick={() => onChange([...items, {}])}>+ Add</button></div>
  </fieldset>
}

const TopicForm = ({ topic, value, onChange, choices }) => <form className="rule-form" onSubmit={(event) => event.preventDefault()}>
  {topic.fields.map(([key, kind, details]) => {
    const label = labelOf(key)
    const own = value[key]
    const set = (next) => onChange(put(value, key, next))
    if (kind === 'pairs' || kind === 'items') return <Items key={key} label={label} columns={details ?? PAIR} value={own} onChange={set} choices={choices} />
    if (kind === 'choices') return <Picks key={key} label={label} options={plain(details)} value={own} onChange={set} />
    if (kind === 'object') return <fieldset key={key} className="rule-items"><legend className="field__label">{label}</legend><div className="rule-item">{details.map((column) => <Column key={column[0]} column={column} value={own?.[column[0]]} choices={choices} onChange={(next) => set(put(own ?? {}, column[0], next))} />)}</div></fieldset>
    if (kind === 'lines') return <Field key={key} label={label} hint="One per line."><Lines value={own} onChange={set} /></Field>
    return <Column key={key} label={label} column={[key, kind === 'text' ? 'long' : kind, details]} value={own} onChange={set} choices={choices} />
  })}
</form>

/** Entries with nothing in them are an unfinished form, not a rule: they are not saved. */
const tidy = (topic, value) => Object.fromEntries(Object.entries(value).map(([key, entry]) => {
  const kind = topic.fields.find(([name]) => name === key)?.[1]
  return [key, ['pairs', 'items'].includes(kind) ? entry.map((item) => (typeof item === 'string' ? item : Object.fromEntries(Object.entries(item).filter(([, part]) => !empty(part))))).filter((item) => !empty(item)) : entry]
}).filter(([, entry]) => !empty(entry)))
const withTopic = (brand, topic, value) => {
  const guidance = { ...brand.guidance, [topic.id]: tidy(topic, value) }
  if (!Object.keys(guidance[topic.id]).length) delete guidance[topic.id]
  const next = { ...brand, guidance }
  if (!Object.keys(guidance).length) delete next.guidance
  return next
}

const pagesFor = (brand, fonts, sections = SECTION_IDS) => {
  const { guidebook, ...rest } = brand
  return guideBook({ brand: rest, fonts }, { layout: 'classic', contents: false, dividers: false, closing: false, hidden: SECTION_IDS.filter((id) => !sections.includes(id)) }).pages.filter((page) => page.section)
}

const TopicEditor = ({ topic, brand, fonts, onSave, onClose }) => {
  const start = useMemo(() => brand.guidance?.[topic.id] ?? {}, [brand, topic])
  const [value, setValue] = useState(start)
  const [error, setError] = useState(null)
  const shown = useDeferredValue(value)
  const draft = useMemo(() => withTopic(brand, topic, shown), [brand, topic, shown])
  const problems = useMemo(() => guidanceProblems(draft), [draft])
  const pages = useMemo(() => (problems.length ? null : pagesFor(draft, fonts, PLURAL[topic.id] ?? [SHOWN_IN[topic.id]])), [draft, fonts, problems, topic])
  const choices = useMemo(() => {
    const book = bookOf({ brand, fonts })
    return {
      colours: Object.keys(brand.colours).map((key) => ({ value: key, label: colourName(brand, key), hex: colour(brand, key) })),
      fonts: Object.entries(brand.fonts ?? {}).map(([key, font]) => ({ value: key, label: font.label ?? `${font.family ?? key} ${font.weight ?? ''}` })),
      logos: [...book.logos.map((logo) => ({ value: logo.options.signature ?? logo.key, label: logo.label })), ...(book.symbol ? [{ value: 'symbol', label: 'Symbol' }] : [])],
      marks: markOptions(brand)
    }
  }, [brand, fonts])
  // Standard advice as a first draft, for the topics that have some.
  const standard = useMemo(() => tidy(topic, Object.fromEntries(topic.fields.map(([key]) => [key, guidanceOf({ ...brand, guidance: undefined })[topic.id][key]]))), [brand, topic])
  const changed = JSON.stringify(tidy(topic, value)) !== JSON.stringify(start)
  const save = () => { try { onSave(withTopic(brand, topic, value)); onClose() } catch (problem) { setError(problem.message) } }
  return <>
    <button type="button" className="button button--quiet rule-back" onClick={() => { if (!changed || confirm('Leave without saving these changes?')) onClose() }}>← All rules</button>
    <div className="rule-edit">
      <section className="panel" aria-labelledby="rule-title">
        <div className="panel__head"><h2 id="rule-title">{topic.label}</h2><p className="muted">{topic.description}</p></div>
        <TopicForm topic={topic} value={value} onChange={setValue} choices={choices} />
        <div className="row">
          <button type="button" className="button" disabled={!changed || problems.length > 0} onClick={save}>Save rule</button>
          {changed && <button type="button" className="button button--quiet" onClick={() => setValue(start)}>Undo changes</button>}
          {empty(tidy(topic, value)) && !empty(standard) && <button type="button" className="button button--quiet" onClick={() => setValue(standard)}>Start from the standard advice</button>}
          {!empty(start) && <button type="button" className="button button--quiet" onClick={() => setValue({})}>Clear</button>}
        </div>
        {(error || problems.length > 0) && <ul className="error" role="alert">{[error, ...problems].filter(Boolean).map((problem) => <li key={problem}>{problem}</li>)}</ul>}
      </section>
      <section className="rule-edit__preview" aria-label="How it looks in the guide">
        {pages?.length ? pages.map((page) => <LazyPage key={page.id + page.section} page={page} />) : <span className="rule-card__empty">Nothing to show yet</span>}
      </section>
    </div>
  </>
}

/** The rules a brand book states beyond the artwork: each topic a card, shown as the guide draws it. */
export const BrandRules = ({ brand, fonts, onSave, onTopic, initialTopic }) => {
  const shared = useShared()
  const editable = Boolean(onSave) && !shared
  const [open, setOpen] = useState(() => (editable && GUIDANCE_TOPICS.some((topic) => topic.id === initialTopic) ? initialTopic : null))
  const guidance = useMemo(() => guidanceOf(brand), [brand])
  const pages = useMemo(() => pagesFor(brand, fonts), [brand, fonts])
  const choose = (id) => { setOpen(id); onTopic?.(id); globalThis.scrollTo({ top: 0 }) }
  const topic = GUIDANCE_TOPICS.find((entry) => entry.id === open)
  if (topic) return <div className="view"><TopicEditor key={topic.id} topic={topic} brand={brand} fonts={fonts} onSave={onSave} onClose={() => choose(null)} /></div>
  const topics = shared ? GUIDANCE_TOPICS.filter((entry) => guidance[entry.id].given) : GUIDANCE_TOPICS
  const written = topics.filter((entry) => guidance[entry.id].given).length
  return <div className="view">
    {!shared && <p className="muted">{written} of {topics.length} written. The rest show standard advice, or stay out of the guide until you write them.</p>}
    {groups.map((group) => {
      const entries = topics.filter((entry) => entry.group === group)
      return entries.length > 0 && <section key={group} className="rules-group" aria-label={group}>
        <h2>{group}</h2>
        <div className="rules-cards">{entries.map((entry) => {
          const page = pages.find((item) => item.section === SHOWN_IN[entry.id])
          const state = guidance[entry.id].given ? 'written' : page ? 'standard' : 'empty'
          const Card = editable ? 'button' : 'div'
          return <Card key={entry.id} {...(editable ? { type: 'button', onClick: () => choose(entry.id) } : {})} className="rule-card">
            {page ? <LazyPage page={page} alt="" /> : <span className="rule-card__empty">Not written yet</span>}
            <span className="rule-card__text"><strong>{entry.label}{!shared && <span className="rule-status" data-state={state}>{{ written: 'Written', standard: 'Standard', empty: 'Empty' }[state]}</span>}</strong>{entry.description}</span>
          </Card>
        })}</div>
      </section>
    })}
  </div>
}
