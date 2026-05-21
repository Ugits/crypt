interface Props {
  text: string;
}

export default function Instructions({
  text,
}: Props) {
  return (
    <div className="instructions">
      <h2>{text}</h2>
    </div>
  );
}