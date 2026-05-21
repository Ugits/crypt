interface Props {
  text: string;
  isError?: boolean;
}

export default function Instructions({
  text,
  isError,
}: Props) {
  return (
    <div className={`instructions ${isError ? "error" : ""}`}>
      <h2>{text}</h2>
    </div>
  );
}