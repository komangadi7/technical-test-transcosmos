import { Priority, TaskStatus } from '@task-platform/shared';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { humanizeEnum } from '@/lib/utils';

const STATUS_TONES: Record<TaskStatus, BadgeTone> = {
  [TaskStatus.TODO]: 'slate',
  [TaskStatus.IN_PROGRESS]: 'blue',
  [TaskStatus.IN_REVIEW]: 'amber',
  [TaskStatus.DONE]: 'green',
};

const PRIORITY_TONES: Record<Priority, BadgeTone> = {
  [Priority.LOW]: 'slate',
  [Priority.MEDIUM]: 'blue',
  [Priority.HIGH]: 'amber',
  [Priority.URGENT]: 'red',
};

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  return <Badge tone={STATUS_TONES[status]}>{humanizeEnum(status)}</Badge>;
}

export function TaskPriorityBadge({ priority }: { priority: Priority }) {
  return <Badge tone={PRIORITY_TONES[priority]}>{humanizeEnum(priority)}</Badge>;
}
