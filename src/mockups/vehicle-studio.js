// The vehicle mockup editor's 3D side: the scene and its backdrop, the vehicle, the wrap on its
// painted body, the logo placed over the wrap, the selection box and its handles, gestures, and
// undo. The React view (src/app/views/Vehicles.jsx) draws the controls and calls the methods
// returned here; the editor reports every change through `onChange`. Loaded only when the
// Vehicles tab opens.

import { drawnName } from './drawn-artwork.js'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { keepPanels, MAX_UPLOAD_BYTES, OPPOSITE, SCHEMA, UPLOAD_TYPES, areasFor, clampPlacement, copyProject, createPlacement, mirrorPlacement, validBackdrop, validAspect, validateProject, vehicleLayout, wrapWindow, createVehicleLayer, reconcileLayers, selectedLayer, canEditLayer, MAX_LAYERS } from './vehicle-layout.js'
import { manualPaint } from './manual-project.js'
import { MANUAL_VIEWS } from './manual-fleet.js'
import { vehicleModel, lengthOf } from './vehicle-models.js'
import { isArticulated } from './vehicle-configuration.js'
import { KINGPIN, pivotX, poseRig, rigCorners, rigFootprints, turnPart } from './rig-pose.js'
import { shapeOf } from './vehicle-registry.js'
import { readGlb } from './glb-file.js'
import { readMockupDraft } from './mockup-draft.js'
import { buildWorkTruck } from './work-truck.js'
import { defaultConfiguration, normalizeConfiguration } from './vehicle-configuration.js'
import { createModelPreviewRenderer, fitModelPerspectiveCamera } from './model-preview.js'
import { configureImportedPickup } from './imported-pickup.js'
import { gradientTexture } from './stage-backdrop.js'
import { createStageSetting, lightStage } from './stage-scene.js'
import { isSetting } from './stage-settings.js'
import { aimCamera, boxPoints, distanceFor, distanceRange, lensReach, viewFor } from './camera-views.js'
import { SIDE_CAMERA, noMotion, playSwing, swingPose } from './vector-view.js'

const SVG_NS = 'http://www.w3.org/2000/svg'
const HISTORY_LIMIT = 30
const EXPORT_SIZE = { width: 2400, height: 1500 }
// Camera positions for a car 4.7 m long; a longer vehicle's are scaled to match.
const CAMERA_VIEWS = { angle: [-5.8, 2.8, 6.8], side: [0, 1.25, 8.5], opposite: [0, 1.25, -8.5], front: [-8.5, 2, 0], rear: [8.5, 1.8, 0], hood: [-4.5, 6, 3.5] }
const ORTHOGRAPHIC_VIEWS = { angle: CAMERA_VIEWS.angle, side: [0, 0.8, 8.5], opposite: [0, 0.8, -8.5], front: [-8.5, 0.8, 0], rear: [8.5, 0.8, 0], hood: [0, 8.5, 0] }
const VIEW_FOR_AREA = { front: 'front', 'left-unit': 'side', 'right-unit': 'opposite', left: 'side', 'left-body': 'side', 'left-bed': 'side', right: 'opposite', 'right-body': 'opposite', 'right-bed': 'opposite', hood: 'hood', rear: 'rear', 'canopy-rear': 'rear', 'canopy-roof': 'hood' }
// The faces a wrap covers: each looks out along `n`, with the artwork across `u` and up `v`
// (each frame right-handed, so it is a rotation the projector can take). The left side's u runs
// front to back, so the artwork's left edge is the front; the right side's runs back to front,
// and is mirrored to keep the design's front edge at the front.
const FACES = {
  left: { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
  right: { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] },
  top: { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1] },
  front: { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  rear: { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0] }
}
const COVERAGE_FACES = { sides: ['left', 'right'], rear: ['left', 'right'], full: ['left', 'right', 'top', 'front', 'rear'] }
// The models' bytes, kept while the page is open, so switching back and forth (or brands) does
// not download them again.
const modelBytes = new Map()
const MODEL_CACHE_LIMIT = 3
// Looked up as each is asked for, so the open brand's own vehicles have one too.
const assetReference = (id) => {
  const model = vehicleModel(id)
  return model ? { assetVersion: model.assetVersion, surfaceVersion: model.surfaceVersion, sha256: model.sha256 ?? null } : undefined
}
/** A brand's 3D file names its own body and glass; the rest of the studio knows them by role. */
const nameMaterials = (scene, { paint, glass = [] }) => {
  const roles = new Map()
  scene.traverse((node) => {
    for (const material of [node.material].flat().filter(Boolean)) {
      if (!roles.has(material)) roles.set(material, paint.includes(material.name) ? 'paint' : glass.includes(material.name) ? 'glass' : ['paint', 'glass'].includes(material.name) ? 'part' : material.name)
    }
  })
  for (const [material, name] of roles) material.name = name
}
/** The semi's grey roof sheet lies level with its painted roof, and the two flicker: set it below. */
const settleRoof = (scene) => {
  scene.traverse(({ isMesh, material, geometry }) => {
    if (!isMesh || material.name !== 'seam') return
    const { position } = geometry.attributes
    let top = -Infinity
    for (let i = 0; i < position.count; i++) top = Math.max(top, position.getY(i))
    if (top < 4.4) return
    for (let i = 0; i < position.count; i++) if (position.getY(i) > top - 0.001) position.setY(i, top - 0.012)
    position.needsUpdate = true
    geometry.computeBoundingBox()
  })
}
const ASSET_REFERENCES = new Proxy({}, { get: (_, id) => (typeof id === 'string' ? assetReference(id) : undefined) })

const vec = (values) => new THREE.Vector3(...values)
const toRadians = (degrees) => degrees * Math.PI / 180
const sameProject = (a, b) => JSON.stringify(a) === JSON.stringify(b)

/** Refuses an uploaded SVG that could run code or fetch anything once drawn. */
export const inspectSvg = (source) => {
  if (/<!DOCTYPE|<!ENTITY/i.test(source)) throw new Error('Use an SVG without document entities.')
  const doc = new DOMParser().parseFromString(source, 'image/svg+xml')
  if (doc.querySelector('parsererror') || doc.documentElement.localName !== 'svg') throw new Error('The SVG could not be read.')
  if (doc.querySelector('script,foreignObject,iframe,object,embed')) throw new Error('Use an SVG containing artwork only.')
  for (const element of doc.querySelectorAll('*')) {
    for (const attribute of element.attributes) {
      if (/^on/i.test(attribute.name)) throw new Error('Use an SVG without event handlers.')
      if (/href$/i.test(attribute.name) && attribute.value && !attribute.value.startsWith('#') && !/^data:image\/(png|jpeg|webp);base64,/i.test(attribute.value)) {
        throw new Error('Embed linked images in the SVG before uploading it.')
      }
    }
  }
  const resources = [...source.matchAll(/url\(\s*(['"]?)([^)'"\s]+)\1\s*\)/gi)]
  if (/@import/i.test(source) || resources.some((match) => !match[2].startsWith('#'))) throw new Error('Remove external resources from the SVG.')
  return doc
}

const decodeDataUrl = (dataUrl) => {
  const comma = dataUrl.indexOf(',')
  const head = dataUrl.slice(0, comma)
  const body = dataUrl.slice(comma + 1)
  return head.includes(';base64') ? new TextDecoder().decode(Uint8Array.from(atob(body), (char) => char.charCodeAt(0))) : decodeURIComponent(body)
}

/**
 * An image ready to draw, with its exact proportions. An SVG is drawn at its viewBox size (an
 * SVG without one has no reliable size); an upload is inspected first, brand artwork is trusted.
 */
const loadImage = async (dataUrl, { trusted = false, size = 2048, ink } = {}) => {
  if (ink && !/^#[a-f0-9]{6}$/i.test(ink)) throw new Error('Invalid artwork colour.')
  let tintPixels = Boolean(ink)
  let exactAspect = null
  if (dataUrl.startsWith('data:image/svg+xml')) {
    const source = decodeDataUrl(dataUrl)
    const doc = trusted ? new DOMParser().parseFromString(source, 'image/svg+xml') : inspectSvg(source)
    const svg = doc.documentElement
    // Change a fresh copy of simple vector artwork so the same ink reaches
    // the textures and both SVG writers. Leave cuts and stroke-only paths open.
    if (ink && !svg.querySelector('image, style, mask, filter, pattern, foreignObject')) {
      if (!svg.hasAttribute('fill')) svg.setAttribute('fill', ink)
      for (const el of [svg, ...svg.querySelectorAll('[fill], [stroke], [style]')]) {
        for (const attr of ['fill', 'stroke']) {
          const style = el.style?.getPropertyValue(attr)
          const value = style || el.getAttribute(attr)
          if (!value || /^(none|transparent)$/i.test(value.trim())) continue
          if (style) el.style.setProperty(attr, ink)
          else el.setAttribute(attr, ink)
        }
      }
      tintPixels = false
    }
    const box = svg.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number)
    if (box?.length === 4 && box.every(Number.isFinite) && box[2] > 0 && box[3] > 0) {
      exactAspect = box[2] / box[3]
      const scale = size / Math.max(box[2], box[3])
      svg.setAttribute('width', String(box[2] * scale))
      svg.setAttribute('height', String(box[3] * scale))
    }
    dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`
  }
  const image = new Image()
  image.src = dataUrl
  await image.decode()
  if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth > 16384 || image.naturalHeight > 16384) throw new Error('Use artwork smaller than 16,384 pixels on each side.')
  const aspect = exactAspect ?? image.naturalWidth / image.naturalHeight
  if (!validAspect(aspect)) throw new Error('Use artwork with proportions between 1:10 and 20:1.')
  if (tintPixels) {
    const raster = document.createElement('canvas')
    const scale = Math.min(1, size / Math.max(image.naturalWidth, image.naturalHeight))
    raster.width = Math.max(1, Math.round(image.naturalWidth * scale))
    raster.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = raster.getContext('2d')
    context.drawImage(image, 0, 0, raster.width, raster.height)
    context.globalCompositeOperation = 'source-in'
    context.fillStyle = ink
    context.fillRect(0, 0, raster.width, raster.height)
    return { image: raster, aspect, url: raster.toDataURL() }
  }
  return { image, aspect, url: dataUrl }
}

/** A texture of an image, its longer side `size` pixels. */
const textureOf = (renderer, { image, aspect }, size) => {
  const drawing = document.createElement('canvas')
  drawing.width = Math.max(1, Math.round(aspect >= 1 ? size : size * aspect))
  drawing.height = Math.max(1, Math.round(aspect >= 1 ? size / aspect : size))
  drawing.getContext('2d').drawImage(image, 0, 0, drawing.width, drawing.height)
  const texture = new THREE.CanvasTexture(drawing)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  return texture
}

const readFile = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(reader.result)
  reader.onerror = () => reject(new Error('The artwork could not be read.'))
  reader.readAsDataURL(file)
})

const checkUpload = async (file) => {
  if (file.size > MAX_UPLOAD_BYTES) throw new Error('Choose artwork smaller than 5 MB.')
  if (!UPLOAD_TYPES.includes(file.type)) throw new Error('Choose PNG, JPEG, WebP or SVG artwork.')
  const dataUrl = await readFile(file)
  const loaded = await loadImage(dataUrl)
  return { name: file.name.slice(0, 120), dataUrl, aspect: loaded.aspect }
}

/** A ground that fades out towards its edge, for the outdoor backdrop. */
const groundTexture = (colour) => {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const context = canvas.getContext('2d')
  const gradient = context.createRadialGradient(256, 256, 40, 256, 256, 256)
  // Fades to the same colour, transparent: fading to transparent black would darken the edge.
  const [r, g, b] = [1, 3, 5].map((index) => parseInt(colour.slice(index, index + 2), 16))
  gradient.addColorStop(0, colour)
  gradient.addColorStop(0.55, colour)
  gradient.addColorStop(1, `rgba(${r},${g},${b},0)`)
  context.fillStyle = gradient
  context.fillRect(0, 0, 512, 512)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

/**
 * Starts an editor in `container` (a positioned element the canvas fills).
 *
 * - `project`: the mockup to open (validated by the caller), or null for `fallback`.
 * - `artworkUrl(artwork)`, `wrapUrl(wrap)`: data URLs of the logo artwork and the wrap artwork.
 * - `backdropFor(id)`: `{ top, bottom, shadow, ground, light }` for a backdrop.
 * - `logos`, `patterns`: the ids the brand offers, for checking saved mockups.
 * - `storageKey`: where this browser keeps the draft, or null.
 * - `onChange(snapshot)`, `onStatus(message, isError)`.
 * - `onTurn(camera)`: the 3D camera, on every frame drawn while it moves.
 */
export const createVehicleStudio = ({ container, project: initial, fallback, artworkUrl, wrapUrl, backdropFor, logos, patterns, files, readModel, storageKey, onChange, onStatus, onRecovery, onPickArtwork, onTurn }) => {
  let state = validateProject(initial ?? fallback, { logos, patterns, files, assets: ASSET_REFERENCES })
  let mode = 'view'
  let view = 'angle'
  let detailFrame = null
  let projection = 'perspective'
  let viewportAspect = 1
  let savedAspect = null
  let hitch = 0
  let ready = false
  let busy = false
  let disposed = false
  let root = null
  let modelBounds = null
  let setting = null
  let body = []
  let faceBounds = null
  let texture = null
  const layerTextures = new Map()
  let aspect = 1
  let preview = null
  let wrapTexture = null
  let wrapAspect = 1
  let wrapPreview = null
  let gesture = null
  let pending = 0
  let dirty = true
  let wrapDirty = true
  let fieldStart = null
  let modelToken = 0
  let artworkToken = 0
  let wrapToken = 0
  let pendingArtwork = null
  let pendingWrap = null
  let fetchController = null
  const history = { undo: [], redo: [] }
  const frames = new Map()
  const areas = () => areasFor(state.model, state.configuration)
  const scale = () => lengthOf(state.model) / 4.7

  const selection = () => selectedLayer(state)
  const syncSelection = () => {
    reconcileLayers(state)
    state.assetReferences ??= {}
    for (const id of new Set([state.model, ...state.layers.map((layer) => layer.model)])) state.assetReferences[id] ??= { ...ASSET_REFERENCES[id] }
    const layer = selection()
    const loaded = layerTextures.get(layer?.id)
    texture = loaded?.texture ?? null
    aspect = loaded?.aspect ?? layer?.aspect ?? 1
    preview = loaded?.preview ?? null
  }
  const putPlacement = (placement) => {
    const layer = selection()
    if (layer) layer.placement = { ...placement }
    syncSelection()
  }

  const status = (message, error = false) => { if (!disposed) onStatus?.(message, error) }
  const emit = () => {
    if (disposed) return
    syncSelection()
    onChange?.({
      renderer: renderer.isModelPreviewRenderer ? 'software3d' : 'webgl', flat: false, projection,
      camera: ready ? cameraSettings() : null,
      selectedLayer: selection() ? { ...selection() } : null, unplacedCount: state.layers.filter((layer) => layer.unplaced).length,
      project: copyProject(state), mode, view, ready, busy, aspect, preview, wrapPreview,
      canUndo: history.undo.length > 0, canRedo: history.redo.length > 0, model: vehicleModel(state.model)
    })
  }

  // --- Scene -------------------------------------------------------------------------------
  let renderer
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false })
  } catch {
    // The renderer changes; the loaded model, camera, raycasts and decals do not.
    renderer = createModelPreviewRenderer()
  }
  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 1.5))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  // Neutral tone mapping keeps the brand's colours close to their values: ACES, the common
  // choice for scenes, shifts saturated reds and blues.
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = 1
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  const canvas = renderer.domElement
  canvas.className = 'vehicle-stage__canvas'
  canvas.tabIndex = 0
  canvas.setAttribute('role', 'img')
  canvas.setAttribute('aria-label', 'Select a logo or number to edit its colour and placement. Use the Artwork tab to choose a layer by name. Arrow keys nudge the artwork. Escape cancels a drag.')
  container.prepend(canvas)

  const scene = new THREE.Scene()
  let camera = new THREE.PerspectiveCamera(33, 1, 0.05, 200)
  const updateProjection = (nextAspect = viewportAspect) => {
    viewportAspect = nextAspect
    if (camera.isPerspectiveCamera) {
      camera.aspect = nextAspect
      // Keep a desktop composition in frame on a narrower phone without
      // moving the camera or changing the vanishing points of the drawing.
      camera.zoom = savedAspect ? Math.min(1, nextAspect / savedAspect) : 1
      // A long lens stands far back, and a setting reaches further than the vehicle does.
      const reach = Math.max(1, lensReach(camera.fov))
      camera.near = 0.05 * reach
      camera.far = setting ? 1000 : 200 * reach
    } else {
      const size = vehicleModel(state.model).fidelity === 'reference' && modelBounds?.getSize(new THREE.Vector3())
      const end = view === 'front' || view === 'rear'
      const height = detailFrame ? Math.max(detailFrame.height, detailFrame.width/nextAspect)
        : !size ? Math.max(3.2 * scale(), lengthOf(state.model) * 1.28 / nextAspect)
        : end ? Math.max(size.y * 1.5, size.z * 1.28 / nextAspect)
        : Math.max(view==='hood'?3.2*scale():(size?.y??2)*1.55, lengthOf(state.model) * 1.28 / nextAspect)
      camera.left = -height * nextAspect / 2
      camera.right = height * nextAspect / 2
      camera.top = height / 2
      camera.bottom = -height / 2
    }
    // Parallel rays all meet the horizon at one point: 2D views show the plain gradient.
    if (setting) setting.group.visible = camera.isPerspectiveCamera
    camera.updateProjectionMatrix()
  }
  const controls = new OrbitControls(camera, canvas)
  controls.target.set(0, 0.8, 0)
  controls.enabled = true
  controls.enableDamping = false
  controls.maxPolarAngle = Math.PI / 2
  controls.addEventListener('change', () => requestRender())
  controls.addEventListener('end', () => { if (ready) emit() })

  let environment = null
  if (!renderer.isModelPreviewRenderer) {
    const pmrem = new THREE.PMREMGenerator(renderer)
    const room = new RoomEnvironment()
    environment = pmrem.fromScene(room, 0.04)
    scene.environment = environment.texture
    // The room's bright panels face the vehicle's front and rear, so its sides are lit alike.
    scene.environmentRotation.set(0, Math.PI / 2, 0)
    room.dispose()
    pmrem.dispose()
  }
  container.dataset.renderer = renderer.isModelPreviewRenderer ? 'software3d' : 'webgl'
  container.dataset.preview = 'model'
  container.dataset.projection = projection
  const hemisphere = new THREE.HemisphereLight(0xffffff, 0x8a929c, 0.55)
  scene.add(hemisphere)
  const sun = new THREE.DirectionalLight(0xfffaf2, 3.4)
  sun.position.set(-4, 9, 6)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.radius = 4
  sun.shadow.normalBias = 0.025
  scene.add(sun)
  // The sun's mirror image on the other side, without a shadow, so both sides of the vehicle
  // are lit alike and its colours read the same from either side.
  const fill = new THREE.DirectionalLight(0xfffaf2, 3.4)
  fill.position.set(-4, 9, -6)
  scene.add(fill)
  // The software path has no room lighting. Bring the lettering on the
  // rear doors and the unlit side of a trailer into the same tonal range.
  if (renderer.isModelPreviewRenderer) {
    for (const sign of [-1, 1]) {
      const rearLight = new THREE.DirectionalLight(0xffffff, 2.35)
      rearLight.position.set(5, 1, sign*5)
      scene.add(rearLight)
    }
  }
  const shadowFloor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ color: '#1f2a30', opacity: 0.2 }))
  shadowFloor.rotation.x = -Math.PI / 2
  shadowFloor.position.y = -0.012
  shadowFloor.receiveShadow = true
  scene.add(shadowFloor)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.95, depthWrite: false }))
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -0.02
  ground.visible = false
  scene.add(ground)
  // The software renderer has no shadow map. Give the tyres a contact shadow.
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    transparent: true, map: groundTexture('#1c2631'), depthWrite: false
  }))
  contact.rotation.x = -Math.PI / 2
  contact.position.y = -0.006
  contact.renderOrder = 1
  scene.add(contact)
  // A folded rig stands on two patches of ground: `contact` goes under the trailer then.
  const contactFront = contact.clone()
  contactFront.visible = false
  scene.add(contactFront)
  const wraps = new THREE.Group()
  const decals = new THREE.Group()
  const guide = new THREE.Group()
  scene.add(wraps, decals, guide)
  const ray = new THREE.Raycaster()

  const applyBackdrop = () => {
    const look = backdropFor(state.backdrop)
    scene.background?.dispose?.()
    scene.background = gradientTexture(look.top, look.bottom)
    setting?.dispose()
    setting = look.setting ? createStageSetting(look.setting, { software: Boolean(renderer.isModelPreviewRenderer) }) : null
    if (setting) scene.add(setting.group)
    lightStage({ sun, fill, hemisphere }, look.lights)
    updateProjection()
    shadowFloor.material.opacity = look.shadow
    contact.visible = Boolean(renderer.isModelPreviewRenderer && look.shadow)
    contact.material.opacity = Math.min(0.42, look.shadow * 1.45)
    hemisphere.intensity = 0.55 * look.light
    scene.environmentIntensity = 0.4 * look.light
    ground.material.map?.dispose()
    ground.material.map = look.ground ? groundTexture(look.ground) : null
    ground.material.needsUpdate = true
    ground.visible = Boolean(look.ground)
    requestRender()
  }

  // --- Selection overlay -------------------------------------------------------------------
  const overlay = document.createElementNS(SVG_NS, 'svg')
  overlay.setAttribute('class', 'vehicle-stage__selection')
  overlay.style.display = 'none'
  const svgElement = (name, attributes) => {
    const element = document.createElementNS(SVG_NS, name)
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value)
    overlay.append(element)
    return element
  }
  const stem = svgElement('line', { class: 'vehicle-stage__stem' })
  const box = svgElement('polygon', { class: 'vehicle-stage__box', 'aria-label': 'Drag to move the artwork' })
  const corners = [0, 1, 2, 3].map((index) => svgElement('circle', { class: 'vehicle-stage__handle', r: 6, 'data-handle': 'scale', 'aria-label': `Resize the artwork from corner ${index + 1}` }))
  const spin = svgElement('circle', { class: 'vehicle-stage__handle vehicle-stage__handle--rotate', r: 7, 'data-handle': 'rotate', 'aria-label': 'Rotate the artwork' })
  container.append(overlay)

  // --- History and storage -------------------------------------------------------------------
  const snapshot = () => { syncSelection(); return copyProject(state) }
  const persist = () => {
    syncSelection()
    if (!storageKey) return
    try { localStorage.setItem(storageKey, JSON.stringify(state)) } catch { status('This mockup is too large to keep in the browser. Use Save mockup to keep a copy.') }
  }
  const remember = (before, { preserveLivery = false } = {}) => {
    if (sameProject(before, state)) return
    // Changed by hand, the mockup is no longer the brand's livery as defined.
    if (!preserveLivery && state.livery && before.livery === state.livery) state.livery = null
    history.undo.push(before)
    if (history.undo.length > HISTORY_LIMIT) history.undo.shift()
    history.redo = []
    persist()
    emit()
  }

  // --- Geometry ------------------------------------------------------------------------------
  const clearGroup = (group) => {
    for (const item of [...group.children]) {
      item.geometry?.dispose()
      if (group !== decals && item.material?.map && item.material.map !== wrapTexture) item.material.map.dispose()
      item.material?.dispose()
      group.remove(item)
    }
  }
  const disposeModel = (group) => {
    if (!group) return
    const geometries = new Set()
    const materials = new Set(group.userData.originalMaterials ?? [])
    const textures = new Set()
    group.traverse((object) => {
      if (object.geometry) geometries.add(object.geometry)
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) if (material) materials.add(material)
    })
    for (const material of materials) {
      for (const value of Object.values(material)) if (value?.isTexture) textures.add(value)
      material.dispose()
    }
    for (const item of textures) { item.source?.data?.close?.(); item.dispose() }
    for (const geometry of geometries) geometry.dispose()
    scene.remove(group)
  }
  const worldNormal = (hit) => hit.face.normal.clone().applyMatrix3(new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld)).normalize()
  const facesOut = (hit, normal) => hit.face && worldNormal(hit).dot(normal) > 0.04

  /** Where an area's surface is at (u, v): the body's depth there, keeping the exact u and v. */
  const surfaceHit = (areaId, u = 0, v = 0) => {
    const a = areas()[areaId]
    if (!a) return null
    const normal = vec(a.normal)
    const point = vec(a.origin).addScaledVector(vec(a.uAxis), u).addScaledVector(vec(a.vAxis), v)
    // A seam can leave the exact centre ray empty: nearby paint gives the depth instead.
    for (const [du, dv] of [[0, 0], [0, -0.02], [0, 0.02], [-0.02, 0], [0.02, 0], [0, -0.03], [0, 0.03], [-0.03, 0], [0.03, 0]]) {
      ray.set(point.clone().addScaledVector(vec(a.uAxis), du).addScaledVector(vec(a.vAxis), dv).addScaledVector(normal, lengthOf(state.model) + 2), normal.clone().negate())
      const hit = ray.intersectObjects(body, false).find((candidate) => facesOut(candidate, normal))
      if (hit) return { ...hit, point: point.clone().addScaledVector(normal, hit.point.clone().sub(point).dot(normal)) }
    }
    return null
  }
  const basisOf = (u, v, n) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(vec(u), vec(v), vec(n)))
  const basis = (areaId, rotation = 0) => {
    const a = areas()[areaId]
    return basisOf(a.uAxis, a.vAxis, a.normal).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), toRadians(rotation)))
  }

  /** The axis a triangle mostly faces: one of FACES' names, or 'bottom'. */
  const facing = (nx, ny, nz) => {
    const [ax, ay, az] = [Math.abs(nx), Math.abs(ny), Math.abs(nz)]
    if (az >= ax && az >= ay) return nz > 0 ? 'left' : 'right'
    if (ay >= ax) return ny > 0 ? 'top' : 'bottom'
    return nx > 0 ? 'rear' : 'front'
  }

  /**
   * Keeps the triangles of a projected decal that belong to it. A logo keeps those facing out of
   * its area; a wrap face keeps those that face mostly its way, so each triangle of the body is
   * wrapped once and the faces meet without overlapping.
   */
  const keepTriangles = (geometry, test) => {
    const position = geometry.attributes.position
    const normals = geometry.attributes.normal
    const uv = geometry.attributes.uv
    if (!position?.count) return geometry
    const out = { position: [], normal: [], uv: [] }
    for (let i = 0; i < position.count; i += 3) {
      let nx = 0
      let ny = 0
      let nz = 0
      for (let j = 0; j < 3; j++) { nx += normals.getX(i + j); ny += normals.getY(i + j); nz += normals.getZ(i + j) }
      if (!test({ nx, ny, nz })) continue
      for (let j = 0; j < 3; j++) {
        const k = i + j
        out.position.push(position.getX(k), position.getY(k), position.getZ(k))
        out.normal.push(normals.getX(k), normals.getY(k), normals.getZ(k))
        out.uv.push(uv.getX(k), uv.getY(k))
      }
    }
    geometry.dispose()
    const result = new THREE.BufferGeometry()
    result.setAttribute('position', new THREE.Float32BufferAttribute(out.position, 3))
    result.setAttribute('normal', new THREE.Float32BufferAttribute(out.normal, 3))
    result.setAttribute('uv', new THREE.Float32BufferAttribute(out.uv, 2))
    return result
  }

  const projectDecal = (group, areaId, point, width, height, rotation, highlight = false, artTexture = texture, order = 4) => {
    const normal = vec(areas()[areaId].normal)
    const orientation = new THREE.Euler().setFromQuaternion(basis(areaId, rotation))
    const reach = width + height + 0.4
    const bounds = new THREE.Box3().setFromCenterAndSize(point, new THREE.Vector3(reach, reach, reach))
    for (const mesh of body) {
      if (!bounds.intersectsBox(mesh.userData.worldBounds)) continue
      const geometry = keepTriangles(new DecalGeometry(mesh, point, orientation, new THREE.Vector3(width, height, 0.32)), ({ nx, ny, nz }) => nx * normal.x + ny * normal.y + nz * normal.z > 0.06)
      if (!geometry.attributes.position.count) { geometry.dispose(); continue }
      const material = highlight
        ? new THREE.MeshBasicMaterial({ color: '#3eaf96', transparent: true, opacity: 0.12, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.FrontSide, toneMapped: false })
        : new THREE.MeshStandardMaterial({ map: artTexture, transparent: true, depthWrite: false, roughness: 0.6, metalness: 0, envMapIntensity: 0.25, polygonOffset: true, polygonOffsetFactor: -order - 2, polygonOffsetUnits: -order - 2, side: THREE.FrontSide })
      const item = new THREE.Mesh(geometry, material)
      item.userData.cargo = mesh.userData.paintRole === 'cargo'
      item.renderOrder = highlight ? 1 : order
      group.add(item)
    }
  }
  const rebuildDecals = () => {
    clearGroup(decals)
    clearGroup(guide)
    frames.clear()
    syncSelection()
    if (!ready) return
    for (const [index, layer] of state.layers.entries()) {
      const loaded = layerTextures.get(layer.id)
      if (layer.unplaced || !layer.visible || !loaded?.texture || !areas()[layer.area]) continue
      const p = layer.placement
      const hit = surfaceHit(layer.area, p.u, p.v)
      if (!hit) continue
      projectDecal(decals, layer.area, hit.point, p.width, p.width / loaded.aspect, p.rotation, false, loaded.texture, 4 + index)
      frames.set(layer.id, { point: hit.point.clone(), q: basis(layer.area, p.rotation) })
    }
    const selected = selection()
    const a = areas()[state.area]
    const hit = a && canEditLayer(state) ? surfaceHit(state.area) : null
    if (hit) projectDecal(guide, state.area, hit.point, a.width, a.height, 0, true)
    guide.visible = mode === 'edit'
    container.dataset.decals = String(decals.children.length)
    container.dataset.layers = String(state.layers.length)
    container.dataset.unplaced = String(state.layers.filter((layer) => layer.unplaced).length)
    container.dataset.selectedLayer = selected?.id ?? ''
    container.dataset.activeArea = frames.has(selected?.id) ? selected.area : ''
  }

  // --- Wrap ----------------------------------------------------------------------------------
  /** The extent of the painted body facing each way, in that face's own axes. */
  const measureFaces = () => {
    const bounds = Object.fromEntries(Object.keys(FACES).map((name) => [name, { u: [Infinity, -Infinity], v: [Infinity, -Infinity], n: [Infinity, -Infinity] }]))
    const a = new THREE.Vector3()
    const b = new THREE.Vector3()
    const c = new THREE.Vector3()
    const vertexNormal = new THREE.Vector3()
    for (const mesh of body) {
      const geometry = mesh.geometry
      const position = geometry.attributes.position
      const normals = geometry.attributes.normal
      const normalMatrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld)
      const index = geometry.index
      const count = index ? index.count : position.count
      for (let i = 0; i < count; i += 3) {
        const [ia, ib, ic] = index ? [index.getX(i), index.getX(i + 1), index.getX(i + 2)] : [i, i + 1, i + 2]
        a.fromBufferAttribute(position, ia).applyMatrix4(mesh.matrixWorld)
        b.fromBufferAttribute(position, ib).applyMatrix4(mesh.matrixWorld)
        c.fromBufferAttribute(position, ic).applyMatrix4(mesh.matrixWorld)
        // The vertex normals' sum, as the projected wrap classifies its triangles (see keepTriangles).
        const normal = new THREE.Vector3()
        if (normals) for (const k of [ia, ib, ic]) normal.add(vertexNormal.fromBufferAttribute(normals, k).applyMatrix3(normalMatrix).normalize())
        else normal.copy(b).sub(a).cross(c.clone().sub(a))
        if (normal.lengthSq() < 1e-14) continue
        const name = facing(normal.x, normal.y, normal.z)
        if (name === 'bottom') continue
        const face = FACES[name]
        const extent = bounds[name]
        for (const point of [a, b, c]) {
          for (const axis of ['u', 'v', 'n']) {
            const value = point.x * face[axis][0] + point.y * face[axis][1] + point.z * face[axis][2]
            if (value < extent[axis][0]) extent[axis][0] = value
            if (value > extent[axis][1]) extent[axis][1] = value
          }
        }
      }
    }
    return bounds
  }

  /** Sets each wrap face's texture window from the wrap's scale, position and mirroring. */
  const updateWrapWindows = () => {
    for (const item of wraps.children) {
      const map = item.material.map
      if (!map) continue
      const { repeat, offset } = wrapWindow({
        faceAspect: item.userData.faceAspect, artAspect: wrapAspect,
        scale: state.wrap.scale, offsetU: state.wrap.offsetU, offsetV: state.wrap.offsetV,
        mirror: item.userData.face === 'right' && state.wrap.mirror
      })
      map.repeat.set(...repeat)
      map.offset.set(...offset)
    }
    requestRender()
  }

  /** Projects the wrap onto every face its coverage includes. */
  const rebuildWrap = () => {
    clearGroup(wraps)
    container.dataset.wraps = '0'
    wrapDirty = false
    if (!ready || !wrapTexture || state.wrap.coverage === 'none' || !faceBounds) return
    const split = vehicleLayout(state.model)?.rearHalf ?? 0
    for (const name of COVERAGE_FACES[state.wrap.coverage]) {
      const face = FACES[name]
      const extent = faceBounds[name]
      let [u0, u1] = extent.u
      const [v0, v1] = extent.v
      const [n0, n1] = extent.n
      if (!(u1 > u0) || !(v1 > v0)) continue
      // A rear-half wrap starts where the vehicle's rear half does (u runs backwards on the right).
      if (state.wrap.coverage === 'rear') {
        if (name === 'left') u0 = Math.max(u0, split)
        else u1 = Math.min(u1, -split)
      }
      const [u, v, n] = [vec(face.u), vec(face.v), vec(face.n)]
      const centre = u.clone().multiplyScalar((u0 + u1) / 2).addScaledVector(v, (v0 + v1) / 2).addScaledVector(n, (n0 + n1) / 2)
      const size = new THREE.Vector3(u1 - u0, v1 - v0, n1 - n0 + 0.3)
      const orientation = new THREE.Euler().setFromQuaternion(basisOf(face.u, face.v, face.n))
      const map = wrapTexture.clone()
      map.needsUpdate = true
      // Vinyl: a satin finish with no clear coat, so its colours are not washed out by reflections.
      const material = new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.6, metalness: 0, envMapIntensity: 0.25, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })
      for (const mesh of body) {
        const geometry = keepTriangles(new DecalGeometry(mesh, centre, orientation, size), ({ nx, ny, nz }) => facing(nx, ny, nz) === name)
        if (!geometry.attributes.position.count) { geometry.dispose(); continue }
        const item = new THREE.Mesh(geometry, material)
        item.renderOrder = 2
        item.userData = { cargo: mesh.userData.paintRole === 'cargo', face: name, faceAspect: (u1 - u0) / (v1 - v0) }
        wraps.add(item)
      }
    }
    updateWrapWindows()
    container.dataset.wraps = String(wraps.children.length)
  }

  // --- Rendering -----------------------------------------------------------------------------
  const toScreen = (point) => {
    const p = point.clone().project(camera)
    return { x: (p.x + 1) * container.clientWidth / 2, y: (1 - p.y) * container.clientHeight / 2 }
  }
  const updateOverlay = () => {
    const frame = frames.get(state.selectedLayerId)
    const placement = state.placements[state.area]
    const a = areas()[state.area]
    const facingCamera = frame && a && vec(a.normal).dot(camera.position.clone().sub(frame.point).normalize()) > 0.16
    const visible = ready && !busy && mode === 'edit' && canEditLayer(state) && placement && facingCamera
    overlay.style.display = visible ? 'block' : 'none'
    if (!visible) return
    overlay.setAttribute('viewBox', `0 0 ${container.clientWidth} ${container.clientHeight}`)
    const u = new THREE.Vector3(1, 0, 0).applyQuaternion(frame.q)
    const v = new THREE.Vector3(0, 1, 0).applyQuaternion(frame.q)
    const points = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => toScreen(frame.point.clone().addScaledVector(u, x * placement.width / 2).addScaledVector(v, y * placement.width / aspect / 2)))
    box.setAttribute('points', points.map((p) => `${p.x},${p.y}`).join(' '))
    corners.forEach((corner, index) => { corner.setAttribute('cx', points[index].x); corner.setAttribute('cy', points[index].y) })
    const top = { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 }
    const centre = toScreen(frame.point)
    const dx = top.x - centre.x
    const dy = top.y - centre.y
    const length = Math.max(1, Math.hypot(dx, dy))
    const handle = { x: top.x + dx / length * 34, y: top.y + dy / length * 34 }
    for (const [key, value] of Object.entries({ x1: top.x, y1: top.y, x2: handle.x, y2: handle.y })) stem.setAttribute(key, value)
    spin.setAttribute('cx', handle.x)
    spin.setAttribute('cy', handle.y)
  }
  // The illustration shows the coupled rig from two directions. Turn the
  // trailer around its fifth wheel for the camera, along with its axles,
  // wrap and lettering. Keep editing and elevations in the straight frame.
  const posed = (render, keepHardware = false) => {
    // The manual rear elevations omit the exterior mirrors. Keep the
    // full assembly in the model export and restore it after each draw.
    if (!keepHardware && state.manualView && projection === 'orthographic' && view === 'rear') {
      const mirrors = root?.getObjectByName('Door_mirrors')
      if (mirrors?.visible) {
        mirrors.visible = false
        try { return render() } finally { mirrors.visible = true }
      }
    }
    if (!hitch || !isArticulated(state.model) || !root || mode === 'edit') return render()
    const changed = []
    const rotate = (node,x) => {
      if (!node) return
      changed.push([node,node.position.clone(),node.quaternion.clone()])
      const pivot = new THREE.Vector3(x,0,0)
      const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),-toRadians(hitch))
      node.position.sub(pivot).applyQuaternion(turn).add(pivot)
      node.quaternion.premultiply(turn)
    }
    try {
      root.traverse(node => {
        if (/^(Cargo[ _]body|Axle[ _](12930|14080))$/.test(node.name)) rotate(node,KINGPIN)
      })
      for (const item of [...decals.children,...wraps.children]) if (item.userData.cargo) rotate(item,pivotX(lengthOf(state.model)))
      const feet = rigFootprints(lengthOf(state.model), hitch)
      changed.push([contact,contact.position.clone(),contact.quaternion.clone(),contact.scale.clone()])
      for (const [shadow, foot] of [[contact, feet.trailer], [contactFront, feet.tractor]]) {
        shadow.position.set(foot.x, contact.position.y, foot.z)
        shadow.rotation.set(-Math.PI / 2, 0, toRadians(foot.turn))
        shadow.scale.set(foot.length * 1.3, contact.scale.y, 1)
      }
      contactFront.visible = contact.visible
      return render()
    } finally {
      contactFront.visible = false
      for (const [node,pos,q,size] of changed) {
        node.position.copy(pos)
        node.quaternion.copy(q)
        if (size) node.scale.copy(size)
        node.updateWorldMatrix(true,true)
      }
    }
  }
  function requestRender () {
    if (pending || disposed) return
    pending = requestAnimationFrame(() => {
      pending = 0
      if (disposed) return
      if (wrapDirty) rebuildWrap()
      if (dirty) { dirty = false; rebuildDecals() }
      posed(() => renderer.render(scene, camera))
      updateOverlay()
      if (projection === 'perspective') onTurn?.(cameraSettings())
    })
  }
  const changed = () => { dirty = true; emit(); requestRender() }
  const setBusy = (value) => { busy = value; emit(); requestRender() }

  /** Moves the camera back or forward until the vehicle, folded as it is, fills the stage. */
  const fitCamera = () => fitModelPerspectiveCamera(camera, modelBounds, controls.target, undefined, posedCorners())
  const posedCorners = () => {
    if (!hitch || !modelBounds || !isArticulated(state.model)) return null
    const { x: length, y: height, z: width } = modelBounds.getSize(new THREE.Vector3())
    return rigCorners({ length, width, height }, hitch)
  }
  const cameraView = (next, frame=null, { keepTurn = false, fov = 33 } = {}) => {
    cancelGesture()
    detailFrame = frame
    view = CAMERA_VIEWS[next] ? next : 'angle'
    const k = scale()
    const views = projection === 'orthographic' ? ORTHOGRAPHIC_VIEWS : CAMERA_VIEWS
    camera.position.fromArray(views[view].map((value) => value * k))
    const overhead = projection === 'orthographic' && view === 'hood'
    camera.up.set(0, overhead ? 0 : 1, overhead ? -1 : 0)
    savedAspect = null
    if (!keepTurn) hitch = 0
    if (camera.isPerspectiveCamera) camera.fov = fov
    camera.zoom = 1
    updateProjection()
    controls.target.set(0, 0.8 * k, 0)
    if (modelBounds) {
      const centre = modelBounds.getCenter(new THREE.Vector3())
      if (detailFrame) centre.set(detailFrame.x,detailFrame.y,0)
      const corners = projection === 'perspective' && posedCorners()
      if (corners) new THREE.Box3().setFromPoints(corners.map(vec)).getCenter(centre)
      camera.position.add(centre.clone().sub(controls.target))
      controls.target.copy(centre)
    }
    controls.maxPolarAngle = projection === 'orthographic' ? Math.PI : Math.PI / 2
    const range = distanceRange(fov, k)
    controls.minDistance = range.min
    controls.maxDistance = range.max
    if (projection === 'orthographic') {
      // Fixed elevations do not pass through OrbitControls' polar-angle epsilon. In particular,
      // Above looks exactly down Y, with -Z as screen-up instead of a parallel up vector.
      camera.lookAt(controls.target)
      camera.updateMatrixWorld(true)
    } else {
      controls.update()
      fitCamera()
    }
    emit()
    requestRender()
  }

  const setProjection = (next) => {
    if (!['perspective', 'orthographic'].includes(next) || projection === next || disposed || busy) return
    endSwing?.()
    cancelGesture()
    projection = next
    controls.enabled = mode === 'view' && projection === 'perspective'
    guide.visible = mode === 'edit'
    camera = next === 'orthographic' ? new THREE.OrthographicCamera(-1, 1, 1, -1, 0.05, 200) : new THREE.PerspectiveCamera(33, viewportAspect, 0.05, 200)
    controls.object = camera
    container.dataset.projection = projection
    cameraView(next === 'orthographic' ? 'side' : 'angle')
  }

  // OrbitControls and the numeric inspector share a spherical position around
  // the target. Preserve its world coordinates, including any user panning.
  const cameraSettings = () => {
    if (projection === 'orthographic') return { projection, view, ...(detailFrame ? {frame:detailFrame} : {}) }
    const offset = camera.position.clone().sub(controls.target)
    const sphere = new THREE.Spherical().setFromVector3(offset)
    const { x, y, z } = controls.target
    return { projection, view, x, y, z, distance: sphere.radius, aspect: savedAspect ?? viewportAspect, fov: camera.fov, ...(hitch ? {hitch} : {}),
      azimuth: THREE.MathUtils.radToDeg(sphere.theta),
      elevation: 90 - THREE.MathUtils.radToDeg(sphere.phi) }
  }
  // `live` leaves the page's controls alone while a drag is under way; `reach` accepts a distance
  // worked out to frame the vehicle even when it is outside the usual range, as does a change
  // that leaves the distance alone.
  const adjustCamera = (patch, { live = false, reach = patch.distance == null } = {}) => {
    if (!ready || busy || projection !== 'perspective') return
    const { x, y, z, azimuth, elevation, distance, fov } = { ...cameraSettings(), ...patch }
    if (isArticulated(state.model) && patch.hitch != null) hitch = patch.hitch
    camera.fov = fov
    updateProjection()
    const range = distanceRange(fov, scale())
    controls.minDistance = reach ? Math.min(range.min, distance) : range.min
    controls.maxDistance = reach ? Math.max(range.max, distance) : range.max
    controls.target.set(x, y, z)
    camera.position.setFromSphericalCoords(distance, toRadians(90 - elevation), toRadians(azimuth)).add(controls.target)
    controls.update()
    camera.updateMatrixWorld(true)
    if (!live) emit()
    requestRender()
  }
  /** Turns the tractor or the trailer and leaves the other part where it is on screen. */
  const turnRig = (part, angle) => {
    if (!isArticulated(state.model) || projection !== 'perspective') return
    adjustCamera(turnPart(cameraSettings(), part, angle, lengthOf(state.model)))
  }
  /** Both parts at once, then framed: the arrangements in rig-pose.js. */
  const poseCamera = ({ front, trailer, elevation }) => {
    if (!ready || busy || !isArticulated(state.model)) return
    if (projection !== 'perspective') setProjection('perspective')
    const pose = poseRig({ front, trailer })
    hitch = pose.hitch
    // The lens is a choice of its own, made under Viewpoint.
    cameraView('angle', null, { keepTurn: true, fov: camera.fov })
    adjustCamera({ ...pose, elevation })
    fitCamera()
    const distance = camera.position.distanceTo(controls.target)
    controls.minDistance = Math.min(controls.minDistance, distance)
    controls.maxDistance = Math.max(controls.maxDistance, distance)
    emit()
    requestRender()
  }
  /** The corners of every part of the vehicle as it is posed, to measure it in the picture. */
  const outline = () => posed(() => {
    const points = []
    root.updateMatrixWorld(true)
    root.traverseVisible(({ isMesh, geometry, matrixWorld }) => {
      if (!isMesh) return
      if (!geometry.boundingBox) geometry.computeBoundingBox()
      const { min, max } = geometry.boundingBox
      for (const corner of boxPoints({ min: min.toArray(), max: max.toArray() })) points.push(vec(corner).applyMatrix4(matrixWorld).toArray())
    })
    return points
  })
  /** Changes the direction, height or lens and keeps the vehicle its size in the picture. */
  const aim = (patch) => {
    if (!ready || busy || projection !== 'perspective') return
    const next = aimCamera(cameraSettings(), patch, outline())
    view = viewFor(next)
    adjustCamera(next, { reach: true })
  }
  /**
   * How the flat drawing becomes the vehicle. `open` starts looking straight at one side through a
   * long lens, as the drawing shows it, and swings round to the camera as it was. Otherwise it goes
   * the other way, calls `cover` to put the drawing on top, and then puts the camera back behind
   * it. `size` is the share of the stage the drawing takes up. Not where moving is unwanted or the
   * model is drawn without WebGL, which is too slow for it.
   */
  let endSwing = null
  const swing = async (side, { open = false, size = 0.86, duration = 620, cover } = {}) => {
    endSwing?.()
    if (!ready || busy || disposed || projection !== 'perspective' || renderer.isModelPreviewRenderer || noMotion()) { await cover?.(); return }
    const home = { ...cameraSettings(), hitch }
    const centre = modelBounds.getCenter(new THREE.Vector3())
    const flat = { ...home, ...SIDE_CAMERA[side], x: centre.x, y: centre.y, z: centre.z, fov: 10, aspect: viewportAspect, hitch: 0 }
    hitch = 0
    flat.distance = distanceFor(flat, outline(), size)
    hitch = home.hitch
    const pose = open ? swingPose(flat, home) : swingPose(home, flat)
    controls.enabled = false
    const { over, end } = playSwing({ duration, cover,
      move: (t) => adjustCamera(pose(t), { live: true, reach: true }),
      done: () => {
        endSwing = null
        if (disposed) return
        adjustCamera(home, { reach: true })
        controls.enabled = mode === 'view' && projection === 'perspective'
      }
    })
    endSwing = end
    await over
  }
  const restoreCamera = (pose) => {
    if (!pose) return
    setProjection(pose.projection)
    cameraView(pose.view,pose.frame)
    if (pose.projection === 'perspective') {
      savedAspect = pose.aspect ?? viewportAspect
      updateProjection()
      adjustCamera(pose)
    }
  }
  const projectWithView = () => ({ ...snapshot(), camera: cameraSettings() })
  const previewImage = () => {
    if (!ready || busy) throw new Error('Wait for the vehicle to load.')
    if (wrapDirty) rebuildWrap()
    if (dirty) { dirty = false; rebuildDecals() }
    const image = document.createElement('canvas')
    image.width = 640
    image.height = Math.round(640 * canvas.height / canvas.width)
    posed(() => renderer.render(scene, camera))
    image.getContext('2d').drawImage(canvas, 0, 0, image.width, image.height)
    return image.toDataURL('image/webp', .88)
  }

  // --- Model and artwork ---------------------------------------------------------------------
  const paintFor = (mesh, value) => {
    const role = mesh.userData.paintRole
    if (role === 'cargo') return state.configuration?.cargoPaint ?? value
    if (role === 'canopy') return state.configuration?.canopyPaint ?? value
    return value
  }
  const paintBody = (value) => { for (const mesh of body) mesh.material.color.set(paintFor(mesh, value)) }

  /** The scene of a model: a drawn one built here, a file downloaded once and parsed. */
  const modelScene = async (info, token) => {
    if (info.build) return buildWorkTruck({ ...info.build, configuration: state.configuration })
    const modelId = state.model
    const configuration = state.configuration
    // A brand's own 3D file is read through the brand, and checked: it comes from its pack.
    let bytes = info.file ? null : modelBytes.get(info.url)
    if (info.file) {
      try { bytes = await readModel(info.file) } catch { throw new Error(`The brand does not have this vehicle’s 3D file (${info.file}).`) }
      readGlb(bytes)
    } else if (!bytes) {
      const response = await fetch(info.url, { signal: fetchController.signal })
      if (!response.ok) throw new Error('The vehicle could not be downloaded. Try again.')
      bytes = await response.arrayBuffer()
      modelBytes.set(info.url, bytes)
      while (modelBytes.size > MODEL_CACHE_LIMIT) modelBytes.delete(modelBytes.keys().next().value)
    }
    if (token !== modelToken) return null
    const loaded = (await new GLTFLoader().parseAsync(bytes, '')).scene
    try {
      if (shapeOf(modelId) === 'pickup') configureImportedPickup(loaded, configuration)
    } catch (error) {
      disposeModel(loaded)
      throw error
    }
    return loaded
  }

  /** Keeps each placement and the selected area valid for the vehicle's own areas. */
  const fitToVehicle = () => {
    reconcileLayers(state)
    for (const layer of state.layers) {
      if (!layer.unplaced) layer.placement = clampPlacement(layer.placement, layer.area, layer.aspect, areas())
    }
    syncSelection()
  }

  const loadModel = async () => {
    cancelGesture()
    const token = ++modelToken
    fetchController?.abort()
    fetchController = new AbortController()
    ready = false
    const info = vehicleModel(state.model)
    setBusy(true)
    status(`Loading the ${info.label.toLowerCase()}…`)
    let next = null
    try {
      const loaded = await modelScene(info, token)
      if (!loaded) return null
      if (token !== modelToken || disposed) { disposeModel(loaded); return null }
      next = new THREE.Group()
      next.userData.originalMaterials = []
      next.add(loaded)
      if (info.materials) nameMaterials(loaded, info.materials)
      if (isArticulated(state.model)) settleRoof(loaded)
      loaded.rotation.y += info.rotation
      loaded.updateMatrixWorld(true)
      // A downloaded model is shown at its length, standing on the floor, centred. One drawn
      // here is already in place, at the size its areas were measured on.
      if (!info.build) {
        const bounds = new THREE.Box3().setFromObject(loaded)
        loaded.scale.multiplyScalar(lengthOf(state.model) / bounds.getSize(new THREE.Vector3()).x)
        loaded.updateMatrixWorld(true)
        bounds.setFromObject(loaded)
        const centre = bounds.getCenter(new THREE.Vector3())
        loaded.position.x -= centre.x
        loaded.position.z -= centre.z
        loaded.position.y -= bounds.min.y
        // A brand's own size can change a shape's proportions; a frame around it carries that.
        const { x: along, y: up, z: across } = info.stretch ?? { x: 1, y: 1, z: 1 }
        if (Math.abs(up / along - 1) > 1e-6 || Math.abs(across / along - 1) > 1e-6) {
          const frame = new THREE.Group()
          frame.scale.set(1, up / along, across / along)
          frame.add(loaded)
          next.add(frame)
        }
      }
      next.updateMatrixWorld(true)
      const paintable = []
      next.traverseVisible((object) => {
        if (!object.isMesh) return
        object.castShadow = true
        object.receiveShadow = true
        const materials = Array.isArray(object.material) ? object.material : [object.material]
        if (materials.some((material) => material.name === info.paint)) {
          if (Array.isArray(object.material)) throw new Error('This model’s paint is not a separate surface.')
          next.userData.originalMaterials.push(object.material)
          const source = object.material
          object.material = new THREE.MeshPhysicalMaterial({
            name: info.paint,
            color: paintFor(object, state.paint),
            roughness: 0.38,
            metalness: 0.06,
            clearcoat: 1,
            clearcoatRoughness: 0.08,
            ...info.paintFinish,
            normalMap: source.normalMap,
            roughnessMap: source.roughnessMap,
            metalnessMap: source.metalnessMap,
            bumpMap: source.bumpMap
          })
          object.userData.worldBounds = new THREE.Box3().setFromObject(object)
          paintable.push(object)
        } else if (info.glass && materials.some((material) => material.name === info.glass) && !info.build) {
          next.userData.originalMaterials.push(object.material)
          object.material = object.material.clone()
          object.material.transparent = false
          object.material.opacity = 1
          object.material.color.set('#14232d')
          object.material.roughness = 0.22
        }
      })
      if (!paintable.length) throw new Error('This model has no paintable body.')
      disposeModel(root)
      root = next
      next = null
      body = paintable
      scene.add(root)
      root.updateMatrixWorld(true)
      modelBounds = new THREE.Box3().setFromObject(root)
      const dimensions = modelBounds.getSize(new THREE.Vector3())
      contact.scale.set(dimensions.x * 1.3, dimensions.z * 1.48, 1)
      faceBounds = measureFaces()
      const k = scale()
      Object.assign(sun.shadow.camera, { left: -5 * k, right: 5 * k, top: 5 * k, bottom: -5 * k, near: 0.5, far: 30 * k })
      sun.shadow.camera.updateProjectionMatrix()
      fitToVehicle()
      ready = true
      wrapDirty = true
      setBusy(false)
      cameraView(view)
      changed()
      status('Select a logo or number on the vehicle to edit its colour and placement.')
      return true
    } catch (error) {
      disposeModel(next)
      if (token !== modelToken || disposed || error.name === 'AbortError') return null
      ready = false
      setBusy(false)
      status(error.message, true)
      return false
    }
  }

  /** Independent, bounded texture records; stale async loads never overwrite newer edits. */
  const prepareArtwork = async ({ force = false } = {}) => {
    const token = ++artworkToken
    const pendingTextures = new Map()
    try {
      for (const layer of state.layers) {
        const key = JSON.stringify(layer.artwork)
        const existing = layerTextures.get(layer.id)
        if (!force && existing?.key === key) continue
        if (layer.artwork.kind === 'none') { pendingTextures.set(layer.id, { key, texture: null, aspect: layer.aspect, preview: null }); continue }
        const upload = layer.artwork.kind === 'upload'
        const url = upload ? layer.artwork.upload?.dataUrl : await artworkUrl(layer.artwork)
        if (!url) throw new Error('Upload artwork first.')
        const loaded = await loadImage(url, { trusted: !upload && layer.artwork.kind !== 'file', ink: layer.artwork.ink })
        if (token !== artworkToken || disposed) {
          for (const record of pendingTextures.values()) record.texture?.dispose()
          return null
        }
        pendingTextures.set(layer.id, { key, texture: textureOf(renderer, loaded, Math.min(2048, renderer.capabilities.maxTextureSize)), aspect: loaded.aspect, preview: loaded.url })
      }
      if (token !== artworkToken || disposed) {
        for (const record of pendingTextures.values()) record.texture?.dispose()
        return null
      }
      clearGroup(decals)
      const ids = new Set(state.layers.map((layer) => layer.id))
      for (const [id, record] of layerTextures) {
        if (!ids.has(id) || pendingTextures.has(id)) { record.texture?.dispose(); layerTextures.delete(id) }
      }
      for (const [id, record] of pendingTextures) layerTextures.set(id, record)
      reconcileLayers(state)
      for (const layer of state.layers) {
        const loaded = layerTextures.get(layer.id)
        if (loaded) {
          layer.aspect = loaded.aspect
          if (!layer.unplaced) layer.placement = clampPlacement(layer.placement, layer.area, layer.aspect, areas())
        }
      }
      syncSelection()
      changed()
      return true
    } catch (error) {
      for (const record of pendingTextures.values()) record.texture?.dispose()
      if (token !== artworkToken || disposed) return null
      status(error.message, true)
      return false
    }
  }

  const updateArtwork = (options) => {
    const task = prepareArtwork(options)
    pendingArtwork = task
    const settled = () => { if (pendingArtwork === task) pendingArtwork = null }
    task.then(settled, settled)
    return task
  }

  /** Draws the wrap artwork into its texture. Resolves true when it changed, false on failure. */
  const prepareWrap = async () => {
    const token = ++wrapToken
    try {
      if (state.wrap.coverage === 'none') {
        clearGroup(wraps)
        container.dataset.wraps = '0'
        wrapTexture?.dispose()
        wrapTexture = null
        wrapPreview = null
        emit()
        requestRender()
        return true
      }
      const upload = state.wrap.source === 'upload'
      const url = upload ? state.wrap.upload?.dataUrl : await wrapUrl(state.wrap)
      if (!url) throw new Error('Upload wrap artwork first.')
      const size = Math.min(4096, renderer.capabilities.maxTextureSize)
      const loaded = await loadImage(url, { trusted: !upload && state.wrap.source !== 'file', size })
      if (token !== wrapToken || disposed) return null
      const next = textureOf(renderer, loaded, size)
      clearGroup(wraps)
      wrapTexture?.dispose()
      wrapTexture = next
      wrapAspect = loaded.aspect
      wrapPreview = loaded.url
      wrapDirty = true
      emit()
      requestRender()
      return true
    } catch (error) {
      if (token !== wrapToken || disposed) return null
      status(error.message, true)
      return false
    }
  }

  const updateWrap = () => {
    const task = prepareWrap()
    pendingWrap = task
    const settled = () => { if (pendingWrap === task) pendingWrap = null }
    task.then(settled, settled)
    return task
  }

  // --- Gestures ------------------------------------------------------------------------------
  const pointerRay = (event) => {
    const rect = canvas.getBoundingClientRect()
    ray.setFromCamera(new THREE.Vector2((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1), camera)
  }
  /** The pointer in an area's own coordinates, on the plane through the artwork. */
  const pointerLocal = (event, areaId, point) => {
    pointerRay(event)
    const a = areas()[areaId]
    const normal = vec(a.normal)
    if (Math.abs(ray.ray.direction.dot(normal)) < 0.12) return null
    const hit = ray.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(normal, point), new THREE.Vector3())
    if (!hit) return null
    hit.sub(vec(a.origin))
    return { u: hit.dot(vec(a.uAxis)), v: hit.dot(vec(a.vAxis)) }
  }
  const startGesture = (event) => {
    if (mode !== 'edit' || busy || !ready || gesture || !canEditLayer(state) || event.button !== 0) return
    const frame = frames.get(state.selectedLayerId)
    if (!frame) return
    const local = pointerLocal(event, state.area, frame.point)
    if (!local) return
    event.preventDefault()
    event.stopPropagation()
    gesture = { pointerId: event.pointerId, target: event.currentTarget, kind: event.currentTarget.dataset?.handle ?? 'move', area: state.area, point: frame.point.clone(), start: { ...state.placements[state.area] }, before: snapshot(), local }
    event.currentTarget.setPointerCapture(event.pointerId)
    canvas.focus({ preventScroll: true })
  }
  const moveGesture = (event) => {
    if (!gesture || event.pointerId !== gesture.pointerId) return
    event.preventDefault()
    const g = gesture
    const local = pointerLocal(event, g.area, g.point)
    if (!local) return
    const next = { ...g.start }
    if (g.kind === 'move') {
      next.u += local.u - g.local.u
      next.v += local.v - g.local.v
    } else if (g.kind === 'scale') {
      const from = Math.hypot(g.local.u - next.u, g.local.v - next.v)
      if (from < 0.0001) return
      next.width *= Math.hypot(local.u - next.u, local.v - next.v) / from
    } else {
      const a = Math.atan2(g.local.v - next.v, g.local.u - next.u)
      const b = Math.atan2(local.v - next.v, local.u - next.u)
      next.rotation += (b - a) * 180 / Math.PI
      if (event.shiftKey) next.rotation = Math.round(next.rotation / 15) * 15
    }
    const clamped = clampPlacement(next, g.area, aspect, areas())
    if (!surfaceHit(g.area, clamped.u, clamped.v)) return
    putPlacement(clamped)
    changed()
  }
  const endGesture = (event, cancel = false) => {
    if (!gesture || (event && event.pointerId !== gesture.pointerId)) return
    const g = gesture
    gesture = null
    if (g.target.hasPointerCapture?.(g.pointerId)) g.target.releasePointerCapture(g.pointerId)
    if (cancel) state = g.before
    else remember(g.before)
    changed()
  }
  function cancelGesture () { if (gesture) endGesture(null, true) }
  for (const element of [box, ...corners, spin]) {
    element.addEventListener('pointerdown', startGesture)
    element.addEventListener('pointermove', moveGesture)
    element.addEventListener('pointerup', (event) => endGesture(event))
    element.addEventListener('pointercancel', (event) => endGesture(event, true))
    element.addEventListener('lostpointercapture', (event) => { if (gesture) endGesture(event, true) })
  }

  // Pick the projected meshes in their rendered pose. Several decals can
  // share an area (e.g. the crest and number on the same tailgate).
  const pickMark = (event) => posed(() => {
    root.updateMatrixWorld(true)
    decals.updateMatrixWorld(true)
    const at = (point) => {
      pointerRay(point)
      const marks = ray.intersectObjects(decals.children, false)
      if (!marks.length) return null
      const surface = ray.intersectObject(root, true).find(({ object }) => object.visible)
      // Coplanar triangles have tiny depth differences. Resolve ties by layer order.
      const front = Math.min(surface?.distance ?? Infinity, marks[0].distance)
      const visible = marks.filter(hit => hit.distance <= front + 0.004)
      if (visible.length) return state.layers[Math.max(...visible.map(hit => hit.object.renderOrder)) - 4]
    }
    const exact = at(event)
    if (exact) return exact
    // Small numbers can be only a few pixels tall on a phone. Try the
    // nearest projected centre, still testing occlusion at that point.
    const rect = canvas.getBoundingClientRect()
    let distance = event.pointerType === 'touch' ? 16 : 6
    let near
    for (const [id, frame] of frames) {
      const index = state.layers.findIndex(layer => layer.id === id)
      const mesh = decals.children.find(item => item.renderOrder === index + 4)
      if (!mesh) continue
      const p = toScreen(frame.point.clone().applyMatrix4(mesh.matrixWorld))
      const clientX = p.x + rect.left, clientY = p.y + rect.top
      const d = Math.hypot(clientX - event.clientX, clientY - event.clientY)
      if (d < distance) { near = { clientX, clientY }; distance = d }
    }
    return near && at(near)
  })
  let down = null
  const onCanvasDown = (event) => {
    down = event.button === 0 && event.isPrimary && !down ? { x: event.clientX, y: event.clientY, id: event.pointerId } : null
  }
  const cancelTap = () => { down = null }
  const onCanvasMove = (event) => {
    if (down && Math.hypot(event.clientX - down.x, event.clientY - down.y) > 5) cancelTap()
  }
  const onCanvasUp = (event) => {
    onCanvasMove(event)
    const tap = down?.id === event.pointerId
    cancelTap()
    if (!tap || !ready || busy) return
    const mark = pickMark(event)
    if (mark) {
      api.selectLayer(mark.id, { keepCamera: true })
      setMode('edit')
      onPickArtwork?.(mark.id)
      status(mark.locked ? 'Unlock this layer in Artwork to make changes.' : 'Change the colour in Artwork or drag the selected mark.')
      return
    }
    if (mode !== 'edit') return
    pointerRay(event)
    const hit = ray.intersectObject(root, true)[0]
    if (!hit || !body.includes(hit.object)) { status('Choose painted bodywork. Glass, lights and trim stay clear.'); return }
    const n = worldNormal(hit)
    const inside = Object.entries(areas()).find(([, a]) => {
      if (vec(a.normal).dot(n) < 0.55) return false
      const offset = hit.point.clone().sub(vec(a.origin))
      return Math.abs(offset.dot(vec(a.uAxis))) <= a.width / 2 && Math.abs(offset.dot(vec(a.vAxis))) <= a.height / 2
    })
    if (!inside) { status('That point is outside the areas prepared for lettering. Choose an area from the list.'); return }
    selectArea(inside[0], false)
  }
  const onCanvasKey = (event) => {
    if (event.key === 'Escape') { cancelGesture(); return }
    if (!ready || busy || mode !== 'edit' || !canEditLayer(state) || !texture || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
    event.preventDefault()
    const before = snapshot()
    const step = event.shiftKey ? 0.05 : 0.01
    const next = { ...state.placements[state.area] }
    if (event.key === 'ArrowLeft') next.u -= step
    if (event.key === 'ArrowRight') next.u += step
    if (event.key === 'ArrowUp') next.v += step
    if (event.key === 'ArrowDown') next.v -= step
    putPlacement(clampPlacement(next, state.area, aspect, areas()))
    remember(before)
    changed()
  }
  const onWindowKey = (event) => {
    if (event.key === 'Escape') cancelGesture()
    // Undo belongs to the editor only while focus is not in a text field.
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && !/INPUT|TEXTAREA|SELECT/.test(event.target?.tagName ?? '') && !event.target?.isContentEditable) {
      event.preventDefault()
      restore(event.shiftKey ? 'redo' : 'undo')
    }
  }
  canvas.addEventListener('pointerdown', onCanvasDown)
  canvas.addEventListener('pointermove', onCanvasMove)
  canvas.addEventListener('pointercancel', cancelTap)
  canvas.addEventListener('pointerup', onCanvasUp)
  canvas.addEventListener('keydown', onCanvasKey)
  globalThis.addEventListener('keydown', onWindowKey)

  const resize = new ResizeObserver(() => {
    const width = container.clientWidth
    const height = container.clientHeight
    if (!width || !height) return
    renderer.setSize(width, height, false)
    updateProjection(width / height)
    if (!savedAspect) fitCamera()
    if (ready) emit()
    requestRender()
  })
  resize.observe(container)

  // --- Actions -------------------------------------------------------------------------------
  const apply = async (next) => {
    cancelGesture()
    const old = state
    const wasReady = ready
    state = copyProject(next)
    // The camera is a view, not an artwork edit. Only explicit project saves
    // attach the live pose. Do not carry an imported pose into later drafts.
    delete state.camera
    setBusy(true)
    applyBackdrop()
    try {
      if (await updateArtwork() === false) throw new Error('The artwork could not be loaded.')
      if (!sameProject(old.wrap, state.wrap) && await updateWrap() === false) throw new Error('The wrap could not be loaded.')
      if (old.model !== state.model || !sameProject(old.configuration, state.configuration) || !ready) {
        if (await loadModel() === false) throw new Error('The selected vehicle could not be loaded.')
      } else {
        paintBody(state.paint)
        wrapDirty = true
        setBusy(false)
        changed()
      }
      persist()
    } catch (error) {
      state = old
      ready = wasReady
      applyBackdrop()
      await updateArtwork()
      await updateWrap()
      paintBody(state.paint)
      setBusy(false)
      changed()
      throw new Error(`${error.message} The previous design has been retained.`)
    }
  }
  async function restore (direction) {
    if (busy) return false
    const list = history[direction]
    if (!list.length) return false
    const next = list[list.length - 1]
    const before = snapshot()
    try {
      await apply(next)
      list.pop()
      history[direction === 'undo' ? 'redo' : 'undo'].push(before)
      emit()
      return true
    } catch (error) { status(error.message, true); return false }
  }
  function selectArea (id, moveCamera = true) {
    if (!ready || busy || !areas()[id]) return
    cancelGesture()
    const before = snapshot()
    const existing = state.layers.find((layer) => !layer.unplaced && layer.area === id)
    if (existing) state.selectedLayerId = existing.id
    else {
      try {
        const layer = createVehicleLayer(state, id, state.artwork, { aspect })
        state.layers.push(layer)
        state.selectedLayerId = layer.id
      } catch (error) { status(error.message, true); return }
    }
    syncSelection()
    setMode('edit')
    if (moveCamera) cameraView(VIEW_FOR_AREA[id])
    remember(before)
    updateArtwork()
    changed()
    status(`${areas()[id].label} selected. Drag the artwork or use its handles.`)
  }
  function setMode (next) {
    cancelGesture()
    mode = next
    controls.enabled = mode === 'view' && projection === 'perspective'
    guide.visible = mode === 'edit'
    emit()
    requestRender()
  }
  const placementEdit = (modify, { live = false } = {}) => {
    if (!ready || busy || !canEditLayer(state)) return
    if (!live) cancelGesture()
    const before = live ? (fieldStart ??= snapshot()) : snapshot()
    putPlacement(clampPlacement(modify(state.placements[state.area]), state.area, aspect, areas()))
    if (!live) remember(before)
    changed()
  }

  const exportPng = async () => {
    if (!ready || busy || disposed) return null
    try { while (pendingArtwork || pendingWrap) await Promise.all([pendingArtwork, pendingWrap].filter(Boolean)) }
    catch (error) { status(error.message, true); return null }
    if (!ready || busy || disposed) return null
    cancelGesture()
    const oldSize = renderer.getSize(new THREE.Vector2())
    const oldRatio = renderer.getPixelRatio()
    const oldAspect = viewportAspect
    const oldPosition = camera.position.clone()
    const oldQuaternion = camera.quaternion.clone()
    const oldGuide = guide.visible
    try {
      setBusy(true)
      if (wrapDirty) rebuildWrap()
      if (dirty) { dirty = false; rebuildDecals() }
      guide.visible = false
      renderer.setPixelRatio(1)
      renderer.setSize(EXPORT_SIZE.width, EXPORT_SIZE.height, false)
      updateProjection(EXPORT_SIZE.width / EXPORT_SIZE.height)
      if (!savedAspect) fitCamera()
      posed(() => renderer.render(scene, camera, { quality: 'export' }))
      const out = document.createElement('canvas')
      out.width = EXPORT_SIZE.width
      out.height = EXPORT_SIZE.height
      const context = out.getContext('2d')
      context.drawImage(canvas, 0, 0)
      const info = vehicleModel(state.model)
      if (info.creditRequired) {
        if (state.backdrop === 'transparent' || state.backdrop.startsWith('#') || isSetting(state.backdrop)) {
          context.fillStyle = '#ffffffed'
          context.fillRect(18, 1392, 1420, 103)
        }
        context.fillStyle = state.backdrop === 'dark' ? '#d5dbe1' : '#263e4c'
        context.font = '17px Arial, sans-serif'
        const lines = [`${info.title} — ${info.creator} · ${info.licence}. Paint, scale and branding adapted for this mockup.`, info.source, info.licenceUrl]
        lines.forEach((text, index) => context.fillText(text, 30, 1417 + index * 25, 2340))
      }
      const blob = await new Promise((resolve) => out.toBlob(resolve, 'image/png'))
      if (!blob) throw new Error('The image could not be made.')
      status('Image exported without the editing guides.')
      return blob
    } catch (error) {
      status(error.message, true)
      return null
    } finally {
      guide.visible = oldGuide
      renderer.setPixelRatio(oldRatio)
      renderer.setSize(oldSize.x, oldSize.y, false)
      updateProjection(oldAspect)
      camera.position.copy(oldPosition)
      camera.quaternion.copy(oldQuaternion)
      camera.updateMatrixWorld(true)
      setBusy(false)
    }
  }

  const WRAP_ART_KEYS = ['coverage', 'source', 'graphic', 'pattern', 'colours', 'upload']
  const api = {
    get project () { return copyProject(state) },
    setMode,
    cameraView,
    adjustCamera,
    turnRig,
    poseCamera,
    /** Shows the vehicle again after its definition changed. */
    async reloadModel () {
      if (busy) return false
      state = keepPanels(state)
      for (const list of [history.undo, history.redo]) list.forEach(keepPanels)
      const shown = await loadModel()
      persist()
      return shown
    },
    /** Lets go of a vehicle the brand no longer has, and of the layers made on it. */
    forgetModel (id) {
      const without = (project) => {
        project.layers = project.layers.filter((layer) => layer.model !== id)
        delete project.assetReferences?.[id]
        return reconcileLayers(project)
      }
      for (const key of ['undo', 'redo']) history[key] = history[key].filter((project) => project.model !== id).map(without)
      state = without(state)
      persist()
      changed()
    },
    aim,
    swing,
    restoreCamera,
    useManualView(id) {
      const plate = MANUAL_VIEWS[state.model]?.find(view=>view.id===id)
      if (!plate || busy || !ready) return
      state.manualView = id
      restoreCamera(plate.camera)
      persist()
    },
    previewImage,
    projectWithView,
    setProjection,
    selectArea,
    undo: () => restore('undo'),
    redo: () => restore('redo'),
    selectLayer (id, { keepCamera = false } = {}) {
      if (busy || !state.layers.some((layer) => layer.id === id)) return false
      cancelGesture()
      state.selectedLayerId = id
      syncSelection()
      if (!keepCamera && !selection().unplaced) cameraView(VIEW_FOR_AREA[selection().area])
      changed()
      persist()
      return true
    },
    async addLayer (area = state.area) {
      if (!ready || busy || !areas()[area]) return false
      cancelGesture()
      const before = snapshot()
      try {
        const layer = createVehicleLayer(state, area, selection()?.artwork ?? fallback.artwork, { aspect })
        state.layers.push(layer)
        state.selectedLayerId = layer.id
        syncSelection()
        const result = await updateArtwork()
        if (result === false) { state = before; changed(); return false }
        remember(before)
        cameraView(VIEW_FOR_AREA[area])
        status('Artwork layer added. Its design and dimensions can be edited independently.')
        return layer.id
      } catch (error) { state = before; changed(); status(error.message, true); return false }
    },
    /** Artwork drawn on the page (drawn-artwork.js), as a layer of its own. The camera stays. */
    async draw (drawing, { area = state.area, placement, aspect: ratio = 1 } = {}) {
      if (!ready || busy || !areas()[area]) return false
      cancelGesture()
      const before = snapshot()
      try {
        const artwork = { kind: 'drawn', logo: state.artwork.logo, tagline: '', website: '', upload: null, file: '', drawing: { ...drawing } }
        const layer = createVehicleLayer(state, area, artwork, { aspect: ratio, name: drawnName(drawing), ...(placement && { placement: clampPlacement(placement, area, ratio, areas()) }) })
        state.layers.push(layer)
        state.selectedLayerId = layer.id
        syncSelection()
        const result = await updateArtwork()
        if (result === false) { state = before; changed(); return false }
        remember(before)
        changed()
        status(`${layer.name} added to ${areas()[area].label.toLowerCase()}.`)
        return layer.id
      } catch (error) { state = before; changed(); status(error.message, true); return false }
    },
    /** The selected drawing's settings and, in the same step, where it sits. */
    async setDrawing (drawing, { live = false, placement, aspect: ratio } = {}) {
      if (busy || !canEditLayer(state) || selection().artwork.kind !== 'drawn') return false
      cancelGesture()
      const before = live ? (fieldStart ??= snapshot()) : fieldStart ?? snapshot()
      const layer = selection()
      if (layer.name === drawnName(layer.artwork.drawing)) layer.name = drawnName(drawing)
      layer.artwork = { ...layer.artwork, drawing: { ...drawing } }
      if (placement) layer.placement = { ...layer.placement, ...placement }
      if (validAspect(ratio)) layer.aspect = ratio
      syncSelection()
      emit()
      const result = await updateArtwork()
      if (result === false && !live) { fieldStart = null; state = before; emit(); return false }
      if (!live) { fieldStart = null; remember(before) }
      return result
    },
    /** Layers of drawings taken out and others put in their place, `[{ drawing, placement, aspect }]`: one step. */
    async exchangeDrawings (ids, items, message) {
      const out = state.layers.filter((layer) => ids.includes(layer.id))
      if (!ready || busy || !out.length || out.some((layer) => layer.locked || layer.artwork.kind !== 'drawn')) return false
      if (state.layers.length - out.length + items.length > MAX_LAYERS) { status(`A mockup can contain up to ${MAX_LAYERS} artwork layers.`, true); return false }
      cancelGesture()
      const before = snapshot()
      try {
        const { area, artwork } = out[0]
        const at = state.layers.indexOf(out[0])
        state.layers = state.layers.filter((layer) => !out.includes(layer))
        const added = []
        for (const { drawing, placement, aspect: ratio } of items) {
          const layer = createVehicleLayer(state, area, { ...artwork, drawing: { ...drawing } }, { aspect: ratio, name: drawnName(drawing), placement: clampPlacement(placement, area, ratio, areas()) })
          state.layers.splice(at + added.length, 0, layer)
          added.push(layer)
        }
        state.selectedLayerId = added[0].id
        syncSelection()
        const result = await updateArtwork()
        if (result === false) { state = before; changed(); return false }
        remember(before)
        changed()
        status(message)
        return added[0].id
      } catch (error) { state = before; changed(); status(error.message, true); return false }
    },
    async duplicateLayer (id = state.selectedLayerId) {
      if (busy || state.layers.length >= MAX_LAYERS) return false
      const original = state.layers.find((layer) => layer.id === id)
      if (!original) return false
      cancelGesture()
      const before = snapshot()
      let n = 1
      while (state.layers.some((layer) => layer.id === `layer-${n}`)) n++
      const copy = copyProject(state).layers.find((layer) => layer.id === id)
      copy.id = `layer-${n}`
      copy.name = `${copy.name.slice(0, 93)} · copy`
      copy.locked = false
      state.layers.push(copy)
      state.selectedLayerId = copy.id
      syncSelection()
      const result = await updateArtwork()
      if (result === false) { state = before; changed(); return false }
      remember(before)
      changed()
      return copy.id
    },
    removeLayer (id = state.selectedLayerId) {
      if (busy || !state.layers.some((layer) => layer.id === id)) return false
      cancelGesture()
      const before = snapshot()
      state.layers = state.layers.filter((layer) => layer.id !== id)
      syncSelection()
      remember(before)
      updateArtwork()
      changed()
      return true
    },
    updateLayer (changes, id = state.selectedLayerId) {
      const layer = state.layers.find((item) => item.id === id)
      if (busy || !layer) return false
      cancelGesture()
      const before = snapshot()
      if (typeof changes.name === 'string') layer.name = changes.name.slice(0, 100)
      if (typeof changes.visible === 'boolean') layer.visible = changes.visible
      if (typeof changes.locked === 'boolean') layer.locked = changes.locked
      remember(before)
      changed()
      return true
    },
    moveLayer (direction) {
      if (busy || ![-1, 1].includes(direction)) return false
      const index = state.layers.findIndex((layer) => layer.id === state.selectedLayerId)
      const next = index + direction
      if (index < 0 || next < 0 || next >= state.layers.length) return false
      const before = snapshot()
      ;[state.layers[index], state.layers[next]] = [state.layers[next], state.layers[index]]
      remember(before)
      changed()
      return true
    },
    remapLayer (id, area) {
      const layer = state.layers.find((item) => item.id === id)
      if (!ready || busy || !layer || layer.locked || !areas()[area]) return false
      cancelGesture()
      const before = snapshot()
      layer.model = state.model
      layer.area = area
      layer.targetConfiguration = state.configuration ? { ...state.configuration } : null
      layer.placement = clampPlacement(layer.placement, area, layer.aspect, areas())
      state.selectedLayerId = layer.id
      syncSelection()
      remember(before)
      changed()
      cameraView(VIEW_FOR_AREA[area])
      status('Layer placed on the selected surface. Check its size and position for this configuration.')
      return true
    },
    async setConfiguration (changes) {
      if (!ready || busy || !state.configuration) return false
      cancelGesture()
      const before = snapshot()
      try {
        state.configuration = normalizeConfiguration(state.model, { ...state.configuration, ...changes })
        if (sameProject(state.configuration, before.configuration)) return true
        syncSelection()
        const geometryChanged = ['cover', 'sides', 'rack'].some((key) => state.configuration[key] !== before.configuration[key])
        if (geometryChanged) {
          if (await loadModel() === false) { state = before; ready = Boolean(root); paintBody(state.paint); changed(); status('The configuration could not be loaded. The previous design has been retained.', true); return false }
        } else { paintBody(state.paint); changed() }
        remember(before)
        persist()
        const count = state.layers.filter((layer) => layer.unplaced).length
        status(count ? `${count} artwork ${count === 1 ? 'layer retained' : 'layers retained'} under Unplaced artwork.` : 'Vehicle configuration updated.')
        return true
      } catch (error) { state = before; changed(); status(error.message, true); return false }
    },
    /** `paint` is the colour the vehicle starts in: a brand's own vehicle can give one. */
    async setModel (id, { paint } = {}) {
      if (!vehicleModel(id) || id === state.model || busy) return false
      cancelGesture()
      const before = snapshot()
      state.model = id
      delete state.manualView
      state.configuration = defaultConfiguration(id)
      if (/^#[0-9a-f]{6}$/i.test(paint ?? '')) state.paint = paint.toLowerCase()
      syncSelection()
      if (await loadModel() === false) {
        state = before
        ready = Boolean(root)
        changed()
        status('The vehicle could not be loaded. The previous design has been retained.', true)
        return false
      }
      remember(before)
      persist()
      return true
    },
    useGuidePaint (page) {
      if (busy || !MANUAL_VIEWS[state.model]?.some(plate => plate.page === page)) return
      const before = snapshot()
      Object.assign(state, manualPaint(state.model, page))
      paintBody(state.paint)
      remember(before)
      emit()
      requestRender()
      status(page + ' paint applied. Artwork and camera kept.')
    },
    /** Paint: `live` while a colour picker moves, then `commit()` once it settles. */
    setPaint (value, { live = false } = {}) {
      if (busy || !/^#[0-9a-f]{6}$/i.test(value)) return
      const before = live ? (fieldStart ??= snapshot()) : snapshot()
      state.paint = value.toLowerCase()
      paintBody(state.paint)
      if (!live) remember(before)
      emit()
      requestRender()
    },
    setBackdrop (id) {
      if (busy || !validBackdrop(id) || id === state.backdrop) return false
      const before = snapshot()
      state.backdrop = id
      applyBackdrop()
      remember(before)
      emit()
    },
    /** Logo settings (kind, logo, tagline, website). Text fields pass `live` while typing. */
    async setArtwork (changes, { live = false } = {}) {
      if (busy || !canEditLayer(state)) return false
      cancelGesture()
      const before = live ? (fieldStart ??= snapshot()) : snapshot()
      if (changes.ink != null && !/^#[0-9a-f]{6}$/i.test(changes.ink)) return false
      const artwork = { ...selection().artwork, ...changes }
      if (changes.ink === null || changes.logo || changes.kind || changes.file) delete artwork.ink
      selection().artwork = artwork
      syncSelection()
      emit()
      const result = await updateArtwork()
      if (result === false && !live) { state = before; emit(); return false }
      if (!live && result) remember(before)
      return result
    },
    /** Wrap settings. Scale, position and mirroring move the artwork; the rest redraw it. */
    async setWrap (changes, { live = false } = {}) {
      if (busy) return false
      const before = live ? (fieldStart ??= snapshot()) : snapshot()
      const old = state.wrap
      state.wrap = { ...state.wrap, ...changes, colours: [...(changes.colours ?? state.wrap.colours)] }
      emit()
      if (WRAP_ART_KEYS.some((key) => JSON.stringify(old[key]) !== JSON.stringify(state.wrap[key]))) {
        if (old.coverage !== state.wrap.coverage) wrapDirty = true
        status(state.wrap.coverage === 'none' ? 'Wrap removed.' : 'Applying the wrap…')
        const result = await updateWrap()
        if (result === false && !live) { state = before; emit(); return false }
        if (result && state.wrap.coverage !== 'none') status('Wrap applied. Logos and lettering sit on top of it.')
      } else updateWrapWindows()
      if (!live) remember(before)
      return true
    },
    async upload (file, { target = 'artwork' } = {}) {
      try {
        if (!file || busy || (target !== 'wrap' && !canEditLayer(state))) return false
        const selectedId = state.selectedLayerId
        const upload = await checkUpload(file)
        if (disposed || busy || (target !== 'wrap' && (state.selectedLayerId !== selectedId || !canEditLayer(state)))) return false
        const before = snapshot()
        if (target === 'wrap') {
          state.wrap = { ...state.wrap, source: 'upload', upload, coverage: state.wrap.coverage === 'none' ? 'sides' : state.wrap.coverage }
          const result = await updateWrap()
          if (result === true) { remember(before); status('Wrap artwork added.') } else if (result === false) { state = before; emit() }
          return result
        }
        selection().artwork = { ...selection().artwork, kind: 'upload', upload }
        delete selection().artwork.ink
        syncSelection()
        const result = await updateArtwork()
        if (result === true) { remember(before); status('Artwork added. Drag it into place.') } else if (result === false) { state = before; emit() }
        return result
      } catch (error) {
        status(error.message, true)
        return false
      }
    },
    setPlacement: (changes, options) => placementEdit((placement) => ({ ...placement, ...changes }), options),
    centre: () => placementEdit((placement) => ({ ...placement, u: 0, v: 0 })),
    fit: () => placementEdit((placement) => ({ ...placement, u: 0, v: 0, width: 100 })),
    resetArea: () => placementEdit(() => createPlacement(state.area, aspect, areas())),
    /** Ends a live edit (a slider or text field) as one step of undo. */
    commit () {
      if (!fieldStart) return
      const before = fieldStart
      fieldStart = null
      remember(before)
    },
    copyToOtherSide: () => api.copyOpposite(),
    copyOpposite () {
      if (!OPPOSITE[state.area] || !areas()[OPPOSITE[state.area]] || busy || !ready || !canEditLayer(state)) return false
      cancelGesture()
      const before = snapshot()
      try {
        const current = selection()
        const { area, placement } = mirrorPlacement(current.placement, current.area, aspect, areas())
        const layer = createVehicleLayer(state, area, current.artwork, { placement, aspect, name: `${current.name} · opposite` })
        state.layers.push(layer)
        remember(before)
        updateArtwork()
        changed()
        status('Copied to the other side as an independent layer. Lettering remains readable.')
        return true
      } catch (error) { status(error.message, true); return false }
    },
    exportPng,
    async exportGlb () {
      const { vehicleGlb } = await import('./vehicle-glb.js')
      if (!root || !ready || busy || disposed) throw new Error('Wait for the vehicle to load and try again.')
      if (dirty) { dirty = false; rebuildDecals() }
      return posed(() => vehicleGlb({ root, decals, wraps, state, info: vehicleModel(state.model) }), true)
    },
    async cameraDrawing (brand) {
      // Clone immediately, before waiting for the exporter or pending textures.
      const current = camera.clone()
      // Give the dialog one paint before computing the high-resolution contours.
      const [{ cameraDrawing }] = await Promise.all([
        import('./camera-drawing.js'),
        new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      ])
      while (pendingArtwork || pendingWrap) await Promise.all([pendingArtwork, pendingWrap].filter(Boolean))
      if (!root || !ready || busy || disposed) throw new Error('Wait for the vehicle to load and try again.')
      if (wrapDirty) rebuildWrap()
      if (dirty) { dirty = false; rebuildDecals() }
      const artwork = []
      for (const face of Object.keys(FACES)) {
        const meshes = wraps.children.filter(mesh => mesh.userData.face === face)
        if (meshes.length) artwork.push({ id: 'wrap-' + face, label: 'Wrap · ' + face, url: wrapPreview, meshes })
      }
      state.layers.forEach((layer, index) => {
        if (!layer.visible || layer.unplaced || layer.artwork.kind === 'none') return
        const record = layerTextures.get(layer.id)
        const meshes = decals.children.filter(mesh => mesh.renderOrder === index + 4)
        if (!meshes.length || !record?.preview || record.key !== JSON.stringify(layer.artwork)) throw new Error('Check the placement of ' + layer.name + ' before exporting.')
        artwork.push({ id: 'layer-' + layer.id, label: layer.name, url: record.preview, meshes })
      })
      return posed(() => cameraDrawing({ root, camera: current, brand, info: vehicleModel(state.model), artwork }))
    },
    /** The flat vector drawing. `live` is for editing it: a mark that is not ready yet is left out. */
    async drawing (brand, { live = false } = {}) {
      const { vehicleDrawing } = await import('./vehicle-drawing.js')
      if (!root || !ready || busy || disposed) throw new Error('Wait for the vehicle to load and try again.')
      if (dirty) { dirty = false; rebuildDecals() }
      const layers = state.layers.filter((layer) => layer.visible && !layer.unplaced && layer.artwork.kind !== 'none').map((layer) => {
        const record = layerTextures.get(layer.id)
        if (!frames.has(layer.id) || !record?.preview || record.key !== JSON.stringify(layer.artwork)) {
          if (live) return null
          throw new Error('Check the placement and artwork for ' + layer.name + ' before exporting.')
        }
        return { ...layer, url: record.preview }
      }).filter(Boolean)
      const wrap = state.wrap.coverage === 'none' || (live && !wrapPreview) ? null : { url: wrapPreview, aspect: wrapAspect }
      return vehicleDrawing({ root, brand, project: state, info: vehicleModel(state.model), faces: FACES, faceBounds,
        areas: areas(), layers, wrap, split: vehicleLayout(state.model).rearHalf })
    },
    /** The artwork of each layer as it is printed, `{ [id]: data URL }`, for those that are ready. */
    printArtwork: () => Object.fromEntries(state.layers.flatMap((layer) => { const url = layerTextures.get(layer.id)?.preview; return url ? [[layer.id, url]] : [] })),
    saveProject: () => JSON.stringify({ ...projectWithView(), ...(vehicleModel(state.model).sha256 ? { modelSha256: vehicleModel(state.model).sha256 } : {}) }, null, 2),
    async openProject (textContent) {
      if (busy || disposed) { status('Wait for the current vehicle operation to finish before opening a project.', true); return false }
      try {
        const raw = JSON.parse(textContent)
        const next = validateProject(raw, { logos, patterns, files, assets: ASSET_REFERENCES })
        for (const layer of next.layers) if (layer.artwork.upload) await loadImage(layer.artwork.upload.dataUrl)
        if (next.wrap.upload) await loadImage(next.wrap.upload.dataUrl)
        const before = snapshot()
        await apply(next)
        restoreCamera(next.camera)
        remember(before)
        status('Mockup opened.')
        return true
      } catch (error) {
        status(error instanceof SyntaxError ? 'That file is not a saved mockup.' : error.message, true)
        return false
      }
    },
    /** Opens a mockup made here (a brand's livery) as one step of undo. */
    async applyProject (next, message) {
      if (busy || disposed) { status('Wait for the current vehicle operation to finish before opening a project.', true); return false }
      try {
        const checked = validateProject(next, { logos, patterns, files, assets: ASSET_REFERENCES })
        const before = snapshot()
        await apply(checked)
        restoreCamera(checked.camera)
        fitToVehicle()
        remember(before, { preserveLivery: true })
        changed()
        status(message ?? 'Mockup opened.')
        return true
      } catch (error) {
        status(error.message, true)
        return false
      }
    },
    /** Redraws the brand artwork when the brand's fonts arrive. */
    refreshArtwork: async () => { await updateArtwork({ force: true }); if (state.wrap.source !== 'upload') await updateWrap() },
    dispose () {
      if (disposed) return
      disposed = true
      cancelAnimationFrame(pending)
      fetchController?.abort()
      resize.disconnect()
      globalThis.removeEventListener('keydown', onWindowKey)
      clearGroup(wraps)
      clearGroup(decals)
      clearGroup(guide)
      for (const record of layerTextures.values()) record.texture?.dispose()
      layerTextures.clear()
      wrapTexture?.dispose()
      disposeModel(root)
      setting?.dispose()
      for (const mesh of [shadowFloor, ground, contact]) { mesh.geometry.dispose(); mesh.material.map?.dispose(); mesh.material.dispose() }
      scene.background?.dispose?.()
      environment?.texture.dispose()
      controls.dispose()
      renderer.dispose()
      renderer.forceContextLoss?.()
      canvas.remove()
      overlay.remove()
    }
  }

  ;(async () => {
    applyBackdrop()
    emit()
    for (const upload of [...state.layers.map((layer) => layer.artwork.upload), state.wrap.upload].filter(Boolean)) {
      try { await loadImage(upload.dataUrl) }
      catch (error) {
        let recovery = null
        if (storageKey) {
          const recovered = readMockupDraft({ key: storageKey, validate: () => { throw error } })
          storageKey = recovered.storageKey; recovery = recovered.recovery
          if (recovery) onRecovery?.(recovery)
        }
        state = validateProject(fallback, { logos, patterns, files, assets: ASSET_REFERENCES })
        status(recovery?.message ?? 'The saved artwork could not be decoded. The starting design has been restored.', true)
        break
      }
    }
    const artworkReady = await updateArtwork()
    const wrapReady = await updateWrap()
    // The first render is already an editable draft, even before a gesture.
    // Never overwrite an existing draft while opening or recovering it.
    if (await loadModel() && !disposed) {
      const pose = state.camera
      delete state.camera
      restoreCamera(pose)
      if (!initial && artworkReady !== false && wrapReady !== false) persist()
    }
  })()
  return api
}

export { SCHEMA }
