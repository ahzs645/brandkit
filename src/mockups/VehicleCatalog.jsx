import { useMemo } from 'react'
import { ModelCatalog } from './ModelCatalog.jsx'
import { VEHICLE_MODELS, brandVehicleModels, lengthOf } from './vehicle-models.js'

const CATEGORY = { Freight: 'Freight', Pickup: 'Pickups', Car: 'Cars', SUV: 'SUVs', Van: 'Vans', 'Service vehicle': 'Service vehicles', Equipment: 'Equipment', Other: 'Other' }

/** The vehicles offered for new designs (legacy procedural trucks stay out). */
const libraryItems = () => Object.entries(VEHICLE_MODELS).filter(([, model]) => !model.legacy).map(([id, model]) => ({
  id, label: model.label, reference: model.fidelity === 'reference', category: CATEGORY[model.category] ?? 'Cars', creator: model.creator, thumbnail: model.thumbnail,
  detail: `${model.cab ?? CATEGORY[model.category] ?? 'Car'} · ${lengthOf(id)} m preview`, keywords: `${model.note} ${model.cab ?? ''}`
}))

/** The brand's own vehicles first, then every shape in the shared library. */
export const vehicleCatalogItems = (fileUrl = () => null) => [
  ...brandVehicleModels().map(([id, model]) => ({
    id, label: model.label, origin: 'Your vehicle', category: 'Your vehicles', thumbnail: (model.thumbnailFile && fileUrl(model.thumbnailFile)) || model.thumbnail,
    detail: `${CATEGORY[model.category] ?? 'Other'} · ${Number(lengthOf(id).toFixed(2))} m`, keywords: `${model.note} ${model.category}`
  })),
  ...libraryItems()
]

export const VehicleCatalog = ({ brand, source, value, disabled, onChange }) => {
  const items = useMemo(() => vehicleCatalogItems((path) => source?.url(path)), [brand?.vehicles?.models, source])
  return <ModelCatalog items={items} value={value} disabled={disabled} onChange={onChange} preferenceKey="brandkit-vehicle-catalogue/1"
    noun={['vehicle', 'vehicles']} all="All vehicles" placeholder="Search by model, make or body…" label="Vehicle library" />
}
