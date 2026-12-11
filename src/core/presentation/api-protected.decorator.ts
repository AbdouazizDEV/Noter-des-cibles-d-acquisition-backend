import { applyDecorators } from '@nestjs/common';
import { ApiSecurity, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { USER_TOKEN_SECURITY } from '../../configure-app';

export function ApiProtected(): MethodDecorator & ClassDecorator {
  return applyDecorators(
    ApiSecurity(USER_TOKEN_SECURITY),
    ApiUnauthorizedResponse({ description: 'Jeton absent ou inconnu.', schema: { example: { message: 'Jeton inconnu.' } } }),
  );
}
