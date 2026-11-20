import { useState } from 'react'
import { MapContainer, TileLayer } from 'react-leaflet'
import { Layers } from 'lucide-react'
import { BOUNDARY_BOUNDS, RESTRICT_PROPS } from './BongabongBoundary'

// Town proper (Bongabong Municipal Hall) — used when picking a building location
export const BONGABONG_CENTER = [12.7474, 121.4886]
// Whole municipality
export const MUNICIPALITY_CENTER = BOUNDARY_BOUNDS.getCenter()
export const BONGABONG_ZOOM = 12

const TILES = {
  street:    { url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', attribution: '&copy; OpenStreetMap contributors' },
  satellite: { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', attribution: 'Tiles &copy; Esri' },
}

/**
 * Leaflet map limited to Bongabong. With no `center`, it frames the whole municipality.
 */
export default function BaseMap({ center, zoom = BONGABONG_ZOOM, children, style }) {
  const [satellite, setSatellite] = useState(false)
  const tile = TILES[satellite ? 'satellite' : 'street']
  const view = center
    ? { center, zoom }
    : { bounds: BOUNDARY_BOUNDS, boundsOptions: { padding: [10, 10] } }
  return (
    <div style={{ position: 'relative', height: '100%', width: '100%', ...style }}>
      <MapContainer {...view} {...RESTRICT_PROPS} style={{ height: '100%', width: '100%' }}>
        <TileLayer attribution={tile.attribution} url={tile.url} />
        {children}
      </MapContainer>
      <button
        type="button"
        onClick={() => setSatellite(s => !s)}
        style={{ position: 'absolute', bottom: 24, right: 8, zIndex: 1000 }}
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium bg-white border-gray-200 text-gray-700 hover:bg-gray-50 shadow transition-colors"
      >
        <Layers size={12} />
        {satellite ? 'Street' : 'Satellite'}
      </button>
    </div>
  )
}
