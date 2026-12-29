function Legend() {
  return (
    <aside
      aria-label="Map legend"
      style={{
        position: "absolute",
        right: 60,
        bottom: 24,
        zIndex: 1000,
        display: "grid",
        gap: 6,
        padding: 12,
        borderRadius: 6,
        background: "rgba(255, 255, 255, 0.95)",
        boxShadow: "0 1px 5px rgba(0, 0, 0, 0.3)",
        color: "#222",
        font: "14px system-ui, sans-serif",
      }}
    >
      <strong>Legend</strong>
      <span>
        <span aria-hidden="true" style={{ color: "red" }}>
          ●
        </span>{" "}
        Nagpur marker
      </span>
      <span>
        <span aria-hidden="true" style={{ color: "#e63946" }}>
          ━
        </span>{" "}
        Drawn polygon
      </span>
    </aside>
  );
}

export default Legend;
