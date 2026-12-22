// Reading a .glb a brand supplies, before any of it is drawn: is it a complete file, does it keep
// everything inside itself, and what are its materials called. No Three.js, so Node's checks and
// the "Add a vehicle" form use the same answers.

export const MAX_MODEL_BYTES = 25 * 1024 * 1024
/** What a definition saved in the browser can carry. A larger model goes in the brand's folder. */
export const MAX_SAVED_MODEL_BYTES = 2.5 * 1024 * 1024
// The loader reads a plain GLB. These need decoders brandkit does not ship.
const UNREAD = { KHR_draco_mesh_compression: 'Draco', EXT_meshopt_compression: 'Meshopt', KHR_meshopt_compression: 'Meshopt', KHR_texture_basisu: 'KTX2 texture' }

/** `{ json, materials }` of a .glb, or an error that says what to change. */
export const readGlb = (input) => {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input)
  if (bytes.length > MAX_MODEL_BYTES) throw new Error(`This 3D file is larger than ${MAX_MODEL_BYTES / 1048576} MB. Export a simpler one.`)
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (bytes.length < 20 || view.getUint32(0, true) !== 0x46546c67) throw new Error('Choose a binary glTF file (.glb).')
  if (view.getUint32(4, true) !== 2) throw new Error('This file is an older glTF. Export it again as glTF 2.0 (.glb).')
  const length = view.getUint32(12, true)
  if (view.getUint32(16, true) !== 0x4e4f534a || 20 + length > bytes.length) throw new Error('This 3D file is incomplete. Export it again.')
  let json
  try { json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + length))) } catch { throw new Error('This 3D file cannot be read. Export it again.') }
  if (!json || typeof json !== 'object') throw new Error('This 3D file cannot be read. Export it again.')
  const packed = [...new Set((json.extensionsRequired ?? []).map((name) => UNREAD[name]).filter(Boolean))]
  if (packed.length) throw new Error(`This file uses ${packed.join(' and ')} compression. Export it again without compression.`)
  // A brand pack never reaches out: a model may not name files or addresses outside itself.
  if ([...(json.buffers ?? []), ...(json.images ?? [])].some((item) => item?.uri != null && !/^data:/i.test(item.uri))) {
    throw new Error('This 3D file refers to other files. Export it as one .glb with its textures inside.')
  }
  const used = new Map()
  for (const part of (json.meshes ?? []).flatMap((mesh) => mesh.primitives ?? [])) {
    if (part.material != null) used.set(part.material, (used.get(part.material) ?? 0) + (json.accessors?.[part.attributes?.POSITION]?.count ?? 0))
  }
  const materials = (json.materials ?? []).flatMap((material, index) => (used.has(index) ? [{
    name: material.name || '',
    colour: material.pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1, 1],
    clear: material.alphaMode === 'BLEND',
    points: used.get(index)
  }] : []))
  if (!json.meshes?.length) throw new Error('This 3D file has no shapes in it.')
  if (!materials.some((material) => material.name)) throw new Error('The parts of this 3D file have no named materials, so the body cannot be painted on its own. Name them in your 3D program first.')
  return { json, materials: materials.filter((material) => material.name) }
}

/** The materials that look like painted body and glass, as a starting choice. */
export const guessMaterials = (materials) => {
  const names = [...new Set(materials.map((material) => material.name))]
  const glass = names.filter((name) => /glass|window|windscreen|windshield/i.test(name))
  const paint = names.filter((name) => !glass.includes(name) && /paint|body|carros|shell|exterior/i.test(name) && !/interior|under|tyre|tire/i.test(name))
  if (paint.length) return { paint, glass }
  // No name says so: the part with the most to it, leaving out what is plainly not bodywork.
  const parts = materials.filter(({ name }) => !glass.includes(name) && !/tyre|tire|rubber|wheel|rim|chrome|steel|metal|black|seat|interior|light|lamp|trim|under/i.test(name))
  const [most] = (parts.length ? parts : materials.filter(({ name }) => !glass.includes(name))).toSorted((a, b) => (b.points ?? 0) - (a.points ?? 0))
  return { paint: most ? [most.name] : [], glass }
}
