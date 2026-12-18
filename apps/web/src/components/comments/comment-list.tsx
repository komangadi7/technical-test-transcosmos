'use client';

import { Role } from '@task-platform/shared';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { formatDateTime, initials } from '@/lib/utils';
import type { Comment, User } from '@/types/api';

export interface CommentListProps {
  comments: Comment[];
  currentUser: User | null;
  onEdit: (commentId: string, body: string) => void;
  onDelete: (commentId: string) => void;
  isBusy?: boolean;
}

/** Daftar komentar; tombol edit/hapus hanya muncul untuk penulis komentar atau ADMIN. */
export function CommentList({ comments, currentUser, onEdit, onDelete, isBusy = false }: CommentListProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');

  if (comments.length === 0) {
    return <p className="text-sm text-slate-500">Belum ada komentar.</p>;
  }

  return (
    <ul className="flex flex-col gap-4">
      {comments.map((comment) => {
        const canModify =
          currentUser !== null && (currentUser.role === Role.ADMIN || currentUser.id === comment.authorId);
        const isEditing = editingId === comment.id;

        return (
          <li key={comment.id} className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700"
              >
                {initials(comment.author.name)}
              </span>

              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-slate-900">{comment.author.name}</p>
                  <Badge tone="slate">{comment.author.role}</Badge>
                  <span className="text-xs text-slate-500">{formatDateTime(comment.createdAt)}</span>
                </div>

                {isEditing ? (
                  <div className="mt-2 flex flex-col gap-2">
                    <Textarea
                      label="Edit komentar"
                      name={`edit-${comment.id}`}
                      rows={2}
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                    />
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        isLoading={isBusy}
                        onClick={() => {
                          const trimmed = draft.trim();
                          if (trimmed.length === 0) return;
                          onEdit(comment.id, trimmed);
                          setEditingId(null);
                        }}
                      >
                        Simpan
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => setEditingId(null)}>
                        Batal
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-1 whitespace-pre-line text-sm text-slate-700">{comment.body}</p>
                )}

                {canModify && !isEditing ? (
                  <div className="mt-2 flex gap-3">
                    <button
                      type="button"
                      className="text-xs font-medium text-slate-600 hover:text-slate-900 hover:underline"
                      onClick={() => {
                        setEditingId(comment.id);
                        setDraft(comment.body);
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="text-xs font-medium text-red-600 hover:text-red-700 hover:underline"
                      disabled={isBusy}
                      onClick={() => onDelete(comment.id)}
                    >
                      Hapus
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
