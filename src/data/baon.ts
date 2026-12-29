export type Expense = { id: number; icon: string; name: string; amount: number };

export const peso = (n: number) => '₱' + n.toLocaleString('en-PH');

export const baon = {
  budget: 0,
  list: [] as Expense[],
  totals() {
    const spent = this.list.reduce((sum, e) => sum + e.amount, 0);
    return { spent, left: this.budget - spent };
  },
};

/** Ang lumang sample data lang ang nililinis; kapag may binago ang user, hindi gagalawin. */
export const isSample = (v: { budget: number; list: Expense[] }) =>
  v.budget === 500 && v.list.map(e => `${e.name}:${e.amount}`).join() === 'Lunch:75,Transport:40,Print:15';

try {
  const v = JSON.parse(localStorage.getItem('juantools-baon') ?? 'null');
  if (v && Array.isArray(v.list) && Number.isFinite(v.budget) && !isSample(v)) Object.assign(baon, { list: v.list, budget: v.budget });
} catch { /* walang storage */ }
