// node scripts/garment-previews.mjs (requires ImageMagick). Use the same
// camera and lighting for the whole catalogue, without any brand artwork.
import { readFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { APPAREL_PRODUCTS } from '../src/mockups/apparel-layout.js'
import { configureApparelGarment } from '../src/mockups/apparel-garment.js'
import { rasterizeModelScene } from '../src/mockups/model-preview.js'

const loader = new GLTFLoader()
loader.register(() => ({ name: 'PREVIEW_GEOMETRY', loadTexture: () => Promise.resolve(null) }))
for (const { asset } of Object.values(APPAREL_PRODUCTS)) {
  const path = fileURLToPath(new URL('../public' + asset.url, import.meta.url))
  const bytes = await readFile(path)
  const { scene } = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')
  configureApparelGarment(scene, { colour: '#7b93a7', size: 'M' })
  scene.traverse((mesh) => { if (mesh.isMesh) mesh.material.side = THREE.DoubleSide })
  scene.background = new THREE.Color('#edf0f3')
  const box = new THREE.Box3().setFromObject(scene)
  const centre = box.getCenter(new THREE.Vector3())
  const height = box.getSize(new THREE.Vector3()).y * 0.59
  const camera = new THREE.OrthographicCamera(-height * 1.6, height * 1.6, height, -height, 0.01, 10)
  camera.position.copy(centre).add(new THREE.Vector3(0.52, 0.16, 2))
  camera.lookAt(centre)
  const frame = rasterizeModelScene(scene, camera, { width: 800, height: 500 })
  execFileSync('convert', ['-size', '800x500', '-depth', '8', 'rgba:-', '-resize', '480x300', '-quality', '90', path.replace('.glb', '.webp')], { input: frame.data })
}
