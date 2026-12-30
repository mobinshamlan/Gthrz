# Gthrz


Gthrz is a privacy-first app, for phones and the browser, for creating, joining, and managing social events.

Built with **React Native**, **Expo**, **TypeScript**, **Supabase**, and **Claude**, it focuses on secure event management, realtime collaboration, and AI-assisted planning while giving hosts fine-grained control over guest privacy and event visibility.

---

## Highlights

- 🤖 AI Smart Planner powered by Claude
- 📱 One codebase for iOS, Android and the web, built with React Native & Expo
- 🔐 Phone OTP authentication with Supabase
- ⚡ Realtime synchronization using Supabase Realtime
- 📍 Fine-grained privacy and location controls
- 👥 RSVP workflow with host approval

---

# AI Smart Planner

Smart Planner is an AI-assisted event planning workflow designed to help hosts create events faster while keeping them in complete control.

Rather than completing the event form automatically, Smart Planner generates structured suggestions for individual fields. Users review and accept each suggestion independently, keeping full control over the final event.

<p align="center">
  <img src="assets/screenshots/ai-planner-prompt.png" width="250">
</p>

Open Smart Planner from the event form, describe the event in your own words, then take or ignore each suggestion.

### Smart Planner can suggest

- Event title
- Description
- Event type
- Audience
- Privacy settings
- Dress code
- Guest capacity
- Approval requirement
- Shared bring list

### Smart Planner intentionally does **not** generate

- Dates
- Times
- Locations
- Invite codes
- Cover images
- IDs
- System-generated values

### Architecture

```text
User Prompt
      │
      ▼
Supabase Edge Function
      │
      ▼
Claude API (Claude Haiku 5.5)
      │
      ▼
Structured SmartPlan JSON
      │
      ▼
Inline Suggestions
      │
      ▼
User reviews and accepts suggestions
```

Unlike traditional AI form generators, Smart Planner never overwrites existing user input automatically. The host always decides which suggestions to use.

---

# Screenshots


## Welcome

<p align="center">
  <img src="assets/screenshots/welcome.png" width="280">
</p>

Secure phone OTP authentication powered by Supabase Authentication.

---

## Home • Discover • Events

<p align="center">
  <img src="assets/screenshots/home.png" width="250">
  <img src="assets/screenshots/discover.png" width="250">
  <img src="assets/screenshots/events.png" width="250">
</p>

Personalized dashboard with upcoming events, public event discovery, and quick access to hosted and joined events.

---

## Event Creation

<p align="center">
  <img src="assets/screenshots/create-event.png" width="250">
  <img src="assets/screenshots/create-event-settings.png" width="250">
</p>

Create customizable events with invite codes, audience restrictions, guest visibility settings, timed location reveal, and extensive privacy controls.

---

## Event Details

<p align="center">
  <img src="assets/screenshots/event-detail.png" width="250">
  <img src="assets/screenshots/event-guests.png" width="250">
</p>

View complete event information, manage RSVPs, browse guest lists, organize shared contributions, and access schedules from a single event page.

---

## Profile

<p align="center">
  <img src="assets/screenshots/profile.png" width="280">
</p>

Manage your profile, saved events, and hosted events.

---

# Features

### AI Smart Planner

- Natural language event planning
- Structured AI suggestions
- Inline suggestion workflow
- Individual suggestion acceptance
- User-controlled editing
- Claude API integration, with daily limits per person and for the whole app

### Authentication

- Phone OTP authentication
- Persistent user sessions
- Invite-code event access

### Events

- Public and private events
- RSVP workflow with host approval
- Guest capacity management
- Shared bring lists
- Event lineups
- Dress codes
- Audience selection

### Privacy

- Timed location reveal
- Guest name visibility
- Guest profile photo visibility
- Configurable event visibility

### Infrastructure

- Realtime synchronization using Supabase Realtime
- Push notification infrastructure
- AI processing with Supabase Edge Functions
- Profile photos and event covers stored with Supabase Storage

> **Note**
>
> Event prices shown in the application are informational only. Gthrz does not process payments.

---

# Technologies

### Mobile

- React Native
- Expo SDK 54
- Expo Router
- TypeScript

### State Management

- React Context API

### Backend

- Supabase
  - PostgreSQL
  - Authentication
  - Storage
  - Realtime
  - Edge Functions

### AI

- Claude API
- Claude Haiku 5.5

### Notifications

- Expo Notifications

---

# Project Structure

```text
app/                    Screens and navigation
src/components/         Shared UI components
src/state/              Event, onboarding, and favourites state
src/lib/                Authentication, Supabase, realtime, notifications
src/brand/              Sets event names in the style of the logo
src/theme/              Design system
test-backend/           In-browser database for the test version
supabase/functions/     Edge Functions
supabase/migrations/    Database migrations and RLS policies
```

---

# Database

The repository includes a complete database schema snapshot located at:

```text
supabase/schema.sql
```

It documents:

- Tables
- Relationships
- Constraints
- Indexes
- Storage buckets
- Realtime configuration
- Row Level Security (RLS) policies

No production data, secrets, or user information are included.

---

# Running Locally

Create a `.env` file from `.env.example`.

```bash
cp .env.example .env
```

Then add your Supabase project credentials:

```bash
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=
```

To enable AI features, configure the following Supabase secret:

```text
ANTHROPIC_API_KEY
```

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run start
```

Or run Expo directly:

```bash
npx expo start --tunnel --go
```

### In a browser

```bash
npm run web
```

To try the app with nothing set up, run the test version. It needs no Supabase project and no login: a small Postgres runs inside the page with the real schema and privacy rules, filled with made-up events. The bar at the top switches between a host and a guest. The login code is `123456`.

```bash
npm run web:test
```

`npm run build:web` builds the web version into `dist/`. The test version can't be built for production: the build stops if both are asked for.

Set `EXPO_PUBLIC_WEB_URL` to the address of your web version so invites sent from the phone app include a link.

### Checks

Run the TypeScript type checker:

```bash
npx tsc --noEmit
```

---

# Authentication & Notifications

Production authentication uses Supabase Phone OTP with a configured SMS provider.

For development, a **Skip OTP (Demo Mode)** option is available. It creates a local identity without an authenticated Supabase session, making it useful for UI development while disabling authenticated features.

Push notification infrastructure is implemented using Expo Notifications and Supabase Edge Functions.

---

# Testing

The privacy rules are covered by a pgTAP test suite that runs against the database: `supabase/tests/event_privacy_rls.test.sql` (29 tests). It checks that:

- A guest with an RSVP can read their private event; a stranger and an anonymous user cannot.
- Hidden guest names and avatars hide other guests' RSVPs.
- The exact address can't be selected from the events table, and an invite-code lookup doesn't return it.
- Before the reveal time a guest can't read the exact location; after it an approved guest can, and the host always can.
- An address the host types by hand follows the same rules, including events saved before the rule existed.

`supabase/tests/phone_format_rls.test.sql` (8 tests) checks that a signed-in phone number matches the saved one, whether or not it has a plus.

`supabase/tests/photo_storage_rls.test.sql` (9 tests) checks that people can only add photos to their own folder, and that nobody can replace or list them.

`supabase/tests/strangers_rls.test.sql` (8 tests) checks that someone who isn't signed in can't read a host's phone number, also not through an invite, and can't list invite codes.

`supabase/tests/daily_uses.test.sql` (5 tests) checks the daily limits on the Smart Planner and notifications.

Run them with `supabase test db` (needs the Supabase CLI and a local stack).

---

# Current Limitations

- Offline mode is not currently supported.
- Payment processing is intentionally outside the project scope.
- Favourites and recommendations are currently stored locally and do not sync across devices.
- Automated tests cover the privacy rules only; UI and end-to-end tests are not yet added.
- Additional production hardening—including rate limiting, monitoring, and security refinement—is planned before public release.

---

# License

This repository is source-available for portfolio and review purposes only.

You may view the source code, but you may not copy, modify, distribute, sublicense, or use it for commercial or production purposes without prior permission.

Copyright © 2026 Mohammed Ali Bin Shamlan.

All rights reserved.