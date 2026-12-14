// The manual doesn't specify manufacturers. These are visual comparisons,
// with direction and framing estimated from the visible faces in each photo.
const photos = {
  'club-wagon': {
    image: new URL('./models/references/club-wagon.webp', import.meta.url).href,
    name: '1979 Ford Chateau Club Wagon',
    note: 'The centre seam, rounded glass, vertical lamps and low plate pocket are close to G16. The photo shows a passenger van.',
    title: '1979 Ford Chateau Club Wagon Van (rear).jpg',
    author: 'Greg Gjerdingen',
    license: 'CC BY 2.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/2.0/',
    source: 'https://commons.wikimedia.org/wiki/File:1979_Ford_Chateau_Club_Wagon_Van_(rear).jpg'
  },
  econoline: {
    image: new URL('./models/references/econoline.webp', import.meta.url).href,
    name: 'Ford Econoline · third generation',
    note: 'Compare the sliding door track, short hood and inward slope of the upper body. The G16 cargo panel has no side glass.',
    title: 'Ford Econoline 3rd-gen (rear).jpg',
    author: 'Oq10pass',
    license: 'CC0',
    licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    source: 'https://commons.wikimedia.org/wiki/File:Ford_Econoline_3rd-gen_(rear).jpg'
  },
  k100: {
    image: new URL('./models/references/k100.webp', import.meta.url).href,
    name: '1979 Kenworth K100',
    note: 'Compare the flat nose, high driving position, exposed tank and tandem drive axles. The manual shows a shorter cab and one capped stack.',
    title: 'Kenworth K100 MD1.jpg',
    author: 'Acroterion',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    source: 'https://commons.wikimedia.org/wiki/File:Kenworth_K100_MD1.jpg'
  },
  transtar: {
    image: new URL('./models/references/transtar.webp', import.meta.url).href,
    name: 'International TranStar II',
    note: 'The coupled tractor shows how the box sits above the frame. This front view helps interpret the hidden grille and windscreen.',
    title: 'International TranStar II COE 2.jpg',
    author: 'Greg Gjerdingen',
    license: 'CC BY 2.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/2.0/',
    source: 'https://commons.wikimedia.org/wiki/File:International_TranStar_II_COE_2.jpg'
  },
  c700: {
    image: new URL('./models/references/c700.webp', import.meta.url).href,
    name: '1974 Ford C-700',
    note: 'The stepped beltline, tall front arch and small rear quarter light are strong matches for G17. The box length differs.',
    title: 'Henry Ford Museum August 2012 40 (1974 Ford C-700).jpg',
    author: 'Michael Barera',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    source: 'https://commons.wikimedia.org/wiki/File:Henry_Ford_Museum_August_2012_40_(1974_Ford_C-700).jpg'
  },
  'c-series': {
    image: new URL('./models/references/c-series.webp', import.meta.url).href,
    name: 'Ford C Series',
    note: 'Compare the dark visor, split windscreen, mirror brackets, round headlamps and recessed grille.',
    title: 'Ford C Series blue box truck.jpg',
    author: 'TKOIII',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    source: 'https://commons.wikimedia.org/wiki/File:Ford_C_Series_blue_box_truck.jpg'
  },
  'c10-1970': {
    image: new URL('./models/references/c10-1970.webp', import.meta.url).href,
    name: '1970 C10 · rear three-quarter',
    note: 'Compare the rolled bed shoulder and central step. This customized truck has slim vertical lamps and rounder wheel openings than G17.',
    title: "1970 Chevrolet C10 pickup truck, \"One nasty lil truck\", rear left side, Golden Super Cruise 2026-10-03.jpg",
    author: 'Xnatedawgx',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    source: 'https://commons.wikimedia.org/wiki/File:1970_Chevrolet_C10_pickup_truck,_%22One_nasty_lil_truck%22,_rear_left_side,_Golden_Super_Cruise_2026-10-03.jpg'
  },
  'chevy-1970': {
    image: new URL('./models/references/chevy-1970.webp', import.meta.url).href,
    name: '1970 Chevrolet · tailgate',
    note: 'The straight rear view shows the recessed handle, rolled top rail and narrow lamp posts. G17 has a deeper bumper with a central step.',
    title: "1970 Chevrolet pickup truck, red, rear, Golden Super Cruise 2026-08-01.jpg",
    author: 'Xnatedawgx',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    source: 'https://commons.wikimedia.org/wiki/File:1970_Chevrolet_pickup_truck,_red,_rear,_Golden_Super_Cruise_2026-08-01.jpg'
  },
  'c10-1979': {
    image: new URL('./models/references/c10-1979.webp', import.meta.url).href,
    name: '1979 C10 Scottsdale',
    note: 'The wraparound corner lamps, divided cab window and step bumper are close to G17. This example has a shorter bed.',
    title: "1979 Chevrolet C10 Scottsdale 6.5' Fleetside with Sport Package, rear right (Cruisin' the River Lowellville Car Show, June 19th, 2023).jpg",
    author: 'MercurySable99',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    source: 'https://commons.wikimedia.org/wiki/File:1979_Chevrolet_C10_Scottsdale_6.5%27_Fleetside_with_Sport_Package,_rear_right_%28Cruisin%27_the_River_Lowellville_Car_Show,_June_19th,_2023%29.jpg'
  },
  'c10-side': {
    image: new URL('./models/references/c10-side.webp', import.meta.url).href,
    name: '1977 Chevrolet C10',
    note: 'The long Fleetside bed has a raised shoulder, rolled top edge and squared wheel openings. The studio shows the hood closed.',
    title: '1977 Chevrolet C10 - 01.jpg',
    author: 'Oleg Yunakov',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    source: 'https://commons.wikimedia.org/wiki/File:1977_Chevrolet_C10_-_01.jpg'
  },
  c10: {
    image: new URL('./models/references/c10.webp', import.meta.url).href,
    name: '1973 Chevrolet C10 Custom Deluxe',
    note: 'Compare the wide wraparound lenses, tailgate crease and central step. The manual shows a divided rear cab window.',
    title: '1973 Chevrolet C10 Custom Deluxe in Bright Turquoise, Rear Right, 08-12-2022.jpg',
    author: 'Elise240SX',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    source:
      'https://commons.wikimedia.org/wiki/File:1973_Chevrolet_C10_Custom_Deluxe_in_Bright_Turquoise,_Rear_Right,_08-12-2022.jpg'
  }
}
const angle = (key, azimuth, elevation, distance, fov, x, y, z = 0) => ({
  ...photos[key],
  key,
  camera: { projection: 'perspective', view: 'angle', azimuth, elevation, distance, fov, aspect: 1.55, x, y, z }
})
export const VEHICLE_REFERENCES = {
  'g16-van': [angle('club-wagon', 46, 5, 6.8, 33, 0.41, 0.99, -0.38), angle('econoline', 149, 2.4, 8, 29, -0.2, 1.01, -0.07)],
  semi: [angle('k100', -126, 3, 15.5, 20.5, -5.26, 1.91), angle('transtar', -56, 2, 17.3, 27, -3.29, 2.02)],
  tractor: [angle('k100', -126, 3, 7.9, 34, -0.23, 1.55), angle('transtar', -56, 2, 7.65, 34, -0.39, 1.54)],
  'g17-box': [angle('c-series', -123, 4.6, 9.75, 36.4, -0.66, 1.62, 0.66), angle('c700', -45, 3, 10.6, 36, -0.56, 1.59, -0.55)],
  'g17-pickup': [
    angle('c10', 125, 7, 7.4, 31, 0.44, 0.9, 0.37),
    angle('c10-side', 179, 2.8, 9.1, 25, 0, 0.93),
    angle('c10-1970', 45, 9.4, 6.05, 36.5, 0.45, 0.91, -0.44),
    angle('chevy-1970', 90, 6.4, 7.45, 27.1, 0, 0.726),
    angle('c10-1979', 142, 6.6, 7.1, 33, 0.39, 0.91, 0.25)
  ]
}
