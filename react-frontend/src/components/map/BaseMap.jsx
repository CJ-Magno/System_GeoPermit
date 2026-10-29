import { MapContainer, TileLayer } from 'react-leaflet'

export const BONGABONG_CENTER = [12.7520, 121.4880]
export const BONGABONG_ZOOM = 12

export default function BaseMap({ center = BONGABONG_CENTER, zoom = BONGABONG_ZOOM, children, style }) {
  return (
    <MapContainer center={center} zoom={zoom} style={{ height: '100%', width: '100%', ...style }}>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {children}
    </MapContainer>
  )
}
