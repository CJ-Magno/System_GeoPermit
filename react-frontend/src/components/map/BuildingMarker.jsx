import { CircleMarker, Popup } from 'react-leaflet'
import { riskHex } from '../../utils/riskColors'
import { Link } from 'react-router-dom'
import { RiskBadge } from '../ui/Badge'

export default function BuildingMarker({ building, onClick }) {
  const color = riskHex(building.properties?.risk_level || building.risk_level)
  const props = building.properties || building
  const [lng, lat] = building.geometry?.coordinates || [building.longitude, building.latitude]

  return (
    <CircleMarker
      center={[lat, lng]}
      radius={8}
      pathOptions={{ fillColor: color, color: '#fff', weight: 2, fillOpacity: 0.9 }}
      eventHandlers={{ click: () => onClick && onClick(building) }}
    >
      <Popup>
        <div className="text-sm">
          <div className="font-semibold">{props.name || props.building_name}</div>
          <div className="text-gray-500 text-xs">{props.barangay || props.barangay_name}</div>
          <div className="mt-1"><RiskBadge level={props.risk_level} /></div>
          <Link to={`/buildings/${props.id || props.building_id}`} className="text-blue-600 text-xs mt-1 block hover:underline">Open record →</Link>
        </div>
      </Popup>
    </CircleMarker>
  )
}
