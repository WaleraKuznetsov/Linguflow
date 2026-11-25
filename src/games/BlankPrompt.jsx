export default function BlankPrompt({ text, className = '' }) {
  const parts = String(text).split('___');
  return (
    <h2 className={`text-2xl sm:text-3xl font-black text-foreground leading-snug text-center ${className}`}>
      {parts.map((part, index) => (
        <span key={index}>
          {part}
          {index < parts.length - 1 && (
            <span className="inline-block min-w-20 border-b-4 border-primary/60 align-baseline mx-1">
              &nbsp;
            </span>
          )}
        </span>
      ))}
    </h2>
  );
}
