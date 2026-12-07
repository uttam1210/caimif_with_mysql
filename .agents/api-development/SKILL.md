---
name: api
description: Enforces clean, modular, scalable, and maintainable API development using SOLID principles, separation of concerns, and a strict Route-Controller-Service-Repository architecture. Use when creating, updating, or refactoring CRUD APIs and backend modules.
---

# API Development Skill

## 1. Core Principles

All API development must follow these principles:

- **SOLID:** Apply SOLID principles pragmatically without unnecessary abstractions.
- **Separation of Concerns:** Every layer must have a clearly defined responsibility.
- **DRY:** Avoid unnecessary duplication of code and logic.
- **KISS:** Prefer simple, readable, and straightforward implementations.
- **Modularity:** Each module must be independently maintainable and extendible.
- **Scalability:** Structure the code so new features can be added without modifying unrelated modules.
- **Consistency:** Follow established project conventions and naming patterns.

Avoid overengineering. Do not introduce unnecessary design patterns, interfaces, factories, classes, or abstractions.

## 2. Mandatory Architecture

Every CRUD module must follow this architecture:

**Route → Controller → Service → Repository → Database**

Each layer must be maintained separately.

### Layer Responsibilities

#### A. Routes Layer

Location: `app/api/`

Responsibilities:
- Define API endpoints.
- Handle HTTP methods such as GET, POST, PATCH, PUT, and DELETE.
- Extract route parameters and request information.
- Invoke the appropriate controller method.
- Return the controller's HTTP response.

Rules:
- Routes must not contain business logic.
- Routes must not directly interact with Prisma.
- Routes must not contain database queries.
- Routes must not implement complex validation or data transformation.

#### B. Controller Layer

Location: `server/modules/{module}/{module}.controller.ts`

Responsibilities:
- Handle incoming API requests.
- Extract and validate request payloads using the project's validation utilities.
- Invoke the appropriate service methods.
- Handle HTTP status codes and response formatting.
- Forward errors to the centralized error-handling mechanism.

Rules:
- Controllers must not directly access Prisma.
- Controllers must not contain database queries.
- Controllers must not implement business logic.
- Controllers must not be responsible for database transactions.

#### C. Service Layer

Location: `server/modules/{module}/{module}.service.ts`

Responsibilities:
- Implement business logic.
- Coordinate multiple repository operations when required.
- Enforce business rules and application-level constraints.
- Coordinate database transactions through repository methods.
- Handle business-level validations.
- Coordinate operations involving multiple repositories when necessary.

Rules:
- Services must not handle HTTP requests or responses.
- Services must not depend on Next.js route handlers.
- Services must not contain raw Prisma queries.
- Services must communicate with the database through repositories.

#### D. Repository Layer

Location: `server/modules/{module}/{module}.repository.ts`

Responsibilities:
- Handle all database interactions.
- Execute Prisma queries and mutations.
- Implement database-level filtering, sorting, pagination, and searching.
- Handle database transactions when appropriate.
- Return database results to the service layer.

Rules:
- Repositories must not contain business logic.
- Repositories must not handle HTTP requests or responses.
- Repositories must not format API responses.
- Repositories must not depend on controllers or route handlers.

## 3. Recommended Folder Structure

Every module must maintain its own routes, controller, service, and repository responsibilities.

Example:

```text
src/
├── app/
│   └── api/
│       └── users/
│           ├── route.ts
│           └── [id]/
│               └── route.ts
│
├── server/
│   ├── modules/
│   │   └── users/
│   │       ├── users.controller.ts
│   │       ├── users.service.ts
│   │       ├── users.repository.ts
│   │       ├── users.validation.ts
│   │       └── users.types.ts
│   │
│   ├── lib/
│   │   ├── prisma.ts
│   │   └── errors.ts
│   │
│   └── utils/
│       └── api-response.ts
│
└── ...
```

Do not change the established project folder structure. Adapt the implementation to existing conventions when they differ from this example.

## 4. CRUD Development Standards

Every CRUD module should implement the following operations when required by the feature.

| Operation | HTTP Method | Responsibility |
|---|---|---|
| Create | POST | Create a new resource |
| Read All | GET | Retrieve resources |
| Read One | GET | Retrieve a resource by ID |
| Update | PATCH/PUT | Update an existing resource |
| Delete | DELETE | Delete a resource |

Each operation must follow the complete architecture:

Route → Controller → Service → Repository.

Do not skip layers for convenience.

## 5. Validation and Error Handling

- Use Zod for request validation if it is already part of the project stack.
- Maintain validation schemas separately from controllers.
- Validate incoming data before executing business operations.
- Never trust client-provided data.
- Use centralized error handling.
- Create reusable application-level error types where necessary.
- Return consistent API response structures.
- Do not expose internal database errors, stack traces, or sensitive information to clients.

## 6. Database and Prisma Standards

- All database interactions must happen through repositories.
- Use the existing Prisma client instance.
- Never instantiate PrismaClient inside individual repositories or services.
- Use Prisma's generated types wherever appropriate.
- Avoid unnecessary raw SQL queries.
- Use transactions for operations requiring atomicity.
- Handle unique constraints, foreign key constraints, and other database errors appropriately.
- Avoid unnecessary database queries and N+1 query problems.

## 7. Security Standards

- Never store plaintext passwords.
- Hash passwords using an appropriate password-hashing algorithm.
- Never return passwords, password hashes, refresh tokens, or other sensitive fields in API responses.
- Apply authentication and authorization wherever required.
- Enforce RBAC in the appropriate server-side layer.
- Never trust role or permission information supplied directly by the client.
- Validate and sanitize user-controlled inputs appropriately.

## 8. Code Quality Standards

All generated code must:

- Be human-readable and self-explanatory.
- Follow consistent naming conventions.
- Use TypeScript strict typing.
- Avoid unnecessary `any` types.
- Use async/await for asynchronous operations.
- Include meaningful comments where the workflow or business logic requires clarification.
- Keep functions focused on a single responsibility.
- Avoid unnecessarily large files and functions.
- Reuse existing utilities instead of duplicating implementations.
- Avoid unnecessary abstractions and overengineering.

## 9. Dependency Direction

Maintain the following dependency direction:

```text
Routes
   ↓
Controller
   ↓
Service
   ↓
Repository
   ↓
Database
```

The dependency direction must never be reversed.

Examples of prohibited dependencies:

- Repository → Controller
- Repository → Service
- Service → Controller
- Service → Route
- Controller → Repository (direct access)

Each layer should communicate only with the appropriate adjacent layer.

## 10. Implementation Workflow

Whenever creating a new API module:

1. Inspect the existing project architecture and conventions.
2. Understand the Prisma model and its relationships.
3. Identify the required CRUD operations.
4. Define request and response types.
5. Create validation schemas.
6. Implement repository methods for database operations.
7. Implement service methods for business logic.
8. Implement controller methods for request handling.
9. Connect controller methods to Next.js API routes.
10. Implement appropriate error handling and security checks.
11. Verify TypeScript types and Prisma compatibility.
12. Test the complete API workflow.

When modifying an existing module, preserve its established architecture and avoid unnecessary changes to unrelated files.

## 11. Final Enforcement Rules

Before considering an API implementation complete, verify:

- [ ] Routes, controllers, services, and repositories are separated.
- [ ] No business logic exists inside route handlers.
- [ ] No database queries exist outside repositories.
- [ ] No HTTP-specific logic exists inside services or repositories.
- [ ] Validation is implemented appropriately.
- [ ] Error handling is consistent.
- [ ] Authentication and authorization are enforced where required.
- [ ] Sensitive information is protected.
- [ ] TypeScript types are properly defined.
- [ ] No unnecessary abstractions or overengineering have been introduced.
- [ ] Existing project architecture has been preserved.

**Primary Rule:** Every API module must be developed using a clean Route-Controller-Service-Repository architecture. Each layer must have one clearly defined responsibility, and all implementations must prioritize maintainability, readability, scalability, and simplicity.
