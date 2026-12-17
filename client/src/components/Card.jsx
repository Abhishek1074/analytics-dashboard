export default function Card({ title, subtitle, action, loading, error, children, className = "" }) {
  return (
    <section className={`card ${className} ${loading ? "is-loading" : ""}`}>
      {(title || action) && (
        <header className="card-head">
          <div>
            <h3>{title}</h3>
            {subtitle && <p className="muted small">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      {error ? <p className="error">{error}</p> : children}
    </section>
  );
}
