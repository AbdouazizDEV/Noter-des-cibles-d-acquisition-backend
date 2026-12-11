import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { ApiProtected } from '../../core/presentation/api-protected.decorator';
import { CurrentUserParam } from '../../core/presentation/current-user.decorator';
import { CurrentUser } from '../domain/current-user';
import { CurrentUserResponse, toCurrentUserResponse } from './current-user.response';

@ApiTags('Identité')
@ApiProtected()
@Controller('auth')
export class AuthController {
  @Get('me')
  @ApiOkResponse({ type: CurrentUserResponse, description: "Utilisateur identifié par le jeton." })
  me(@CurrentUserParam() actor: CurrentUser): CurrentUserResponse {
    return toCurrentUserResponse(actor);
  }
}
