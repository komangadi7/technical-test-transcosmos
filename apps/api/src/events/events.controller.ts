import { Body, Controller, Get, HttpCode, HttpStatus, Post, Query, Req } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import type { Request } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ACCESS_TOKEN_COOKIE } from '../common/utils/cookies';
import { CreateEventDto } from './dto/create-event.dto';
import { QueryEventsDto } from './dto/query-events.dto';
import { EventsService, type EventStats, type IngestResult } from './events.service';

@ApiTags('events')
@ApiCookieAuth(ACCESS_TOKEN_COOKIE)
@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary: 'Ingest event tracking (single atau batch, maks 50)',
    description:
      'Nama event wajib dari whitelist (packages/shared EVENT_NAMES). `userId` selalu diambil dari sesi, bukan body. Idempoten berdasarkan `eventId`.',
  })
  async ingest(
    @Body() dto: CreateEventDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request,
  ): Promise<IngestResult> {
    return this.eventsService.ingest(dto, {
      userId: user.id,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  @Get()
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Review event tersimpan (ADMIN) — filter eventName, userId, from, to' })
  async findAll(@Query() query: QueryEventsDto) {
    return this.eventsService.findMany(query);
  }

  @Get('stats')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Agregasi event: total, unique user, per nama event, per hari (ADMIN)' })
  async stats(@Query() query: QueryEventsDto): Promise<{ data: EventStats }> {
    return { data: await this.eventsService.stats(query) };
  }
}
