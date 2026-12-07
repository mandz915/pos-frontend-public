import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { aiMockInterceptor } from './core/ai-mock.interceptor';
import { authInterceptor, errorInterceptor } from './core/interceptors';

// Zoneless (the Angular 22 default): state lives in signals, no zone.js.
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    // Order matters: error (outermost, maps failures) -> auth (token, 401) -> AI mock (innermost).
    provideHttpClient(withInterceptors([errorInterceptor, authInterceptor, aiMockInterceptor])),
  ],
};
