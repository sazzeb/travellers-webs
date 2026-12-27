import type { PanelProps } from './section-props';
import { useBudget } from '../booking/wallet-context';
import { WalletPayments } from '../booking/payment-panel';
import {
  SectionCard,
  SettingsRow,
  SectionColumns,
  SettingsOptions,
  createSettingsDialog,
} from './section-controls';
import { useState, type ReactNode } from 'react';
import { plannerAmount } from './planner';

const categories = ['Food', 'Transport', 'Activities', 'Other'];

export function WalletSection({
  account,
  data,
  edit,
  today,
  children,
  goalEditor,
}: PanelProps & { goalEditor: ReactNode }) {
  const [wallet, setWallet] = useState('Spending');
  const [filter, setFilter] = useState('All');
  const prefs = data.preferences;
  const amount = plannerAmount(data.hidden);
  const budget = useBudget(data.spent);
  const record = (bill: boolean) =>
    createSettingsDialog(
      bill ? '+ Bill' : '+ Expense',
      bill ? 'Add bill' : 'Add expense',
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const entry = {
            name: String(f.get('name')),
            amount: Math.round(Number(f.get('price')) * 100),
            date: String(f.get('date')),
          };
          if (bill)
            edit({ bills: [...data.bills, entry].sort((a, b) => a.date.localeCompare(b.date)) });
          else
            edit({
              expenses: [{ ...entry, category: String(f.get('category')) }, ...data.expenses],
              spent: data.spent + entry.amount,
            });
          e.currentTarget.reset();
        }}
      >
        <label>
          Name
          <input required name="name" maxLength={80} />
        </label>
        <label>
          Amount (USD)
          <input required type="number" min=".01" step=".01" name="price" />
        </label>
        <label>
          Date
          <input required name="date" type="date" defaultValue={today} />
        </label>
        {!bill && (
          <label>
            Category
            <select name="category">
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        )}
        <button className="tw-btn">Save</button>
      </form>,
    );
  const list = data.expenses.filter((x) => filter === 'All' || x.category === filter);
  return (
    <>
      <SettingsOptions
        labels={['Spending', 'Bills', 'Savings goals']}
        selected={[wallet]}
        choose={setWallet}
      />
      <SectionColumns
        left={
          <>
            {children}
            {wallet === 'Spending' ? (
              <SectionCard title="Transactions" action={record(false)}>
                <SettingsOptions
                  labels={['All', ...categories]}
                  selected={[filter]}
                  choose={setFilter}
                />
                {list.map((x, i) => (
                  <SettingsRow
                    key={i}
                    title={x.name}
                    info={x.date + ' · ' + x.category}
                    icon="wallet"
                  >
                    {amount(x.amount)}
                  </SettingsRow>
                ))}
                {!list.length && <p>No expenses in this category.</p>}
              </SectionCard>
            ) : wallet === 'Bills' ? (
              <SectionCard title="Upcoming bills" action={record(true)}>
                {data.bills.map((x, i) => (
                  <SettingsRow key={i} title={x.name} info={x.date + ' · ' + amount(x.amount)}>
                    <button
                      className="account-control"
                      onClick={() =>
                        edit({
                          bills: data.bills.filter((_, j) => i !== j),
                          spent: data.spent + x.amount,
                          expenses: [{ ...x, date: today, category: 'Other' }, ...data.expenses],
                        })
                      }
                    >
                      Mark paid
                    </button>
                  </SettingsRow>
                ))}
                {!data.bills.length && <p>All caught up.</p>}
              </SectionCard>
            ) : (
              <SectionCard title="Next trip fund" action={goalEditor}>
                <p>
                  {budget ? amount(Math.max(0, budget.remaining)) : '—'} of{' '}
                  {amount(Number(prefs['Savings goal (USD)'] || 0) * 100)}
                </p>
              </SectionCard>
            )}
          </>
        }
        right={
          <>
            <WalletPayments user={account.id} hidden={data.hidden} />
            <SectionCard title="Spending by category">
              {categories.map((c) => {
                const total = data.expenses
                  .filter((x) => x.category === c)
                  .reduce((s, x) => s + x.amount, 0);
                return (
                  <div className="account-meter" key={c}>
                    <div className="tw-between">
                      {c}
                      <b>{amount(total)}</b>
                    </div>
                    <progress max={Math.max(1, data.spent)} value={data.hidden ? 0 : total} />
                  </div>
                );
              })}
            </SectionCard>
          </>
        }
      />
    </>
  );
}
