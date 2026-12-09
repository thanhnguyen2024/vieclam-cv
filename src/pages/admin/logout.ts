// GET /admin/logout — clear the session cookie and return to the login page.
import type { APIRoute } from 'astro';
import { clearCookieHeader } from '../../lib/auth';

export const GET: APIRoute = async () => {
  return new Response(null, {
    status: 303,
    headers: { Location: '/admin/login', 'Set-Cookie': clearCookieHeader() },
  });
};
