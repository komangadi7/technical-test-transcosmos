import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

/** Global agar service lain (auth, tasks, comments, guard) tidak perlu import berulang. */
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
