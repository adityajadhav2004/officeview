import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { AccessService } from './access.service';
import { AuthUser } from '../common/auth-user';

/** For routes with an employee :id param. 404 if not in the org, 403 if not visible to the caller. */
@Injectable()
export class EmployeeAccessGuard implements CanActivate {
  constructor(private readonly access: AccessService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<{ user: AuthUser; params: { id?: string } }>();
    if (req.params.id) await this.access.assertCanView(req.user, req.params.id);
    return true;
  }
}
