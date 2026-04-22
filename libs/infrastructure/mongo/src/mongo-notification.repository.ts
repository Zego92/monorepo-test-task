import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { NotificationPage, NotificationRepository } from '@nt/application';
import { LimitCode, type ListNotificationsQuery, type PersistedNotification } from '@nt/contracts';
import type { NewNotification } from '@nt/domain';
import { type Model, Types, type FilterQuery } from 'mongoose';
import { NotificationDoc, type NotificationDocument } from './notification.schema.js';

interface CursorPayload {
  t: number; // triggeredAt ms
  i: string; // _id
}

@Injectable()
export class MongoNotificationRepository implements NotificationRepository {
  constructor(
    @InjectModel(NotificationDoc.name) private readonly model: Model<NotificationDocument>,
  ) {}

  async insert(notification: NewNotification): Promise<PersistedNotification | null> {
    try {
      const created = await this.model.create({
        userId: notification.userId,
        limit: notification.limit,
        triggeredAt: notification.triggeredAt,
        triggerEventHash: notification.triggerEventHash,
      });
      return toPersisted(created);
    } catch (error) {
      if (isDuplicateKeyError(error)) return null;
      throw error;
    }
  }

  async list(query: ListNotificationsQuery): Promise<NotificationPage> {
    const filter: FilterQuery<NotificationDocument> = {};
    if (query.userId !== undefined) filter.userId = query.userId;
    if (query.limit !== undefined) filter.limit = query.limit;
    if (query.from || query.to) {
      filter.triggeredAt = {};
      if (query.from) filter.triggeredAt.$gte = query.from;
      if (query.to) filter.triggeredAt.$lte = query.to;
    }

    if (query.cursor) {
      const cursor = decodeCursor(query.cursor);
      if (cursor) {
        filter.$or = [
          { triggeredAt: { ...(filter.triggeredAt ?? {}), $lt: new Date(cursor.t) } },
          {
            triggeredAt: new Date(cursor.t),
            _id: { $lt: new Types.ObjectId(cursor.i) },
          },
        ];
      }
    }

    const pageSize = query.pageSize;
    const docs = await this.model
      .find(filter)
      .sort({ triggeredAt: -1, _id: -1 })
      .limit(pageSize + 1)
      .exec();

    const hasMore = docs.length > pageSize;
    const items = (hasMore ? docs.slice(0, pageSize) : docs).map(toPersisted);
    const last = items[items.length - 1];
    const nextCursor =
      hasMore && last ? encodeCursor({ t: last.triggeredAt.getTime(), i: last.id }) : null;

    return { items, nextCursor };
  }

  async findById(id: string): Promise<PersistedNotification | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    const doc = await this.model.findById(id).exec();
    return doc ? toPersisted(doc) : null;
  }

  async countByLimit(from?: Date, to?: Date): Promise<Record<LimitCode, number>> {
    const match: FilterQuery<NotificationDocument> = {};
    if (from || to) {
      match.triggeredAt = {};
      if (from) match.triggeredAt.$gte = from;
      if (to) match.triggeredAt.$lte = to;
    }

    const rows = await this.model.aggregate<{ _id: LimitCode; count: number }>([
      { $match: match },
      { $group: { _id: '$limit', count: { $sum: 1 } } },
    ]);

    const result: Record<LimitCode, number> = {
      [LimitCode.ThreeUserDeletions]: 0,
      [LimitCode.TopSecretRead]: 0,
      [LimitCode.TwoUserUpdatedIn1Minute]: 0,
    };
    for (const row of rows) result[row._id] = row.count;
    return result;
  }
}

function toPersisted(doc: NotificationDocument): PersistedNotification {
  return {
    id: doc._id.toString(),
    userId: doc.userId,
    limit: doc.limit,
    triggeredAt: doc.triggeredAt,
    triggerEventHash: doc.triggerEventHash,
    createdAt: doc.createdAt,
  };
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code: number }).code === 11000
  );
}

function encodeCursor(payload: CursorPayload): string {
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

function decodeCursor(raw: string): CursorPayload | null {
  try {
    const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as CursorPayload;
    if (typeof parsed.t !== 'number' || typeof parsed.i !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}
