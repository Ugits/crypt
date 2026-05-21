import type { CellData, Marker } from "../logic/types";

interface Props {
  cell: CellData;
  markers: Marker[];
  onClick: (id: string) => void;
  pendingPosition: string | null;
}

export default function Cell({
  cell,
  markers,
  onClick,
  pendingPosition,
}: Props) {
  const cellMarkers = markers.filter(
    marker => marker.position === cell.id
  );

  const isPending =
    pendingPosition === cell.id;

  const hasMarker = cellMarkers.length > 0;

  return (
    <button
      className={`cell ${hasMarker ? 'has-marker' : ''}`}
      onClick={() => onClick(cell.id)}
      disabled={hasMarker}
    >
      <span className="label">
        {cell.id}
      </span>

      {cellMarkers.map(marker => (
        <div
          key={marker.id}
          className={`marker ${marker.type}`}
        />
      ))}

      {isPending && (
        <div className="marker preview" />
      )}
    </button>
  );
}