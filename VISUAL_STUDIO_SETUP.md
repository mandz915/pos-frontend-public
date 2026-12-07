# Setting up the POS frontend in Visual Studio

This project is a standard Angular CLI workspace. You can open it in **Visual Studio Code** (recommended, the `.vscode` folder is preconfigured) or **Visual Studio 2022** (17.8+ with the "ASP.NET and web development" and "Node.js development" workloads).

## 1. Prerequisites
- Node.js 20.19+ or 22 LTS (https://nodejs.org) and npm. Check: `node -v`
- Google Chrome or Microsoft Edge (for debugging); Playwright downloads its own Chromium
- The POS backend running with the gateway on http://localhost:8080
  (docker compose up -d, discovery-server, then services and gateway)

## 2. Visual Studio Code (recommended)
1. Unzip `pos-frontend.zip`, then File > Open Folder... and pick `pos-frontend`.
2. Accept the "Install recommended extensions" prompt (Angular Language Service, ESLint, Prettier).
3. Terminal > Run Task > **npm install** (or run `npm install` in the terminal).
4. Run > Start Debugging (F5) and choose **Debug in Chrome** or **Debug in Edge**.
   This starts `ng serve` with the API proxy and opens http://localhost:4200.
5. Unit tests (Vitest): Terminal > Run Task > **ng test**. The recommended Vitest extension also lists them in the Testing panel.
6. E2E tests (Playwright): run task **playwright install browsers** once, then **playwright e2e**. The tests mock `/api`, so the backend need not be running; they start `ng serve` themselves.
7. Build: **ng build**.

## 3. Visual Studio 2022
1. Install the Node.js workload (Visual Studio Installer > Modify).
2. File > Open > Folder... and select `pos-frontend` (Open Folder mode; no .sln is needed).
   Alternatively create a blank "Standalone TypeScript Angular Project" and copy the files in, or add this folder to an existing solution via Add > Existing Project Folder.
3. Open a terminal (View > Terminal) and run `npm install`.
4. Run `npm start`, then browse to http://localhost:4200. To debug in the IDE, attach to Edge/Chrome or use the browser dev tools with source maps (development build has them on).
5. In Tools > Options > Projects and Solutions > Web Package Management, make sure external web tools include the Node.js install path.

## 4. How it connects to the backend
- `proxy.conf.json` forwards `/api/*` from port 4200 to http://localhost:8080, so there is no CORS setup.
- To change the backend address, edit `target` in `proxy.conf.json` and restart `npm start`.
- For production builds, `environment.prod.ts` uses `/api`; serve the app behind the same host as the gateway or set `apiBase` to the gateway URL and set `CORS_ALLOWED_ORIGINS` on the gateway.

## 5. First login
- Company `DEFAULT`, user `admin`, password `Admin#12345`.
- Platform operator: leave company blank, `platform` / `Platform#12345` (no platform screens yet).
- Open **Shift** first (store id, terminal id, opening cash), then use **Till**.

## 6. Troubleshooting
- `ECONNREFUSED` in the terminal: the gateway is not running on 8080.
- Login 429: login is limited to 60 per minute per address; wait and retry.
- 401 after a while: tokens last 8 hours and there is no refresh; sign in again.
- `npm install` blocked: check proxy and registry settings (`npm config get registry`).
- The backend was not run end to end when the brief was written; verify shapes against `http/pos.http` and adjust `src/app/core/models.ts`.

## 7. UI and test stack
- UI: PrimeNG 20 with the Aura theme and PrimeIcons (configured in `src/app/app.config.ts`; toasts come from `NotifyService` via `p-toast` in the shell).
- Unit tests: Vitest through the `@angular/build:unit-test` builder (jsdom). Karma and Jasmine were removed.
- E2E: Playwright (`playwright.config.ts`, specs in `e2e/`), run on a desktop and a tablet profile.
- If `npm install` reports a peer-version conflict for PrimeNG, align `primeng`, `@primeuix/themes` and `@angular/*` major versions in `package.json`.
