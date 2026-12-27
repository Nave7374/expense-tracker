import { api } from './client';
import type {
  BudgetUsage, CategoryBudget, CategoryDto, Contribution, DashboardSummary, GoalStatus, PaymentMethodDto, Page, Recurring,
  RecurringRequest, Report, SavingsGoal, TransactionDto, TransactionQuery, TransactionRequest, TxnType,
} from './types';

const clean = <T extends object>(o: T) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== undefined && v !== null));

export const categoriesApi = {
  list: (p: { type?: TxnType; includeInactive?: boolean } = {}) => api.get<CategoryDto[]>('/api/categories', { params: clean(p) }).then((r) => r.data),
  create: (b: { name: string; type: TxnType }) => api.post<CategoryDto>('/api/categories', b).then((r) => r.data),
  rename: (id: number, name: string) => api.put<CategoryDto>(`/api/categories/${id}`, { name }).then((r) => r.data),
  setActive: (id: number, active: boolean) => api.patch<CategoryDto>(`/api/categories/${id}/status`, { active }).then((r) => r.data),
};

export const paymentMethodsApi = {
  list: (p: { includeInactive?: boolean } = {}) => api.get<PaymentMethodDto[]>('/api/payment-methods', { params: clean(p) }).then((r) => r.data),
  create: (name: string) => api.post<PaymentMethodDto>('/api/payment-methods', { name }).then((r) => r.data),
  rename: (id: number, name: string) => api.put<PaymentMethodDto>(`/api/payment-methods/${id}`, { name }).then((r) => r.data),
  setActive: (id: number, active: boolean) => api.patch<PaymentMethodDto>(`/api/payment-methods/${id}/status`, { active }).then((r) => r.data),
};

export const transactionsApi = {
  list: (q: TransactionQuery) => api.get<Page<TransactionDto>>('/api/transactions', { params: clean(q) }).then((r) => r.data),
  create: (b: TransactionRequest) => api.post<TransactionDto>('/api/transactions', b).then((r) => r.data),
  update: (id: number, b: TransactionRequest) => api.put<TransactionDto>(`/api/transactions/${id}`, b).then((r) => r.data),
  remove: (id: number) => api.delete(`/api/transactions/${id}`).then(() => undefined),
};

export const dashboardApi = {
  summary: (from: string, to: string) => api.get<DashboardSummary>('/api/dashboard/summary', { params: { from, to } }).then((r) => r.data),
};

export const budgetsApi = {
  overall: (year: number, month: number) => api.get<BudgetUsage>('/api/budgets', { params: { year, month } }).then((r) => r.data),
  setOverall: (b: { year: number; month: number; amount: number }) => api.post<BudgetUsage>('/api/budgets', b).then((r) => r.data),
  removeOverall: (id: number) => api.delete(`/api/budgets/${id}`).then(() => undefined),
  categories: (year: number, month: number) => api.get<CategoryBudget[]>('/api/category-budgets', { params: { year, month } }).then((r) => r.data),
  setCategory: (b: { categoryId: number; year: number; month: number; amount: number }) => api.post<CategoryBudget>('/api/category-budgets', b).then((r) => r.data),
  removeCategory: (id: number) => api.delete(`/api/category-budgets/${id}`).then(() => undefined),
};

export const savingsApi = {
  list: (status?: GoalStatus) => api.get<SavingsGoal[]>('/api/savings-goals', { params: clean({ status }) }).then((r) => r.data),
  create: (b: { name: string; targetAmount: number; targetDate: string }) => api.post<SavingsGoal>('/api/savings-goals', b).then((r) => r.data),
  update: (id: number, b: { name: string; targetAmount: number; targetDate: string }) => api.put<SavingsGoal>(`/api/savings-goals/${id}`, b).then((r) => r.data),
  setStatus: (id: number, status: GoalStatus) => api.patch<SavingsGoal>(`/api/savings-goals/${id}/status`, { status }).then((r) => r.data),
  contributions: (id: number) => api.get<Contribution[]>(`/api/savings-goals/${id}/contributions`).then((r) => r.data),
  contribute: (id: number, b: { amount: number; contributionDate: string; notes?: string }) =>
    api.post<Contribution>(`/api/savings-goals/${id}/contributions`, b).then((r) => r.data),
  removeContribution: (id: number, cid: number) => api.delete(`/api/savings-goals/${id}/contributions/${cid}`).then(() => undefined),
};

export const recurringApi = {
  list: () => api.get<Recurring[]>('/api/recurring-transactions').then((r) => r.data),
  create: (b: RecurringRequest) => api.post<Recurring>('/api/recurring-transactions', b).then((r) => r.data),
  update: (id: number, b: RecurringRequest) => api.put<Recurring>(`/api/recurring-transactions/${id}`, b).then((r) => r.data),
  pause: (id: number) => api.patch<Recurring>(`/api/recurring-transactions/${id}/pause`).then((r) => r.data),
  resume: (id: number) => api.patch<Recurring>(`/api/recurring-transactions/${id}/resume`).then((r) => r.data),
  remove: (id: number) => api.delete(`/api/recurring-transactions/${id}`).then(() => undefined),
  runDue: () => api.post<{ generated: number }>('/api/recurring-transactions/run-due').then((r) => r.data),
};

export const reportsApi = {
  period: (from: string, to: string) => api.get<Report>('/api/reports/period', { params: { from, to } }).then((r) => r.data),
  yearly: (year: number, basis: 'CALENDAR' | 'FINANCIAL') => api.get<Report>('/api/reports/yearly', { params: { year, basis } }).then((r) => r.data),
  async download(kind: 'transactions' | 'summary', params: Record<string, string | number | undefined>, filename: string) {
    const res = await api.get<Blob>(`/api/reports/export/${kind}`, { params: clean(params), responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};
