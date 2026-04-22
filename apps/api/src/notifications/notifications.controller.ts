import { Controller, Get, NotFoundException, Param, Query, UsePipes } from '@nestjs/common';
import { ApiOkResponse, ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  ListNotificationsUseCase,
  NOTIFICATION_REPOSITORY,
  type NotificationRepository,
} from '@nt/application';
import {
  listNotificationsQuerySchema,
  summaryQuerySchema,
  type ListNotificationsQuery,
  type ListNotificationsResponse,
  type PersistedNotification,
  type SummaryQuery,
} from '@nt/contracts';
import { Inject } from '@nestjs/common';
import { ZodValidationPipe } from '../zod-validation.pipe.js';

@ApiTags('notifications')
@Controller('notifications')
export class NotificationsController {
  constructor(
    private readonly listUseCase: ListNotificationsUseCase,
    @Inject(NOTIFICATION_REPOSITORY) private readonly repo: NotificationRepository,
  ) {}

  @Get()
  @ApiOkResponse({ description: 'Paginated notifications list' })
  @UsePipes(new ZodValidationPipe(listNotificationsQuerySchema))
  async list(@Query() query: ListNotificationsQuery): Promise<ListNotificationsResponse> {
    return this.listUseCase.execute(query);
  }

  @Get('summary')
  @ApiOkResponse({ description: 'Counts grouped by limit code' })
  @ApiQuery({
    name: 'from',
    required: false,
    type: String,
    example: '2026-04-21T00:00:00.000Z',
    description: 'ISO-8601 lower bound (inclusive) on triggeredAt',
  })
  @ApiQuery({
    name: 'to',
    required: false,
    type: String,
    example: '2026-04-22T00:00:00.000Z',
    description: 'ISO-8601 upper bound (exclusive) on triggeredAt',
  })
  @UsePipes(new ZodValidationPipe(summaryQuerySchema))
  async summary(@Query() query: SummaryQuery): Promise<Record<string, number>> {
    return this.repo.countByLimit(query.from, query.to);
  }

  @Get(':id')
  @ApiOkResponse({ description: 'Single notification by id' })
  async findOne(@Param('id') id: string): Promise<PersistedNotification> {
    const notification = await this.repo.findById(id);
    if (!notification) throw new NotFoundException();
    return notification;
  }
}
