import { Role } from '@prisma/client';
import { canDeleteTask, canEditTask, canModifyComment, isElevatedRole } from './task-policy';

describe('task-policy', () => {
  const task = { createdById: 'creator-1', assigneeId: 'assignee-1' };

  describe('isElevatedRole', () => {
    it('true untuk ADMIN dan MANAGER', () => {
      expect(isElevatedRole(Role.ADMIN)).toBe(true);
      expect(isElevatedRole(Role.MANAGER)).toBe(true);
    });

    it('false untuk MEMBER', () => {
      expect(isElevatedRole(Role.MEMBER)).toBe(false);
    });
  });

  describe('canEditTask', () => {
    it('ADMIN dan MANAGER boleh mengubah task siapa pun', () => {
      expect(canEditTask({ id: 'other', role: Role.ADMIN }, task)).toBe(true);
      expect(canEditTask({ id: 'other', role: Role.MANAGER }, task)).toBe(true);
    });

    it('MEMBER boleh mengubah task yang ia buat', () => {
      expect(canEditTask({ id: 'creator-1', role: Role.MEMBER }, task)).toBe(true);
    });

    it('MEMBER boleh mengubah task yang di-assign ke dia', () => {
      expect(canEditTask({ id: 'assignee-1', role: Role.MEMBER }, task)).toBe(true);
    });

    it('MEMBER lain tidak boleh mengubah task', () => {
      expect(canEditTask({ id: 'stranger', role: Role.MEMBER }, task)).toBe(false);
    });

    it('task tanpa assignee tetap bisa diubah creator-nya', () => {
      const unassigned = { createdById: 'creator-1', assigneeId: null };
      expect(canEditTask({ id: 'creator-1', role: Role.MEMBER }, unassigned)).toBe(true);
      expect(canEditTask({ id: 'stranger', role: Role.MEMBER }, unassigned)).toBe(false);
    });
  });

  describe('canDeleteTask', () => {
    it('hanya ADMIN dan MANAGER', () => {
      expect(canDeleteTask({ role: Role.ADMIN })).toBe(true);
      expect(canDeleteTask({ role: Role.MANAGER })).toBe(true);
      expect(canDeleteTask({ role: Role.MEMBER })).toBe(false);
    });
  });

  describe('canModifyComment', () => {
    const comment = { authorId: 'author-1' };

    it('penulis komentar boleh', () => {
      expect(canModifyComment({ id: 'author-1', role: Role.MEMBER }, comment)).toBe(true);
    });

    it('ADMIN boleh mengubah komentar siapa pun', () => {
      expect(canModifyComment({ id: 'admin-1', role: Role.ADMIN }, comment)).toBe(true);
    });

    it('MANAGER dan MEMBER lain tidak boleh', () => {
      expect(canModifyComment({ id: 'manager-1', role: Role.MANAGER }, comment)).toBe(false);
      expect(canModifyComment({ id: 'member-2', role: Role.MEMBER }, comment)).toBe(false);
    });
  });
});
