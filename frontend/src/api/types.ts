export type TxnType = 'INCOME' | 'EXPENSE';
export type Frequency = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';
export type GoalStatus = 'ACTIVE' | 'PAUSED' | 'CANCELLED' | 'COMPLETED';
export type DateFormat = 'dd/MM/yyyy' | 'MM/dd/yyyy' | 'yyyy-MM-dd';

export interface FieldError { field: string; message: string }
export interface ApiErrorBody {
  timestamp?: string; status?: number; code?: string; message?: string; requestId?: string; fieldErrors?: FieldError[];
}
export interface Page<T> { content: T[]; page: number; size: number; totalElements: number; totalPages: number }

export interface UserDto { id: number; name: string; email: string; currency: string; dateFormat: DateFormat; createdAt: string }
export interface AuthResponse { accessToken: string; tokenType: 'Bearer'; expiresInSeconds: number; user: UserDto }

export interface CategoryDto { id: number; name: string; type: TxnType; active: boolean }
export interface PaymentMethodDto { id: number; name: string; active: boolean }

export interface TransactionDto {
  id: number; type: TxnType; amount: number; categoryId: number; categoryName: string;
  paymentMethodId: number; paymentMethodName: string; txnDate: string; description: string | null;
  notes: string | null; recurringId: number | null; createdAt: string; updatedAt: string;
}
export interface TransactionRequest {
  type: TxnType; amount: number; categoryId: number; paymentMethodId: number; txnDate: string; description?: string; notes?: string;
}
export interface TransactionQuery {
  from?: string; to?: string; type?: TxnType | ''; categoryId?: number | ''; paymentMethodId?: number | ''; q?: string;
  page?: number; size?: number; sort?: string;
}

export interface CategoryAmount { categoryId: number; categoryName: string; amount: number; percent: number }
export interface DashboardSummary {
  from: string; to: string; totalIncome: number; totalExpense: number; net: number;
  expenseByCategory: CategoryAmount[]; recentTransactions: TransactionDto[];
}

export interface BudgetUsage {
  year: number; month: number; budgetId: number | null; amount: number | null; spent: number; remaining: number | null; percentUsed: number | null;
}
export interface CategoryBudget {
  id: number; categoryId: number; categoryName: string; year: number; month: number; amount: number; spent: number; remaining: number; percentUsed: number;
}

export interface SavingsGoal {
  id: number; name: string; targetAmount: number; targetDate: string; status: GoalStatus; savedAmount: number;
  remainingAmount: number; progressPercent: number; createdAt: string;
}
export interface Contribution { id: number; goalId: number; amount: number; contributionDate: string; notes: string | null }

export interface Recurring {
  id: number; type: TxnType; amount: number; categoryId: number; categoryName: string; paymentMethodId: number;
  paymentMethodName: string; description: string | null; frequency: Frequency; startDate: string; endDate: string | null;
  nextRunDate: string | null; active: boolean; createdAt: string;
}
export interface RecurringRequest {
  type: TxnType; amount: number; categoryId: number; paymentMethodId: number; description?: string; frequency: Frequency; startDate: string; endDate?: string | null;
}

export interface TrendPoint { month: string; income: number; expense: number; net: number }
export interface BudgetVsActual { month: string; budget: number | null; spent: number }
export interface Report {
  from: string; to: string; totalIncome: number; totalExpense: number; net: number;
  expenseByCategory: CategoryAmount[]; incomeByCategory: CategoryAmount[]; monthlyTrend: TrendPoint[]; budgetVsActual: BudgetVsActual[];
}
