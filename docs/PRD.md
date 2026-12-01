# MzansiAgri AI: Product Requirements Document

**Tagline:** Smart Farming. Better Decisions. Stronger Farmers.
**Market:** South Africa. Initial focus on small-scale and emerging goat farmers, commercial goat breeders and cooperatives.
**Model:** Freemium SaaS.

## Problem
Emerging farmers rely on notebooks and spreadsheets. This leads to poor livestock records, missed breeding/health events, no profitability visibility and no way to analyse history.

## Users and roles
| Role | Capabilities |
|------|--------------|
| Farmer | Manage own farms, livestock, breeding, health, finance; AI assistant; analytics; notifications |
| Administrator | Platform-level counts, user list, account status. **No access to private financial or health records.** |

Roles are stored in `profiles.role`, enforced by RLS and a trigger that blocks self-promotion. Promotion happens only through a service-side SQL procedure (see `supabase/migrations/0003_admin_functions.sql`).

## MVP scope (modules)
1. Authentication  2. Farmer dashboard  3. Farm management  4. Livestock  5. Breeding (150-day gestation estimate)
6. Animal health  7. Finance (ZAR)  8. AI assistant  9. Notifications  10. Admin dashboard

## Key rules
- All statistics come from real DB records; empty states instead of demo data.
- Finance figures are computed by SQL/Python, never by the LLM.
- AI must separate recorded data / calculated results / general guidance / estimates, must not diagnose, and must recommend a vet for serious or unclear symptoms.
- Expected kidding dates are estimates and labelled as such.
- No secrets in the frontend. OpenAI and service-role keys are backend only.

## Non-goals (MVP)
External messaging (SMS/WhatsApp/email), payments/billing, species other than goats in the UI (schema supports them).

## Success metrics
Farms registered, animals recorded per farm, weekly active farmers, % of farms logging finance, reminders acted on.
