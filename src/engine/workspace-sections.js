// Only overrides travel with the brand. New content enables its own section
// automatically unless the author has made an explicit choice.
export const workspaceSections = {
  guide: 'Guide',
  vehicles: 'Vehicles',
  clothing: 'Clothing',
  devices: 'Devices',
  products: 'Products',
  documents: 'Documents',
  web: 'Web'
}

// The historical Province pack ships illustrated templates. The matching
// vehicle studies and cameras live in Brandkit, including for older packs.
export const hasProvinceFleet = (brand) => brand?.id === 'bc-province-1977'

export const sectionEnabled = (brand, id, { shared = false, draft = false } = {}) => {
  const override = brand.workspaceSections?.[id]
  if (override === false) return false
  if (override === true && (!shared || id !== 'products')) return true
  if (!shared && draft) return true
  switch (id) {
    case 'guide':
      return Boolean(brand.guide?.pages?.length || brand.guide?.sheets?.length)
    case 'vehicles':
      return hasProvinceFleet(brand) || Boolean(brand.vehicles?.liveries?.length || brand.vehicles?.models?.length)
    case 'clothing':
      return Boolean(brand.apparel?.designs?.length)
    case 'devices':
      return Boolean(brand.devices?.mockups?.length || brand.devices?.frames?.length)
    case 'products':
      return Boolean(brand.products?.items?.length)
    case 'documents':
      return Boolean(brand.documents?.length || brand.documentation || brand.publications?.length)
    case 'web':
      return Boolean(Object.keys(brand.web ?? {}).length)
    default:
      return false
  }
}

export const sectionProblems = ({ workspaceSections: settings }) => {
  if (settings === undefined) return []
  if (!settings || typeof settings !== 'object' || Array.isArray(settings))
    return ['workspaceSections must be an object.']
  return Object.keys(settings)
    .filter((id) => !Object.hasOwn(workspaceSections, id) || typeof settings[id] !== 'boolean')
    .map((id) => 'Invalid workspaceSections.' + id + '. Use a known section and a boolean value.')
}
