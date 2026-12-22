import { Component } from 'react'

/**
 * What is shown in place of a section that could not be opened. Usually the site has been updated
 * since this page was loaded and the section's old file is gone: loading the page again gets the new one.
 */
export class SectionError extends Component {
  state = { error: null, view: this.props.view }

  static getDerivedStateFromError(error) { return { error } }

  // Another section starts clean. (Not by a `key`: a new boundary could not keep the last section
  // on show while the next is fetched.)
  static getDerivedStateFromProps({ view }, state) { return view === state.view ? null : { view, error: null } }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    const missing = /dynamically imported module|importing a module|module script|preload css/i.test(error.message)
    return <div className="panel section-error" role="alert">
      <h2>{missing ? 'This section could not be fetched' : 'This section stopped working'}</h2>
      <p>{missing ? 'brandkit may have been updated since you opened it, or the connection dropped. Your saved work is not affected.' : error.message}</p>
      <button type="button" className="button" onClick={() => globalThis.location.reload()}>Load the page again</button>
    </div>
  }
}
