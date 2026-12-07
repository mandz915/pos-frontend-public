export const environment = {
  production: false,
  /** Empty = same origin; ng serve proxies /api to the gateway (proxy.conf.json). */
  apiBase: '',
  /** The backend now serves /api/ai/*. Set true to use canned answers when ai-api is not running. */
  aiMock: false,
};
