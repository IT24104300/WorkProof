import { Router } from 'express';
import { z } from 'zod';
import {
  acceptInvitationSchema,
  invitationLookupSchema,
  inviteUserSchema,
  timelineQuery,
  updateUserSchema,
  userListQuery,
} from '@workproof/shared';
import { authenticate, requireVerifiedEmail } from '../../common/middleware/authenticate';
import { RATE_LIMITS, rateLimit } from '../../common/middleware/rate-limit';
import { limit, rateLimitStore as store } from '../../common/middleware/rate-limit-store';
import { requirePermission } from '../../common/middleware/require-permission';
import { tenantContext } from '../../common/middleware/tenant-context';
import { validate } from '../../common/middleware/validate';
import * as auth from '../auth/auth.controller';
import * as c from './users.controller';

const idParams = z.object({ id: z.string().uuid() });

// Invitation emails go to outside addresses: cap how many one person can send.
const inviteLimit = rateLimit({
  name: 'invite',
  ...limit({ max: 50, windowMs: 60 * 60_000 }),
  key: (req) => req.auth?.userId ?? req.ip ?? 'unknown',
  store,
});

/** /api/v1/users — team members (spec F2). `:id` is the user's id. */
export const usersRouter = Router();

usersRouter.use(authenticate(), tenantContext);

usersRouter.get('/', requirePermission('user.read'), validate({ query: userListQuery }), c.list);
usersRouter.post(
  '/',
  requirePermission('user.invite'),
  // Sending invitations is a sensitive action (spec §14).
  requireVerifiedEmail,
  inviteLimit,
  validate({ body: inviteUserSchema }),
  c.invite,
);
usersRouter.get('/:id', requirePermission('user.read'), validate({ params: idParams }), c.get);
usersRouter.get(
  '/:id/activity',
  requirePermission('user.read'),
  validate({ params: idParams, query: timelineQuery }),
  c.activity,
);
usersRouter.patch(
  '/:id',
  requirePermission('user.update'),
  validate({ params: idParams, body: updateUserSchema }),
  c.update,
);

/**
 * /api/v1/invitations — public lookup/accept from the emailed link (F1), and
 * managing open invitations (F2).
 */
export const invitationsRouter = Router();

const publicLinkLimit = rateLimit({ name: 'invitation', ...limit(RATE_LIMITS.publicLink), store });

invitationsRouter.post(
  '/lookup',
  publicLinkLimit,
  validate({ body: invitationLookupSchema }),
  auth.lookupInvitation,
);
invitationsRouter.post(
  '/accept',
  publicLinkLimit,
  validate({ body: acceptInvitationSchema }),
  auth.acceptInvitation,
);

const manage = [authenticate(), tenantContext, requirePermission('user.invite')];
invitationsRouter.get('/', ...manage, c.listInvitations);
invitationsRouter.post(
  '/:id/resend',
  ...manage,
  requireVerifiedEmail,
  inviteLimit,
  validate({ params: idParams }),
  c.resendInvitation,
);
invitationsRouter.post(
  '/:id/revoke',
  ...manage,
  validate({ params: idParams }),
  c.revokeInvitation,
);
