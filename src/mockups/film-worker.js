// Fits the pieces beside the page, which stays quick to use meanwhile.
import { nestFilm } from './film-nest.js'
onmessage = async ({ data: { pieces, settings } }) => {
  try { postMessage({ nested: await nestFilm(pieces, settings) }) } catch (error) { postMessage({ error: error.message }) }
}
