export default {
  id: 'words', chapter: 'voice', label: 'Words to use and avoid',
  has: (book) => book.guidance.voice.use.length + book.guidance.voice.avoid.length > 0, given: () => true,
  title: () => 'Words we use, and don’t', text: () => [],
  figures: {
    columns: { label: 'Two columns', draw: (k, box, book) => {
      const { use, avoid } = book.guidance.voice
      const w = (box.width - 32) / 2
      ;[['We say', use, 'tick'], ['We don’t say', avoid, 'cross']].forEach(([title, items, sign], index) => {
        const x = box.x + index * (w + 32)
        k[sign](x + 12, box.y + 12, 12)
        k.text(title, x + 36, box.y + 19, { size: k.s.lead * 0.86, font: 'strong', maxWidth: w - 40 })
        if (items.length) k.list(items, x, box.y + 48, w, { bullet: '', size: k.s.lead, rules: true, maxHeight: box.height - 48 })
      })
    } }
  }
}
