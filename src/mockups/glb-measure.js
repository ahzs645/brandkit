// The proportions of a 3D file a brand adds, once turned to face the way brandkit's vehicles do.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { FRONTS } from './brand-vehicles.js'

/** `{ x, y, z }`: its extent along, up and across, in the file's own units. */
export const measureGlb = async (bytes, front = '-x') => {
  const { scene } = await new GLTFLoader().parseAsync(bytes.buffer ? bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) : bytes, '')
  scene.rotation.y += FRONTS[front]
  scene.updateMatrixWorld(true)
  const { x, y, z } = new THREE.Box3().setFromObject(scene).getSize(new THREE.Vector3())
  scene.traverse((node) => {
    node.geometry?.dispose()
    for (const material of [node.material].flat().filter(Boolean)) {
      for (const value of Object.values(material)) if (value?.isTexture) { value.source?.data?.close?.(); value.dispose() }
      material.dispose()
    }
  })
  if (![x, y, z].every((value) => value > 0 && Number.isFinite(value))) throw new Error('This 3D file has no size. Export it again.')
  return { x, y, z }
}
