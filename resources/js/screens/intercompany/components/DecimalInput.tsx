import { useState } from 'react';

/** Texto en vez de type=number: con lang=es y step el navegador reinterpreta enteros como decimales. */
function parseDecimal(raw: string, decimals: number): number | null {
  const text = raw.trim();
  if (text === '') {
    return 0;
  }
  if (!new RegExp(`^\\d*[.,]?\\d{0,${decimals}}$`).test(text)) {
    return null;
  }
  const amount = Number(text.replace(',', '.'));

  return Number.isFinite(amount) && amount >= 0 ? amount : null;
}

type DecimalInputProps = {
  id: string;
  value: number;
  decimals?: number;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
  onChange: (value: number) => void;
};

export function DecimalInput({
  id,
  value,
  decimals = 2,
  disabled = false,
  className = 'form-control form-control-solid',
  ariaLabel,
  onChange,
}: DecimalInputProps) {
  const [text, setText] = useState(value === 0 ? '' : String(value));

  return (
    <input
      id={id}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      className={className}
      aria-label={ariaLabel}
      value={text}
      disabled={disabled}
      placeholder="0"
      onChange={(e) => {
        const next = e.target.value;
        const amount = parseDecimal(next, decimals);
        if (amount === null) {
          return;
        }
        setText(next);
        onChange(amount);
      }}
    />
  );
}
