export default {
  id: 'decision', chapter: 'logo', label: 'Which logo?',
  has: (book) => book.guidance.decision.steps.length > 0, given: () => true,
  title: () => 'Choosing a version',
  text: (book) => [book.guidance.decision.text ?? 'Start at the top. The first “yes” is the one to use.'],
  items: (book) => book.guidance.decision.steps,
  figures: {
    ladder: { label: 'Question ladder', capacity: 6, draw: (k, box, book, { items }) => {
      const each = box.height / items.length
      items.forEach((item, index) => {
        const y = box.y + index * each
        k.para(item.question, box.x, y + 6, box.width * 0.42, { font: 'strong', maxHeight: each * 0.66 })
        k.text('Yes', box.x + box.width * 0.47, y + 6 + k.s.body * 0.8, { size: k.s.small, font: 'strong', colour: k.accentOn(4.5) })
        k.rule(box.x + box.width * 0.47 + 34, y + 6 + k.s.body * 0.6, box.x + box.width * 0.58, y + 6 + k.s.body * 0.6, { stroke: k.accent, width: 1.4 })
        const logo = book.logos.find((entry) => entry.key === item.logo || entry.options.signature === item.logo)
        const right = { x: box.x + box.width * 0.61, width: box.width * 0.39 }
        if (logo) k.logo({ ...right, y: y + 2, height: Math.min(48, each * 0.45) }, { logo, align: 'start', valign: 'top' })
        k.para(item.yes, right.x, y + (logo ? Math.min(48, each * 0.45) + 12 : 6), right.width, { size: k.s.small, colour: k.muted, maxHeight: each * (logo ? 0.4 : 0.7) })
        if (index < items.length - 1 || item.no) k.text(index < items.length - 1 ? 'No' : `No: ${item.no}`, box.x, y + each - 8, { size: k.s.small, font: 'strong', colour: k.muted, maxWidth: box.width * 0.42 })
      })
    } }
  }
}
