// The parts of a guide, in reading order, by chapter. Ids only, so a brand can be
// checked without loading the drawings. Each id is one file in `sections/`.

export const CHAPTERS = [
  { id: 'brand', label: 'Our brand', sections: ['introduction', 'strategy', 'values', 'personality'] },
  { id: 'voice', label: 'Voice', sections: ['voice', 'messages', 'words', 'naming'] },
  { id: 'logo', label: 'Logo', sections: ['logo', 'construction', 'versions', 'symbol', 'marks', 'decision', 'logo-colour', 'clear-space', 'clear-space-versions', 'minimum-size', 'placement', 'partners', 'products', 'app-icon', 'misuse', 'files'] },
  { id: 'colour', label: 'Colour', sections: ['palette', 'proportions', 'pairs', 'shades', 'contrast'] },
  { id: 'type', label: 'Typography', sections: ['typefaces', 'weights', 'characters', 'hierarchy', 'type-use'] },
  { id: 'layout', label: 'Layout', sections: ['grid'] },
  { id: 'graphics', label: 'Graphics', sections: ['device', 'icons', 'illustration'] },
  { id: 'imagery', label: 'Imagery', sections: ['photography', 'image-rules'] },
  { id: 'motion', label: 'Motion', sections: ['motion'] },
  { id: 'applications', label: 'Applications', sections: ['applications', 'in-use'] },
  { id: 'governance', label: 'Using the brand', sections: ['accessibility', 'checklist', 'more', 'faq', 'legal', 'contact'] }
]

export const SECTION_IDS = CHAPTERS.flatMap((chapter) => chapter.sections)
