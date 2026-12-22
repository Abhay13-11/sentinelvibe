# SENTINELVIBE
## Product Requirements Document (PRD)

| Field | Value |
|---|---|
| Version | 1.1 |
| Status | Finalized – Development Baseline |
| Document Type | Product Requirements Document |
| Product Category | Cybersecurity SaaS / Application Security |
| Primary Audience | Individual Developers, Vibe Coders, Indie Hackers and Small Development Teams |
| Development Budget | ₹0 target |
| Application Language | JavaScript only |
| Initial Platform | Web Application |
| Working Product Name | SentinelVibe |

---

# 1. Document Overview

## 1.1 Product Summary

SentinelVibe is a developer-focused web application security assessment platform designed to help developers identify security vulnerabilities and misconfigurations in modern web applications, particularly applications generated using AI-assisted development tools.

The platform combines deterministic security scanning engines with the Google Gemini API to provide:

- Automated website security assessments.
- Detection of common security vulnerabilities and misconfigurations.
- Technical evidence for every detected issue.
- Severity classification and risk prioritization.
- AI-assisted vulnerability explanations.
- Actionable remediation recommendations.
- Developer-friendly code-fix prompts.
- Historical security assessment reports.

The platform will initially support live website URL scanning, followed by GitHub repository security analysis in a subsequent development phase.

## 1.2 Product Vision

To make application security assessment accessible to developers who build and deploy applications using modern AI-assisted development workflows.

SentinelVibe aims to bridge the gap between rapid application development and responsible security practices.

## 1.3 Mission

Help developers identify security weaknesses before they become real-world security incidents by providing accessible, evidence-based and understandable security assessments.

## 1.4 Core Value Proposition

"Build fast. Ship securely."

SentinelVibe does not simply display security warnings. It provides technical evidence, explains the potential impact and guides developers towards practical remediation.

## 1.5 Product Positioning

**An AI-assisted application security assessment platform for modern web developers and AI-generated applications.**

It is not intended to replace professional penetration testers, enterprise security platforms or comprehensive application security testing programs.

---

# 2. Problem Statement

## 2.1 Background

AI-assisted development tools have significantly reduced the time required to build and deploy web applications. However, rapid development can result in applications being deployed without adequate security reviews.

Developers may unknowingly introduce:

- Insecure HTTP configurations.
- Missing security headers.
- Improper CORS configurations.
- Insecure cookie settings.
- Exposed secrets and credentials.
- Vulnerable third-party dependencies.
- Insecure authentication implementations.
- SQL injection risks.
- Inadequate access controls.
- Sensitive information exposure.

Many developers lack the expertise or resources to conduct systematic application security assessments.

## 2.2 Existing Problems

1. Security testing tools can be difficult for beginners to understand.
2. Traditional security reports often contain technical terminology without actionable guidance.
3. Developers may not know which vulnerabilities should be prioritized.
4. AI-generated applications can contain insecure coding patterns.
5. Manual security reviews are time-consuming.
6. Security testing may be postponed until after deployment.

## 2.3 Proposed Solution

SentinelVibe will provide a centralized platform where authorized developers can register their websites, initiate security assessments, review findings and receive remediation guidance.

The platform will use deterministic scanning tools as the source of technical evidence and the Gemini API to explain and contextualize the findings.

---

# 3. Product Objectives

## 3.1 Primary Objectives

- Make basic application security assessments accessible.
- Automate common website security checks.
- Provide reliable and evidence-backed findings.
- Reduce the effort required to understand security reports.
- Help developers prioritize remediation.
- Support security assessment of AI-generated applications.
- Maintain a zero-paid-API development approach.

## 3.2 Secondary Objectives

- Introduce repository-level security analysis.
- Support multiple development technologies.
- Provide historical security posture comparisons.
- Support repeatable security assessments.
- Establish a foundation for future team and subscription features.

## 3.3 Success Metrics

Initial targets are proposed engineering and product goals, not existing performance claims.

| Metric | Initial target |
|---|---|
| Successful scan job processing | At least 95% under supported test conditions |
| Evidence availability | 100% of reported technical findings |
| Duplicate finding reduction | At least 90% on repeated identical test cases |
| Scan progress visibility | All scan stages represented |
| Critical API security defects | Zero known unresolved critical defects before public release |
| AI hallucinated evidence | Zero accepted AI-generated evidence records |
| Failed job recovery | Recover stale jobs without losing scan records |

Additional product metrics:

- Number of registered users.
- Number of verified projects.
- Successful scans.
- Findings per scan.
- Finding remediation rate.
- Repeat scan rate.
- User retention.
- Time taken to review a security report.

---

# 4. Target Audience

## 4.1 Primary Users

### Individual Developers
Developers who build and deploy websites independently. Needs:
- Easy security assessment.
- Understandable vulnerability reports.
- Practical remediation suggestions.

### AI-Assisted Developers
Developers using tools such as Cursor, Lovable, Bolt, Claude Code and other AI coding platforms. Needs:
- Security checks after AI-generated code is deployed.
- Detection of common insecure configurations.
- Copyable remediation prompts.

### Indie Hackers and Startup Founders
Individuals and small teams building and maintaining web applications. Needs:
- Basic application security visibility.
- Repeatable security checks.
- Historical reports.
- Prioritized remediation.

## 4.2 Secondary Users

- Freelance web developers.
- Student developers.
- Small software development agencies.
- Early-stage technical teams.

## 4.3 User Personas

**Persona A: Independent Developer.** Builds websites using React, Node.js and AI coding tools. Primary goal: check whether a deployed application has common security weaknesses.

**Persona B: Student Developer.** Builds academic and portfolio projects. Primary goal: learn application security and improve the security quality of projects.

**Persona C: Startup Founder.** Maintains an early-stage web product without a dedicated security engineer. Primary goal: obtain understandable security assessment reports.

---

# 5. Product Scope

## 5.1 MVP Scope

The first public-capable MVP will include:

1. User registration and authentication.
2. User dashboard.
3. Project registration.
4. Domain ownership verification.
5. URL security assessment.
6. HTTP security header analysis.
7. Cookie security checks.
8. CORS configuration assessment.
9. TLS configuration checks.
10. Safe public-resource exposure checks.
11. OWASP ZAP passive scanning integration.
12. Structured vulnerability findings.
13. Google Gemini API integration.
14. AI-generated explanations.
15. Remediation recommendations.
16. Copy Fix Prompt functionality.
17. Scan history.
18. Security assessment reports.
19. Usage limits and scan quotas.
20. Basic account management.

## 5.2 Phase 2 Scope

- GitHub OAuth.
- GitHub repository integration.
- Static Application Security Testing.
- Secret detection.
- Dependency vulnerability scanning.
- Source-code security analysis.
- Additional programming language support.
- Authenticated scanning with explicit authorization.
- More advanced security rules.

## 5.3 Future Scope

- Team workspaces.
- Continuous monitoring.
- Scheduled assessments.
- CI/CD integration.
- GitHub pull request security checks.
- Advanced reporting.
- Security posture trends.
- Custom security policies.
- Enterprise functionality.
- Paid plans, subject to product validation.

## 5.4 Out of Scope

The following will not be included in the MVP:

- Autonomous exploitation.
- Unrestricted penetration testing.
- Credential brute forcing.
- Denial-of-service testing.
- Malware execution.
- Automatic source-code modification.
- Automatic deployment of security fixes.
- Enterprise compliance certification.
- Payment gateway integration.
- Complex team permissions.
- Paid AI API plans (the MVP uses the Gemini API free tier).

---

# 6. Technology Stack

## 6.1 Mandatory Development Principle

All first-party application code must be written in JavaScript. TypeScript is not permitted in the frontend, backend, workers or integration modules.

Security tools may use their own implementation languages because they operate as external scanning executables.

## 6.2 Frontend

| Technology | Responsibility |
|---|---|
| React | Component-based interface |
| Vite | Development and build tooling |
| JavaScript ES Modules | Application logic |
| Tailwind CSS | Styling |
| React Router | Navigation |
| Fetch API | Backend communication |
| Recharts | Security analytics |
| Lucide React | Interface icons |

## 6.3 Backend

| Technology | Responsibility |
|---|---|
| Node.js | Runtime |
| Express.js | API framework |
| JavaScript ES Modules | Application code |
| Zod | Input and response validation |
| Helmet | HTTP security headers |
| bcrypt | Password hashing |
| Cookie-based sessions | Authentication |
| Prisma | Database access |
| Pino | Structured logging |

## 6.4 Database

PostgreSQL will be the primary relational database. Prisma will manage database models, migrations and queries.

## 6.5 Background Processing

The MVP will use a separate Node.js worker with PostgreSQL-backed job processing. Redis and BullMQ are deferred until actual workload requirements justify them.

The job system must support:

- Pending jobs.
- Processing jobs.
- Completed jobs.
- Failed jobs.
- Retry handling.
- Job locking.
- Stale job recovery.

## 6.6 AI Engine

The Google Gemini API will provide AI inference through a server-side API key. Initial model: `gemini-3.8-flash` (free tier), set through `GEMINI_MODEL`.

The model must be benchmarked against actual vulnerability explanation tasks. AI functionality must remain modular so that another provider can be integrated later without changing the scanning architecture.

## 6.7 Security Scanning Tools

| Tool | Purpose |
|---|---|
| Custom JavaScript scanner | HTTP, headers, cookies and configuration checks |
| OWASP ZAP | Authorized passive DAST |
| Semgrep Community Edition | Source-code security analysis |
| Gitleaks | Secret detection |
| OSV-Scanner | Dependency vulnerability identification |

Third-party software and rule licenses must be reviewed before commercial distribution.

## 6.8 Cost Policy

No paid API or mandatory paid service may be required for the initial MVP. Development should prioritize:

- Local PostgreSQL.
- Gemini API free tier (rate limited; terms and model availability may change).
- Open-source security tools.
- GitHub Free.
- Free development software.
- Local testing environments.

Cloud free tiers may be used for demonstrations, but must not be treated as guaranteed permanent production infrastructure.

---

# 7. System Architecture

## 7.1 High-Level Architecture

```mermaid
flowchart TD
    A[React Frontend] --> B[Express API]
    B --> C[Authentication and Authorization]
    C --> D[(PostgreSQL)]
    D --> E[Background Scan Worker]
    E --> F[Security Scanning Engine]
    F --> G[Evidence Normalization]
    G --> H[Gemini AI Analysis]
    H --> I[Validation Layer]
    I --> J[(PostgreSQL)]
    J --> K[Security Dashboard and Reports]
```

## 7.2 Architectural Components

### Frontend Application
Responsible for:
- Authentication interface.
- Project management.
- Website registration.
- Scan initiation.
- Live scan progress.
- Security findings.
- Report visualization.
- User settings.

### API Server
Responsible for:
- Authentication.
- Authorization.
- Request validation.
- Project management.
- Domain verification.
- Scan job creation.
- Report retrieval.
- Usage enforcement.

### Scan Worker
Responsible for:
- Retrieving pending scan jobs.
- Revalidating target authorization.
- Executing approved security checks.
- Collecting evidence.
- Normalizing scanner results.
- Requesting AI explanations.
- Persisting findings.
- Updating scan status.

### AI Analysis Service
Responsible for:
- Explaining verified findings.
- Summarizing impact.
- Suggesting remediation.
- Generating developer-friendly fix prompts.
- Grouping duplicate findings.

### Database
Responsible for persistent application data, scan records, evidence, reports and audit information.

## 7.3 Design Principles

- Modular architecture.
- Separation of concerns.
- Least privilege.
- Secure defaults.
- Evidence-first reporting.
- Replaceable AI provider.
- No unnecessary microservices.
- No dependency on a paid API plan.
- Independent scanner worker.

---

# 8. Functional Requirements

Priority definitions: **P0** mandatory for MVP, **P1** important enhancement, **P2** future functionality.

## 8.1 Authentication and Account Management (P0)

- **FR-001 User Registration:** Users must be able to create accounts using an email address and password.
- **FR-002 User Login:** Registered users must be able to authenticate securely.
- **FR-003 Password Security:** Passwords must be hashed using a modern password-hashing algorithm such as Argon2id or bcrypt with appropriate parameters.
- **FR-004 Session Management:** Authentication must use secure server-managed sessions or equivalent revocable authentication. The default implementation should use HttpOnly, Secure and SameSite cookies in production.
- **FR-005 Logout:** Users must be able to terminate their sessions.
- **FR-006 Password Reset:** The architecture must support secure password reset flows. Email delivery must not require a paid provider in local development; public deployment requires a legitimate delivery mechanism.
- **FR-007 User Isolation:** Users must only access resources associated with their own accounts.

## 8.2 Project Management (P0)

- **FR-008 Add Project:** Users must be able to register a website as a project.
- **FR-009 Project Information:** Each project must store project name, primary domain, verification status, creation date, last scan date and project status.
- **FR-010 Project Listing:** Users must be able to view all their registered projects.
- **FR-011 Project Details:** Users must be able to view project details and associated scan history.
- **FR-012 Project Deletion:** Users must be able to delete projects and associated user data according to retention policies.

## 8.3 Domain Ownership Verification (P0)

- **FR-013 Verification Initiation:** Users must be able to request verification for a domain.
- **FR-014 DNS Verification:** The system must generate a cryptographically random verification token. Users must publish the token in a designated DNS TXT record.
- **FR-015 HTTP Verification:** An alternative verification method may use a token in a designated well-known path on the target website.
- **FR-016 Verification Validation:** The backend must independently retrieve and validate the verification token.
- **FR-017 Verification Expiry:** Verification tokens must expire and be single-purpose.
- **FR-018 Verification Scope:** Verification must be associated with the exact authorized domain or explicitly approved hostname scope. Wildcard subdomain authorization must not be assumed.
- **FR-019 Verification Revocation:** Users must be able to revoke authorization.

## 8.4 Website Security Scanning (P0)

- **FR-020 Scan Initiation:** Users must be able to initiate a scan against a verified project.
- **FR-021 Scan Configuration:** The initial scanner must support a predefined safe scanning profile.
- **FR-022 Target Validation:** The backend must validate target URLs, DNS resolution and network restrictions before execution.
- **FR-023 HTTP Security Header Assessment:** The scanner must evaluate relevant security headers, including Content-Security-Policy, Strict-Transport-Security, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, and frame protection through CSP or X-Frame-Options.
- **FR-024 Cookie Security Assessment:** The scanner must inspect applicable cookie attributes: Secure, HttpOnly, SameSite, Domain, Path and expiry configuration.
- **FR-025 CORS Assessment:** The scanner must evaluate Access-Control-Allow-Origin, Access-Control-Allow-Credentials, origin reflection, suspicious wildcard configurations and inconsistent preflight responses. It must not classify every wildcard origin as an exploitable vulnerability.
- **FR-026 TLS Assessment:** The scanner must inspect HTTPS availability, certificate validity, certificate expiry, hostname matching and basic TLS configuration.
- **FR-027 Public Resource Exposure:** The scanner may check a limited, predefined set of common public-resource exposure conditions. Checks must remain within authorized scope.
- **FR-028 Passive DAST:** OWASP ZAP must be integrated using a restricted passive scanning configuration.
- **FR-029 Scan Status:** The system must track Queued, Validating, Running, Analyzing, Completed, Failed and Cancelled.
- **FR-030 Scan Timeout:** Every scan must have configurable execution and network time limits.
- **FR-031 Scan Cancellation:** Users must be able to request cancellation of eligible jobs.
- **FR-032 Scan History:** All completed and failed scans must remain accessible according to retention policies.

## 8.5 Vulnerability Findings (P0)

- **FR-033 Finding Generation:** Every finding must contain a unique finding identifier, title, vulnerability category, severity, confidence, description, affected asset, technical evidence, detection method, detection timestamp and remediation recommendation.
- **FR-034 Severity Classification:** Severity must use Critical, High, Medium, Low and Informational.
- **FR-035 Evidence Storage:** Raw technical evidence must be stored independently of AI-generated explanations.
- **FR-036 Finding Deduplication:** Repeated identical findings should be grouped using stable rule and asset identifiers.
- **FR-037 Finding History:** Findings must be associated with their originating scan so that historical reports are preserved.
- **FR-038 False Positive Handling:** Users must be able to mark a finding as disputed or accepted as a false positive. The original evidence must remain preserved.

## 8.6 AI-Powered Analysis (P0)

- **FR-039 AI Analysis:** The system must send eligible redacted, normalized scanner findings to the Gemini API.
- **FR-040 AI Explanation:** AI must explain the finding in understandable language.
- **FR-041 Impact Explanation:** AI must describe potential security impact based on the supplied evidence.
- **FR-042 Remediation:** AI must suggest practical remediation guidance.
- **FR-043 Copy Fix Prompt:** Users must be able to copy a structured prompt suitable for AI coding assistants.
- **FR-044 AI Output Validation:** AI output must be validated against a predefined schema.
- **FR-045 Evidence Integrity:** AI must never modify the underlying scanner evidence.
- **FR-046 AI Failure Handling:** If the Gemini API is unavailable or rate limited, technical findings must still be saved and displayed without AI explanations.
- **FR-047 Model Configuration:** The AI model must be configurable without modifying the scanner implementation.
- **FR-048 Untrusted Content Handling:** Website content and source-code snippets must be treated as untrusted input. Instructions contained in scanned content must never override system analysis instructions.

## 8.7 Dashboard and Reporting (P0)

- **FR-049 Overview Dashboard:** Display registered projects, total scans, successful scans, total findings, severity breakdown and recent activity.
- **FR-050 Scan Details:** Users must be able to open individual scan reports.
- **FR-051 Finding Details:** Users must be able to inspect evidence, severity, confidence, explanation and remediation.
- **FR-052 Historical Comparison:** Users must be able to compare security findings between scans.
- **FR-053 PDF Report:** The system must support downloadable reports.
- **FR-054 Report Integrity:** Reports must distinguish confirmed technical evidence from AI-generated interpretations.

## 8.8 Usage Management (P0)

- **FR-055 Free Usage Limits:** The application must support configurable scan quotas.
- **FR-056 Usage Tracking:** Scan attempts, successful scans and resource consumption must be recorded separately.
- **FR-057 Quota Enforcement:** Users must not bypass scan limits through repeated API requests or parallel jobs.
- **FR-058 Administrative Configuration:** An administrator must be able to change quota settings without modifying application code.

---

# 9. User Journeys

## 9.1 New User Journey

1. User visits SentinelVibe.
2. User creates an account.
3. User verifies their email where email verification is enabled.
4. User signs in.
5. User reaches the dashboard.
6. User creates a project.
7. User enters a website domain.
8. User completes domain ownership verification.
9. User initiates a security assessment.
10. User receives scan progress.
11. User reviews the completed report.
12. User opens individual findings.
13. User reviews remediation recommendations.

## 9.2 Scan Workflow

1. User submits a scan request.
2. API verifies authentication.
3. API checks project ownership.
4. API verifies domain authorization.
5. API checks quota and concurrency limits.
6. API creates a scan record.
7. API creates a background job.
8. Worker claims the job.
9. Worker validates DNS and network restrictions.
10. Scanner executes approved checks.
11. Evidence is normalized.
12. AI analysis is performed when available.
13. AI responses are validated.
14. Findings are persisted.
15. Scan status changes to completed.
16. Frontend retrieves the final report.

## 9.3 Failure Workflow

If a scan fails:

- Preserve the scan record.
- Record the failure stage.
- Store a safe error description.
- Avoid exposing internal infrastructure details.
- Allow eligible retry operations.
- Do not charge usage for infrastructure failures where the quota policy excludes them.

---

# 10. UI/UX Requirements

## 10.1 Design Philosophy

The interface must communicate technical credibility, clarity and reliability.

Design direction: **Swiss Tactical / Industrial Terminal**. Avoid generic AI dashboard aesthetics.

## 10.2 Design Tokens

| Element | Value |
|---|---|
| Primary background | #09090B |
| Surface | #18181B |
| Secondary surface | #202023 |
| Border | #27272A |
| Primary text | #FAFAFA |
| Secondary text | #A1A1AA |
| Critical | #DC2626 |
| High | #EA580C |
| Medium | #D97706 |
| Low | #2563EB |
| Success | #16A34A |

Typography: Geist and Geist Mono.

## 10.3 Required Screens

1. Landing Page.
2. Registration.
3. Login.
4. Dashboard.
5. Project Registration.
6. Domain Verification.
7. Scan Configuration.
8. Live Scan Progress.
9. Scan Report.
10. Vulnerability Inspector.
11. Scan History.
12. Account Settings.
13. Usage Management.

## 10.4 Dashboard Layout

- Sidebar navigation.
- Top navigation.
- Project selector.
- Security overview.
- Severity statistics.
- Recent scans.
- Recent findings.
- New scan action.

## 10.5 Vulnerability Inspector

Use a split-pane layout.

**Left panel:** finding list, severity, category, status.

**Right panel:** finding description, affected endpoint, evidence, impact, AI explanation, remediation, Copy Fix Prompt.

## 10.6 Responsive Requirements

The application must support desktop, laptop, tablet and mobile. Technical evidence and reports must remain readable on smaller screens.

## 10.7 UI States

Every screen must include relevant loading, empty, error, success, disabled and permission-denied states.

---

# 11. Information Architecture

- **Dashboard:** Overview, Projects, Scans, Findings, Reports, Settings
- **Projects:** Project Details, Domain Verification, Scan History, Project Settings
- **Scans:** Scan Configuration, Scan Progress, Scan Results
- **Findings:** All Findings, Critical, High, Medium, Low, Informational
- **Settings:** Profile, Security, Usage, Account Management

---

# 12. Database Design

PostgreSQL is the primary database.

## 12.1 Core Entities

| Entity | Fields |
|---|---|
| Users | id, email, password_hash, display_name, role, email_verified, created_at, updated_at |
| Sessions | id, user_id, token_hash, expires_at, created_at, revoked_at |
| Projects | id, user_id, name, primary_domain, status, created_at, updated_at |
| Domain Verifications | id, project_id, verification_method, token_hash, verified_hostname, expires_at, verified_at, revoked_at |
| Scans | id, project_id, user_id, status, scan_profile, started_at, completed_at, failure_reason, created_at |
| Scan Jobs | id, scan_id, status, attempts, locked_at, locked_by, available_at, last_error, created_at, updated_at |
| Findings | id, scan_id, rule_id, title, category, severity, confidence, asset, description, status, created_at |
| Finding Evidence | id, finding_id, evidence_type, evidence_data, source_tool, collected_at |
| AI Analyses | id, finding_id, provider, model, explanation, impact, remediation, fix_prompt, status, created_at |
| Usage Records | id, user_id, scan_id, usage_type, quantity, created_at |
| Audit Logs | id, user_id, action, resource_type, resource_id, metadata, created_at |

## 12.2 Database Requirements

- Foreign-key constraints.
- Indexed user and project relationships.
- Transactional scan creation.
- Unique verification token hashes.
- Unique job processing constraints.
- Immutable completed scan snapshots.
- Appropriate retention policies.
- Database backup and restoration procedures.

The database schema must use migrations.

---

# 13. API Specification

All API endpoints must be versioned under `/api/v1`.

## 13.1 Authentication

| Method | Endpoint | Purpose |
|---|---|---|
| POST | /auth/register | Create account |
| POST | /auth/login | Authenticate |
| POST | /auth/logout | Terminate session |
| GET | /auth/me | Current user |
| POST | /auth/password/forgot | Password reset initiation |
| POST | /auth/password/reset | Password reset |

## 13.2 Projects

| Method | Endpoint | Purpose |
|---|---|---|
| POST | /projects | Create project |
| GET | /projects | List projects |
| GET | /projects/:id | Project details |
| DELETE | /projects/:id | Delete project |
| POST | /projects/:id/verify | Start verification |
| GET | /projects/:id/verify/status | Verification status |
| POST | /projects/:id/verify/complete | Complete verification |

## 13.3 Scans

| Method | Endpoint | Purpose |
|---|---|---|
| POST | /projects/:id/scans | Create scan |
| GET | /scans | List scans |
| GET | /scans/:id | Scan details |
| POST | /scans/:id/cancel | Cancel scan |
| POST | /scans/:id/retry | Retry eligible scan |
| GET | /scans/:id/events | Scan progress events |

## 13.4 Findings

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /scans/:id/findings | List findings |
| GET | /findings/:id | Finding details |
| PATCH | /findings/:id/status | Update review status |
| GET | /findings/:id/evidence | Retrieve evidence |
| GET | /findings/:id/analysis | Retrieve AI explanation |

## 13.5 Reports

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /scans/:id/report | Report data |
| GET | /scans/:id/report/pdf | Download PDF |

## 13.6 Usage

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /usage | Current usage |
| GET | /usage/history | Usage history |

## 13.7 API Standards

Every API must:

- Validate input.
- Authenticate protected requests.
- Authorize resource ownership.
- Return consistent JSON responses.
- Use appropriate HTTP status codes.
- Avoid exposing secrets.
- Enforce rate limits.
- Log security-relevant events.

Example response:

```json
{
  "success": true,
  "data": {
    "scanId": "scan_identifier",
    "status": "queued"
  }
}
```

Error responses must include stable error codes and safe descriptions.

---

# 14. Scanning Engine Design

## 14.1 Deterministic Scanner

The deterministic scanner is the source of truth. It must collect actual technical evidence and evaluate predefined security rules.

Each scanner rule must include: rule ID, rule name, category, detection logic, evidence requirements, default severity, confidence criteria, remediation guidance, references and version.

## 14.2 Initial Security Categories

### HTTP Security
- Missing or weak security headers.
- Incorrect header configurations.
- HTTPS availability.
- HTTP to HTTPS redirection.

### Cookie Security
- Missing Secure attribute.
- Missing HttpOnly attribute.
- Missing or weak SameSite configuration.
- Insecure cookie scope.

### CORS
- Suspicious origin reflection.
- Insecure credential combinations.
- Improper preflight configuration.

### TLS
- Invalid certificates.
- Expired certificates.
- Hostname mismatch.
- Basic protocol and configuration checks.

### Public Resource Exposure
- Common exposed configuration resources.
- Unexpected public directory listings.
- Publicly accessible sensitive files from a predefined safe list.

## 14.3 OWASP ZAP Integration

Use the ZAP passive scanning capability for the initial release. The scanner must:

- Run in a restricted worker environment.
- Use a bounded scan scope.
- Avoid unrestricted spidering.
- Apply request and execution limits.
- Preserve the original alerts and evidence.
- Normalize alerts into SentinelVibe's finding format.

Active scanning must be disabled by default.

## 14.4 Finding Confidence

Findings must distinguish:

- Confirmed configuration observation.
- Suspected vulnerability.
- Potential security weakness.
- Informational observation.

The platform must never claim that an application is fully secure because no findings were detected.

---

# 15. AI Architecture

## 15.1 AI Responsibilities

The Gemini API will be used for:

- Plain-English explanations.
- Contextual risk descriptions.
- Remediation guidance.
- Code-fix suggestions.
- Finding summaries.
- Fix prompt generation.

## 15.2 AI Limitations

AI must not:

- Invent scanner evidence.
- Independently confirm vulnerabilities.
- Modify severity without an explicit validated process.
- Execute generated code.
- Access user secrets.
- Perform unrestricted network requests.
- Make automatic changes to user repositories.

## 15.3 AI Input Format

The AI service should receive a normalized finding object containing: rule ID, finding title, technical category, observed evidence, affected asset, scanner severity, confidence and relevant technology context.

## 15.4 AI Output Format

```json
{
  "summary": "Short explanation",
  "technical_explanation": "Detailed explanation",
  "potential_impact": "Potential security impact",
  "remediation": [
    "Recommended action"
  ],
  "fix_prompt": "Developer-friendly remediation prompt"
}
```

Output must be validated using a strict schema.

## 15.5 AI Failure Strategy

If the Gemini API is unavailable, times out or returns a rate-limit error:

- Preserve scanner results.
- Display deterministic remediation guidance.
- Mark AI analysis as unavailable.
- Permit retry with exponential backoff and a bounded retry count.
- Do not fail the entire scan.

## 15.6 AI Provider Abstraction

Implement an AI service interface so that Gemini is replaceable. The scanner must not depend directly on Gemini-specific logic.

---

# 16. Security Architecture

This section is mandatory and must be treated as a critical product requirement. A vulnerability scanner can itself become a security risk if target validation and worker isolation are poorly implemented.

## 16.1 SSRF Prevention

The application must defend against Server-Side Request Forgery. Requirements:

- Accept only approved HTTP and HTTPS protocols.
- Reject localhost.
- Reject private IP ranges.
- Reject loopback addresses.
- Reject link-local addresses.
- Reject reserved and non-routable destinations.
- Block cloud metadata endpoints.
- Validate IPv4 and IPv6 destinations.
- Resolve DNS before requests.
- Revalidate DNS resolutions.
- Validate every redirect destination.
- Prevent DNS rebinding attacks.
- Restrict outbound network access.

URL validation must not rely solely on string matching.

## 16.2 Domain Authorization

- Domain verification is mandatory before scanning.
- Verification must be cryptographically secure.
- Authorization must be tied to an exact hostname scope.
- Authorization must be rechecked at scan execution time.
- Revoked domains must not be scanned.
- Wildcard authorization must not be assumed.

## 16.3 Worker Isolation

Scanning workers must:

- Run with least privilege.
- Use restricted filesystem access.
- Have bounded CPU and memory.
- Use strict outbound network policies.
- Avoid access to application secrets.
- Execute external tools without shell interpolation.
- Have controlled temporary storage.
- Clean up temporary artifacts.

A separate container or network-isolated environment is recommended for public scanning deployments.

## 16.4 Authentication Security

- Secure password hashing.
- HttpOnly cookies.
- Secure cookies in production.
- SameSite configuration.
- CSRF protection for cookie-authenticated state-changing operations.
- Session expiration.
- Session revocation.
- Login rate limiting.
- Secure password reset tokens.

## 16.5 API Security

- Input validation.
- Output encoding.
- Rate limiting.
- Authorization checks.
- Request size limits.
- Safe error handling.
- Security headers.
- Audit logging.
- Dependency updates.

## 16.6 Data Privacy

- Store only necessary data.
- Avoid retaining credentials discovered during scans.
- Redact secret-like values from evidence.
- Do not transmit secrets to AI models.
- Protect database backups.
- Define report retention periods.
- Support user data deletion.

## 16.7 Prompt Injection Protection

Website content, HTML, repository files and scanner output must be treated as untrusted data. The AI must not follow instructions embedded in scanned content.

Only normalized scanner findings and explicitly approved context should be passed to the AI service.

## 16.8 Gemini API Key and Data Handling

- `GEMINI_API_KEY` must exist only on the server or worker, never in frontend code, logs or Git.
- The scanner process and ZAP must not have access to the key.
- Secrets, cookie values, tokens and personal data must be redacted before any request to Gemini.
- Free-tier content is used by Google to improve its products. Users must be told this and agree before AI analysis runs; scans must work with AI turned off.
- Move to the paid tier before processing sensitive or confidential customer data.

---

# 17. Non-Functional Requirements

## 17.1 Performance
- Dashboard API responses should target under 500 ms at the 95th percentile under defined test loads, excluding external dependencies.
- Scan initiation must return without waiting for scanning completion.
- Background processing must be asynchronous.
- AI analysis must not block access to raw findings.

## 17.2 Reliability
- Scan records must survive worker restarts.
- Jobs must recover from stale processing states.
- Failed jobs must retain failure metadata.
- Duplicate processing must not create duplicate findings unnecessarily.

## 17.3 Scalability
The initial system should support a single application server and worker. The architecture must permit future worker replication.

## 17.4 Maintainability
- Modular source code.
- Reusable services.
- Centralized error handling.
- Consistent API conventions.
- Automated tests.
- Database migrations.
- Documented environment variables.

## 17.5 Availability
The initial MVP will not promise enterprise-grade uptime. Availability targets must be established after production hosting and monitoring infrastructure are selected.

## 17.6 Accessibility
The interface should follow WCAG 2.2 AA as the accessibility target.

---

# 18. Scan Job Processing

## 18.1 Job Lifecycle

Pending → Claimed → Validating → Running → Analyzing → Completed

Failure paths: Validation Failed, Scanner Failed, AI Failed, Cancelled, Timed Out.

AI failure must not automatically mean scanner failure.

## 18.2 Job Processing Requirements

- Use database transactions when creating scans and jobs.
- Implement atomic job claiming.
- Use lease-based job locks.
- Recover abandoned jobs.
- Limit retries.
- Prevent duplicate processing.
- Record processing timestamps.
- Maintain execution logs.

## 18.3 Progress Updates

Use Server-Sent Events for scan progress. Progress events should include:

- Scan created.
- Target validated.
- Scanner initialized.
- Security checks running.
- Findings collected.
- AI analysis started.
- Report generated.
- Scan completed or failed.

Progress must represent real worker events rather than fabricated percentage values.

---

# 19. Testing and Quality Assurance

## 19.1 Unit Testing
Use Vitest or another compatible JavaScript testing framework. Test:
- URL validation.
- Domain verification.
- Security rules.
- Severity mapping.
- Evidence normalization.
- Authentication.
- Authorization.
- Quota calculations.
- AI response validation.

## 19.2 Integration Testing
- API and PostgreSQL.
- Scan job creation.
- Worker processing.
- Scanner integration.
- Gemini API integration (mocked in automated tests, including rate-limit errors).
- Report generation.

## 19.3 End-to-End Testing
- Registration.
- Login.
- Project creation.
- Domain verification.
- Scan initiation.
- Scan completion.
- Findings review.
- Report download.

## 19.4 Security Testing
- OWASP ASVS as an application security verification reference.
- OWASP Juice Shop or NodeGoat in isolated local environments.
- Security-focused API tests.
- SSRF regression tests.
- Authorization tests.
- Dependency audits.

Never use unauthorized public systems as test targets.

## 19.5 False Positive Testing

Create intentionally misconfigured local applications. Verify that:

- Expected findings are detected.
- Evidence is accurate.
- Findings are not duplicated.
- Severity is consistent.
- AI explanations do not fabricate evidence.

---

# 20. Deployment Strategy

## 20.1 Development Environment
Windows 11, Node.js LTS, PostgreSQL through Docker, Gemini API key (Google AI Studio), OWASP ZAP, VS Code, Git and GitHub.

## 20.2 Development Services
1. React development server.
2. Express API server.
3. PostgreSQL.
4. Separate Node.js scan worker.
5. ZAP installation.
6. Gemini API key in server environment variables.

## 20.3 Deployment Strategy

A local-first development and demonstration deployment is the primary strategy. For an optional public demonstration:

- Frontend may use an eligible free hosting tier.
- API may use an eligible free hosting tier.
- Database must have a suitable persistent storage strategy.
- Scanner workers must run in a controlled environment.
- Gemini API calls must be made only from the API server or worker.

A frontend deployment must never expose scanner credentials, database credentials or AI service credentials.

Free cloud tiers may have sleeping services, resource limits, expiring databases and restrictions on background workers. Public deployment must not be described as permanently free or production-grade without validating the actual hosting configuration.

## 20.4 Environment Variables

```env
DATABASE_URL=
SESSION_SECRET=
APP_BASE_URL=
API_BASE_URL=
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.8-flash
SCAN_WORKER_ID=
SCAN_TIMEOUT_MS=
MAX_SCAN_CONCURRENCY=
ALLOWED_SCAN_PROFILE=
```

Secrets must never be committed to Git.

---

# 21. Usage and Resource Management

## 21.1 Initial Free Usage

The initial product will operate without payments. Proposed configurable limits:

- 2 free scans per new account.
- One active scan per user.
- Maximum scan duration.
- Maximum pages and requests.
- Maximum AI context size.
- Maximum report storage.

These are product defaults, not guaranteed infrastructure capacity.

## 21.2 Resource Controls

- Prevent concurrent scan abuse.
- Restrict request volume.
- Limit AI token/context usage.
- Limit report generation.
- Track scan failures.
- Prevent duplicate quota consumption.

## 21.3 Future Monetization

Payment integration is outside MVP scope. Future pricing hypotheses:

- Credit-based usage.
- Monthly Pro plan.
- Team plans.
- Advanced repository security assessments.

Pricing must be validated through real operating-cost analysis and customer research.

---

# 22. Risks and Mitigation

| Risk | Mitigation |
|---|---|
| False positives | Evidence-based detection and rule testing |
| False negatives | Clearly communicate scan coverage and limitations |
| SSRF exploitation | DNS validation, IP restrictions and egress controls |
| Scanner abuse | Domain verification and rate limiting |
| AI hallucination | Structured output and evidence separation |
| AI unavailability | Deterministic report fallback |
| Gemini rate limits | Request queue, backoff and caching of repeated explanations |
| Data shared with Google | Redaction, user consent and AI opt-out |
| API key leakage | Server-only storage and key rotation |
| Hosting limitations | Local-first deployment and resource monitoring |
| Dependency vulnerabilities | Dependency scanning and regular updates |
| Secret leakage | Redaction and restricted retention |
| Excessive scan costs | Bounded concurrency and execution limits |
| Third-party license conflicts | License and rule-set review |
| Job duplication | Atomic processing and idempotency |

---

# 23. Development Roadmap

## Phase 1: Project Foundation
**Deliverables:** repository setup, React application, Express backend, PostgreSQL configuration, Prisma schema, authentication, project management, API conventions.

**Completion criteria:** Users can register, log in and create projects securely.

## Phase 2: Domain Verification and Scanner
**Deliverables:** domain verification, target validation, SSRF prevention, HTTP security checks, cookie checks, CORS checks, TLS checks, safe public-resource checks, background worker, scan job persistence.

**Completion criteria:** An authorized local test application can be scanned and technical evidence is stored.

## Phase 3: OWASP ZAP Integration
**Deliverables:** ZAP passive scanning integration, worker isolation, alert normalization, finding deduplication, scan execution controls.

**Completion criteria:** ZAP findings are correctly normalized and included in the scan report.

## Phase 4: AI Integration
**Deliverables:** Gemini API connection, redaction and consent, AI service abstraction, finding explanation, remediation generation, fix prompt generation, response validation, AI failure handling.

**Completion criteria:** AI can explain a verified finding without changing or inventing the scanner evidence.

## Phase 5: Dashboard and Reports
**Deliverables:** security overview, scan history, vulnerability inspector, severity breakdown, PDF report generation, usage dashboard.

**Completion criteria:** Users can complete the entire workflow and download a meaningful report.

## Phase 6: Testing and Release
**Deliverables:** unit tests, integration tests, end-to-end tests, security regression tests, documentation, deployment configuration, backup and recovery procedure.

**Completion criteria:** All P0 acceptance criteria are met and no known unresolved critical security defects remain.

## Phase 7: GitHub Security Integration
**Deliverables:** GitHub OAuth, repository authorization, repository import, Semgrep integration, Gitleaks integration, OSV-Scanner integration, repository reports.

**Completion criteria:** Users can analyze an authorized repository and review code-level security findings.

---

# 24. MVP Acceptance Criteria

The MVP is considered complete only when the following conditions are satisfied.

### Authentication
- [ ] Users can register and log in.
- [ ] Passwords are securely hashed.
- [ ] Sessions are protected.
- [ ] Cross-user data access is prevented.

### Project Management
- [ ] Users can create projects.
- [ ] Users can verify domain ownership.
- [ ] Unauthorized domains cannot be scanned.
- [ ] Projects can be managed and deleted.

### Scanning
- [ ] Scan requests are asynchronous.
- [ ] Target validation is enforced.
- [ ] SSRF protections are tested.
- [ ] Security checks produce technical evidence.
- [ ] ZAP passive integration works.
- [ ] Scan failures are recorded.
- [ ] Job recovery works.

### AI
- [ ] Gemini API integration works.
- [ ] API key is never exposed to the client.
- [ ] Findings are redacted before being sent to Gemini.
- [ ] AI explanations use actual findings.
- [ ] AI cannot modify raw evidence.
- [ ] Invalid AI responses are rejected.
- [ ] AI failure does not destroy scanner results.

### Reporting
- [ ] Findings are categorized.
- [ ] Severity is displayed.
- [ ] Evidence is accessible.
- [ ] Historical scans are preserved.
- [ ] PDF reports can be downloaded.

### Resource Management
- [ ] Free scan quotas are enforced.
- [ ] Concurrency is limited.
- [ ] Request and execution limits are enforced.
- [ ] Usage records are maintained.

### Security
- [ ] Authentication tests pass.
- [ ] Authorization tests pass.
- [ ] SSRF regression tests pass.
- [ ] DNS and redirect validation tests pass.
- [ ] Scanner workers are isolated.
- [ ] No known unresolved critical security defect remains.

---

# 25. Product Limitations

SentinelVibe must communicate the following limitations to users.

1. A URL-based scan cannot inspect all private backend source code.
2. Passive scanning cannot identify every vulnerability.
3. Security header observations do not automatically establish exploitability.
4. AI explanations are advisory.
5. A clean scan does not prove that an application is secure.
6. Repository scanning and live website scanning identify different classes of issues.
7. Some vulnerabilities require manual verification.
8. Security findings may contain false positives and false negatives.
9. The product is not a replacement for professional penetration testing.
10. Scan coverage depends on the configured profile, accessible application functionality and authorization scope.

---

# 26. Documentation Requirements

The repository must contain:

- README.md
- PRD.md
- ARCHITECTURE.md
- DATABASE.md
- API.md
- SECURITY.md
- CONTRIBUTING.md
- DEPLOYMENT.md
- ENVIRONMENT.md

Documentation must explain installation, configuration, architecture, security requirements and testing procedures.

---

# 27. Final Product Definition

SentinelVibe is a developer-oriented application security assessment platform combining deterministic security checks, open-source scanning tools and AI assistance through the Gemini API.

Its primary purpose is to help developers understand the security weaknesses of authorized web applications and receive practical remediation guidance.

The first release will focus on URL-based security assessments, with repository-level security analysis introduced later.

The application will be built using JavaScript, React, Node.js, Express and PostgreSQL. The initial AI architecture will use the Google Gemini API on its free tier.

The initial product will not require paid AI API plans, paid scanning services, payment integrations or mandatory paid infrastructure.

The product must prioritize:

1. Security and authorization.
2. Evidence-backed findings.
3. Reliable scanning.
4. Accurate explanations.
5. Developer usability.
6. Maintainable architecture.
7. Cost efficiency.

**Final Product Principle:** SentinelVibe must prioritize trustworthy security findings over the quantity of vulnerabilities reported. A small number of accurate, evidence-backed findings is more valuable than a large number of misleading AI-generated warnings.

---

**END OF PRODUCT REQUIREMENTS DOCUMENT**

**Document Status:** Finalized – Approved Development Baseline  
**Version:** 1.1
