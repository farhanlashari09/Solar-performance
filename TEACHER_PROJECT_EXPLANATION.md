# Solar Care: Complete Project Explanation Guide

## 1. How to Begin the Presentation

"Sir/Madam, my project is called **Solar Care**. It is a full-stack solar monitoring, maintenance, and diagnostic platform prototype for residential and commercial solar system users in Pakistan. The purpose of this system is to make post-installation solar management easier. It is not only a website that shows a few charts. It combines account management, role-based portals, solar system registration, approved inverter telemetry, free weather information, weather-first fault diagnosis, technician booking, and multilingual support.

The project uses React 19 and TypeScript on the frontend, Express 5 on the backend, and SQLite for persistent storage. It is built as a full-stack application. The frontend and backend run together on port 5000, and Node.js can also open the application in the browser automatically."

---

## 2. Problem Statement

Solar panels generate electricity, but a system owner may not know:

- Whether the inverter is producing normally
- Whether a low reading is caused by clouds or dust
- Whether a problem is related to hardware
- Whether a technician is needed
- Whether the inverter belongs to one of several registered solar arrays
- Which maintenance request belongs to which system
- Whether the displayed production is actual measured data or an estimate

Many monitoring interfaces show only a number or an unclear warning. Solar Care tries to separate **demonstration data**, **measured telemetry**, **weather information**, and **hardware diagnosis** so that the user does not mistake an estimate for live measurement.

---

## 3. Main Objectives

The project has the following objectives:

1. Provide separate client and administrator portals.
2. Allow a customer to register and manage individual solar systems.
3. Keep every system connected to the correct owner.
4. Use server-side authentication instead of trusting browser-provided identity.
5. Allow inverter connection requests to be reviewed by an administrator.
6. Protect live telemetry ingestion using a system-specific webhook key.
7. Use Open-Meteo weather and irradiance to classify low production.
8. Support normal, weather-limited, hardware-fault, and standby states.
9. Show live readings and health messages on customer dashboards.
10. Allow administrators to inspect, edit, and manage every solar system.
11. Allow users to request maintenance and follow its progress.
12. Support English, Urdu, and Roman Urdu.
13. Use clear design tokens and responsive layouts.

---

## 4. Technology Stack

### Frontend

- **React 19:** builds the interactive user interface.
- **TypeScript:** provides static types and catches many mistakes during compilation.
- **Vite:** provides fast development and the production build.
- **Tailwind CSS:** provides responsive layout and reusable styling.
- **Lucide React:** provides SVG icons.
- **React Context:** manages authentication, language, solar systems, and maintenance state.
- **Local browser storage:** keeps some UI-only state, including alert read state and the administrator-managed technician directory; these items are not synchronized to the SQLite server.

### Backend

- **Node.js:** runs JavaScript on the server.
- **Express 5:** provides REST API routes.
- **SQLite:** stores users, solar systems, maintenance requests, status history, and verification codes.
- **Node `node:sqlite`:** gives Node.js direct access to SQLite.
- **Nodemailer:** sends email OTP codes when SMTP configuration is available.
- **Google Identity Services:** supports Google sign-in when configured.
- **Native `fetch`:** calls Open-Meteo and optionally an external AI provider.

### Supporting Tools

- **npm:** installs and runs project scripts.
- **Oxlint:** checks source code for lint warnings and common mistakes.
- **Node test runner:** runs backend and route tests.
- **Vite production build:** compiles the browser application into `dist`.

---

## 5. System Architecture

The application follows a three-layer architecture:

```text
Browser / React Frontend
        |
        | HTTP REST requests with bearer session token
        v
Express 5 Backend
        |
        | SQL operations
        v
SQLite Database
```

The browser does not manage authorization by itself. It sends a session token in an `Authorization: Bearer <token>` header. The backend resolves that token to a real server-side user and role before allowing access.

External services are used as follows:

- Open-Meteo provides weather and irradiance data.
- Gmail SMTP delivers verification and recovery codes if configured.
- Google Identity verifies Google sign-in credentials.
- An optional AI provider can answer open-ended solar questions.
- A Huawei FusionSolar helper exists on the server, but it is not connected to a registered API route or app workflow in this version.

---

## 6. Major Application Folders

### Frontend

- `src/App.tsx` is the main route and portal switcher.
- `src/components/auth/` contains login, sign-up, OTP, and password recovery.
- `src/components/dashboard/` contains the customer dashboard.
- `src/components/performance/` contains production and performance information.
- `src/components/systems/` contains system cards and live inverter connection requests.
- `src/components/admin/` contains the administrator control center.
- `src/components/technicians/` contains the technician directory.
- `src/components/maintenance/` contains service request creation and tracking.
- `src/components/assistant/` contains the Solar Assistant.
- `src/context/` contains shared React application state.
- `src/services/api.ts` contains frontend REST API calls.
- `src/i18n/` contains English, Urdu, and Roman Urdu text support.
- `src/types/index.ts` contains the main TypeScript interfaces.

### Backend

- `server/index.js` registers the main Express API.
- `server/database.js` manages SQLite operations and legacy import.
- `server/auth.js` manages server sessions and access middleware.
- `server/inverterRoutes.js` manages connection approval and telemetry ingestion.
- `server/weatherDiagnostics.js` manages Open-Meteo caching and diagnosis.
- `server/fusionsolar.js` contains Huawei configuration, authentication, and KPI parsing helpers; it is not wired into the live app flow.
- `server/googleAuth.js` verifies Google identity tokens.
- `server/mailer.js` sends email codes.
- `server/aiBrain.js` handles local and optional AI assistant responses.
- `server/schema.sql` defines the relational database structure.
- `server/test/` contains automated tests.

### Root Files

- `run.bat` is the available Windows launcher. `start-platform.js` checks for a production bundle, starts the Express server on port 5000, waits for `/api/health`, and opens the site in a browser. It builds only when `dist/index.html` is missing.
- `package.json` defines `npm start`, `npm run server`, `npm run dev`, `npm run build`, `npm test`, and `npm run lint`.
- `package-lock.json` records the installed package versions; `vite.config.ts`, `tailwind.config.js`, `postcss.config.js`, `tsconfig*.json`, and `index.html` configure the frontend toolchain.
- `.env.example` documents optional server settings. `.env` is local configuration and must not be shared or committed with real secrets.
- `simulate_inverter.js` sends normal or low-production telemetry to the ingest endpoint.
- `SolarCare-Frontend-Delivery.zip`, when present, is a packaged frontend delivery archive; the repository source and `package.json` remain the editable project.
- `README.md` contains setup and operational instructions; some launcher/provider instructions in it may describe older functionality, so follow this guide's implementation notes and inspect the current code before claiming integrations.
- `TEACHER_PROJECT_EXPLANATION.md` is this presentation guide.

The project also has `public/` for static assets, `src/assets/` for imported images, `dist/` for generated frontend output, and `node_modules/` for installed packages. `dist/` and `node_modules/` are generated or installed locally and are not source modules.

### Remaining Frontend and Server Modules

- `src/main.tsx` mounts the React application; `src/App.tsx` wraps the providers and renders the role-specific views.
- `src/App.css` and `src/index.css` hold application-level styling, typography, animation, and accessibility behavior.
- `src/components/common/` contains the shared header, sidebar, status badge, and CSS solar illustration.
- `src/components/weather/SystemWeatherCard.tsx` and `src/hooks/useSolarWeather.ts` display current weather and forecast data.
- `src/data/mockAlerts.ts`, `mockTechnicians.ts`, and `mockChatbot.ts` provide local fallback/demo content. `src/utils/performanceProfile.ts` creates a deterministic, explicitly estimated solar profile; it is not measured inverter history.
- `src/utils/diagnosticEngine.ts` evaluates profile-based performance; `src/types/index.ts` defines the shared frontend data contracts.
- `server/db.js` is only a backwards-compatibility re-export. The actual persistence implementation is `server/database.js`.
- `server/data/solarcare.sqlite` is the active local database. SQLite may create `-wal` and `-shm` sidecar files while running.
- `server/data/solarcare_db.json` is a legacy import source used only when the SQLite database is empty; it is not the active database.
- `server/test/` contains tests for authentication, database persistence, connection approval/ingestion, weather diagnostics, Google identity, assistant behavior, and FusionSolar parsing.

---

## 7. Authentication and Account Flow

### Email Sign-Up

1. The user enters an email address.
2. The backend validates the email format.
3. The backend generates a six-digit OTP.
4. If SMTP is configured, Nodemailer sends the OTP to the email account.
5. If SMTP is not configured, the backend logs the OTP for local development. This is not a production-safe delivery mode.
6. The frontend does not display the OTP.
7. The user enters the code and the backend verifies it.
8. The user creates a strong password.
9. The password is converted into a salted secure hash before storage.

The password rules require at least:

- 8 characters
- One uppercase letter
- One lowercase letter
- One number
- One special character

### Login

The backend verifies the email and password. On success, it creates a random server-side session token. The token expires after twelve hours. Every protected route checks this token.

The current user's role is resolved by the server from the SQLite user record. The initial local database includes a seeded administrator role; authorization does not depend on comparing email addresses, and a browser cannot promote itself by sending a role field.

### Forgot Password

The forgot-password flow sends a separate OTP, verifies it, and lets the user set a strong replacement password. Verification codes expire after ten minutes.

### Google Sign-In

Google sign-in is optional and requires a configured Google client ID. The backend validates the Google token before creating or linking an account.

---

## 8. Role-Based Portal Separation

The application has two main role views.

### Customer Portal

The customer may access:

- Dashboard
- Performance
- My Solar Systems
- Alerts
- Maintenance
- Technician directory
- Solar Assistant
- Profile

The customer can only receive systems owned by that account.

### Administrator Portal

The administrator may access:

- Admin overview
- All solar systems
- Connection approvals
- Technician management
- Service requests
- Platform data
- Profile

The administrator profile does not expose customer onboarding or client-side system management. The all-systems view is reserved for fleet inspection and administration.

The backend also enforces this separation. A customer who manually calls an administrator route receives `403 Forbidden`.

The authorization claim applies to routes that actually use `requireAuth` and `requireAdmin`. The service-request endpoints currently do not apply those middleware checks; see **Security and Data Honesty** and **Known Limitations** before describing this as production-ready security.

---

## 9. Solar System Registration

Each system has:

- Unique system ID
- Owner ID
- System name
- Location
- Capacity in kW
- Inverter brand
- Inverter model
- Serial number
- Installation date
- Latitude
- Longitude
- Panel count
- Panel type
- Battery capacity
- Connection status
- Monitoring status
- Optional live telemetry
- Optional provider telemetry

The default coordinates are Lahore:

- Latitude: `31.4697`
- Longitude: `74.4428`

The system also supports city defaults for Lahore, Islamabad, Karachi, Faisalabad, and Multan.

---

## 10. Connection Status Model

Each system uses one of four connection states:

| Status | Meaning |
|---|---|
| `demo` | Demonstration or estimated profile |
| `pending_approval` | Customer submitted a live connection request |
| `connected` | Administrator approved the system |
| `rejected` | Administrator rejected the request |

This prevents an unapproved inverter key or manually entered token from automatically becoming live telemetry.

---

## 11. Live Inverter Connection Workflow

### Customer Step

The customer opens **My Solar Systems** and selects **Connect Live Inverter** or **Resubmit Connection**.

The form collects:

- Inverter brand
- Inverter serial number or Wi-Fi logger serial
- Connection method
- API token or station ID
- City
- Latitude and longitude

The request is sent to:

```text
PATCH /api/systems/:id/request-connection
```

The request changes the status to `pending_approval`.

The form supports Huawei, Inverex, Growatt, Sungrow, Solis, Knox, GoodWe, and Fronius as submitted brand choices. Choosing **Cloud API Token** does not itself configure or start a vendor polling integration; the current live path is the approved webhook.

### Administrator Step

The administrator sees the pending request in **Connection Approvals**, including:

- Owner name
- Owner email
- System name
- Capacity
- City
- Inverter brand
- Serial number
- Submitted token

The administrator may approve or reject the request.

Approval:

- Generates `ingestWebhookKey`
- Sets status to `connected`
- Initializes the live telemetry object

A generated key looks like:

```text
sc_live_<16 hexadecimal characters>
```

Rejection:

- Sets status to `rejected`
- Stores an administrator rejection reason

### Telemetry Ingestion

An approved inverter or simulator sends:

```json
{
  "systemId": "system-id",
  "ingestWebhookKey": "sc_live_key",
  "acPowerWatts": 8200,
  "dcVoltage": 350,
  "mppt1Watts": 4100,
  "mppt2Watts": 4100
}
```

The endpoint is:

```text
POST /api/telemetry/ingest
```

The backend:

1. Finds the system.
2. Checks that it is connected.
3. Checks that the webhook key is present and exact.
4. Uses a timing-safe comparison.
5. Validates that telemetry values are numeric and non-negative.
6. Calls the weather service.
7. Evaluates the diagnostic status.
8. Adds the timestamp.
9. Persists the live reading.

If weather retrieval fails, ingestion returns `503` and does not save an incorrect diagnosis.

---

## 12. Weather-First Diagnostic Engine

The weather engine calls Open-Meteo with:

- Latitude
- Longitude
- Shortwave radiation
- Cloud cover
- Weather code

Responses are cached by coordinate pair for ten minutes. This reduces repeated external requests.

### Expected Production

The engine calculates:

```text
expected watts = capacity kW × irradiance W/m² × 0.80
```

For example, a 10 kW system under 1000 W/m² has an approximate idealized reference of 8000 W.

### Diagnostic Decision Order

1. **Standby**

   If irradiance is below 25 W/m², the system is in nighttime or low-light standby.

2. **Weather Limited**

   If output is below 75% of expected and either cloud cover is above 40% or irradiance is below 300 W/m², the low output is classified as weather-related.

3. **Hardware Fault**

   Under clear-sky conditions, the system checks MPPT imbalance and inverter trip conditions. A large MPPT difference or DC voltage with no AC output can indicate a hardware, string, shading, dust, inverter, or grid issue.

4. **Normal**

   If the output meets the weather-adjusted threshold, the engine reports normal operation.

The weather check comes before the hardware check. This is important because a low reading on a cloudy day should not immediately be reported as an inverter fault.

---

## 13. Dashboard and Performance Behavior

### Customer Dashboard

The dashboard displays:

- Active system name
- Capacity
- Location
- Live AC power
- Irradiance
- Cloud cover
- AI weather and health diagnostic
- Last update information

The diagnostic card changes color and content based on status:

- Green for normal
- Amber or blue for weather limited
- Red for hardware fault
- Slate for standby or waiting

A hardware fault can open the verified technician page with a filter for the detected inverter brand.

### Performance Page

The performance page uses Recharts to show timestamped inverter readings and weather data with selectable 24-hour, 7-day, and 30-day ranges. Interactive tooltips display the sampled values and readings are grouped by hour or day. It also shows:

- Current output
- Today's energy
- Lifetime energy
- A clear measured-data or no-measurement state
- Stored AC power and solar irradiance history when available

The application does not create estimated production values from capacity. Webhook readings are retained in the time-series table and can be charted, but the webhook payload does not include daily or lifetime energy totals. Those totals remain unavailable unless a connected provider supplies them.

### Connected-System Polling

TanStack Query polls only the current telemetry endpoint for a connected system:

```text
GET /api/systems/:id/telemetry/current
```

every five seconds while the client portal is active. The system list is cached separately, avoiding repeated downloads of unchanged metadata. Admin approval requests refresh on their own slower interval.

The backend rejects a request for another user's ID.

---

## 14. Administrator Fleet Management

The administrator fleet view includes:

- Every registered client system
- Owner name and email
- System location
- Capacity
- Inverter details
- Panel information
- Connection status
- Search by owner or system
- Edit and delete actions
- System detail modal
- Measured telemetry
- Live inverter telemetry
- Webhook key information for approved systems

The edit operation allows the administrator to update:

- Name
- Location
- Capacity
- Inverter brand
- Inverter model
- Panel count
- Location coordinates

The delete operation removes the selected system after confirmation.

The fleet is owner-linked, so administrators can identify which client owns each asset.
Administrator fleet retrieval and system administration are protected by authenticated admin routes. Client-owned system creation, update, and deletion use the authenticated user identity or owner/admin access checks.

---

## 15. Technician and Maintenance Module

The technician module stores information such as:

- Name
- Initials
- Phone
- Service area
- Distance
- Supported inverter brands
- Verification status
- Experience
- Rating
- Availability
- Hourly rate
- Certifications

The service module has:

- Requested
- Accepted
- In Progress
- Completed

Each status change is stored as an event with a timestamp and note. This gives a maintenance timeline instead of only a final status.

The user can create a request, attach a preferred date, select a problem category, and track its progress.

There is an important persistence distinction: service requests are stored in SQLite, but the technician directory and administrator technician edits are currently stored in the browser's `localStorage`, not in a server-side technician table or API. A different browser or device therefore will not automatically receive those technician edits.

---

## 16. Solar Assistant

The assistant provides solar-related guidance.

It can answer:

- Panel cleaning questions
- General solar performance questions
- Billing and net-metering explanations
- Maintenance guidance
- Safety questions

Safety responses do not tell users to open or repair energized inverter and high-voltage parts themselves. It directs them to qualified professionals.

The assistant uses:

- A local knowledge base for reliable common topics
- An optional provider API for open-ended answers
- The selected language

When an optional external AI provider is enabled, the application sends the user's question and selected language, not their account or system records. Without provider credentials, the local solar knowledge base is used. External provider use requires its own configuration and should be disclosed in a real deployment.

---

## 17. Database Design

The main relational tables are:

### `users`

Stores account ID, name, email, password hash, Google ID, verification state, language preference, creation date, and role.

### `verification_codes`

Stores email, OTP code, expiry, and verification state.

### `solar_systems`

Stores system ownership and core hardware fields in columns. Additional fields such as coordinates, inverter serial, submitted API token, webhook key, rejection reason, and live telemetry are preserved in `extra_json`. Provider KPI data is stored separately as `telemetry_json`.

### `service_requests`

Stores service owner, system, technician, problem, description, preferred date, status, and timestamp.

### `service_request_status_events`

Stores status history and notes for each maintenance request.

SQLite foreign keys and indexes ensure that:

- Systems belong to users
- Requests belong to systems and users where applicable
- Deleted systems or users do not leave uncontrolled orphan records
- Common user and system searches are efficient

`server/data/solarcare.sqlite` is the active database. On startup, `database.js` imports `server/data/solarcare_db.json` only if the SQLite database contains no users. Existing JSON records are not continuously synchronized into SQLite. `server/db.js` is a compatibility re-export of the active database module, not a JSON database implementation.

---

## 18. Main API Endpoints

### Authentication

- `GET /api/auth/config`
- `POST /api/auth/check-email`
- `POST /api/auth/send-code`
- `POST /api/auth/verify-code`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/session`
- `POST /api/auth/logout`
- `POST /api/auth/google`
- `POST /api/auth/forgot-password/send-code`
- `POST /api/auth/forgot-password/verify`
- `POST /api/auth/forgot-password/reset`

### Systems

- `GET /api/systems`
- `GET /api/systems/user/:userId`
- `POST /api/systems`
- `PUT /api/systems/:id`
- `DELETE /api/systems/:id`
- `PATCH /api/systems/:id/request-connection`

### Administrator

- `GET /api/admin/systems`
- `GET /api/admin/systems/pending`
- `PATCH /api/admin/systems/:id/review`

### Telemetry

- `POST /api/telemetry/ingest`

### Maintenance and Technicians

- `GET /api/requests/user/:userId`
- `POST /api/requests`
- `PATCH /api/requests/:id`

### Database and Assistant

- `GET /api/database/overview`
- `POST /api/database/reset`
- `POST /api/chat`
- `GET /api/health`

This is a REST API because the frontend sends HTTP requests and receives JSON responses.

There is currently no server-side technician API. Technician records are loaded from starter data or browser storage. Also, the three `/api/requests` routes above currently lack authentication and ownership/administrator authorization middleware. They are present and used by the UI, but must be secured before deploying the service-request feature to a public or multi-user production environment. No FusionSolar station-link or telemetry API route is currently registered.

---

## 19. Design System

The visual style uses:

- Forest emerald
- Solar amber
- Obsidian navy
- Neutral half-light backgrounds

The named design direction includes forest emerald, solar amber, obsidian navy, and half-light neutral. In the current Tailwind configuration, the active shared UI palette is primarily:

- Forest: `#173e32` through `#3b7056`
- Solar gold: `#cca52f`
- Page background: `#f2f3f1`
- Card surface: `#ffffff`
- Ink: `#191d1a`

Some older specifications describe the target colors `#059669`, `#F59E0B`, `#07101A`, and `#F1F5F9`; the current implementation's shared Tailwind tokens use the values listed above rather than those exact four values.

Other design practices include:

- Explicit `Solar Care` spacing
- White or neutral cards
- Clear status colors
- Visible keyboard focus
- Mobile sidebar navigation
- Responsive grids
- Reduced-motion support
- RTL direction for Urdu

The interface should not rely only on color. Status text and icons are included.

---

## 20. Localization

The project supports:

- English
- Native Urdu
- Roman Urdu

Urdu changes document direction to RTL and uses Noto Nastaliq or suitable Arabic fallbacks. The language setting is stored in the user profile and context.

Not every legacy string is translated in every older module, but the changed portal areas, live inverter pipeline, and shared navigation include the portal translation layer.

---

## 21. Production Chart Animation

The daily production chart uses hover and keyboard-focus animation.

When the user hovers over or keyboard-focuses a daily bar:

- The bar scales upward and changes to a gold accent.
- Its nearby kWh label lifts and receives a highlight.
- A visible focus ring and accessible label make the data point keyboard-readable.
- `motion-reduce` styles remove the transform and transition for reduced-motion preferences.

This improves usability and makes the chart feel interactive rather than static.

---

## 22. Security and Data Honesty

Important security protections include:

- Server-resolved authentication
- Role checks on administrator routes
- Owner checks on personal systems
- Password hashing
- Expiring verification codes
- Expiring sessions
- Timing-safe webhook key comparison
- Numeric and finite telemetry validation
- Weather failure handling
- Customer API-token removal from normal system responses
- Backend-only provider credentials

The scope of these protections matters. The main account and solar-system routes use server sessions and role/ownership middleware. However, the current service-request routes (`GET /api/requests/user/:userId`, `POST /api/requests`, and `PATCH /api/requests/:id`) do not yet use authentication or per-owner authorization. The project is therefore a functional prototype, not a fully security-reviewed public production service.

Important data-honesty rules include:

- No fake live reading is shown as real data.
- Demo systems remain clearly marked.
- Pending systems do not show an approved live key.
- A connected system waits until it receives a first reading.
- Vendor-cloud polling is not implied for brands that do not have verified adapters.
- Historical charts are not fabricated from current inverter output.

The submitted API token is currently stored as JSON inside SQLite's `extra_json` column for administrator review; it is not encrypted at rest. The server-side session registry is held in memory, so sessions are lost when the backend restarts. A production deployment should encrypt provider secrets, use managed key storage, persist or replace session storage, secure all maintenance routes, restrict CORS, use HTTPS, add rate limiting, and review database backups and access.

---

## 23. Local Setup

### Requirements

- Node.js 22.5 or newer
- npm
- A supported browser
- Installed npm dependencies (`npm install`)
- Optional Gmail app password
- Optional Google OAuth client ID
- Optional OpenAI API key
- Optional Huawei FusionSolar credentials

### Install and Run

```bash
npm install
npm start
```

`npm start` runs `start-platform.js`. That script builds the frontend only if `dist/index.html` is missing, starts Express on port 5000, waits for `/api/health`, and opens the browser. If source files have changed but an old `dist/` folder still exists, run `npm run build` first so Express serves the latest frontend.

For Vite frontend development:

```bash
npm run dev
```

Run the backend separately in another terminal with `npm run server` when using the Vite development server.

For a production build:

```bash
npm run build
```

For tests:

```bash
npm test
```

On Windows, `run.bat` checks Node.js and dependencies, copies `.env.example` to `.env` if needed, and launches the platform. A `start.bat` alias is not present in the current project.

To run only the production Express server (after building):

```bash
npm run server
```

---

## 24. Admin, Customer, and Inverter Demonstration Sequence

The teacher may be shown the project in this order.

### Step 1: Landing Page

Open the public landing page and explain the design, language selector, and sign-in or sign-up entry.

### Step 2: Customer Registration

Create or log in to a customer account. Show the email verification flow or Google sign-in if it is configured.

### Step 3: Solar System Setup

Show that a customer registers a real system with a name, location, capacity, inverter, panel information, and coordinates.

### Step 4: Connection Request

Open **My Solar Systems**, select the system, and submit **Connect Live Inverter**.

### Step 5: Administrator Review

Log in with the local account whose database role is `admin`, and open **Connection Approvals**.

Show the pending request and:

- approve it, or
- reject it with a reason

After approval, show the generated webhook key.

### Step 6: Simulator

Run:

```bash
node simulate_inverter.js <systemId> <webhookKey> normal
```

Then run the drop mode:

```bash
node simulate_inverter.js <systemId> <webhookKey> drop
```

Explain that `drop` uses live current weather. The result may be weather limited or hardware fault depending on irradiance and cloud cover.

### Step 7: Customer Dashboard

Return to the customer dashboard and show:

- Live AC power
- Irradiance
- Cloud cover
- Diagnostic card
- Hardware or weather classification

### Step 8: Fleet Administration

Open the administrator **Solar systems** section and demonstrate:

- Searching all clients
- Viewing owner details
- Viewing a system
- Editing and deleting a system
- Inspecting live inverter telemetry

### Step 9: Maintenance

Show technician directory and create or advance a maintenance request.

### Step 10: Multilingual and Responsive UI

Switch between English and Urdu and reduce the browser width to show the mobile navigation.

---

## 25. Testing and Verification

The project includes Node test suites for:

- Password hashing
- Verification codes
- Authentication sessions
- Owner and administrator access
- SQLite persistence
- Legacy status migration
- Google account linking
- Connection request ownership
- Pending queue authorization
- Approval and rejection
- Invalid webhook keys
- Weather service outage behavior
- Normal, weather-limited, hardware-fault, and standby diagnostics
- FusionSolar parsing and configuration
- Local Solar Assistant behavior

Verification should include:

```bash
npm run build
npm test
npm run lint
git diff --check
```

A build passing TypeScript and Vite compilation does not replace browser testing. The recommended final sign-off still includes:

- Authenticated customer login
- Authenticated administrator login
- Mobile layout
- Urdu/RTL layout
- Connection approval flow
- Simulator ingestion
- Maintenance booking
- Google sign-in if configured

---

## 26. Known Limitations

The project should be explained honestly.

1. The system does not automatically poll every inverter brand. The active live reading path is approved webhook ingestion.
2. The Huawei FusionSolar helper can validate configuration, authenticate and parse station KPIs, but it is not connected to an Express route or an administrator station-link UI. Do not claim that a user can link or refresh a FusionSolar station in the current app.
3. The webhook pipeline provides current readings and diagnostics, not a complete historical energy database.
4. The drop simulator classification depends on real-time weather.
5. Submitted inverter API tokens are stored unencrypted in SQLite for administrator review.
6. Service-request GET/create/update routes currently lack authentication and ownership checks; secure them before public deployment.
7. Technician records and admin technician edits are browser-local and do not synchronize across users or devices.
8. Automated React browser tests and a full device viewport matrix are not configured.
9. Google sign-in and OpenAI-powered assistant responses require external configuration.
10. Server sessions are memory-resident and are lost when Express restarts.
11. The active SQLite database is local to the running deployment unless an external persistence/backup strategy is added.
12. Weather and provider integrations depend on network availability.

---

## 27. Huawei FusionSolar Adapter Status

The project contains `server/fusionsolar.js`, which:

- Checks whether the HTTPS base URL and server-side username/password are configured.
- Reports FusionSolar as a potentially supported provider while marking Growatt and SolisCloud adapters as unverified.
- Logs in to the Huawei Northbound API and requests station real-time KPIs when its `fetchStationTelemetry` function is called.
- Parses supported `active_power`, `day_cap`, and `total_cap` fields into a timestamped telemetry object.
- Validates that returned station data matches the requested station and contains at least one supported measurement.

However, current `server/index.js` does not import or register a FusionSolar endpoint, and the administrator UI has no station-code link/refresh workflow. Therefore, the helper module and its tests are present, but FusionSolar readings are not available through the current user interface. The functioning live-reading path in this build is the admin-approved webhook pipeline.

---

## 28. Possible Teacher Questions and Short Answers

### Why did you use React?

"React makes it possible to reuse components and update the interface without a full page reload. The context system also keeps authentication and system state consistent."

### Why did you use Express?

"Express provides REST routes and middleware for authentication, authorization, database operations, and external service calls."

### Why did you use SQLite?

"SQLite is lightweight and zero-cost. It stores the project permanently in a local database and is suitable for a prototype or small deployment."

### How does role security work?

"The frontend hides menu options by role, and the protected authentication, admin, and solar-system routes also check the server session and role or owner. I should also be clear that the service-request routes still need authentication and owner checks before a public production release."

### How is the system owner protected?

"The owner ID comes from the server session. A client cannot add another user's ID to an ownership request."

### How are passwords protected?

"They are hashed using a salted password-hash scheme. Plain-text passwords are not stored."

### How is telemetry protected?

"A public ingestion route checks the system connection status and compares a generated webhook key with timing-safe comparison."

### How does weather help diagnosis?

"A system may have low output because of clouds or low irradiance. The engine checks weather first so it does not incorrectly report hardware failure."

### How does the system classify hardware faults?

"If irradiance and weather are good but output remains low, the system checks MPPT imbalance and inverter trip conditions."

### What is the advantage of caching weather?

"It prevents repeated Open-Meteo calls for the same coordinates and reduces network load."

### How does this differ from a normal CRUD project?

"The project does more than create and update records. It includes role security, external weather data, approval workflows, signed telemetry ingestion, diagnostics, maintenance tracking, and localization."

### How will you improve it next?

"My next priorities are securing the service-request routes, encrypting stored provider tokens, persisting technician records server-side, wiring a supported vendor adapter into authorized API routes and UI, adding historical telemetry storage, and performing authenticated browser/accessibility testing before deployment."

---

## 29. Final Project Summary

"In conclusion, Solar Care is a full-stack solar monitoring and maintenance prototype. It provides separate customer and administrator experiences, role and owner checks on the protected parts of the application, a persistent SQLite database, admin-approved webhook ingestion, free Open-Meteo weather data, weather-first fault diagnosis, maintenance workflows, technician browsing, and English, Urdu, and Roman Urdu support.

The system is designed to separate measured telemetry from estimated profiles and to avoid premature hardware conclusions when weather may explain low output. The webhook path is working; the vendor adapter, service-request security, encrypted token storage, and cross-device technician persistence remain limitations rather than completed production features.

The project demonstrates frontend development, backend API design, database modeling, authentication, authorization, external API integration, testing, localization, responsive design, and real-world solar-domain logic."
