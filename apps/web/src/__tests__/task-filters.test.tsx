import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_TASK_FILTERS,
  SEARCH_DEBOUNCE_MS,
  TaskFilters,
  type TaskFilterValue,
} from '@/components/tasks/task-filters';
import { Priority, Role, TaskStatus, type UserSummary } from '@/types/api';

const { trackEventMock } = vi.hoisted(() => ({ trackEventMock: vi.fn() }));
vi.mock('@/lib/analytics', () => ({ trackEvent: trackEventMock }));

const USERS: UserSummary[] = [
  { id: 'u1', email: 'analyst1@taskplatform.test', name: 'Analyst Satu', role: Role.MEMBER },
  { id: 'u2', email: 'manager@taskplatform.test', name: 'Manager Riset', role: Role.MANAGER },
];

describe('TaskFilters', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    trackEventMock.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('mengirim perubahan pencarian setelah debounce dan emit task.searched', () => {
    const onChange = vi.fn();
    render(<TaskFilters value={DEFAULT_TASK_FILTERS} onChange={onChange} users={USERS} />);

    fireEvent.change(screen.getByLabelText('Cari task'), { target: { value: 'BBCA' } });
    // Belum ada onChange sebelum debounce selesai.
    expect(onChange).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
    });

    expect(onChange).toHaveBeenCalledWith({ ...DEFAULT_TASK_FILTERS, search: 'BBCA' });
    expect(trackEventMock).toHaveBeenCalledWith('task.searched', {
      query: 'BBCA',
      status: undefined,
      priority: undefined,
    });
  });

  it('tidak emit task.searched bila pencarian kosong', () => {
    const onChange = vi.fn();
    const value: TaskFilterValue = { ...DEFAULT_TASK_FILTERS, search: 'abc' };
    render(<TaskFilters value={value} onChange={onChange} users={USERS} />);

    fireEvent.change(screen.getByLabelText('Cari task'), { target: { value: '' } });
    act(() => {
      vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
    });

    expect(onChange).toHaveBeenCalledWith({ ...value, search: '' });
    expect(trackEventMock).not.toHaveBeenCalled();
  });

  it('perubahan filter select langsung memanggil onChange', () => {
    const onChange = vi.fn();
    render(<TaskFilters value={DEFAULT_TASK_FILTERS} onChange={onChange} users={USERS} />);

    fireEvent.change(screen.getByLabelText('Status'), { target: { value: TaskStatus.IN_PROGRESS } });
    expect(onChange).toHaveBeenCalledWith({ ...DEFAULT_TASK_FILTERS, status: TaskStatus.IN_PROGRESS });

    fireEvent.change(screen.getByLabelText('Prioritas'), { target: { value: Priority.HIGH } });
    expect(onChange).toHaveBeenCalledWith({ ...DEFAULT_TASK_FILTERS, priority: Priority.HIGH });

    fireEvent.change(screen.getByLabelText('Urutkan'), { target: { value: 'dueDate:asc' } });
    expect(onChange).toHaveBeenCalledWith({
      ...DEFAULT_TASK_FILTERS,
      sortBy: 'dueDate',
      sortOrder: 'asc',
    });
  });

  it('menampilkan opsi unassigned dan seluruh user pada select assignee', () => {
    render(<TaskFilters value={DEFAULT_TASK_FILTERS} onChange={vi.fn()} users={USERS} />);

    const assigneeSelect = screen.getByLabelText('Assignee');
    expect(within(assigneeSelect).getByRole('option', { name: 'Belum di-assign' })).toBeInTheDocument();
    expect(within(assigneeSelect).getByRole('option', { name: 'Analyst Satu' })).toBeInTheDocument();
    expect(within(assigneeSelect).getByRole('option', { name: 'Manager Riset' })).toBeInTheDocument();
  });

  it('tombol reset mengembalikan filter ke default', () => {
    const onChange = vi.fn();
    const value: TaskFilterValue = { ...DEFAULT_TASK_FILTERS, search: 'bbc', status: TaskStatus.DONE };
    render(<TaskFilters value={value} onChange={onChange} users={USERS} />);

    fireEvent.click(screen.getByRole('button', { name: 'Reset filter' }));
    expect(onChange).toHaveBeenCalledWith(DEFAULT_TASK_FILTERS);
  });
});
