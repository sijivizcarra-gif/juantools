import { currentUser, withAuth } from '../_lib/auth.js';
import { json, safeAuthError } from '../_lib/security.js';
import { SupabaseError } from '../_lib/supabase.js';

const handler = withAuth(['GET'], async (request) => {
  try {
    const user = await currentUser(request);
    return json(200, { user: {
      id: user.id,
      ...(user.email ? { email: user.email } : {}),
      ...(user.created_at ? { created_at: user.created_at } : {}),
      ...(user.user_metadata ? { user_metadata: user.user_metadata } : {}),
    } });
  } catch (error) {
    if (error instanceof SupabaseError && (error.status === 401 || error.status === 403)) {
      return json(401, { error: 'You are not signed in.' });
    }
    return safeAuthError(error);
  }
});

export default { fetch: handler };
