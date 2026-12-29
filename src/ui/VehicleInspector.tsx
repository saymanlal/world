import type { ActiveVehicle } from '../sim/transport';

interface VehicleInspectorProps {
  vehicle: ActiveVehicle;
  onClose: () => void;
  onFlyTo: (lat: number, lng: number) => void;
}

export function VehicleInspector({ vehicle, onClose, onFlyTo }: VehicleInspectorProps) {
  return (
    <aside className="inspector-panel" aria-label="Vehicle inspector">
      <div className="panel-header">
        <div>
          <h3>{vehicle.mode.toUpperCase()} #{vehicle.id}</h3>
          <span className="panel-sub">
            {vehicle.originName} → {vehicle.destName}
          </span>
        </div>
        <button type="button" className="btn" onClick={onClose}>
          ✕
        </button>
      </div>

      <div className="panel-actions">
        <button type="button" className="btn active" onClick={() => onFlyTo(vehicle.lat, vehicle.lng)}>
          Follow Vehicle
        </button>
      </div>

      <div className="panel-section">
        <div className="section-label">Manifest &amp; telemetry</div>
        <div className="kv-row"><span>Origin</span><strong>{vehicle.originName}</strong></div>
        <div className="kv-row"><span>Destination</span><strong>{vehicle.destName}</strong></div>
        <div className="kv-row"><span>Phase</span><strong>{vehicle.phase}</strong></div>
        <div className="kv-row"><span>Speed</span><strong>{vehicle.speedKmh} km/h</strong></div>
        <div className="kv-row"><span>Altitude</span><strong>{vehicle.altMeters.toLocaleString()} m</strong></div>
        <div className="kv-row"><span>Cargo</span><strong>{vehicle.cargo}</strong></div>
        <div className="kv-row"><span>Passengers</span><strong>{vehicle.passengers}</strong></div>
        <div className="kv-row"><span>Progress</span><strong>{Math.round(vehicle.progress * 100)}%</strong></div>
      </div>
    </aside>
  );
}
