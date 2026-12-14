// Export only the original studio models. Camera rig, editor handles, contact
// shadow, draft state and environment maps do not travel with the asset.
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { Group, Mesh, MeshStandardMaterial } from 'three'

export const vehicleGlb = async ({ root, decals, wraps, state, info }) => {
  if (info.fidelity !== 'reference') throw new Error('Choose a Brandkit study to download a 3D model.')
  const model = new Group()
  model.name = info.label
  model.userData = { source: info.source, purpose: 'Illustrative model. Confirm dimensions before production.' }
  const source = root.children[0].clone(true)
  source.traverse((node) => {
    node.userData = {}
    if (node.isMesh) node.material = node.material.clone()
  })
  model.add(source)
  // glTF viewers do not support the editor's polygon offset. Use a small
  // physical separation along the surface normal so artwork renders cleanly.
  for (const group of [wraps, decals])
    for (const item of group.children) {
      const geometry = item.geometry.clone()
      const { position, normal, uv } = geometry.attributes
      const map = item.material.map
      const gap = 0.0012 + item.renderOrder * 0.00036
      for (let i = 0; i < position.count; i++) {
        position.setXYZ(
          i,
          position.getX(i) + gap * normal.getX(i),
          position.getY(i) + gap * normal.getY(i),
          position.getZ(i) + gap * normal.getZ(i)
        )
        uv.setXY(i, uv.getX(i) * map.repeat.x + map.offset.x, uv.getY(i) * map.repeat.y + map.offset.y)
      }
      const texture = map.clone()
      texture.offset.set(0, 0)
      texture.repeat.set(1, 1)
      const material = new MeshStandardMaterial({ map: texture, transparent: true, roughness: 0.65 })
      const mesh = new Mesh(geometry, material)
      mesh.position.copy(item.position)
      mesh.quaternion.copy(item.quaternion)
      mesh.name = group === decals ? state.layers[item.renderOrder - 4].name : 'Wrap ' + item.userData.face
      model.add(mesh)
    }
  return new GLTFExporter().parseAsync(model, { binary: true, maxTextureSize: 2048 })
}
