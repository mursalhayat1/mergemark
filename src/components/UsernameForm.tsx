import { useId, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { parseLoginInput } from '../../shared/scoring.js';
import { btnPrimary } from './ui';

export function UsernameForm({ initial = '', compact = false }: { initial?: string; compact?: boolean }) {
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const id = useId();

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const { login, error: problem } = parseLoginInput(value);
    if (!login) {
      setError(problem);
      return;
    }
    setError(null);
    navigate(`/u/${login}`);
  };

  return (
    <form onSubmit={onSubmit} noValidate className="w-full">
      <label htmlFor={id} className={compact ? 'sr-only' : 'mb-2 block text-sm font-semibold text-ink'}>
        GitHub username
      </label>
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <div
          className={`flex min-w-0 flex-1 items-center rounded-md border bg-card transition-colors focus-within:border-ink ${
            error ? 'border-seal' : 'border-rule'
          }`}
        >
          <span className="pl-3.5 font-mono text-[15px] text-muted select-none" aria-hidden="true">
            github.com/
          </span>
          <input
            id={id}
            type="text"
            name="username"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              if (error) setError(null);
            }}
            placeholder="username"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            className="min-h-12 w-full min-w-0 rounded-md bg-transparent py-2.5 pr-3.5 pl-0.5 font-mono text-[15px] text-ink placeholder:text-muted/60 focus:outline-none"
          />
        </div>
        <button type="submit" className={`${btnPrimary} min-h-12 shrink-0`}>
          Compute score
          <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-2 text-sm font-medium text-seal-deep">
          {error}
        </p>
      ) : null}
    </form>
  );
}
