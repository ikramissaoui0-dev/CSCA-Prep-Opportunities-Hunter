-- Admin student-progress page (/admin/users/[userId]): lets an admin read
-- every student's lesson progress. lesson_progress only had the owner
-- policy (0005_learning_schema.sql); exam sessions/results and topic
-- mastery already have staff read policies. Admin only, not
-- content_manager: this is per-student data.
--
-- Because an admin now sees every row, app queries that show the caller's
-- own progress must filter on user_id explicitly (server/queries/courses.ts).
create policy "lesson_progress_admin_read" on public.lesson_progress
  for select to authenticated
  using ((select auth.jwt() ->> 'user_role') = 'admin');
