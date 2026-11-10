// Hazard polygon coordinates require real GeoJSON from PHIVOLCS/MGB.
// Leave features empty until actual data is loaded via the backend.
export const mockHazardLayers = {
  flood: { type: 'FeatureCollection', features: [] },
  landslide: { type: 'FeatureCollection', features: [] },
}

export const mockBarangayBoundaries = { type: 'FeatureCollection', features: [] }
