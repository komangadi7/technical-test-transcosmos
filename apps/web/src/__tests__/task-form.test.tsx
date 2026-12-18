import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TaskForm } from '@/components/tasks/task-form';
import { Priority, Role, TaskStatus, type UserSummary } from '@/types/api';

const USERS: UserSummary[] = [
  { id: 'u1', email: 'analyst1@taskplatform.test', name: 'Analyst Satu', role: Role.MEMBER },
  { id: 'u2', email: 'manager@taskplatform.test', name: 'Manager Riset', role: Role.MANAGER },
];

describe('TaskForm', () => {
  it('menolak submit tanpa judul dan menampilkan pesan validasi', () => {
    const onSubmit = vi.fn();
    render(<TaskForm users={USERS} onSubmit={onSubmit} />);

    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Judul minimal 3 karakter')).toBeInTheDocument();
  });

  it('mengirim payload yang sudah dirapikan saat membuat task', () => {
    const onSubmit = vi.fn();
    render(<TaskForm users={USERS} onSubmit={onSubmit} submitLabel="Buat task" />);

    fireEvent.change(screen.getByLabelText('Judul'), { target: { value: '  Analisis BBCA  ' } });
    fireEvent.change(screen.getByLabelText('Deskripsi'), { target: { value: '  Cek valuasi P/E  ' } });
    fireEvent.change(screen.getByLabelText('Prioritas'), { target: { value: Priority.HIGH } });
    fireEvent.change(screen.getByLabelText('Assignee'), { target: { value: 'u2' } });
    fireEvent.change(screen.getByLabelText('Due date'), { target: { value: '2026-12-24' } });
    fireEvent.click(screen.getByRole('button', { name: 'Buat task' }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith({
      title: 'Analisis BBCA',
      description: 'Cek valuasi P/E',
      status: TaskStatus.TODO,
      priority: Priority.HIGH,
      dueDate: new Date('2026-12-24T12:00:00').toISOString(),
      assigneeId: 'u2',
    });
  });

  it('mengisi nilai awal pada mode edit dan mengirim null untuk field yang dikosongkan', () => {
    const onSubmit = vi.fn();
    render(
      <TaskForm
        users={USERS}
        onSubmit={onSubmit}
        submitLabel="Simpan perubahan"
        initial={{
          title: 'Judul lama',
          description: 'Deskripsi lama',
          status: TaskStatus.IN_REVIEW,
          priority: Priority.URGENT,
          dueDate: '2026-12-31T12:00:00.000Z',
          assigneeId: 'u1',
        }}
      />,
    );

    expect(screen.getByLabelText('Judul')).toHaveValue('Judul lama');
    expect(screen.getByLabelText('Status')).toHaveValue(TaskStatus.IN_REVIEW);
    expect(screen.getByLabelText('Prioritas')).toHaveValue(Priority.URGENT);
    expect(screen.getByLabelText('Assignee')).toHaveValue('u1');

    fireEvent.change(screen.getByLabelText('Deskripsi'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Assignee'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan perubahan' }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Judul lama',
        description: null,
        assigneeId: null,
        status: TaskStatus.IN_REVIEW,
        priority: Priority.URGENT,
      }),
    );
  });

  it('validasi panjang judul maksimal 160 karakter', () => {
    const onSubmit = vi.fn();
    render(<TaskForm users={USERS} onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText('Judul'), { target: { value: 'a'.repeat(161) } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Judul maksimal 160 karakter')).toBeInTheDocument();
  });

  it('tombol batal memanggil onCancel', () => {
    const onCancel = vi.fn();
    render(<TaskForm users={USERS} onSubmit={vi.fn()} onCancel={onCancel} />);

    fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
