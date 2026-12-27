export type UsageAllowance = {
  simulated?: boolean;
  type: 'DATA' | 'VOICE' | 'SMS';
  unit: 'MB' | 'BYTES' | 'MINS' | 'SMS';
  service?: string;
  description?: string;
  amount?: number;
  initialAmount?: number | null;
  remainingAmount?: number | null;
  unlimited?: boolean;
};
export type EsimPlan = {
  test?: boolean;
  code: string;
  name: string;
  days: number;
  countries: string[];
  networks: Record<string, string[]>;
  networkSpeeds?: Record<string, Record<string, string[]>>;
  possibleNetworks?: Record<string, Record<string, string[]>>;
  detailed?: boolean;
  speeds?: string[];
  price?: { currency: string; amount: number } | null;
  autorenew?: boolean | null;
  billingType?: string;
  profileName?: string;
  allowances: UsageAllowance[];
  autostart?: boolean | null;
};
export type PricedPlan = EsimPlan & { price: NonNullable<EsimPlan['price']> };

export function hasPrice(plan: EsimPlan): plan is PricedPlan {
  return (
    !!plan.price &&
    /^[A-Z]{3}$/.test(plan.price.currency) &&
    Number.isFinite(plan.price.amount) &&
    plan.price.amount > 0
  );
}
const pricingError = 'Could not verify plan prices. Select Find plans to try again.';
export type EsimPlanSearch = { plans: PricedPlan[]; nearby: string[] };

export async function findPlans(route: {
  test?: boolean;
  countries: string[];
  days: number;
  voice: boolean;
  sms?: boolean;
}): Promise<EsimPlanSearch> {
  async function load() {
    const response = await carrier<EsimPlan[] | { plans: EsimPlan[]; nearby: string[] }>(
      '/plans?fallback=true',
      route,
    );
    return Array.isArray(response) ? { plans: response, nearby: [] } : response;
  }
  let results = await load();
  // Recover once from a server still returning the old, unpriced catalogue.
  if (results.plans.some((plan) => !hasPrice(plan))) {
    results = await load();
  }
  const priced = results.plans.filter(hasPrice);
  if (results.plans.length && !priced.length) throw new Error(pricingError);
  return { plans: priced, nearby: results.nearby };
}
export type EsimBundle = {
  order?: string;
  code: string;
  state: string;
  starts?: string;
  ends?: string;
  meters: UsageAllowance[];
};
export type EsimProfile = {
  id: string;
  suffix: string;
  synced?: string;
  audio_mb: number;
  video_mb: number;
  readings_at?: string;
  snapshot?: {
    state: string;
    installation: string;
    number?: string;
    bundles: EsimBundle[];
    location?: { country: string; network?: string; seen?: string };
  };
};
export type EsimReceipt = {
  method?: string;
  id: string;
  amount: number;
  created: string;
  status: string;
  profile?: string;
  plan: EsimPlan;
  traceable: boolean;
};
export type EsimAccount = {
  test?: boolean;
  countries: Record<string, string>;
  profiles: EsimProfile[];
  orders: EsimReceipt[];
  sales: boolean;
  connected: boolean;
};
export type EsimQuote = { id: string; amount: number; balance: number; expires: string };
export type EsimInstallation = {
  smdpAddress?: string;
  matchingId?: string;
  appleInstallUrl?: string;
  androidInstallUrl?: string;
};

export function carrier(path: '/service' | '/media', body: unknown): Promise<void>;

export function carrier<T>(path?: string, body?: unknown): Promise<T>;

export async function carrier(path = '', body?: unknown): Promise<unknown> {
  const response = await fetch('/api/platform/api/v1/trips/esim' + path, {
    cache: 'no-store',
    ...(body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      : {}),
  });
  if (!response.ok) {
    if (path.split('?')[0] === '/plans' && response.status >= 500) throw new Error(pricingError);
    const messages: Record<number, string> = {
      401: 'Sign in again to manage your eSIM.',
      402: 'Add funds to your wallet before purchasing.',
      404: 'This eSIM is not available for this account.',
      409: 'The order or profile changed. Refresh and review before continuing.',
      412: 'This plan is incompatible with that eSIM. Choose another plan or a new line.',
      422: 'Check your countries, duration and plan.',
      429: 'Too many requests. Try again later.',
    };
    throw new Error(
      messages[response.status] ?? 'Carrier unavailable. Refresh your account before retrying.',
    );
  }
  return response.status === 204 ? undefined : response.json();
}

export const formatPlanPrice = (cents: number) => 'USD ' + (cents / 100).toFixed(2);

export function formatQuantity(value: number, unit: string): string {
  if (unit === 'BYTES') return formatQuantity(value / 1_000_000, 'MB');
  return (
    new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(
      unit === 'MB' && value >= 1000 ? value / 1000 : value,
    ) +
    ' ' +
    (unit === 'MB' && value >= 1000 ? 'GB' : unit === 'MINS' ? 'min' : unit)
  );
}

export function describeAllowance(allowance: UsageAllowance) {
  const type =
    allowance.type === 'VOICE'
      ? 'voice'
      : allowance.type === 'DATA'
        ? 'data'
        : allowance.unlimited || allowance.amount == null
          ? 'SMS'
          : '';
  return [
    allowance.unlimited
      ? 'Unlimited'
      : allowance.amount != null
        ? formatQuantity(allowance.amount, allowance.unit)
        : '',
    type,
    allowance.service === 'ROAMING' ? '(roaming)' : '',
    allowance.simulated ? '(simulated)' : '',
  ]
    .filter(Boolean)
    .join(' ');
}

export function currentBundles(profile: EsimProfile) {
  return (
    profile.snapshot?.bundles
      .filter(
        (bundle) =>
          ['active', 'queued'].includes(bundle.state) &&
          (!bundle.ends || Date.parse(bundle.ends) > Date.now()),
      )
      .sort((left, right) => Number(right.state === 'active') - Number(left.state === 'active')) ??
    []
  );
}

export function getRemainingData(profile: EsimProfile) {
  return currentBundles(profile)
    .flatMap((bundle) => bundle.meters)
    .find(
      (meter) =>
        meter.type === 'DATA' &&
        (meter.unit === 'MB' || meter.unit === 'BYTES') &&
        (meter.unlimited || (meter.remainingAmount != null && meter.remainingAmount >= 0)),
    );
}

export function getLineCoverage(account: EsimAccount, profile: EsimProfile) {
  const codes = new Set(currentBundles(profile).map((bundle) => bundle.code));
  return [
    ...new Map(
      account.orders
        .filter(
          (order) =>
            order.profile === profile.id &&
            order.status === 'confirmed' &&
            codes.has(order.plan.code),
        )
        .map((order) => [order.plan.code, order.plan]),
    ).values(),
  ];
}
