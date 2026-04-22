import { Controller, Get } from '@nestjs/common';
import { ApiExcludeEndpoint } from '@nestjs/swagger';

@Controller('healthz')
export class HealthController {
  @Get()
  @ApiExcludeEndpoint()
  get(): { ok: true } {
    return { ok: true };
  }
}
