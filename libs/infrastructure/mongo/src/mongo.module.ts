import { Module, type DynamicModule } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { NOTIFICATION_REPOSITORY } from '@nt/application';
import { MongoNotificationRepository } from './mongo-notification.repository.js';
import { NotificationDoc, NotificationSchema } from './notification.schema.js';

export interface MongoModuleOptions {
  uri: string;
}

@Module({})
export class MongoInfraModule {
  static forRoot(options: MongoModuleOptions): DynamicModule {
    return {
      module: MongoInfraModule,
      imports: [
        MongooseModule.forRoot(options.uri),
        MongooseModule.forFeature([{ name: NotificationDoc.name, schema: NotificationSchema }]),
      ],
      providers: [
        MongoNotificationRepository,
        { provide: NOTIFICATION_REPOSITORY, useExisting: MongoNotificationRepository },
      ],
      exports: [NOTIFICATION_REPOSITORY, MongoNotificationRepository, MongooseModule],
    };
  }
}
