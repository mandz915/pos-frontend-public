import { User } from './models';

/** Unsigned JWT-shaped string; the UI only decodes claims, the server verifies. */
export const fakeJwt = (claims: object): string => ['h', btoa(JSON.stringify(claims)), 's'].join('.');

export const loginReply = (roles: string[], extra: object = {}) => ({
  accessToken: fakeJwt({ roles, store: null, tenant: 1, exp: Math.floor(Date.now() / 1000) + 3600, ...extra }),
  tokenType: 'Bearer',
  expiresInSeconds: 28800,
  user: { id: 1, username: 'u', fullName: 'U Ser', email: null, storeId: null, active: true, roles, createdAt: '' } as unknown as User,
});
