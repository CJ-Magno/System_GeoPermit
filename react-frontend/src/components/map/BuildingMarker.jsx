import { Marker, Popup } from 'react-leaflet'
import L from 'leaflet'
import { riskHex } from '../../utils/riskColors'
import { Link } from 'react-router-dom'
import { RiskBadge } from '../ui/Badge'

function createPinIcon(color) {
  return L.divIcon({
    html: `<svg xmlns="http://www.w3.org/2000/svg" width="26" height="34" viewBox="0 0 26 34" style="overflow:visible;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.3))">
      <path d="M13 0C5.82 0 0 5.82 0 13c0 9.1 13 21 13 21s13-11.9 13-21C26 5.82 20.18 0 13 0z" fill="${color}"/>
      <circle cx="13" cy="13" r="5.5" fill="white" opacity="0.92"/>
    </svg>`,
    iconSize: [26, 34],
    iconAnchor: [13, 34],
    popupAnchor: [0, -36],
    className: '',
  })
}

export default function BuildingMarker({ building, onClick }) {
  const color = riskHex(building.properties?.risk_level || building.risk_level)
  const props = building.properties || building
  const [lng, lat] = building.geometry?.coordinates || [building.longitude, building.latitude]

  return (
    <Marker
      position={[lat, lng]}
      icon={createPinIcon(color)}
      eventHandlers={{ click: () => onClick && onClick(building) }}
    >
      <Popup>
        <div style={{ minWidth: 160 }}>
          <div style={{ fontWeight: 600, fontSize: 13, color: '#111827', marginBottom: 2 }}>{props.name || props.building_name}</div>
          <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 8 }}>{props.barangay || props.barangay_name}</div>
          <RiskBadge level={props.risk_level} />
          <Link to={`/buildings/${props.id || props.building_id}`} style={{ display: 'block', marginTop: 8, fontSize: 11, color: '#2563eb' }}>View record →</Link>
        </div>
      </Popup>
    </Marker>
  )
}
