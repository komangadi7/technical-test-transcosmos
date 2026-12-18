import { PartialType } from '@nestjs/swagger';
import { CreateTaskDto } from './create-task.dto';

/**
 * Semua field opsional. Field nullable (`description`, `dueDate`, `assigneeId`)
 * dapat dikirim `null` untuk mengosongkan nilainya, mis. `{ "assigneeId": null }` = unassign.
 */
export class UpdateTaskDto extends PartialType(CreateTaskDto) {}
