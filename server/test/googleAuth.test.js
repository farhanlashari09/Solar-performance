import test from 'node:test';
import assert from 'node:assert/strict';
import { GoogleAuthError, verifyGoogleIdentityToken } from '../googleAuth.js';

const fakeFetch = (claims, ok = true) => async (url) => {
  assert.equal(new URL(url).origin, 'https://oauth2.googleapis.com');
  return {
    ok,
    json: async () => claims,
  };
};

test('Google ID tokens must be for this app and have a verified email', async () => {
  const identity = await verifyGoogleIdentityToken('a'.repeat(24), {
    clientId: 'solar-client-id',
    fetchImpl: fakeFetch({
      aud: 'solar-client-id',
      sub: 'google-sub',
      email: 'User@Example.test',
      email_verified: 'true',
      name: 'Test User',
    }),
  });
  assert.deepEqual(identity, {
    sub: 'google-sub',
    email: 'user@example.test',
    name: 'Test User',
  });

  await assert.rejects(() => verifyGoogleIdentityToken('a'.repeat(24), {
    clientId: 'solar-client-id',
    fetchImpl: fakeFetch({
      aud: 'another-client-id',
      sub: 'google-sub',
      email: 'user@example.test',
      email_verified: true,
    }),
  }), GoogleAuthError);

  await assert.rejects(() => verifyGoogleIdentityToken('a'.repeat(24), {
    clientId: 'solar-client-id',
    fetchImpl: fakeFetch({
      aud: 'solar-client-id',
      sub: 'google-sub',
      email: 'user@example.test',
      email_verified: false,
    }),
  }), /verified Google email/);
});

test('Google identity verification reports missing server configuration', async () => {
  await assert.rejects(
    () => verifyGoogleIdentityToken('a'.repeat(24), { clientId: '', fetchImpl: fakeFetch({}) }),
    (error) => error instanceof GoogleAuthError && error.statusCode === 503,
  );
});
