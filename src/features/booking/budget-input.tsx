import { useEffect, useState } from 'react';
import { currencyFormatter } from '@/lib/currency';
import { formatUsd } from './orders';

type Rates = Record<string, { rate: number; date: string }>;

export function BudgetInput({
  disabled,
  onAmount,
}: {
  disabled: boolean;
  onAmount: (cents: number) => void;
}) {
  const [rates, setRates] = useState<Rates>();
  const [currency, setCurrency] = useState('USD');
  const [amount, setAmount] = useState('');
  const [warning, setWarning] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/budget-rates', { signal: controller.signal })
      .then(async (response) => (response.ok ? response.json() : {}))
      .then((value) => setRates(value))
      .catch(() => {
        if (!controller.signal.aborted) setRates({});
      });
    return () => controller.abort();
  }, []);

  const exchange = rates?.[currency];
  const rate = exchange?.rate ?? 1;
  const format = currencyFormatter(currency);
  const digits = format.resolvedOptions().maximumFractionDigits ?? 2;
  const step = 10 ** -digits;
  const scale = 10 ** Math.round(Math.log10(rate));
  function change(value: string, code = currency) {
    setAmount(value);
    const conversion = code === 'USD' ? 1 : rates?.[code]?.rate;
    const precision = currencyFormatter(code).resolvedOptions().maximumFractionDigits ?? 2;
    const valid = conversion && Number(Number(value).toFixed(precision)) === Number(value);
    const cents = valid ? Math.round((Number(value) * 100) / conversion) : 0;
    const inRange = cents >= 100 && cents <= 500000;
    setWarning(
      !value || inRange
        ? ''
        : !valid
          ? precision
            ? `Use up to ${precision} decimal places for ${code}.`
            : `Use a whole number for ${code}.`
          : 'Enter an amount within the USD deposit limits.',
    );
    onAmount(inRange ? cents : 0);
  }
  return (
    <div className="budget-input">
      <div className="budget-fields">
        <label>
          Amount ({currency})
          <input
            type="number"
            required
            disabled={disabled}
            min={step}
            step={step}
            placeholder={digits ? (0).toFixed(digits) : '0'}
            value={amount}
            onChange={(e) => change(e.target.value)}
          />
        </label>
        <label>
          Currency
          <select
            disabled={disabled || !rates}
            value={currency}
            onChange={(e) => {
              setCurrency(e.target.value);
              change(amount, e.target.value);
            }}
          >
            <option>USD</option>
            {Object.keys(rates ?? {})
              .sort()
              .map((code) => (
                <option key={code}>{code}</option>
              ))}
          </select>
        </label>
      </div>
      <div className="budget-presets">
        {[25, 50, 100, 250].map((n) => {
          const value = Number((n * scale).toFixed(digits));
          return (
            <button
              type="button"
              key={n}
              disabled={disabled}
              aria-pressed={Number(amount) === value}
              onClick={() => change(String(value))}
            >
              {format.format(value)}
            </button>
          );
        })}
      </div>
      <small>
        Wallet deposits: {formatUsd(100)}–{formatUsd(500000)} USD.
      </small>
      {warning && <small role="alert">{warning}</small>}
      {exchange && (
        <small>
          1 USD = {exchange.rate} {currency} · Frankfurter, {exchange.date}. This estimates your USD
          wallet credit. Stripe or your bank may use a different rate and fees.
        </small>
      )}
      {rates && !Object.keys(rates).length && (
        <small>Exchange rates unavailable. Enter your budget in USD.</small>
      )}
    </div>
  );
}
