export type Expense = { id: number; icon: string; name: string; amount: number };

export const peso = (n: number) => '₱' + n.toLocaleString('en-PH');

export const baon = {
  budget: 500,
  list: [
    { id: 1, icon: '', name: 'Lunch', amount: 75 },
    { id: 2, icon: '', name: 'Transport', amount: 40 },
    { id: 3, icon: '', name: 'Print', amount: 15 },
  ] as Expense[],
  totals() {
    const spent = this.list.reduce((sum, e) => sum + e.amount, 0);
    return { spent, left: this.budget - spent };
  },
};

try {
  const v = JSON.parse(localStorage.getItem('juantools-baon') ?? 'null');
  if (v && Array.isArray(v.list) && Number.isFinite(v.budget)) Object.assign(baon, { list: v.list, budget: v.budget });
} catch { /* walang storage */ }
