import { VEHICLE_REFERENCES } from './vehicle-references.js'

export const VehicleReferences = ({ model, disabled, onAngle }) => {
  const photos = VEHICLE_REFERENCES[model]
  if (!photos) return null
  return (
    <details className="mockup__more vehicle-photos">
      <summary>Photo references</summary>
      <p className="field__hint">
        The manual gives no make or year. Compare similar vehicles from the period. Each angle keeps your design.
      </p>
      {photos.map(({ key, name, note, image, camera, author, source, license, licenseUrl }) => (
        <figure key={key}>
          <a href={source} target="_blank" rel="noreferrer">
            <img alt={name} loading="lazy" src={image} />
          </a>
          <figcaption>
            <strong>{name}</strong>
            <p className="field__hint">{note}</p>
            <p className="field__hint">
              <a href={source} target="_blank" rel="noreferrer">
                {author}
              </a>
              {' · '}
              <a href={licenseUrl} target="_blank" rel="noreferrer">
                {license}
              </a>
            </p>
          </figcaption>
          <button
            type="button"
            className="button button--quiet"
            disabled={disabled}
            onClick={() => onAngle(camera)}
            aria-label={'Use photo angle for ' + name}
          >
            Use photo angle
          </button>
        </figure>
      ))}
    </details>
  )
}
