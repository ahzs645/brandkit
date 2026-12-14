import { useMemo } from 'react'
import { ModelCatalog } from './ModelCatalog.jsx'
import { VEHICLE_MODELS, lengthOf } from './vehicle-models.js'

const CATEGORY = { Freight: 'Freight', Pickup: 'Pickups', Car: 'Cars', SUV: 'SUVs', Van: 'Vans', 'Service vehicle': 'Service vehicles' }

/** The vehicles offered for new designs (legacy procedural trucks stay out). */
export const vehicleCatalogItems = () => Object.entries(VEHICLE_MODELS).filter(([, model]) => !model.legacy).map(([id, model]) => ({
  id, label: model.label, reference: model.fidelity === 'reference', category: CATEGORY[model.category] ?? 'Cars', creator: model.creator, thumbnail: model.thumbnail,
  detail: `${model.cab ?? CATEGORY[model.category] ?? 'Car'} · ${lengthOf(id)} m preview`, keywords: `${model.note} ${model.cab ?? ''}`
}))

export const VehicleCatalog = ({ value, disabled, onChange }) => {
  const items = useMemo(vehicleCatalogItems, [])
  return <ModelCatalog items={items} value={value} disabled={disabled} onChange={onChange} preferenceKey="brandkit-vehicle-catalogue/1"
    noun={['vehicle', 'vehicles']} all="All vehicles" placeholder="Search by model, make or body…" label="Vehicle library" />
}
