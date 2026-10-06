import { type ReactNode, useEffect, useRef } from 'react';

interface Props {
  id: string;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  children?: ReactNode;
}

/** The answer box every problem uses: a percentage, typed as a number. */
export function AnswerField({ id, value, onChange, disabled, children }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!disabled) ref.current?.focus({ preventScroll: true });
  }, [disabled]);

  return (
    <div className="field">
      <label htmlFor={id}>Your answer</label>
      <div className="answer-row">
        <div className="answer-box">
          <input
            ref={ref}
            id={id}
            inputMode="decimal"
            autoComplete="off"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            disabled={disabled}
            aria-describedby={`${id}-help`}
          />
          <span className="unit" aria-hidden="true">
            %
          </span>
        </div>
        {children}
      </div>
      <span className="help" id={`${id}-help`}>
        As a percentage, to one decimal place.
      </span>
    </div>
  );
}
