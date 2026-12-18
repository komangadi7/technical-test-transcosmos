import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/** Tandai route/controller agar melewati JwtAuthGuard global. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
