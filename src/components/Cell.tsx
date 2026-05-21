import type { CellData, Marker } from "../logic/types";

interface Props {
  cell: CellData;
  markers: Marker[];
  onClick: (id: string) => void;
  disabledPlacement?: boolean;
}

export default function Cell({
  cell,
  markers,
  onClick,
  disabledPlacement,
}: Props) {
  const cellMarkers = markers.filter(
    marker => marker.position === cell.id
  );

  return (
    <button
      className={`cell ${disabledPlacement ? "disabled-placement" : ""}`}
      data-cell-id={cell.id}
      onClick={() => onClick(cell.id)}
    >


      {cellMarkers.map(marker => (
        <div
          key={marker.id}
          className={`marker ${marker.type}${marker.variant ? ` path-${marker.variant}` : ''}`}
        />
      ))}
    </button>
  );
}