import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { getStudentProgress } from "@/server/queries/admin-student-progress";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

export const metadata: Metadata = { title: "Student progress — CSCAprepa Admin" };

const MODE_LABEL: Record<string, string> = {
  full_mock: "Full simulation",
  subject_practice: "Subject practice",
  difficulty_practice: "Difficulty practice",
  daily_challenge: "Daily challenge",
};

function formatDuration(seconds: number): string {
  if (seconds < 60) return seconds > 0 ? "< 1 min" : "0 min";
  const minutes = Math.round(seconds / 60);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

function formatDate(date: Date | null): string {
  return date ? date.toLocaleDateString() : "—";
}

export default async function AdminStudentProgressPage({ params }: { params: Promise<{ userId: string }> }) {
  const admin = await requireRole("admin");
  const { userId } = await params;
  // A malformed id would reach Postgres and raise a cast error.
  if (!z.string().uuid().safeParse(userId).success) notFound();

  const data = await getStudentProgress(admin.id, admin.role, userId);
  if (!data) notFound();
  const { student, summary } = data;

  const stats = [
    { label: "Exams completed", value: String(summary.examCount) },
    { label: "Average score", value: summary.averagePercentage === null ? "—" : `${summary.averagePercentage.toFixed(1)}%` },
    { label: "Lessons completed", value: String(summary.completedLessons) },
    { label: "Study time", value: formatDuration(summary.examTimeSeconds + summary.lessonTimeSeconds) },
    { label: "Last activity", value: formatDate(summary.lastActivityAt) },
  ];

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/users" className="text-sm text-muted-foreground hover:underline">
          ← Users
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">{student.fullName ?? student.email ?? "Unnamed user"}</h1>
        <p className="text-muted-foreground">
          {student.email ?? "—"} · joined {formatDate(student.createdAt)}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardHeader>
              <CardDescription>{stat.label}</CardDescription>
              <CardTitle className="text-xl">{stat.value}</CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Courses</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {data.courses.length === 0 ? (
            <p className="text-sm text-muted-foreground">No published courses yet.</p>
          ) : (
            data.courses.map((course) => (
              <div key={course.courseId} className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-medium">{course.title}</span>
                  <span className="text-muted-foreground">
                    {course.completedLessons} / {course.totalLessons} lessons · {formatDuration(course.timeSpentSeconds)}
                    {course.lastAccessedAt ? ` · last opened ${formatDate(course.lastAccessedAt)}` : " · not started"}
                  </span>
                </div>
                <Progress value={course.totalLessons > 0 ? Math.round((course.completedLessons / course.totalLessons) * 100) : 0} />
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Topics, weakest first</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {data.topics.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">No practice data yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="p-3 font-medium">Topic</th>
                    <th className="p-3 font-medium">Subject</th>
                    <th className="p-3 font-medium">Mastery</th>
                    <th className="p-3 font-medium">Correct answers</th>
                  </tr>
                </thead>
                <tbody>
                  {data.topics.map((topic) => (
                    <tr key={topic.categoryId} className="border-b last:border-0">
                      <td className="p-3 font-medium">{topic.categoryName}</td>
                      <td className="p-3 text-muted-foreground">{topic.subjectName}</td>
                      <td className="p-3 tabular-nums">{Math.round(topic.masteryScore * 100)}%</td>
                      <td className="p-3 tabular-nums text-muted-foreground">
                        {topic.questionsCorrect} / {topic.questionsAttempted}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Exam and practice history</CardTitle>
          <CardDescription>The 50 most recent.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {data.exams.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">No completed exams yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="p-3 font-medium">Date</th>
                    <th className="p-3 font-medium">Exam</th>
                    <th className="p-3 font-medium">Score</th>
                    <th className="p-3 font-medium">Correct</th>
                    <th className="p-3 font-medium">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {data.exams.map((row) => (
                    <tr key={row.sessionId} className="border-b last:border-0">
                      <td className="p-3 text-muted-foreground">{formatDate(row.submittedAt)}</td>
                      <td className="p-3 font-medium">
                        {row.examTitle ?? [MODE_LABEL[row.mode] ?? row.mode, row.subjectName].filter(Boolean).join(" — ")}
                      </td>
                      <td className="p-3 tabular-nums">{row.percentage.toFixed(1)}%</td>
                      <td className="p-3 tabular-nums text-muted-foreground">
                        {row.correctCount} / {row.totalQuestions}
                      </td>
                      <td className="p-3 tabular-nums text-muted-foreground">{formatDuration(row.timeSpentSeconds)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
