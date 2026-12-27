import { formatQuantity, type UsageAllowance } from './carrier';

export function UsageMeter({ meter: m }: { meter: UsageAllowance }) {
  const initial = m.initialAmount,
    left = m.remainingAmount;
  const used =
    left != null && initial != null && initial >= left && left >= 0 ? initial - left : null;
  return (
    <div className="sim-meter">
      <strong>
        {m.type === 'VOICE' ? 'Voice' : m.type === 'DATA' ? 'Data' : 'SMS'}{' '}
        {m.service === 'ROAMING' ? '· Roaming' : ''}
      </strong>
      {m.description && <small>{m.description}</small>}
      {m.unlimited ? (
        <p>Unlimited</p>
      ) : (
        <>
          <p>
            {used !== null && formatQuantity(used, m.unit) + ' used · '}
            {left != null && left >= 0
              ? formatQuantity(left, m.unit) + ' remaining'
              : 'Remaining usage not reported'}
          </p>
          {initial != null && initial > 0 && used !== null && (
            <progress value={used} max={initial} aria-label={m.type + ' used'} />
          )}
        </>
      )}
    </div>
  );
}
