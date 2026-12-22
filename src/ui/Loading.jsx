import './loading.css'

const SHAPES = {
  section: <><span className="loading__bar"><i /><i /><i /></span><span className="loading__stage" /><span className="loading__cards">{[1, 2, 3, 4].map((key) => <i key={key} />)}</span></>,
  pages: <span className="loading__pages">{[1, 2, 3, 4, 5, 6, 7, 8].map((key) => <i key={key} />)}</span>,
  page: <span className="loading__page" />,
  stage: <span className="loading__fill" />
}

/**
 * What stands in a place until its content arrives. It has the content's shape, so nothing jumps
 * when it does; it waits a moment before showing, so a quick load shows nothing at all; and it is
 * read out as `label`.
 *
 * `shape`: `section` a whole section, `pages` a grid of pages, `page` one page (`ratio` wide to
 * high), `stage` fills the box it is in and shows the label, `line` a line of text in a panel.
 * `cover` lays a `stage` over a picture still being made, whose own status line does the telling.
 */
export const Loading = ({ shape = 'section', label = 'Loading…', ratio, cover = false, className = '' }) => (
  <div className={`loading loading--${shape} ${cover ? 'loading--cover' : ''} ${className}`} {...(cover ? { 'aria-hidden': true } : { role: 'status' })} style={ratio ? { '--ratio': ratio } : undefined}>
    {SHAPES[shape] && <span className="loading__shape" aria-hidden="true">{SHAPES[shape]}</span>}
    <span className={shape === 'line' || shape === 'stage' ? 'loading__label' : 'loading__quiet'}>{label}</span>
  </div>
)
