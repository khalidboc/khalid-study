# Khalid Study upgrade notes

## What changed
- Added a realtime notification bell with an unread badge, recent-notification dropdown, links to the relevant module, and mark-as-read actions.
- Rebuilt the Notifications page with All/Unread filters, mark-all-read, and clear-read actions.
- Added database notifications when a task is created or completed.
- Added active-session reminders for tasks due/overdue within the next 24 hours, upcoming examinations, and scheduled study sessions. The reminder checker runs on app entry and every five minutes while Khalid Study is open.
- Added notifications after Femi replies and after AI summaries/flashcards are generated.
- Changed Femi's API to stream generated text to the browser, reduced conversation context from 12 to 8 messages, and lowered the output token cap to reduce response latency.
- Preserved standard browser zoom and removed the viewport zoom cap.

## Required Supabase step
Before testing the new notification features, apply this migration in Supabase:
`supabase/migrations/0005_notifications_and_realtime.sql`

Use Supabase Dashboard → SQL Editor → New query, paste the complete migration, and run it. This adds notification event types, notification links/deduplication, task triggers, insert permissions for the signed-in owner, and Realtime publication membership.

## Environment
Keep the existing `GEMINI_API_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, and `NEXT_PUBLIC_SUPABASE_ANON_KEY` environment variables configured locally and in Vercel. No secrets are included in this ZIP.

## Reminder limitation
Task/exam/study-session due reminders are generated while a signed-in user has Khalid Study open (and immediately when the user returns). True background push delivery while the browser is closed needs a scheduled server job and push subscription/provider setup; this update does not pretend to provide that.

## Local verification
After extracting:
1. Run `npm install`.
2. Apply migration 0005 to Supabase.
3. Run `npm run typecheck`.
4. Run `npm run build`.
5. Test task creation/completion, reminders, Femi streaming, and notification read/clear actions.
