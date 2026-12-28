import SearchBox from "./map/SearchBox.jsx";
import "./MapHeader.css";

export default function MapHeader({ employee, onSearch, onEndSession, assistant }) {
  return (
    <header className="portal-header">
      <div className="portal-brand">
        <span className="portal-brand-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="8" />
            <path d="M4.6 9h14.8M4.6 15h14.8M12 4c2.1 2.2 3.2 4.9 3.2 8s-1.1 5.8-3.2 8c-2.1-2.2-3.2-4.9-3.2-8S9.9 6.2 12 4Z" />
          </svg>
        </span>
        <span className="portal-brand-name">
          <strong>Enterprise Geo-spatial</strong>
          <span>Survey Platform</span>
        </span>
      </div>

      <SearchBox onSearch={onSearch} />

      <div className="portal-header-actions">
        {assistant}
        <details className="portal-account">
          <summary aria-label="Open account menu">
            <span className="portal-avatar" aria-hidden="true">
              {(employee?.name?.trim()?.[0] || "A").toUpperCase()}
            </span>
            <span className="portal-account-label">{employee?.name || "Admin"}</span>
            <svg
              className="portal-account-icon"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <path d="M14 4h6v16h-6M10 16l4-4-4-4m4 4H4" />
            </svg>
          </summary>
          <div className="portal-account-menu">
            <strong>{employee?.name || "Admin"}</strong>
            {employee?.employee_code && <span>{employee.employee_code}</span>}
            <button type="button" onClick={onEndSession}>
              End session
            </button>
          </div>
        </details>
      </div>
    </header>
  );
}
