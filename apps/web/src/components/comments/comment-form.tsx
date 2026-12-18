'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

export interface CommentFormProps {
  onSubmit: (body: string) => void;
  isSubmitting?: boolean;
}

export function CommentForm({ onSubmit, isSubmitting = false }: CommentFormProps) {
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | undefined>();

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const trimmed = body.trim();
    if (trimmed.length === 0) {
      setError('Komentar tidak boleh kosong');
      return;
    }
    if (trimmed.length > 2000) {
      setError('Komentar maksimal 2000 karakter');
      return;
    }
    setError(undefined);
    onSubmit(trimmed);
    setBody('');
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      <Textarea
        label="Tambah komentar"
        name="comment"
        rows={3}
        value={body}
        error={error}
        placeholder="Tulis komentar untuk task ini…"
        onChange={(event) => setBody(event.target.value)}
      />
      <div className="flex justify-end">
        <Button type="submit" size="sm" isLoading={isSubmitting}>
          Kirim komentar
        </Button>
      </div>
    </form>
  );
}
