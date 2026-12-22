import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { areaBox, drawnPlacement, drawnSize, facesSide, fitWindow, groundAt, markBox, movePlacement, noMotion, pointOnArea, pullPlacement, stretchPlacement, turnPlacement, zoomWindow } from './vector-view.js'
import { DRAWN_LABELS } from './drawn-artwork.js'
import { DrawnIcon } from './DrawnControls.jsx'
import './vector-stage.css'

const SHORT = { sheet: 'All views', left: 'Left', right: 'Right', front: 'Front', rear: 'Rear', top: 'Above', back: 'Back' }
const FADE = 180
const wait = (time) => new Promise((resolve) => setTimeout(resolve, time))
const canEdit = (layer) => Boolean(layer && layer.visible && !layer.locked && !layer.unplaced)

// The drawing is put in the page once for each version of it; dragging moves the marks inside.
const Drawing = memo(({ svg }) => <g className="vector-stage__drawing" dangerouslySetInnerHTML={{ __html: svg }} />)

/**
 * The vector drawing over a 3D stage: the same project, laid flat. Moving artwork here changes its
 * placement on the product, so 3D, the Artwork tab and undo all follow. It takes over from the 3D
 * view by swinging the product round to the side it shows, and hands back the same way.
 *
 * `draw()` makes the drawing: `[{ value, label, svg, views }]`, as vehicleDrawing() does. `swing` is
 * the studio's. `layers` are `{ id, name, visible, locked, unplaced, area, placement }` with sizes
 * in metres, on `areas` in vehicle-layout.js's form. `side` is the one the 3D view faces. `edit` is
 * `{ select(id), place(placement), commit(), cancel(placement) }` for the selected layer: `place`
 * while it is dragged, then one of the others; `reshape(placement, aspect)` when an edge of a layer
 * marked `stretches` is pulled, and `remove()` for the Delete key.
 *
 * `tools` are what can be drawn: `{ shape: [{ value, label }], pattern: [...] }`, with text always
 * there. `onDraw({ type, choice, area, placement, aspect })` adds it and resolves to its layer's id.
 * `words` is the selected text, `{ value, limit, change(text), done() }`, edited on the page.
 */
export const VectorStage = ({ name, draw, swing, version, layers, areas, selectedId, side: facing, edit, waiting = 'Drawing the vectors…', ready = true, disabled, leaving, onView, onError, onLeft, tools, onDraw, onPicture, words, textAspect = 3 }) => {
  const paper = useRef(null)
  const art = useRef(null)
  const [choices, setChoices] = useState([])
  const [view, setView] = useState(facing)
  const [size, setSize] = useState(null)
  const [frame, setFrame] = useState(null)
  const [outlines, setOutlines] = useState(false)
  const [shown, setShown] = useState(false)
  const gesture = useRef(null)
  const pointers = useRef(new Map())
  const flight = useRef(0)
  const selected = layers.find((layer) => layer.id === selectedId)
  // The tool in hand (`{ type, choice }`), what it was last used for, and what is being drawn.
  const [tool, setTool] = useState(null)
  const lastChoice = useRef({})
  const [ghost, setGhost] = useState(null)
  const wordsInput = useRef(null)
  const typeNext = useRef(null)
  const choice = choices.find((item) => item.value === view) ?? choices[0]

  useEffect(() => { if (choice) onView(choice.value) }, [choice?.value])

  // What Fit shows: the side alone, or everything on a sheet of several.
  const paperOf = (item) => {
    if (item.views?.length === 1) return item.views[0]
    const [, , width, height] = item.svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number)
    return { x: 0, y: 0, width, height }
  }
  const fitOf = (item, stage = size) => fitWindow(paperOf(item), stage)
  const fit = choice && size ? fitOf(choice) : null
  const shownFrame = frame ?? fit

  useLayoutEffect(() => {
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = paper.current
      if (width && height) { setSize({ width, height }); setFrame(null) }
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(paper.current)
    return () => { observer.disconnect(); flight.current++ }
  }, [])

  // --- Drawing it, and drawing it again after a change --------------------------------------
  const live = useRef(true)
  useEffect(() => { live.current = true; return () => { live.current = false } }, [])
  const redraw = async () => {
    const next = await draw()
    if (!live.current) return
    // A different shape is shown whole; an edited one stays as it is on screen.
    const [was, is] = [choice, next.find((item) => item.value === view) ?? next[0]].map((item) => item && JSON.stringify([paperOf(item).width, paperOf(item).height]))
    if (was !== is) setFrame(null)
    setChoices((now) => now.length === next.length && now.every((item, i) => item.svg === next[i].svg) ? now : next)
  }
  useEffect(() => {
    if (!ready || leaving || gesture.current) return
    const timer = setTimeout(() => redraw().catch((error) => live.current && !choices.length && onError(error)), choices.length ? 220 : 40)
    return () => clearTimeout(timer)
  }, [version, ready, leaving])
  // Between drawings, each mark is moved to where its artwork is now.
  const drawn = useMemo(() => new Map(), [choice?.svg])
  useLayoutEffect(() => {
    for (const side of choice?.views ?? []) for (const mark of side.marks) {
      const layer = layers.find((item) => item.id === mark.layer)
      const node = art.current.querySelector('#' + mark.id)
      if (!layer || !node || !areas[layer.area]) continue
      // Redrawn in another shape: the new drawing is on its way.
      if (layer.aspect && Math.abs(layer.aspect / mark.aspect - 1) > 0.01) continue
      const at = markBox(side, areas[layer.area], layer.placement, mark.aspect)
      // Coordinates inside the drawing are the side's own.
      if (!drawn.has(mark.id)) {
        const [w, h] = node.getAttribute('transform').match(/translate\((\S+) (\S+)\)$/).slice(1).map((n) => Number(n) * -2)
        drawn.set(mark.id, { w, h })
      }
      const was = drawn.get(mark.id)
      node.setAttribute('transform', `translate(${at.x - side.x} ${at.y - side.y}) rotate(${at.angle}) scale(${at.width / was.w}) translate(${-was.w / 2} ${-was.h / 2})`)
    }
  }, [layers, choice])

  // --- Coming in from 3D and going back -------------------------------------------------------
  const here = Boolean(choices.length && size)
  useEffect(() => {
    if (!here || shown || leaving) return
    const side = choice.views[0]
    swing(side.name, { size: drawnSize(side, size), cover: async () => {
      if (!live.current) return
      setShown(true)
      // A little over, so that the camera behind it is put back out of sight.
      if (!noMotion()) await wait(FADE + 100)
    } })
  }, [here, leaving, shown])
  const flyTo = (to, from = shownFrame) => {
    const turn = ++flight.current
    if (noMotion() || !from) { setFrame(to); return Promise.resolve(true) }
    return new Promise((resolve) => {
      let start = null
      const step = (now) => {
        if (turn !== flight.current) { resolve(false); return }
        start ??= now
        const t = Math.min(1, (now - start) / 300), e = 1 - (1 - t) ** 3
        setFrame(Object.fromEntries(['x', 'y', 'width', 'height'].map((key) => [key, from[key] + (to[key] - from[key]) * e])))
        if (t < 1) requestAnimationFrame(step)
        else resolve(true)
      }
      requestAnimationFrame(step)
    })
  }
  useEffect(() => {
    if (!leaving) return
    const go = async () => {
      const side = shown && (choice.views?.find((item) => item.name === facing) ?? choice.views?.[0])
      if (side && !noMotion()) {
        await flyTo(fitWindow(side, size))
        swing(side.name, { open: true, size: drawnSize(side, size) })
      }
      setShown(false)
      if (!noMotion()) await wait(FADE)
      if (live.current) onLeft()
    }
    go()
  }, [leaving])

  const show = async (value) => {
    if (value === choice.value) { flyTo(fit); return }
    const next = choices.find((item) => item.value === value)
    const from = choice.views?.find((side) => side.name === value)
    const into = next.views?.find((side) => side.name === choice.value)
    // From the sheet of five to one of them, or back, it is the same drawing coming closer.
    if (from && !(await flyTo(fitWindow(from, size)))) return
    if (!into) flight.current++
    setView(value)
    if (into) flyTo(fitOf(next), fitWindow(into, size))
    else setFrame(null)
  }
  // Artwork chosen in the list comes into view, as the camera does in 3D.
  const holds = (item, id) => item?.views?.some((side) => side.marks.some((mark) => mark.layer === id))
  useEffect(() => {
    if (!shown || !selected || selected.unplaced || holds(choice, selected.id)) return
    const next = choices.find((item) => item.views?.length === 1 && holds(item, selected.id))
    if (next) show(next.value)
  }, [selected?.id, selected?.area])

  // --- Moving around and moving artwork -------------------------------------------------------
  const pointAt = (event, window = shownFrame) => {
    const rect = paper.current.getBoundingClientRect()
    return { x: window.x + (event.clientX - rect.left) / rect.width * window.width, y: window.y + (event.clientY - rect.top) / rect.height * window.height }
  }
  const zoom = (factor, at) => { flight.current++; setFrame((now) => zoomWindow(now ?? fit, fit, factor, at)) }
  const wheel = useRef(null)
  wheel.current = (event) => {
    if (!fit) return
    event.preventDefault()
    zoom(Math.exp(-Math.max(-60, Math.min(60, event.deltaY * (event.deltaMode ? 16 : 1))) * 0.004), pointAt(event))
  }
  useEffect(() => {
    const element = paper.current
    const turn = (event) => wheel.current(event)
    element.addEventListener('wheel', turn, { passive: false })
    return () => element.removeEventListener('wheel', turn)
  }, [])

  // --- Drawing new artwork --------------------------------------------------------------------
  const grounds = tool ? (choice?.views ?? []).flatMap((side) => Object.entries(areas).filter(([, area]) => facesSide(side, area)).map(([id, area]) => ({ id, side, area }))) : []
  const take = (type, value) => {
    const next = tools[type]?.length ? value ?? lastChoice.current[type] ?? tools[type][0].value : undefined
    lastChoice.current[type] = next
    setTool({ type, choice: next })
  }
  const shapeOf = (now, to, square) => {
    const { side, area } = now.ground, point = pointOnArea(side, area, to)
    return drawnPlacement(area, now.start, point, { square, tapped: !now.moved, ...(tool.type === 'text' ? { as: 'words', aspect: textAspect } : tool.choice === 'line' ? { as: 'line', aspect: 20 } : { aspect: tool.type === 'pattern' ? 2 : 1.3 }) })
  }
  const putDown = async (now, to, square) => {
    const drawn = { ...shapeOf(now, to, square), ground: now.ground }
    setGhost(drawn)
    setTool(null)
    const id = await onDraw({ ...tool, area: now.ground.id, placement: drawn.placement, aspect: drawn.aspect })
    if (!live.current) return
    if (!id) { setGhost(null); return }
    if (tool.type === 'text') typeNext.current = id
    setGhost((held) => held === drawn ? { ...drawn, id } : held)
  }
  // What was drawn is held on the page until the drawing itself has it.
  useEffect(() => { if (ghost?.id && choices.some((item) => holds(item, ghost.id))) setGhost(null) }, [choices, ghost])
  useEffect(() => {
    if (!words || typeNext.current !== selected?.id) return
    typeNext.current = null
    wordsInput.current?.focus({ preventScroll: true })
    wordsInput.current?.select()
  }, [Boolean(words), selected?.id, ghost])

  const endGesture = (cancelled) => {
    const now = gesture.current
    gesture.current = null
    if (now?.kind === 'stretch') {
      if (!cancelled && now.to) edit.reshape(now.to.placement, now.to.aspect)
      setGhost(null)
      return
    }
    if (now?.kind === 'draw') { setGhost(null); return }
    if (!now?.placement) return
    if (cancelled) edit.cancel(now.placement)
    else if (now.moved) edit.commit()
  }
  const press = (event, kind = 'pan', mark) => {
    if (disabled || !fit || event.button > 0) return
    event.stopPropagation()
    paper.current.setPointerCapture(event.pointerId)
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pointers.current.size === 2) {
      endGesture(true)
      const [a, b] = pointers.current.values()
      gesture.current = { kind: 'pinch', window: shownFrame, reach: Math.hypot(a.x - b.x, a.y - b.y), at: pointAt({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 }) }
      return
    }
    flight.current++
    const from = pointAt(event)
    if (tool) {
      // The mouse press a phone sends after a tap would take the focus from the words just begun.
      event.preventDefault()
      const ground = groundAt(grounds, from)
      if (ground) { gesture.current = { kind: 'draw', id: event.pointerId, from, ground, start: pointOnArea(ground.side, ground.area, from) }; return }
      kind = 'pan'
    }
    if (kind === 'pan') { gesture.current = { kind, id: event.pointerId, window: shownFrame, x: event.clientX, y: event.clientY }; return }
    const layer = mark.of
    edit.select(layer.id)
    gesture.current = { kind, id: event.pointerId, from, ...(canEdit(layer) ? { placement: { ...layer.placement }, area: areas[layer.area], side: mark.side, aspect: mark.box.width / mark.box.height, edge: mark.edge } : { kind: 'none' }) }
  }
  const move = (event) => {
    if (!pointers.current.has(event.pointerId)) return
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const now = gesture.current
    if (now?.kind === 'pinch') {
      if (pointers.current.size < 2) return
      const [a, b] = pointers.current.values()
      const closer = zoomWindow(now.window, fit, Math.hypot(a.x - b.x, a.y - b.y) / Math.max(1, now.reach), now.at)
      const middle = pointAt({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 }, closer)
      setFrame({ ...closer, x: closer.x + now.at.x - middle.x, y: closer.y + now.at.y - middle.y })
      return
    }
    if (!now || now.id !== event.pointerId) return
    if (now.kind === 'pan') {
      const scale = now.window.width / size.width
      setFrame({ ...now.window, x: now.window.x - (event.clientX - now.x) * scale, y: now.window.y - (event.clientY - now.y) * scale })
      return
    }
    if (now.kind === 'draw') {
      const to = pointAt(event)
      if (!now.moved && Math.hypot(to.x - now.from.x, to.y - now.from.y) < 6 * shownFrame.width / size.width) return
      now.moved = true
      setGhost({ ...shapeOf(now, to, event.shiftKey), ground: now.ground })
      return
    }
    if (!now.placement) return
    const to = pointAt(event)
    // A tap that slips a little selects without moving.
    if (!now.moved && Math.hypot(to.x - now.from.x, to.y - now.from.y) < 3 * shownFrame.width / size.width) return
    now.moved = true
    if (now.kind === 'stretch') {
      now.to = stretchPlacement(now.side, now.area, now.placement, now.aspect, now.edge, to)
      setGhost({ ...now.to, ground: { side: now.side, area: now.area } })
      return
    }
    const box = markBox(now.side, now.area, now.placement, now.aspect)
    edit.place(now.kind === 'move' ? movePlacement(now.side, now.area, now.placement, to.x - now.from.x, to.y - now.from.y)
      : now.kind === 'turn' ? turnPlacement(box, now.placement, now.from, to, event.shiftKey ? 15 : 0)
        : pullPlacement(box, now.placement, now.from, to))
  }
  const up = (event) => {
    if (!pointers.current.delete(event.pointerId)) return
    if (gesture.current?.kind === 'pinch') { if (!pointers.current.size) gesture.current = null; return }
    if (gesture.current?.kind === 'draw' && event.type !== 'pointercancel') {
      const now = gesture.current
      gesture.current = null
      putDown(now, pointAt(event), event.shiftKey)
      return
    }
    endGesture(event.type === 'pointercancel')
  }
  const keys = (event) => {
    if (event.key === 'Escape' && gesture.current) { endGesture(true); return }
    if (event.key === 'Escape' && tool) { setTool(null); return }
    if (disabled || !fit || event.ctrlKey || event.metaKey || event.altKey) return
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key]
    const mark = marks.find((item) => item.key === event.target.dataset?.mark)
    if (step && mark && canEdit(selected) && selected.id === mark.layer) {
      const metres = event.shiftKey ? 0.1 : 0.01
      edit.place(movePlacement(mark.side, areas[selected.area], selected.placement, step[0] * metres * mark.side.density, step[1] * metres * mark.side.density))
      edit.commit()
    } else if (step) { flight.current++; setFrame({ ...shownFrame, x: shownFrame.x + step[0] * shownFrame.width / 12, y: shownFrame.y + step[1] * shownFrame.width / 12 }) }
    else if ((event.key === 'Delete' || event.key === 'Backspace') && canEdit(selected) && edit.remove) edit.remove()
    else if (event.key === '+' || event.key === '=') zoom(1.3)
    else if (event.key === '-') zoom(1 / 1.3)
    else if (event.key === '0' || event.key === 'f') flyTo(fit)
    else if ((event.key === 'Enter' || event.key === ' ') && mark) edit.select(mark.layer)
    else return
    event.preventDefault()
  }

  const marks = (choice?.views ?? []).flatMap((side) => side.marks.flatMap((mark) => {
    const of = layers.find((item) => item.id === mark.layer)
    return of?.visible && areas[of.area] ? [{ ...mark, key: mark.id, of, side, box: markBox(side, areas[of.area], of.placement, of.aspect ?? mark.aspect) }] : []
  }))
  const px = shownFrame && size ? shownFrame.width / size.width : 1
  const place = ({ x, y, angle }) => `translate(${x} ${y}) rotate(${angle})`

  return <>{!shown && !leaving && <p className="vector-stage__wait" role="status">{waiting}</p>}
  <div className="vector-stage" data-shown={shown} data-leaving={Boolean(leaving)} data-view={choice?.value} data-outlines={outlines} data-tool={tool?.type} inert={!shown || leaving}>
    <div ref={paper} className="vector-stage__paper" tabIndex={0} role="group" aria-label={`${name} vector drawing. Arrow keys move it, plus and minus zoom, 0 fits it.`} onPointerDown={(event) => press(event)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={keys}>
      {shownFrame && <svg ref={art} viewBox={`${shownFrame.x} ${shownFrame.y} ${shownFrame.width} ${shownFrame.height}`}>
        <Drawing svg={choice.svg} />
        {grounds.map(({ id, side, area }) => { const box = areaBox(side, area); return <rect key={`${side.name}-${id}`} className="vector-stage__ground" transform={place(box)} x={-box.width / 2} y={-box.height / 2} width={box.width} height={box.height} /> })}
        {marks.map(({ key, of, box, ...mark }) => {
          const chosen = selected?.id === of.id
          // Handles stand clear of artwork that is small on screen, so it can still be seen and held.
          const clear = (Math.min(box.width, box.height * 2) < 90 * px ? 9 : 0) * px
          const across = box.width / 2 + clear, down = box.height / 2 + clear, stem = down + 24 * px
          return <g key={key} className="vector-stage__mark" data-chosen={chosen}>
            {chosen && canEdit(of) && (() => {
              const area = areaBox(mark.side, areas[of.area])
              return <rect className="vector-stage__area" transform={place(area)} x={-area.width / 2} y={-area.height / 2} width={area.width} height={area.height} />
            })()}
            <g transform={place(box)}>
              <rect className="vector-stage__box" data-mark={key} role="button" tabIndex={0} aria-pressed={chosen} aria-label={`${of.name} on the ${choices.find((item) => item.value === mark.side.name)?.label.toLowerCase() ?? 'drawing'}`} x={-box.width / 2} y={-box.height / 2} width={box.width} height={box.height}
                onPointerDown={(event) => press(event, 'move', { ...mark, key, of, box })} />
              {chosen && canEdit(of) && !disabled && !tool && <>
                {of.stretches && [[0, -1], [1, 0], [0, 1], [-1, 0]].map((edge) => <rect key={edge.join()} className="vector-stage__handle vector-stage__handle--edge" data-handle="stretch" data-edge={edge[0] ? 'x' : 'y'} x={edge[0] * across - (edge[0] ? 3.5 : 8) * px} y={edge[1] * down - (edge[1] ? 3.5 : 8) * px} width={(edge[0] ? 7 : 16) * px} height={(edge[1] ? 7 : 16) * px} onPointerDown={(event) => press(event, 'stretch', { ...mark, key, of, box, edge })} />)}
                <line className="vector-stage__stem" y1={-down} y2={-stem} />
                {[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => <circle key={`${x}${y}`} className="vector-stage__handle" data-handle="scale" r={6 * px} cx={x * across} cy={y * down} onPointerDown={(event) => press(event, 'pull', { ...mark, key, of, box })} />)}
                <circle className="vector-stage__handle vector-stage__handle--turn" data-handle="rotate" r={7 * px} cy={-stem} onPointerDown={(event) => press(event, 'turn', { ...mark, key, of, box })} />
              </>}
            </g>
          </g>
        })}
        {ghost && (() => { const box = markBox(ghost.ground.side, ghost.ground.area, ghost.placement, ghost.aspect); return <rect className="vector-stage__ghost" transform={place(box)} x={-box.width / 2} y={-box.height / 2} width={box.width} height={box.height} /> })()}
      </svg>}
    </div>
    <div className="mockup__views" role="group" aria-label="Drawing view">
      {choices.map((item) => <button key={item.value} type="button" title={item.label} aria-pressed={choice.value === item.value} onClick={() => show(item.value)}>{SHORT[item.value] ?? item.label}</button>)}
    </div>
    {tools && <div className="vector-stage__draw">
      {tool ? <div className="vector-stage__strip" role="group" aria-label={`${DRAWN_LABELS[tool.type]} options`}>
        {tools[tool.type]?.map((item) => <button key={item.value} type="button" aria-pressed={tool.choice === item.value} onClick={() => take(tool.type, item.value)}>{item.label}</button>)}
        <span>{grounds.length ? 'Drag inside a dashed panel, or tap for a usual size' : 'This view has no panel to draw on. Choose another view.'}</span>
      </div>
        : words && canEdit(selected) && <div className="vector-stage__strip">
          <input ref={wordsInput} type="text" aria-label="Text on the drawing" maxLength={words.limit} value={words.value} disabled={disabled} onChange={(event) => words.change(event.target.value)} onBlur={words.done} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === 'Escape') event.currentTarget.blur() }} />
        </div>}
      <div className="vector-stage__tray" role="group" aria-label="Draw">
        {Object.entries(DRAWN_LABELS).map(([type, label]) => <button key={type} type="button" disabled={disabled} aria-pressed={tool?.type === type} title={`Draw ${label.toLowerCase()} on a panel`} onClick={() => (tool?.type === type ? setTool(null) : take(type))}><DrawnIcon type={type} />{label}</button>)}
        {onPicture && <button type="button" disabled={disabled} title="Turn a picture of a logo into outlines" onClick={() => { setTool(null); onPicture() }}><DrawnIcon type="picture" />Picture</button>}
      </div>
    </div>}
    <div className="vector-stage__tools">
      <button type="button" aria-pressed={outlines} onClick={() => setOutlines(!outlines)}>Outlines</button>
      <span role="group" aria-label="Zoom">
        <button type="button" aria-label="Zoom out" onClick={() => zoom(1 / 1.4)}>−</button>
        <button type="button" onClick={() => flyTo(fit)}>Fit</button>
        <button type="button" aria-label="Zoom in" onClick={() => zoom(1.4)}>+</button>
      </span>
    </div>
  </div></>
}
