import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { LIMIT_DESCRIPTIONS, type LimitDescriptor } from '@nt/contracts';

@ApiTags('limits')
@Controller('limits')
export class LimitsController {
  @Get()
  @ApiOkResponse({ description: 'List of known limit codes and their descriptions' })
  list(): LimitDescriptor[] {
    return Object.entries(LIMIT_DESCRIPTIONS).map(([code, description]) => ({
      code: code as LimitDescriptor['code'],
      description,
    }));
  }
}
