interface Props {
  text: string;
  onConfirm: () => void;
  onCancel: () => void;
  showConfirm: boolean;
}

export default function Instructions({
  text,
  onConfirm,
  onCancel,
  showConfirm,
}: Props) {
  return (
    <div className="instructions">
      <h2>{text}</h2>

      {showConfirm && (
        <div className="actions">
          <button onClick={onConfirm}>
            Yes
          </button>

          <button onClick={onCancel}>
            No
          </button>
        </div>
      )}
    </div>
  );
}