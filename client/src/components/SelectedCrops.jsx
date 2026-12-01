import { Link } from "react-router-dom";

import { getCropById } from "../data/cropData";

import "../assets/styles/selected-crops.css";

/* =========================================================
   SELECTED CROPS
   The same crop card row used on the Dashboard: photo,
   name, plant count, green tick on the active crop and an
   Add Crop action. Used on every page that switches crops.
   ========================================================= */

export default function SelectedCrops({
  crops = [],
  activeCropId,
  onSelect,
  showAdd = true,
  addTo = "/crop-management",
  addLabel = "Add Crop",
}) {
  return (
    <div className="selected-crops-row">
      {crops.map((farmCrop) => {
        const cropData =
          getCropById(farmCrop.cropId) ||
          getCropById(farmCrop.id);

        const name =
          cropData?.name ||
          farmCrop.name ||
          farmCrop.cropName ||
          "Crop";

        const image =
          cropData?.images?.[0] ||
          cropData?.image ||
          farmCrop.image ||
          "";

        const isActive =
          String(farmCrop.id) === String(activeCropId);

        return (
          <button
            type="button"
            key={farmCrop.id}
            className={`selected-crops-item ${
              isActive ? "active" : ""
            }`}
            onClick={() => onSelect?.(farmCrop.id)}
          >
            {image ? (
              <img src={image} alt={name} />
            ) : (
              <span className="selected-crops-placeholder">
                <i className="bi bi-flower1" />
              </span>
            )}

            <span>
              <strong>{name}</strong>

              <small>
                {farmCrop.plantCount || 0} plants
              </small>
            </span>

            {isActive && (
              <i className="bi bi-check-circle-fill" />
            )}
          </button>
        );
      })}

      {showAdd && (
        <Link to={addTo} className="selected-crops-add">
          <i className="bi bi-plus" />

          <span>{addLabel}</span>
        </Link>
      )}
    </div>
  );
}
