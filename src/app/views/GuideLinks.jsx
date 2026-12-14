import { componentKey } from '../guide-components.js'
import './setup.css'

export const OpenArrow = () => (
  <svg
    aria-hidden="true"
    width="15"
    height="15"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M3 13 13 3M4 3h9v9" />
  </svg>
)

export const GuideLinks = ({ links, open, compact = false }) =>
  links.length > 0 && (
    <div className={'guide-links' + (compact ? ' guide-links--small' : '')}>
      {!compact && <h3>On this page</h3>}
      <div>
        {links.map((target) => (
          <button type="button" key={componentKey(target)} onClick={() => open(target)} className="guide-link">
            {target.preview && <img alt="" src={target.preview} />}
            <span>
              {target.group && <small>{target.group}</small>}
              {target.label}
            </span>
            <OpenArrow />
          </button>
        ))}
      </div>
    </div>
  )

// The artwork stays in its isolated image. Targets use the guide's own
// coordinates so zooming and resizing do not move them away from the example.
export const GuideSpots = ({ page, spots, open }) =>
  spots.map(({ x, y, width, height, target }, index) => (
    <button
      key={index}
      type="button"
      className="guide-spot"
      aria-label={'Inspect ' + target.label}
      title={'Open ' + target.label}
      onClick={() => open(target)}
      style={{
        left: (100 * x) / page.width + '%',
        top: (100 * y) / page.height + '%',
        width: (100 * width) / page.width + '%',
        height: (100 * height) / page.height + '%'
      }}
    >
      <span aria-hidden="true">
        <OpenArrow />
      </span>
    </button>
  ))
