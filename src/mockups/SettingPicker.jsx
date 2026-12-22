import { SETTINGS } from './stage-settings.js'
import './camera-views.css'

// A sketch of each setting from its own colours: sky, horizon and ground.
const Sketch = ({ id }) => {
  const { sky, floor, haze, horizon, surface } = SETTINGS[id]
  return <svg viewBox="0 0 96 48" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id={`setting-${id}-sky`} x2="0" y2="1">{[...sky].reverse().slice(1).map(([degrees, colour], index, all) => <stop key={degrees} offset={index / (all.length - 1)} stopColor={colour} />)}</linearGradient>
      <linearGradient id={`setting-${id}-floor`} x2="0" y2="1"><stop stopColor={haze} /><stop offset=".5" stopColor={floor} /></linearGradient>
    </defs>
    <path d="M0 0h96v27H0z" fill={`url(#setting-${id}-sky)`} />
    {horizon === 'hills' && <><path d="M0 24q14-7 30-2t30-3 36 3v5H0z" fill="#a9bcc4" /><path d="M0 26q20-4 48-1t48-1v4H0z" fill="#8a9f8c" /></>}
    {horizon === 'depot' && <path d="M6 15h38v13H6zM54 18h36v10H54z" fill="#aab3b9" />}
    {horizon === 'depot' && <path d="M10 21h7v6h-7zM21 21h7v6h-7zM32 21h7v6h-7zM59 22h7v5h-7zM70 22h7v5h-7z" fill="#e3e6e8" />}
    {horizon === 'windows' && <path d="M5 4h18v19H5zM28 4h18v19H28zM51 4h18v19H51zM74 4h18v19H74z" fill="#f8fafb" stroke="#bdbab4" />}
    {horizon === 'dusk' && <path d="M0 23h12v-3h14v4h16v-6h11v5h18v-3h12v3h13v5H0z" fill="#6d6a79" />}
    <path d="M0 27h96v21H0z" fill={`url(#setting-${id}-floor)`} />
    {surface === 'road' && <><path d="M41 27h12l38 21H8z" fill="#6f7276" /><path d="M47 29h1l.4 4h-2zM45.8 37h3l.8 9h-5z" fill="#eceae3" /></>}
    {(surface === 'slabs' || surface === 'tiles') && <path d="M0 32h96M0 40h96M48 27v21M34 27 14 48M62 27l20 21M20 27-20 48M76 27l40 21" fill="none" stroke="#0002" />}
    {surface === 'asphalt' && <path d="M0 36h96M14 36 0 46M38 36l-6 12M62 36l6 12M86 36l14 10" fill="none" stroke="#a5a4a3" />}
  </svg>
}

/** The settings a vehicle can be photographed in, beside the plain backgrounds. */
export const SettingPicker = ({ value, onChange }) => <section>
  <h2>Setting</h2>
  <div className="background-options setting-options" role="group" aria-label="Setting">
    {Object.entries(SETTINGS).map(([id, { label }]) => <button type="button" key={id} aria-pressed={id === value} onClick={() => onChange(id)}><Sketch id={id} />{label}</button>)}
  </div>
  <p className="field__hint">A place with its own ground and light, in 3D. The 2D views show a plain gradient. Choose a background below for none.</p>
</section>
