import React, { useEffect, useMemo, useState } from 'react';
import { getTodayLocalDate } from '../utils/date';
import {
  compileMealGroceries,
  createGrocery,
  createMeal,
  createMoneyAccount,
  createMoneyTransaction,
  createSavingsGoal,
  deleteGrocery,
  deleteMeal,
  deleteMoneyTransaction,
  fetchGroceries,
  fetchMeals,
  fetchMoneyAccounts,
  fetchMoneyBudgets,
  fetchMoneyTransactions,
  fetchSavingsGoals,
  updateGrocery,
  updateSavingsGoal,
  upsertMoneyBudget,
  type GroceryItem,
  type MealPlanItem,
  type MoneyAccount,
  type MoneyBudget,
  type MoneyTransaction,
  type SavingsGoal,
} from '../api/hybrid';

interface HomeMoneyViewProps {
  showToast: (text: string, type?: 'success' | 'info') => void;
}

const formatInr = (val: number) =>
  `₹${val.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

export const HomeMoneyView: React.FC<HomeMoneyViewProps> = ({ showToast }) => {
  const [subTab, setSubTab] = useState<'money' | 'meals' | 'groceries'>('money');
  const [showForms, setShowForms] = useState(false);
  const today = getTodayLocalDate();
  const currentMonth = today.slice(0, 7);

  // Money state
  const [accounts, setAccounts] = useState<MoneyAccount[]>([]);
  const [txs, setTxs] = useState<MoneyTransaction[]>([]);
  const [budgets, setBudgets] = useState<MoneyBudget[]>([]);
  const [savings, setSavings] = useState<SavingsGoal[]>([]);

  // Account form
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<'cash' | 'bank' | 'upi'>('bank');
  const [accBalance, setAccBalance] = useState('0');

  // Transaction form
  const [txAccountId, setTxAccountId] = useState<string>('');
  const [txType, setTxType] = useState<'expense' | 'income'>('expense');
  const [txAmount, setTxAmount] = useState('');
  const [txCategory, setTxCategory] = useState('Food');
  const [txDesc, setTxDesc] = useState('');

  // Budget & Savings form
  const [budgetCat, setBudgetCat] = useState('Food');
  const [budgetLimit, setBudgetLimit] = useState('');
  const [sgTitle, setSgTitle] = useState('');
  const [sgTarget, setSgTarget] = useState('');

  // Meals & Groceries state
  const [meals, setMeals] = useState<MealPlanItem[]>([]);
  const [mealDate, setMealDate] = useState(today);
  const [mealSlot, setMealSlot] = useState<'breakfast' | 'lunch' | 'dinner' | 'snack'>('lunch');
  const [mealTitle, setMealTitle] = useState('');
  const [mealIngredients, setMealIngredients] = useState('');

  const [groceries, setGroceries] = useState<GroceryItem[]>([]);
  const [groceryName, setGroceryName] = useState('');
  const [groceryQty, setGroceryQty] = useState('');

  const reloadMoney = async () => {
    const [accs, transactions, bgs, sgs] = await Promise.all([
      fetchMoneyAccounts(),
      fetchMoneyTransactions(currentMonth),
      fetchMoneyBudgets(currentMonth),
      fetchSavingsGoals(),
    ]);
    setAccounts(accs);
    setTxs(transactions);
    setBudgets(bgs);
    setSavings(sgs);
    if (!txAccountId && accs.length > 0) {
      setTxAccountId(String(accs[0].id));
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchMoneyAccounts(),
      fetchMoneyTransactions(currentMonth),
      fetchMoneyBudgets(currentMonth),
      fetchSavingsGoals(),
      fetchMeals(),
      fetchGroceries(),
    ])
      .then(([accs, transactions, bgs, sgs, mls, grs]) => {
        if (!active) return;
        setAccounts(accs);
        setTxs(transactions);
        setBudgets(bgs);
        setSavings(sgs);
        setMeals(mls);
        setGroceries(grs);
        if (accs.length > 0) setTxAccountId(String(accs[0].id));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [currentMonth]);

  const totalBalance = useMemo(
    () => accounts.reduce((sum, a) => sum + a.balance, 0),
    [accounts],
  );
  const monthExpense = useMemo(
    () => txs.filter((t) => t.tx_type === 'expense').reduce((s, t) => s + t.amount, 0),
    [txs],
  );
  const monthIncome = useMemo(
    () => txs.filter((t) => t.tx_type === 'income').reduce((s, t) => s + t.amount, 0),
    [txs],
  );
  const totalBudgetLimit = useMemo(
    () => budgets.reduce((s, b) => s + b.limit_amount, 0),
    [budgets],
  );

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accName.trim()) return;
    try {
      const created = await createMoneyAccount({
        name: accName.trim(),
        account_type: accType,
        balance: Number(accBalance || 0),
        currency: 'INR',
      });
      setAccounts((prev) => [...prev, created]);
      setTxAccountId(String(created.id));
      setAccName('');
      setAccBalance('0');
      showToast('Account added');
    } catch {
      showToast('Failed to add account', 'info');
    }
  };

  const handleCreateTx = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(txAmount);
    if (!txAccountId || !amt || amt <= 0) return;
    try {
      await createMoneyTransaction({
        account_id: Number(txAccountId),
        tx_type: txType,
        amount: amt,
        category: txCategory.trim() || 'General',
        description: txDesc.trim() || undefined,
        tx_date: today,
      });
      setTxAmount('');
      setTxDesc('');
      await reloadMoney();
      showToast(`${txType === 'expense' ? 'Expense' : 'Income'} logged`);
    } catch {
      showToast('Failed to log transaction', 'info');
    }
  };

  const handleUpsertBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    const lim = Number(budgetLimit);
    if (!budgetCat.trim() || !lim || lim <= 0) return;
    try {
      await upsertMoneyBudget({
        category: budgetCat.trim(),
        month_key: currentMonth,
        limit_amount: lim,
      });
      setBudgetLimit('');
      await reloadMoney();
      showToast('Budget updated');
    } catch {
      showToast('Failed to save budget', 'info');
    }
  };

  const handleAddSavingsGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number(sgTarget);
    if (!sgTitle.trim() || !target || target <= 0) return;
    try {
      const created = await createSavingsGoal({
        title: sgTitle.trim(),
        target_amount: target,
      });
      setSavings((prev) => [...prev, created]);
      setSgTitle('');
      setSgTarget('');
      showToast('Savings goal added');
    } catch {
      showToast('Failed to create savings goal', 'info');
    }
  };

  const handleAddMeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mealTitle.trim()) return;
    try {
      const created = await createMeal({
        meal_date: mealDate,
        meal_slot: mealSlot,
        title: mealTitle.trim(),
        ingredients: mealIngredients
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setMeals((prev) => [...prev, created]);
      setMealTitle('');
      setMealIngredients('');
      showToast('Meal planned');
    } catch {
      showToast('Failed to save meal', 'info');
    }
  };

  const handleCompileGroceries = async (mealId: number) => {
    try {
      const added = await compileMealGroceries(mealId);
      const latest = await fetchGroceries();
      setGroceries(latest);
      showToast(`Added ${added.length} ingredient(s) to Grocery List`);
    } catch {
      showToast('Could not compile groceries', 'info');
    }
  };

  const handleAddGrocery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groceryName.trim()) return;
    try {
      const created = await createGrocery({
        name: groceryName.trim(),
        quantity: groceryQty.trim() || undefined,
      });
      setGroceries((prev) => [created, ...prev]);
      setGroceryName('');
      setGroceryQty('');
    } catch {
      showToast('Failed to add grocery item', 'info');
    }
  };

  const pendingGroceries = groceries.filter((g) => !g.checked);
  const todayMeals = meals.filter((m) => m.meal_date === today);

  return (
    <div className="max-w-6xl mx-auto flex flex-col gap-gutter-lg">
      {/* Burnt-Orange Gradient Header */}
      <header
        aria-label="Money and household header"
        className="bg-gradient-to-r from-accent-deep via-accent-deep to-sidebar text-on-accent-deep rounded-xl px-gutter-lg py-gutter-lg lg:px-gutter-xl flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-lg"
      >
        <div className="flex flex-col gap-gutter-xs max-w-xl">
          <span className="font-mono text-mono-sm text-on-accent-deep uppercase tracking-wider tabular-nums">
            {currentMonth} · Household &amp; Cashflow
          </span>
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-on-accent-deep text-balance">
            Money &amp; Kitchen
          </h1>
          <p className="font-body text-body-md text-on-accent-deep text-pretty tabular-nums">
            {formatInr(monthExpense)} spent{totalBudgetLimit > 0 ? ` of ${formatInr(totalBudgetLimit)} monthly plan` : ''} · Balance {formatInr(totalBalance)} · {pendingGroceries.length} grocery items queued.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
          <button
            type="button"
            onClick={() => setSubTab('groceries')}
            className="inline-flex items-center gap-gutter-xs bg-sidebar-surface text-on-sidebar border border-sidebar-border font-label text-label-sm px-gutter-md py-2.5 rounded-full hover:bg-sidebar transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">shopping_cart</span>
            <span>Add Grocery</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSubTab('money');
              setShowForms((v) => !v);
            }}
            className="inline-flex items-center justify-center gap-gutter-sm bg-surface text-on-surface font-label text-label-lg px-gutter-lg py-2.5 rounded-full hover:bg-surface-subtle transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px] text-accent-text" aria-hidden="true">add</span>
            <span>{showForms ? 'Hide Forms' : 'Log Expense'}</span>
          </button>
        </div>
      </header>

      {/* Money Sub-Navigation Tabs */}
      <nav aria-label="Money sub-views" className="flex flex-wrap items-center justify-between gap-gutter-md border-b border-outline pb-gutter-sm">
        <div className="flex flex-wrap items-center gap-gutter-xs" role="tablist">
          {(
            [
              { id: 'money', label: 'Overview', icon: 'account_balance_wallet' },
              { id: 'meals', label: 'Meals', icon: 'restaurant' },
              { id: 'groceries', label: 'Groceries', icon: 'local_grocery_store', count: pendingGroceries.length },
            ] as const
          ).map((t) => {
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(t.id)}
                className={
                  active
                    ? 'inline-flex items-center gap-gutter-xs bg-sidebar text-on-sidebar font-label text-label-sm px-gutter-md py-2 rounded-full'
                    : 'inline-flex items-center gap-gutter-xs text-on-surface-muted hover:text-on-surface hover:bg-surface-subtle font-label text-label-sm px-gutter-md py-2 rounded-full'
                }
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">{t.icon}</span>
                <span>{t.label}</span>
                {'count' in t && t.count > 0 && (
                  <span className={`font-mono text-mono-sm tabular-nums ${active ? 'text-accent' : 'text-accent-text'}`}>
                    {t.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <span className="font-mono text-mono-sm text-status-calm-text bg-status-calm-bg px-gutter-md py-1 rounded-full tabular-nums">
          Income {formatInr(monthIncome)} · Balance {formatInr(totalBalance)}
        </span>
      </nav>

      {/* Overview Tab — Exact Stitch 65% / 35% Layout */}
      {subTab === 'money' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          {/* LEFT 8 COLS: Monthly Envelopes + Recent Activity + Quick Entry Forms */}
          <div className="lg:col-span-8 flex flex-col gap-gutter-lg">
            {showForms && (
              <section className="bg-surface border border-outline rounded-xl p-gutter-lg flex flex-col gap-gutter-lg">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
                  <form className="flex flex-col gap-gutter-sm" onSubmit={handleCreateTx}>
                    <h3 className="font-title text-title-md text-on-surface">Log Transaction</h3>
                    <div className="grid grid-cols-2 gap-gutter-xs">
                      <select
                        className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md"
                        value={txAccountId}
                        onChange={(e) => setTxAccountId(e.target.value)}
                      >
                        <option value="">Account…</option>
                        {accounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name} ({formatInr(a.balance)})
                          </option>
                        ))}
                      </select>
                      <select
                        className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md"
                        value={txType}
                        onChange={(e) => setTxType(e.target.value as 'expense' | 'income')}
                      >
                        <option value="expense">Expense</option>
                        <option value="income">Income</option>
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-gutter-xs">
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md"
                        value={txAmount}
                        onChange={(e) => setTxAmount(e.target.value)}
                        placeholder="Amount (₹)"
                        required
                      />
                      <input
                        type="text"
                        className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md"
                        value={txCategory}
                        onChange={(e) => setTxCategory(e.target.value)}
                        placeholder="Category"
                      />
                    </div>
                    <input
                      type="text"
                      className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md"
                      value={txDesc}
                      onChange={(e) => setTxDesc(e.target.value)}
                      placeholder="Note (optional)"
                    />
                    <button
                      type="submit"
                      disabled={!txAccountId}
                      className="bg-sidebar text-on-sidebar font-label text-label-sm px-gutter-md py-2 rounded-full self-start"
                    >
                      Save Transaction
                    </button>
                  </form>

                  <div className="flex flex-col gap-gutter-md">
                    <form className="flex flex-col gap-gutter-sm" onSubmit={handleCreateAccount}>
                      <h3 className="font-title text-title-md text-on-surface">Add Account</h3>
                      <div className="grid grid-cols-3 gap-gutter-xs">
                        <input
                          type="text"
                          className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md"
                          value={accName}
                          onChange={(e) => setAccName(e.target.value)}
                          placeholder="HDFC UPI"
                          required
                        />
                        <select
                          className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md"
                          value={accType}
                          onChange={(e) => setAccType(e.target.value as 'cash' | 'bank' | 'upi')}
                        >
                          <option value="bank">Bank</option>
                          <option value="upi">UPI</option>
                          <option value="cash">Cash</option>
                        </select>
                        <input
                          type="number"
                          className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md"
                          value={accBalance}
                          onChange={(e) => setAccBalance(e.target.value)}
                          placeholder="₹0"
                        />
                      </div>
                      <button
                        type="submit"
                        className="bg-surface-subtle border border-outline text-on-surface font-label text-label-sm px-gutter-md py-1.5 rounded-full self-start"
                      >
                        + Add Account
                      </button>
                    </form>

                    <form className="flex flex-col gap-gutter-sm" onSubmit={handleUpsertBudget}>
                      <h3 className="font-title text-title-md text-on-surface">Set Envelope Budget</h3>
                      <div className="grid grid-cols-2 gap-gutter-xs">
                        <input
                          type="text"
                          className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md"
                          value={budgetCat}
                          onChange={(e) => setBudgetCat(e.target.value)}
                          placeholder="Category"
                          required
                        />
                        <input
                          type="number"
                          min="1"
                          className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md"
                          value={budgetLimit}
                          onChange={(e) => setBudgetLimit(e.target.value)}
                          placeholder="Limit (₹)"
                          required
                        />
                      </div>
                      <button
                        type="submit"
                        className="bg-surface-subtle border border-outline text-on-surface font-label text-label-sm px-gutter-md py-1.5 rounded-full self-start"
                      >
                        Save Envelope
                      </button>
                    </form>
                  </div>
                </div>
              </section>
            )}

            {/* Monthly Envelopes */}
            <section
              aria-labelledby="categories-heading"
              className="bg-surface border border-outline rounded-xl p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-lg"
            >
              <header className="flex items-center justify-between gap-gutter-md">
                <div>
                  <h2 id="categories-heading" className="font-headline text-headline-lg text-on-surface">
                    Monthly Envelopes
                  </h2>
                  <p className="font-body text-body-md text-on-surface-muted">
                    Calm spending pace across core household categories.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowForms(true)}
                  className="font-label text-label-sm text-accent-text bg-accent-soft px-gutter-md py-1.5 rounded-full hover:underline"
                >
                  + Set Envelope
                </button>
              </header>

              {budgets.length === 0 ? (
                <p className="font-body text-body-md text-on-surface-muted">
                  No monthly envelopes set yet. Click &ldquo;+ Set Envelope&rdquo; to add a category limit.
                </p>
              ) : (
                <div className="flex flex-col gap-gutter-md">
                  {budgets.map((b) => {
                    const pct = b.limit_amount > 0 ? Math.min(100, Math.round((b.spent_amount / b.limit_amount) * 100)) : 0;
                    const over = b.spent_amount > b.limit_amount;
                    return (
                      <div key={b.id} className="flex flex-col gap-gutter-xs">
                        <div className="flex items-baseline justify-between gap-gutter-sm">
                          <span className="font-title text-title-md text-on-surface">{b.category}</span>
                          <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                            {formatInr(b.spent_amount)} / {formatInr(b.limit_amount)}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-surface-subtle overflow-hidden">
                          <div
                            className={`h-full rounded-full ${over ? 'bg-status-overdue-text' : 'bg-accent'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Accounts & Savings Summary Strip */}
              {(accounts.length > 0 || savings.length > 0) && (
                <div className="pt-gutter-md border-t border-outline grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                  <div>
                    <span className="font-mono text-mono-sm text-on-surface-muted uppercase">Accounts</span>
                    <div className="flex flex-col gap-1 mt-1">
                      {accounts.map((a) => (
                        <div key={a.id} className="flex justify-between text-body-md">
                          <span>{a.name} ({a.account_type.toUpperCase()})</span>
                          <span className="font-mono text-mono-sm tabular-nums">{formatInr(a.balance)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-mono-sm text-on-surface-muted uppercase">Savings Goals</span>
                      <button
                        type="button"
                        onClick={() => setShowForms(true)}
                        className="font-label text-label-sm text-accent-text hover:underline"
                      >
                        + Goal
                      </button>
                    </div>
                    {savings.length === 0 ? (
                      <form onSubmit={handleAddSavingsGoal} className="flex gap-1 mt-1">
                        <input
                          type="text"
                          value={sgTitle}
                          onChange={(e) => setSgTitle(e.target.value)}
                          placeholder="Emergency Fund"
                          className="flex-1 rounded-DEFAULT border border-outline px-2 py-1 text-label-sm"
                          required
                        />
                        <input
                          type="number"
                          value={sgTarget}
                          onChange={(e) => setSgTarget(e.target.value)}
                          placeholder="₹"
                          className="w-20 rounded-DEFAULT border border-outline px-2 py-1 text-label-sm"
                          required
                        />
                        <button type="submit" className="bg-sidebar text-on-sidebar px-2.5 py-1 rounded-full text-label-sm">
                          Add
                        </button>
                      </form>
                    ) : (
                      <div className="flex flex-col gap-1.5 mt-1">
                        {savings.map((s) => (
                          <div key={s.id} className="flex items-center justify-between text-body-md gap-2">
                            <span>{s.title}</span>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-mono-sm tabular-nums">
                                {formatInr(s.current_amount)}/{formatInr(s.target_amount)}
                              </span>
                              <button
                                type="button"
                                onClick={async () => {
                                  const updated = await updateSavingsGoal(s.id, {
                                    current_amount: s.current_amount + 1000,
                                  });
                                  setSavings((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
                                }}
                                className="font-mono text-mono-sm bg-accent-soft text-accent-text px-2 py-0.5 rounded-full"
                              >
                                +₹1k
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>

            {/* Recent Activity */}
            <section className="bg-surface border border-outline rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
              <header className="flex items-center justify-between">
                <h2 className="font-headline text-headline-md text-on-surface">Recent Activity</h2>
                <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                  {txs.length} transactions
                </span>
              </header>

              {txs.length === 0 ? (
                <p className="font-body text-body-md text-on-surface-muted">
                  No transactions logged this month yet.
                </p>
              ) : (
                <ul className="flex flex-col divide-y divide-outline">
                  {txs.slice(0, 8).map((t) => (
                    <li key={t.id} className="py-gutter-sm flex items-center justify-between gap-gutter-md">
                      <div className="flex flex-col">
                        <span className="font-title text-title-md text-on-surface">
                          {t.description || t.category}
                        </span>
                        <span className="font-mono text-mono-sm text-on-surface-muted">
                          {t.tx_date} · {t.category}
                        </span>
                      </div>
                      <div className="flex items-center gap-gutter-sm shrink-0">
                        <span
                          className={`font-mono text-mono-md tabular-nums ${
                            t.tx_type === 'income' ? 'text-status-calm-text' : 'text-on-surface'
                          }`}
                        >
                          {t.tx_type === 'income' ? '+' : '-'}
                          {formatInr(t.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteMoneyTransaction(t.id);
                            await reloadMoney();
                          }}
                          className="font-label text-label-sm text-on-surface-muted hover:text-status-overdue-text"
                        >
                          ×
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* RIGHT 4 COLS: Dark Meals Today + White Groceries */}
          <aside aria-label="Meals and groceries" className="lg:col-span-4 flex flex-col gap-gutter-lg">
            <section className="bg-sidebar text-on-sidebar border border-sidebar-border rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-headline-md text-on-sidebar">Meals Today</h2>
                <button
                  type="button"
                  onClick={() => setSubTab('meals')}
                  className="font-label text-label-sm text-accent hover:underline"
                >
                  Weekly
                </button>
              </div>
              {todayMeals.length === 0 ? (
                <p className="font-body text-body-md text-on-sidebar-muted">
                  No meals planned for today yet.
                </p>
              ) : (
                <div className="flex flex-col gap-gutter-sm">
                  {todayMeals.map((m) => (
                    <div
                      key={m.id}
                      className="bg-sidebar-surface border border-sidebar-border rounded-lg p-gutter-sm flex flex-col gap-0.5"
                    >
                      <span className="font-mono text-mono-sm text-accent uppercase">{m.meal_slot}</span>
                      <span className="font-title text-title-md text-on-sidebar">{m.title}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-surface border border-outline rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
              <header className="flex items-center justify-between">
                <h2 className="font-headline text-headline-md text-on-surface">Groceries</h2>
                <button
                  type="button"
                  onClick={() => setSubTab('groceries')}
                  className="font-mono text-mono-sm text-accent-text hover:underline tabular-nums"
                >
                  {pendingGroceries.length} left
                </button>
              </header>
              {groceries.length === 0 ? (
                <p className="font-body text-body-md text-on-surface-muted">
                  Grocery list is clear.
                </p>
              ) : (
                <div className="flex flex-col divide-y divide-outline">
                  {groceries.slice(0, 6).map((g) => (
                    <label
                      key={g.id}
                      className="py-gutter-xs flex items-center justify-between gap-gutter-sm cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-gutter-sm">
                        <input
                          type="checkbox"
                          checked={g.checked}
                          onChange={async () => {
                            const updated = await updateGrocery(g.id, { checked: !g.checked });
                            setGroceries((prev) => prev.map((it) => (it.id === updated.id ? updated : it)));
                          }}
                          className="w-4 h-4 rounded-sm border-outline-strong text-accent"
                        />
                        <span className={`font-body text-body-md ${g.checked ? 'line-through text-on-surface-muted' : 'text-on-surface'}`}>
                          {g.name}
                        </span>
                      </span>
                      {g.quantity && <span className="font-mono text-mono-sm text-on-surface-muted">{g.quantity}</span>}
                    </label>
                  ))}
                </div>
              )}
            </section>
          </aside>
        </div>
      )}

      {subTab === 'meals' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          <section className="lg:col-span-5 bg-surface border border-outline rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
            <h2 className="font-headline text-headline-md text-on-surface">Plan a Meal</h2>
            <form className="flex flex-col gap-gutter-md" onSubmit={handleAddMeal}>
              <div className="grid grid-cols-2 gap-gutter-sm">
                <input
                  type="date"
                  className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md"
                  value={mealDate}
                  onChange={(e) => setMealDate(e.target.value)}
                />
                <select
                  className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md"
                  value={mealSlot}
                  onChange={(e) => setMealSlot(e.target.value as typeof mealSlot)}
                >
                  <option value="breakfast">Breakfast</option>
                  <option value="lunch">Lunch</option>
                  <option value="dinner">Dinner</option>
                  <option value="snack">Snack</option>
                </select>
              </div>
              <input
                type="text"
                className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md"
                value={mealTitle}
                onChange={(e) => setMealTitle(e.target.value)}
                placeholder="Meal name (e.g. Paneer Bhurji & Roti)"
                required
              />
              <input
                type="text"
                className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md"
                value={mealIngredients}
                onChange={(e) => setMealIngredients(e.target.value)}
                placeholder="Ingredients comma-separated (e.g. Paneer, Onion, Tomato)"
              />
              <button
                type="submit"
                className="bg-sidebar text-on-sidebar font-label text-label-lg px-gutter-lg py-2.5 rounded-full self-start"
              >
                Save Meal
              </button>
            </form>
          </section>

          <section className="lg:col-span-7 bg-surface border border-outline rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
            <h2 className="font-headline text-headline-md text-on-surface">Planned Meals</h2>
            {meals.length === 0 ? (
              <p className="font-body text-body-md text-on-surface-muted">No meals planned yet.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-outline">
                {meals.map((m) => (
                  <li key={m.id} className="py-gutter-sm flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
                    <div>
                      <span className="font-title text-title-md text-on-surface">{m.title}</span>
                      <div className="font-mono text-mono-sm text-on-surface-muted">
                        {m.meal_date} · {m.meal_slot}
                        {m.ingredients.length > 0 ? ` · ${m.ingredients.join(', ')}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-gutter-xs shrink-0">
                      {m.ingredients.length > 0 && (
                        <button
                          type="button"
                          onClick={() => void handleCompileGroceries(m.id)}
                          className="font-label text-label-sm bg-accent-soft text-accent-text px-gutter-sm py-1 rounded-full"
                        >
                          + Groceries
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteMeal(m.id);
                          setMeals((prev) => prev.filter((it) => it.id !== m.id));
                        }}
                        className="font-label text-label-sm text-status-overdue-text"
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {subTab === 'groceries' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          <section className="lg:col-span-5 bg-surface border border-outline rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
            <h2 className="font-headline text-headline-md text-on-surface">Add Grocery Item</h2>
            <form className="flex flex-col gap-gutter-md" onSubmit={handleAddGrocery}>
              <input
                type="text"
                className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md"
                value={groceryName}
                onChange={(e) => setGroceryName(e.target.value)}
                placeholder="Item name (e.g. Oats, Milk)"
                required
              />
              <input
                type="text"
                className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md"
                value={groceryQty}
                onChange={(e) => setGroceryQty(e.target.value)}
                placeholder="Quantity (e.g. 1 kg, 2 packs)"
              />
              <button
                type="submit"
                className="bg-sidebar text-on-sidebar font-label text-label-lg px-gutter-lg py-2.5 rounded-full self-start"
              >
                Add Item
              </button>
            </form>
          </section>

          <section className="lg:col-span-7 bg-surface border border-outline rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
            <h2 className="font-headline text-headline-md text-on-surface">Grocery List ({groceries.length})</h2>
            {groceries.length === 0 ? (
              <p className="font-body text-body-md text-on-surface-muted">Grocery list is empty.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-outline">
                {groceries.map((g) => (
                  <li key={g.id} className="py-gutter-sm flex items-center justify-between gap-gutter-md">
                    <label className="inline-flex items-center gap-gutter-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={g.checked}
                        onChange={async () => {
                          const updated = await updateGrocery(g.id, { checked: !g.checked });
                          setGroceries((prev) => prev.map((it) => (it.id === updated.id ? updated : it)));
                        }}
                        className="w-4 h-4 rounded-sm border-outline-strong text-accent"
                      />
                      <span className={`font-body text-body-md ${g.checked ? 'line-through text-on-surface-muted' : 'text-on-surface'}`}>
                        {g.name}
                        {g.quantity ? ` (${g.quantity})` : ''}
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteGrocery(g.id);
                        setGroceries((prev) => prev.filter((it) => it.id !== g.id));
                      }}
                      className="font-label text-label-sm text-status-overdue-text"
                    >
                      Delete
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
