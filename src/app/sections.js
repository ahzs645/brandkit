import { sectionEnabled } from '../engine/workspace-sections.js'

const drafts = { vehicles: 'vehicle-mockup', clothing: 'apparel-draft', devices: 'device-mockup' }

export const workspaceEnabled = (brand, id, shared = false) => {
  let draft = false
  if (!shared && drafts[id]) {
    try { draft = Boolean(localStorage.getItem(`brandkit-${drafts[id]}:${brand.id}`)) } catch { /* Storage can be disabled. */ }
  }
  return sectionEnabled(brand, id, { shared, draft })
}
