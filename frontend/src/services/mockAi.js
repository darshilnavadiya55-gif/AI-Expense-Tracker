import { formatCurrency } from '../utils/formatters';

export function getAIAdvisorResponse(question, expenses, budget, currency) {
  if (!expenses.length) return 'No expenses this month yet.';
  const money = value => formatCurrency(value, currency);
  const totals = new Map();
  let spent = 0;
  for (const { category, amount } of expenses) {
    totals.set(category, (totals.get(category) || 0) + amount);
    spent += amount;
  }
  const sorted = [...totals].sort((a, b) => b[1] - a[1]);
  if (/categor|where|breakdown|most|highest/i.test(question)) {
    return sorted.map(([name, amount]) => name + ': ' + money(amount)).join('\n');
  }
  if (/save|saving|optim|reduce/i.test(question)) {
    const [category, amount] = sorted[0];
    return 'Spending 10% less on ' + category + ' would save ' + money(amount / 10) + '.';
  }
  return 'This month you spent ' + money(spent) + ' of ' + money(budget) + '. '
    + (spent > budget ? 'Over budget by ' : 'Remaining budget: ') + money(Math.abs(budget - spent))
    + '. Ask about categories or savings for more detail.';
}
