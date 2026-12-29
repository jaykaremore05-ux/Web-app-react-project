const MapPopup = ({ popupRef, titleRef, contentRef, onClose }) => {
  return (
    <div ref={popupRef} className="ol-popup">
      <div className="ol-popup-header">
        <strong ref={titleRef}>Feature details</strong>
        <button
          type="button"
          className="ol-popup-close"
          aria-label="Close feature details"
          title="Close"
          onClick={onClose}
        >
          ×
        </button>
      </div>
      <div ref={contentRef} className="ol-popup-content"></div>
    </div>
  );
};

export default MapPopup;
