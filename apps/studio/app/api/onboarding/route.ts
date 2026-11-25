import { apiFailure, apiUser, json } from '@/lib/api';
import { onboarding } from '@/lib/onboarding-server';

export const dynamic = 'force-dynamic';

/** Where the signed-in person is in onboarding (their row is created at "choose" the first time). */
export async function GET(request: Request) {
  const user = await apiUser(request, { write: false });
  if (user instanceof Response) return user;
  try {
    return json(200, onboarding().profile(user));
  } catch (err) {
    return apiFailure(err, 'GET /api/onboarding');
  }
}
