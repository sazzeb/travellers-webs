import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from '@/components/ui/icon';
import { CountryFlag } from '@/components/ui/country-flag';

function searchable(name: string) {
  return name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

export function CountryPicker({
  countries,
  onAdd,
}: {
  countries: [string, string][];
  onAdd: (code: string) => void;
}) {
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);
  const term = searchable(query.trim());
  const matches = countries.filter(
    ([code, name]) => code.toLowerCase() === term || searchable(name).includes(term),
  );
  if (term) {
    const rank = ([code, name]: [string, string]) =>
      code.toLowerCase() === term ? 0 : searchable(name).startsWith(term) ? 1 : 2;
    matches.sort((a, b) => rank(a) - rank(b));
  }
  const highlighted = matches[active]?.[0];
  useEffect(() => {
    if (highlighted) list.current?.children[active]?.scrollIntoView?.({ block: 'nearest' });
  }, [active, highlighted]);

  function close() {
    setOpen(false);
    setQuery('');
    setActive(-1);
  }

  function choose(code: string) {
    onAdd(code);
    close();
  }

  return (
    <div className="sim-country">
      <label htmlFor={id}>Add a country</label>
      <div className="sim-country-input">
        <input
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={open ? id + '-list' : undefined}
          aria-autocomplete="list"
          aria-activedescendant={highlighted ? id + '-' + highlighted : undefined}
          autoComplete="off"
          spellCheck={false}
          placeholder="Select or type a country"
          value={query}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onBlur={close}
          onChange={(event) => {
            const value = event.target.value;
            setQuery(value);
            setOpen(true);
            setActive(value.trim() ? 0 : -1);
            if (list.current) list.current.scrollTop = 0;
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === 'Escape' && open) {
              event.preventDefault();
              close();
            } else if (event.key === 'Enter') {
              event.preventDefault();
              if (highlighted) choose(highlighted);
              else setOpen(true);
            } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault();
              setOpen(true);
              if (!matches.length) return;
              const next =
                event.key === 'ArrowDown'
                  ? (active + 1) % matches.length
                  : active <= 0
                    ? matches.length - 1
                    : active - 1;
              setActive(next);
            }
          }}
        />
        <Icon name="chevron" size={18} />
      </div>
      {open && (
        <div className="sim-country-menu">
          <div id={id + '-list'} role="listbox" aria-label="Countries" ref={list}>
            {matches.map(([code, name], index) => (
              <div
                key={code}
                id={id + '-' + code}
                role="option"
                aria-selected={index === active}
                onMouseDown={(event) => event.preventDefault()}
                onMouseMove={() => setActive(index)}
                onClick={() => choose(code)}
              >
                <CountryFlag code={code} />
                {name}
              </div>
            ))}
          </div>
          {!matches.length && (
            <div role="status">
              {countries.length ? 'No matching countries' : 'All countries added'}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
