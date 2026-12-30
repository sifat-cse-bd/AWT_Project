import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard.js';
import { RolesGuard } from './auth/guards/roles.guard.js';
import { UsersModule } from './users/users.module.js';
import { ChemicalsModule } from './chemicals/chemicals.module.js';
import { StorageModule } from './storage/storage.module.js';
import { GroupsModule } from './groups/groups.module.js';
import { BookingsModule } from './bookings/bookings.module.js';
import { AuditModule } from './audit/audit.module.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SlotsModule } from './slots/slots.module.js';
import { CompatibilityModule } from './safety/compatibility.module.js';
import { AdminModule } from './admin/admin.module.js';
import { VerificationModule } from './verification/verification.module.js';
import { InventoryModule } from './inventory/inventory.module.js';
import { EquipmentsModule } from './equipments/equipments.module.js';
import { AiRiskModule } from './ai-risk/ai-risk.module.js';
import { CatalogMediaModule } from './catalog-media/catalog-media.module.js';

@Module({
  imports: [
    // 1. globally config for .env
    ConfigModule.forRoot({ isGlobal: true }),

    // 2. TypeORM data take from .env
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        host: configService.get<string>('DB_HOST'),
        port: Number(configService.get<string>('DB_PORT') ?? 5432),
        username: configService.get<string>('DB_USERNAME'),
        password: configService.get<string>('DB_PASSWORD'),
        database: configService.get<string>('DB_NAME'),
        autoLoadEntities: true,
        synchronize: false,
      }),
    }),

    // 3. Feature Modules
    AuthModule,
    UsersModule,
    ChemicalsModule,
    StorageModule,
    GroupsModule,
    BookingsModule,
    AuditModule,
    CompatibilityModule,
    SlotsModule,
    AdminModule,
    VerificationModule,
    InventoryModule,
    EquipmentsModule,
    AiRiskModule,
    CatalogMediaModule,
  ],

  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
