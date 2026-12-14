export const GuideTitle = ({ children, onClose }) => <div className="gb-title">
  {onClose && <button type="button" className="gb-icon-button" onClick={onClose} title="Back to guides" aria-label="Back to guides"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20 12H4m7-7-7 7 7 7" /></svg></button>}
  <h2>{children}</h2>
</div>
