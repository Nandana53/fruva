// Splits text into letters so each can react to the cursor.
export default function Fx({ children }) {
  return (
    <span aria-label={children}>
      {children.split(' ').map((w, i) => (
        <span key={i} aria-hidden="true">{i > 0 && ' '}<span className="word">{[...w].map((c, j) => <span className="ch" key={j}>{c}</span>)}</span></span>
      ))}
    </span>
  );
}
