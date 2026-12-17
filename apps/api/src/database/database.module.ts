import { Global, Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { env } from '../config/env';
import { MODELS } from './models';

/** One connection pool for the whole app. Schema changes go through SQL migrations, never `sync`. */
@Global()
@Module({
  imports: [
    SequelizeModule.forRootAsync({
      useFactory: () => ({
        dialect: 'mysql' as const,
        uri: env().DATABASE_URL,
        models: MODELS,
        synchronize: false,
        logging: false,
        // A request that cannot get a connection within 8 seconds is answered with 503 instead of piling up behind the others.
        // Connections are kept open through quiet minutes: opening one costs far more than a query, and a burst after a pause would pay for all of them at once.
        pool: { max: env().DB_POOL_MAX, min: Math.min(10, env().DB_POOL_MAX), idle: 60_000, acquire: 8_000 },
        dialectOptions: { decimalNumbers: true },
        timezone: '+00:00',
      }),
    }),
    SequelizeModule.forFeature(MODELS),
  ],
  exports: [SequelizeModule],
})
export class DatabaseModule {}
