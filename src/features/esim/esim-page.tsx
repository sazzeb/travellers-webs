'use client';
import { useState } from 'react';
import { PageHeading, Modal } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/icon';
import { photos } from '@/data/catalog';
import { useTravel } from '@/components/providers/travel-provider';
const coverage = {
  Local: [
    { name: 'Japan', flag: '🇯🇵', detail: 'From $7 · 3 GB' },
    { name: 'Spain', flag: '🇪🇸', detail: 'From $6 · 3 GB' },
    { name: 'France', flag: '🇫🇷', detail: 'From $7 · 3 GB' },
    { name: 'United States', flag: '🇺🇸', detail: 'From $8 · 3 GB' },
    { name: 'Mexico', flag: '🇲🇽', detail: 'From $9 · 3 GB' },
    { name: 'Portugal', flag: '🇵🇹', detail: 'From $6 · 3 GB' },
  ],
  Regional: [
    { name: 'Europe', flag: '🌍', detail: '35 countries · From $14' },
    { name: 'Asia Pacific', flag: '🌏', detail: '14 countries · From $18' },
  ],
  Global: [{ name: 'Global explorer', flag: '🌐', detail: '100+ destinations · From $25' }],
};
export function EsimPage() {
  const { notify } = useTravel();
  const [tab, setTab] = useState<keyof typeof coverage>('Local');
  const [country, setCountry] = useState('Japan');
  const [dialog, setDialog] = useState<'plans' | 'compatibility' | 'install' | null>(null);
  const [plan, setPlan] = useState('3 GB');
  const [device, setDevice] = useState('iPhone');
  const [installStep, setInstallStep] = useState(0);
  return (
    <div className="container">
      <PageHeading
        eyebrow="A little less roaming. A lot more exploring."
        title="Stay close. Go further."
      />
      <section className="esim-hero">
        <div className="esim-copy">
          <p className="eyebrow">
            <Icon name="wifi" /> TravelWise eSIM
          </p>
          <h1>
            Land with
            <br />
            <em>a connection.</em>
          </h1>
          <p className="muted mb-6">
            Find your way, message home, and make the most of every little detour.
          </p>
          <label>
            Where are you going?
            <select value={country} onChange={(e) => setCountry(e.target.value)}>
              {Object.values(coverage)
                .flat()
                .map((item) => (
                  <option key={item.name}>{item.name}</option>
                ))}
            </select>
          </label>
          <button className="button mt-5" onClick={() => setDialog('plans')}>
            View plans <Icon name="arrow" />
          </button>
          <button className="text-link block mt-5" onClick={() => setDialog('compatibility')}>
            Is my phone compatible? →
          </button>
        </div>
        <div
          className="esim-photo"
          style={{ backgroundImage: `url(${photos.tokyo})` }}
          role="img"
          aria-label="Tokyo city at night"
        >
          <div className="sim-overlay">
            <div>
              <p className="eyebrow">Ready when you land</p>
              <h3>Japan · 3 GB</h3>
              <p className="text-xs mt-2">30 days · Sample plan</p>
            </div>
            <strong className="text-3xl">$7</strong>
          </div>
        </div>
      </section>
      <section className="section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">One less thing to think about</p>
            <h2>A plan for wherever.</h2>
          </div>
          <div className="flex gap-2" role="group" aria-label="Coverage type">
            {Object.keys(coverage).map((name) => (
              <button
                key={name}
                className={`chip ${tab === name ? 'selected' : ''}`}
                aria-pressed={tab === name}
                onClick={() => setTab(name as keyof typeof coverage)}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
        <div className="country-grid">
          {coverage[tab].map((item) => (
            <button
              key={item.name}
              className="country-card"
              onClick={() => {
                setCountry(item.name);
                setDialog('plans');
              }}
            >
              <span className="flag" aria-hidden="true">
                {item.flag}
              </span>
              <span>
                <strong>{item.name}</strong>
                <small>{item.detail}</small>
              </span>
              <Icon name="arrow" style={{ marginLeft: 'auto' }} />
            </button>
          ))}
        </div>
        <p className="muted text-xs mt-5">
          Demo plans and prices. No mobile data service is sold or activated.
        </p>
      </section>
      <section className="section grid-two">
        <div>
          <p className="eyebrow">Good to know</p>
          <h2>A few little answers.</h2>
        </div>
        <div>
          {[
            [
              'What is an eSIM?',
              'A digital SIM lets compatible, unlocked devices connect to a mobile data plan without a physical card.',
            ],
            [
              'When should I install it?',
              'Follow your provider’s instructions. Installation and plan activation can have different timing rules.',
            ],
            [
              'Can I keep my usual number?',
              'Compatible dual-SIM devices can often keep your regular line enabled. Check your home carrier’s roaming charges.',
            ],
            [
              'What happens when I arrive?',
              'Select your travel data line and follow the provider’s roaming instructions. This demo does not create a real plan.',
            ],
          ].map(([question, answer]) => (
            <details className="faq" key={question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>
      {dialog && (
        <Modal
          title={
            dialog === 'plans'
              ? `${country}: choose a little connection`
              : dialog === 'compatibility'
                ? 'Check your device'
                : 'Your installation walkthrough'
          }
          onClose={() => setDialog(null)}
        >
          {dialog === 'plans' ? (
            <div className="form-stack">
              <p className="muted">
                Illustrative data-only plans. This walkthrough does not purchase or activate an
                eSIM.
              </p>
              {['3 GB', '5 GB', '10 GB'].map((size, index) => (
                <button
                  className={`option-card ${plan === size ? 'selected' : ''}`}
                  key={size}
                  onClick={() => setPlan(size)}
                >
                  <strong>{size}</strong>
                  <span>30 days · ${[7, 12, 20][index]}</span>
                  {plan === size && <Icon name="check" />}
                </button>
              ))}
              <button
                className="button"
                onClick={() => {
                  setDialog('install');
                  setInstallStep(0);
                }}
              >
                Preview setup
              </button>
            </div>
          ) : dialog === 'compatibility' ? (
            <div className="form-stack">
              <label>
                Your device
                <select value={device} onChange={(e) => setDevice(e.target.value)}>
                  <option>iPhone</option>
                  <option>Google Pixel</option>
                  <option>Samsung Galaxy</option>
                </select>
              </label>
              <div className="panel lilac">
                <h3>{device} compatibility checklist</h3>
                <p className="mt-4 muted">
                  Check your exact model and region in the manufacturer’s documentation. Your phone
                  must support eSIM and be carrier-unlocked. Look for “Add eSIM” in mobile network
                  settings.
                </p>
              </div>
              <button className="button" onClick={() => setDialog('plans')}>
                Explore demo plans
              </button>
            </div>
          ) : (
            <div className="form-stack">
              <p className="eyebrow">
                Step {installStep + 1} of 3 · {country} · {plan}
              </p>
              <h3>
                {['Before you begin', 'Add your travel line', 'Ready for arrival'][installStep]}
              </h3>
              <p className="muted">
                {
                  [
                    'Connect to reliable Wi-Fi and confirm that your device supports eSIM. A live provider would supply installation details after purchase.',
                    'Open your device’s cellular settings and follow your provider’s installation instructions. No QR code or activation profile is issued by this demo.',
                    'When you arrive, select the travel line for mobile data. Keep your home line’s data roaming off unless your carrier advises otherwise.',
                  ][installStep]
                }
              </p>
              <button
                className="button"
                onClick={() => {
                  if (installStep < 2) setInstallStep(installStep + 1);
                  else {
                    setDialog(null);
                    notify('Walkthrough complete. No eSIM has been activated.');
                  }
                }}
              >
                {installStep < 2 ? 'Continue' : 'Finish walkthrough'}
              </button>
              {installStep > 0 && (
                <button className="text-link" onClick={() => setInstallStep(installStep - 1)}>
                  ← Previous step
                </button>
              )}
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
