import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request, Response } from 'express';

/** Bentuk body error yang konsisten untuk semua endpoint. */
export interface ApiErrorBody {
  statusCode: number;
  error: string;
  message: string | string[];
  path: string;
  timestamp: string;
}

const STATUS_TEXT: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  413: 'Payload Too Large',
  422: 'Unprocessable Entity',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
  503: 'Service Unavailable',
};

/** Error Prisma yang sudah dikenal → HTTP status yang sesuai. */
const PRISMA_ERROR_STATUS: Record<string, number> = {
  P2002: HttpStatus.CONFLICT, // unique constraint
  P2003: HttpStatus.BAD_REQUEST, // foreign key
  P2025: HttpStatus.NOT_FOUND, // record tidak ditemukan
};

/**
 * Filter global: menyeragamkan seluruh error (HttpException, error Prisma, error tak terduga)
 * menjadi `{ statusCode, error, message, path, timestamp }`.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const { status, message, error } = this.describe(exception);

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      const detail = exception instanceof Error ? exception.stack : String(exception);
      this.logger.error(`${request.method} ${request.url} → ${status}`, detail);
    }

    const body: ApiErrorBody = {
      statusCode: status,
      error,
      message,
      path: request.url,
      timestamp: new Date().toISOString(),
    };
    response.status(status).json(body);
  }

  private describe(exception: unknown): { status: number; message: string | string[]; error: string } {
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const payload = exception.getResponse();
      const error = STATUS_TEXT[status] ?? 'Error';

      if (typeof payload === 'string') {
        return { status, message: payload, error };
      }
      const record = payload as { message?: string | string[]; error?: string };
      return { status, message: record.message ?? exception.message, error: record.error ?? error };
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      const status = PRISMA_ERROR_STATUS[exception.code] ?? HttpStatus.INTERNAL_SERVER_ERROR;
      return { status, message: this.prismaMessage(exception.code), error: STATUS_TEXT[status] ?? 'Error' };
    }

    if (exception instanceof Prisma.PrismaClientValidationError) {
      return {
        status: HttpStatus.BAD_REQUEST,
        message: 'Permintaan tidak valid untuk database',
        error: 'Bad Request',
      };
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Terjadi kesalahan pada server',
      error: 'Internal Server Error',
    };
  }

  private prismaMessage(code: string): string {
    switch (code) {
      case 'P2002':
        return 'Data dengan nilai unik tersebut sudah ada';
      case 'P2025':
        return 'Data tidak ditemukan';
      case 'P2003':
        return 'Referensi data tidak valid';
      default:
        return 'Permintaan tidak dapat diproses';
    }
  }
}
