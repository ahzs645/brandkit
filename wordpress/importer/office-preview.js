// Render the actual downloaded document in a worker. All fonts and code come from this installation.
import { Ream } from 'document-kit/ream'
import { unzipSync } from 'fflate'

self.onmessage = async ({ data: { buffer, fonts } }) => {
  try {
    const bytes = new Uint8Array(buffer)
    if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
      let size = 0, count = 0
      unzipSync(bytes, { filter(entry) {
        size += entry.originalSize
        if (++count > 4000 || size > 64 * 1024 * 1024 || entry.originalSize > 16 * 1024 * 1024) throw Error('Document is too large to preview.')
        return false
      } })
    }
    async function font(name) {
      const response = await fetch(new URL(name, fonts))
      if (!response.ok) throw Error('Preview fonts could not load.')
      return new Uint8Array(await response.arrayBuffer())
    }
    const [regular, bold] = await Promise.all([font('Inter-Regular.ttf'), font('Inter-SemiBold.ttf')])
    const svg = await Ream.parse(bytes).convert('svg', { fonts: { regular, bold } })
    if (svg.byteLength > 32 * 1024 * 1024) throw Error('Document is too large to preview.')
    self.postMessage({ svg }, [svg.buffer])
  } catch {
    self.postMessage({ error: 'This document could not be previewed. You can still download it.' })
  }
}
