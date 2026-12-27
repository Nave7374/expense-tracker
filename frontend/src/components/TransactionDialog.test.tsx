import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { CategoryDto, PaymentMethodDto } from '../api/types';
import TransactionDialog, { validateTransactionForm } from './TransactionDialog';

const categories: CategoryDto[] = [
  { id: 1, name: 'Food', type: 'EXPENSE', active: true }, { id: 2, name: 'Salary', type: 'INCOME', active: true }, { id: 3, name: 'Old', type: 'EXPENSE', active: false },
];
const pms: PaymentMethodDto[] = [{ id: 10, name: 'Cash', active: true }];

describe('validateTransactionForm', () => {
  const ok = { type: 'EXPENSE' as const, amount: '10', categoryId: 1, paymentMethodId: 10, txnDate: '2026-12-21', description: '', notes: '' };
  it('accepts a valid form', () => { expect(validateTransactionForm(ok)).toEqual({}); });
  it('flags amount, category, method and date', () => {
    const e = validateTransactionForm({ ...ok, amount: '0', categoryId: '', paymentMethodId: '', txnDate: '' });
    expect(Object.keys(e).sort()).toEqual(['amount', 'categoryId', 'paymentMethodId', 'txnDate']);
  });
});

describe('<TransactionDialog />', () => {
  it('blocks submit and shows errors for an empty form', async () => {
    const onSubmit = vi.fn();
    render(<TransactionDialog open categories={categories} paymentMethods={pms} onSubmit={onSubmit} onClose={() => undefined} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Amount is required')).toBeInTheDocument();
    expect(screen.getByText('Choose a category')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('only offers active categories matching the selected type', async () => {
    render(<TransactionDialog open categories={categories} paymentMethods={pms} onSubmit={vi.fn()} onClose={() => undefined} />);
    await userEvent.click(screen.getByRole('combobox', { name: 'Category' }));
    const list = within(screen.getByRole('listbox'));
    expect(list.getByText('Food')).toBeInTheDocument();
    expect(list.queryByText('Salary')).not.toBeInTheDocument();
    expect(list.queryByText(/Old/)).not.toBeInTheDocument();
  });

  it('submits a valid payload', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    render(<TransactionDialog open categories={categories} paymentMethods={pms} onSubmit={onSubmit} onClose={onClose} />);
    await userEvent.type(screen.getByLabelText('Amount'), '250.50');
    await userEvent.click(screen.getByRole('combobox', { name: 'Category' }));
    await userEvent.click(within(screen.getByRole('listbox')).getByText('Food'));
    await userEvent.click(screen.getByRole('combobox', { name: 'Payment method' }));
    await userEvent.click(within(screen.getByRole('listbox')).getByText('Cash'));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ type: 'EXPENSE', amount: 250.5, categoryId: 1, paymentMethodId: 10 });
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });
});
