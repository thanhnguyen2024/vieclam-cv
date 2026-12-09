// vieclam.cv — Cloudflare Turnstile, wired but optional.
// When env.TURNSTILE_SECRET is absent (keys not provisioned yet), verification
// is skipped and public forms keep working. When the founder adds the keys,
// forms render the widget (see Layout/forms) and this check activates.

export function turnstileEnabled(env: Cloudflare.Env): boolean {
  return Boolean(env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET);
}

export async function verifyTurnstile(
  env: Cloudflare.Env,
  formData: FormData,
  request: Request,
): Promise<boolean> {
  if (!env.TURNSTILE_SECRET) return true; // not wired yet — allow
  const token = formData.get('cf-turnstile-response');
  if (typeof token !== 'string' || token.length === 0) return false;
  const body = new URLSearchParams({
    secret: env.TURNSTILE_SECRET,
    response: token,
  });
  const ip = request.headers.get('CF-Connecting-IP');
  if (ip) body.set('remoteip', ip);
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body,
    });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}

/** Honeypot: bots fill the hidden `vl_hp` field; humans never see it. */
export function honeypotTripped(formData: FormData): boolean {
  const v = formData.get('vl_hp');
  return typeof v === 'string' && v.trim().length > 0;
}
