import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { LimitCode } from '@nt/contracts';
import type { HydratedDocument } from 'mongoose';

@Schema({ collection: 'notifications', timestamps: { createdAt: true, updatedAt: false } })
export class NotificationDoc {
  @Prop({ type: Number, required: true, index: true })
  userId!: number;

  @Prop({ type: String, required: true, index: true })
  limit!: LimitCode;

  @Prop({ type: Date, required: true })
  triggeredAt!: Date;

  @Prop({ type: String, required: true, unique: true })
  triggerEventHash!: string;

  declare createdAt: Date;
}

export type NotificationDocument = HydratedDocument<NotificationDoc>;

export const NotificationSchema = SchemaFactory.createForClass(NotificationDoc);

NotificationSchema.index({ userId: 1, triggeredAt: -1 });
NotificationSchema.index({ limit: 1, triggeredAt: -1 });
NotificationSchema.index({ triggeredAt: -1 });
