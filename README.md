# Event Manager

An event-management application with a Flutter client and a Node.js/Express API backed by MongoDB.

## Architecture

```text
Flutter app (myapp)
  UI pages and widgets
        ↓
  BLoC state management
        ↓
  Domain use cases and repositories
        ↓
  HTTP data sources
        ↓
Express API (backend)
  Routers → controllers → Mongoose models → MongoDB
```

The Flutter client separates authentication and event management into feature folders. Each feature has presentation, domain, and data layers. `flutter_bloc` handles UI state, and the data sources use the `http` package to call the API.

The backend is a REST-style Express service. `server.js` configures JSON parsing, cookies, CORS, environment variables, and MongoDB, then mounts its routers. The category prefix is currently connected to the event router instead of the category router; see the integration notes below.

## Features

### Flutter client

- Sign-up and login screens.
- Event feed with event details and date/location information.
- Event search and event create, update, and delete operations represented in the event BLoC and use cases.
- A saved-events list held in the event BLoC's in-memory cart state.
- Flutter assets and platform scaffolding for Android, iOS, web, macOS, Windows, and Linux.

### Backend API

- Authentication endpoints for registration, login, and logout. User passwords are hashed with bcrypt; the API issues JWTs in an HTTP-only cookie and accepts bearer tokens in its authentication middleware.
- Event CRUD and search handlers.
- Category CRUD handlers.
- RSVP creation, listing, status updates, deletion, and lookup by event or user. RSVP statuses are `pending`, `attending`, and `Rejected`.
- MongoDB documents for users, events, categories, and RSVPs, with references between RSVP records and their event, user, and category.

## Project layout

```text
Event-manager-app/
├── backend/
│   ├── controller/    # Authentication, event, category, and RSVP handlers
│   ├── middleware/    # JWT verification
│   ├── model/         # Mongoose schemas
│   ├── router/        # Express route definitions
│   └── server.js      # API setup and startup
└── myapp/
    ├── lib/
    │   ├── core/      # Shared widgets
    │   └── features/  # Event and authentication layers
    ├── assets/
    └── pubspec.yaml
```

## Run locally

### Backend

Requirements: Node.js/npm and a reachable MongoDB instance.

1. From the project directory, install backend dependencies:

   ```sh
   cd Event-manager-app/backend
   npm install
   ```

2. The authentication controller imports `jsonwebtoken`, which is not declared in the backend manifest. Install it before starting the server:

   ```sh
   npm install jsonwebtoken
   ```

3. Create a `.env` file in the `backend/` directory with:

   ```dotenv
   MongoDBUrL=mongodb://127.0.0.1:27017/event-manager
   JWT_SECRET=replace-with-a-long-random-secret
   PORT=5002
   ```

4. Start the API:

   ```sh
   npm start
   ```

The server defaults to port `5002`.

### Flutter client

Requirements: Flutter SDK compatible with Dart `^3.6.1`.

```sh
cd Event-manager-app/myapp
flutter pub get
flutter run
```

The client currently uses `http://localhost:5002` as its API host. When running on a phone or emulator, change the host in the client data sources to an address reachable from that device.

## API route reference

The paths below are formed from the router mounts and route definitions currently in the source.

| Area | Routes |
| --- | --- |
| Authentication | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout` |
| Events | `POST /api/event/event/createevent`, `GET /api/event/event/getallevents`, `GET /api/event/events/:id`, `PUT /api/event/event/updateevent/:id`, `DELETE /api/event/event/deleteevent/:id` |
| Event search | Declared as `GET /api/event/events/searchevent` |
| RSVPs | `POST /api/rsvp/rsvps`, `GET /api/rsvp/rsvps`, `GET /api/rsvp/rsvps/:id`, `PUT /api/rsvp/rsvps/:id/status`, `DELETE /api/rsvp/rsvps/:id` |
| RSVPs by event/user | `GET /api/rsvp/events/:eventId/rsvps`, `GET /api/rsvp/users/:userId/rsvps` |

The category router defines `POST /createcateory` and CRUD routes under `/categories`, but it is not currently mounted by `server.js` as written.

## Current integration notes

- `server.js` currently imports `eventrouter` for both `/api/event` and `/api/category`; the category router is therefore not serving the category endpoints.
- The event search route is registered after `/events/:id`, so `/events/searchevent` can be matched as an event ID route.
- The Flutter event data source uses shorter/differently named paths and fields than the backend event router and controller. Align the paths and the event field names before relying on event writes or search from the app.
- The backend authentication controller imports `jsonwebtoken`, but that package is not listed in `backend/package.json`; install it as shown above before starting the server.
- The backend `test` script is a placeholder and exits with an error; no functioning automated test command is configured there yet.
