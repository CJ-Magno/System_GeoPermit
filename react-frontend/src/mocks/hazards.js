export const mockHazardLayers = {
  flood: {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { level: 'High', name: 'Flood Zone A' },
        geometry: {
          type: 'Polygon',
          coordinates: [[[121.483, 12.748], [121.490, 12.748], [121.490, 12.754], [121.483, 12.754], [121.483, 12.748]]],
        },
      },
      {
        type: 'Feature',
        properties: { level: 'Moderate', name: 'Flood Zone B' },
        geometry: {
          type: 'Polygon',
          coordinates: [[[121.478, 12.755], [121.485, 12.755], [121.485, 12.760], [121.478, 12.760], [121.478, 12.755]]],
        },
      },
    ],
  },
  landslide: {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { level: 'Moderate-to-High', name: 'Landslide Zone A' },
        geometry: {
          type: 'Polygon',
          coordinates: [[[121.472, 12.734], [121.479, 12.734], [121.479, 12.740], [121.472, 12.740], [121.472, 12.734]]],
        },
      },
    ],
  },
}

export const mockBarangayBoundaries = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { name: 'Poblacion' },
      geometry: {
        type: 'Polygon',
        coordinates: [[[121.482, 12.748], [121.495, 12.748], [121.495, 12.758], [121.482, 12.758], [121.482, 12.748]]],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Libertad' },
      geometry: {
        type: 'Polygon',
        coordinates: [[[121.488, 12.758], [121.498, 12.758], [121.498, 12.768], [121.488, 12.768], [121.488, 12.758]]],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Camantigue' },
      geometry: {
        type: 'Polygon',
        coordinates: [[[121.470, 12.730], [121.480, 12.730], [121.480, 12.740], [121.470, 12.740], [121.470, 12.730]]],
      },
    },
  ],
}
