export class GoogleAuthError extends Error {
  constructor(message, statusCode = 401) {
    super(message);
    this.name = 'GoogleAuthError';
    this.statusCode = statusCode;
  }
}

export async function verifyGoogleIdentityToken(
  credential,
  { clientId = process.env.GOOGLE_CLIENT_ID, fetchImpl = globalThis.fetch } = {},
) {
  if (!clientId) {
    throw new GoogleAuthError('Google sign-in is not configured on this server.', 503);
  }
  if (typeof credential !== 'string' || credential.length < 20) {
    throw new GoogleAuthError('A valid Google identity credential is required.');
  }

  const url = new URL('https://oauth2.googleapis.com/tokeninfo');
  url.searchParams.set('id_token', credential);
  let response;
  try {
    response = await fetchImpl(url, { signal: AbortSignal.timeout(10_000) });
  } catch {
    throw new GoogleAuthError('Google identity verification is temporarily unavailable.', 502);
  }

  if (!response.ok) {
    throw new GoogleAuthError('Google could not verify this sign-in. Please try again.');
  }

  let claims;
  try {
    claims = await response.json();
  } catch {
    throw new GoogleAuthError('Google returned an invalid identity response.', 502);
  }

  if (claims.aud !== clientId) {
    throw new GoogleAuthError('This Google sign-in was issued for a different application.');
  }
  if (!claims.sub || !claims.email || claims.email_verified !== true && claims.email_verified !== 'true') {
    throw new GoogleAuthError('A verified Google email address is required.');
  }

  return {
    sub: String(claims.sub),
    email: String(claims.email).toLowerCase().trim(),
    name: typeof claims.name === 'string' ? claims.name : '',
  };
}
