type KeenIconProps = {
  className: string;
  paths?: number;
};

export function KeenIcon({ className, paths = 2 }: KeenIconProps) {
  const spans = Array.from({ length: paths }, (_, index) => index + 1);

  return (
    <i className={className}>
      {spans.map((n) => (
        <span key={n} className={`path${n}`} />
      ))}
    </i>
  );
}
