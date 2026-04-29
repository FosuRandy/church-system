# Fountain Gate Chapel - Church Management System

## Overview

Fountain Gate Chapel (Open Heavens Pastures, Dome-Kotoku) is a full-stack church management system built with React, Express, and PostgreSQL. It provides comprehensive tools for managing church operations including member management, departments, financial tracking (donations/pledges), events, announcements, and prayer requests. The application uses Replit Auth for authentication and features a modern, responsive UI with data visualization dashboards.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter (lightweight client-side routing)
- **State Management**: TanStack React Query for server state and caching
- **UI Components**: shadcn/ui component library built on Radix UI primitives
- **Styling**: Tailwind CSS with custom CSS variables for theming
- **Forms**: React Hook Form with Zod validation via @hookform/resolvers
- **Charts**: Recharts for dashboard analytics and data visualization
- **Build Tool**: Vite with custom plugins for Replit integration

### Backend Architecture
- **Runtime**: Node.js with Express
- **Language**: TypeScript with ES modules
- **API Design**: RESTful endpoints defined in shared/routes.ts with Zod schema validation
- **Database ORM**: Drizzle ORM with PostgreSQL dialect
- **Session Management**: express-session with connect-pg-simple for PostgreSQL session storage

### Data Storage
- **Primary Database**: PostgreSQL (required via DATABASE_URL environment variable)
- **Schema Location**: shared/schema.ts defines all database tables using Drizzle
- **Migrations**: Drizzle Kit with migrations stored in /migrations directory
- **Key Tables**: roles, appUsers, members, departments, events, donations, donationTypes, pledges, announcements, prayerRequests, assets, families, services, attendance

### Authentication
- **Provider**: Replit Auth (OpenID Connect)
- **Session Storage**: PostgreSQL via sessions table (mandatory for Replit Auth)
- **User Storage**: Dual table approach - Replit Auth uses `users` table, application extends with `appUsers` table linked via replit_id
- **Protected Routes**: AuthGuard component wraps application routes, redirecting unauthenticated users to /api/login

### Project Structure
```
├── client/src/          # React frontend
│   ├── components/      # UI components (shadcn/ui + custom)
│   ├── hooks/           # Custom React hooks (use-auth, use-church-data)
│   ├── pages/           # Page components
│   └── lib/             # Utilities (queryClient, utils)
├── server/              # Express backend
│   ├── routes.ts        # API route definitions
│   ├── storage.ts       # Database access layer
│   └── replit_integrations/auth/  # Replit Auth integration
├── shared/              # Shared code between client/server
│   ├── schema.ts        # Drizzle database schema
│   ├── routes.ts        # API contract definitions with Zod
│   └── models/auth.ts   # Auth-specific models
└── migrations/          # Database migrations
```

### Build System
- **Development**: tsx for TypeScript execution, Vite dev server with HMR
- **Production Build**: Custom script using esbuild for server bundling, Vite for client
- **Output**: dist/public for client assets, dist/index.cjs for server bundle

## External Dependencies

### Database
- **PostgreSQL**: Primary data store, connection via DATABASE_URL environment variable
- **Drizzle Kit**: Schema migrations with `npm run db:push`

### Authentication Services
- **Replit Auth**: OpenID Connect provider at https://replit.com/oidc
- **Required Environment Variables**: DATABASE_URL, SESSION_SECRET, REPL_ID, ISSUER_URL

### Third-Party Libraries
- **Radix UI**: Accessible component primitives (dialog, dropdown, select, etc.)
- **Recharts**: React charting library for dashboard visualizations
- **date-fns**: Date formatting and manipulation
- **Zod**: Runtime type validation for API contracts
- **Passport**: Authentication middleware (used by Replit Auth integration)

### Development Tools
- **Vite Plugins**: @replit/vite-plugin-runtime-error-modal, cartographer, dev-banner
- **TypeScript**: Strict mode enabled, path aliases configured (@/, @shared/)