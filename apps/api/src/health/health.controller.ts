import { Controller, Get } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Connection } from 'mongoose';
import { Public } from '../common/decorators/public.decorator';
import { PrismaService } from '../prisma/prisma.service';

type ServiceStatus = 'up' | 'down';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    @InjectConnection() private readonly mongoConnection: Connection,
  ) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Health check API beserta koneksi PostgreSQL & MongoDB' })
  async check(): Promise<{
    status: 'ok' | 'degraded';
    uptime: number;
    timestamp: string;
    services: { postgres: ServiceStatus; mongo: ServiceStatus };
  }> {
    const [postgres, mongo] = await Promise.all([this.checkPostgres(), Promise.resolve(this.checkMongo())]);
    return {
      status: postgres === 'up' && mongo === 'up' ? 'ok' : 'degraded',
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      services: { postgres, mongo },
    };
  }

  private async checkPostgres(): Promise<ServiceStatus> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return 'up';
    } catch {
      return 'down';
    }
  }

  private checkMongo(): ServiceStatus {
    // readyState: 0 disconnected, 1 connected, 2 connecting, 3 disconnecting
    return this.mongoConnection.readyState === 1 ? 'up' : 'down';
  }
}
