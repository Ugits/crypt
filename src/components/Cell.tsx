import type { CellData, Marker } from "../logic/types";

interface Props {
  cell: CellData;
  markers: Marker[];
  onClick: (id: string) => void;
}

export default function Cell({
  cell,
  markers,
  onClick,
}: Props) {
  const cellMarkers = markers.filter(
    marker => marker.position === cell.id
  );

  return (
    <button
      className="cell"
      onClick={() => onClick(cell.id)}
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
    </button>
  );
}