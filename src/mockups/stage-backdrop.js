// The backdrop behind a 3D mockup (Vehicles and Clothing): the same four looks, drawn the same
// way in WebGL, in the software renderer and on the page before the model has loaded. The looks
// themselves (`backdrop(id, brand)`) are in vehicle-artwork.js; this draws them.

import * as THREE from 'three'

/** A vertical gradient for the scene's background. */
export const gradientTexture = (top, bottom) => {
  const canvas = document.createElement('canvas')
  canvas.width = 2
  canvas.height = 512
  const context = canvas.getContext('2d')
  const gradient = context.createLinearGradient(0, 0, 0, 512)
  gradient.addColorStop(0, top)
  gradient.addColorStop(1, bottom)
  context.fillStyle = gradient
  context.fillRect(0, 0, 2, 512)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

/** The same gradient as CSS, for the stage element behind the canvas. */
export const stageStyle = (look) => ({ background: `linear-gradient(${look.top}, ${look.bottom})` })
