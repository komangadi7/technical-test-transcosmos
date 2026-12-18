import { Module } from '@nestjs/common';

/**
 * Root module.
 * TODO(phase-2): wire ConfigModule (validasi env), PrismaModule, MongooseModule (MONGO_URI),
 *                ThrottlerModule, lalu AuthModule, UsersModule, TasksModule, CommentsModule,
 *                EventsModule beserta global guards (JwtAuthGuard + RolesGuard).
 */
@Module({
  imports: [],
  controllers: [],
  providers: [],
})
export class AppModule {}
