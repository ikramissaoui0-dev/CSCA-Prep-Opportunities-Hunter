import "server-only";

import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import {
  adminUserDirectoryView,
  courses,
  lessons,
  lessonProgress,
  examSessions,
  examResults,
  exams,
  subjects,
  topicMastery,
  questionCategories,
} from "@csca/db";
import type { UserRole } from "@csca/types";
import { withRlsContext } from "@/lib/db";

// Per-student data for admins only. Every caller must have passed
// requireRole("admin"); every query here filters on the student's id
// explicitly, since an admin's RLS context can see all students' rows.

const HISTORY_LIMIT = 50;

export type StudentExamRow = {
  sessionId: string;
  examTitle: string | null;
  subjectName: string | null;
  mode: string;
  percentage: number;
  correctCount: number;
  totalQuestions: number;
  timeSpentSeconds: number;
  submittedAt: Date | null;
};

export type StudentTopicRow = {
  categoryId: string;
  categoryName: string;
  subjectName: string;
  masteryScore: number;
  questionsAttempted: number;
  questionsCorrect: number;
};

export type StudentCourseRow = {
  courseId: string;
  title: string;
  totalLessons: number;
  completedLessons: number;
  timeSpentSeconds: number;
  lastAccessedAt: Date | null;
};

export type StudentProgress = {
  student: { id: string; fullName: string | null; email: string | null; role: UserRole; createdAt: Date };
  summary: {
    examCount: number;
    averagePercentage: number | null;
    examTimeSeconds: number;
    lessonTimeSeconds: number;
    completedLessons: number;
    lastActivityAt: Date | null;
  };
  exams: StudentExamRow[];
  topics: StudentTopicRow[];
  courses: StudentCourseRow[];
};

function latest(...dates: (Date | string | null | undefined)[]): Date | null {
  const times = dates.filter((d): d is Date | string => !!d).map((d) => new Date(d).getTime());
  return times.length > 0 ? new Date(Math.max(...times)) : null;
}

export async function getStudentProgress(adminId: string, adminRole: UserRole, studentId: string): Promise<StudentProgress | null> {
  return withRlsContext(adminId, adminRole, async (tx) => {
    const [student] = await tx
      .select({
        id: adminUserDirectoryView.id,
        fullName: adminUserDirectoryView.fullName,
        email: adminUserDirectoryView.email,
        role: adminUserDirectoryView.role,
        createdAt: adminUserDirectoryView.createdAt,
      })
      .from(adminUserDirectoryView)
      .where(eq(adminUserDirectoryView.id, studentId));
    if (!student) return null;

    const [totals] = await tx
      .select({
        examCount: sql<number>`count(*)::int`,
        averagePercentage: sql<string | null>`avg(${examResults.percentage})`,
        examTimeSeconds: sql<number>`coalesce(sum(${examResults.timeSpentSeconds}), 0)::int`,
        lastExamAt: sql<string | null>`max(${examSessions.submittedAt})`,
      })
      .from(examResults)
      .innerJoin(examSessions, eq(examSessions.id, examResults.sessionId))
      .where(eq(examSessions.userId, studentId));

    const examRows = await tx
      .select({
        sessionId: examResults.sessionId,
        examTitle: exams.title,
        subjectName: subjects.name,
        mode: examSessions.mode,
        percentage: examResults.percentage,
        correctCount: examResults.correctCount,
        totalQuestions: examResults.totalQuestions,
        timeSpentSeconds: examResults.timeSpentSeconds,
        submittedAt: examSessions.submittedAt,
      })
      .from(examResults)
      .innerJoin(examSessions, eq(examSessions.id, examResults.sessionId))
      .leftJoin(exams, eq(exams.id, examSessions.examId))
      .leftJoin(subjects, eq(subjects.id, examSessions.subjectId))
      .where(eq(examSessions.userId, studentId))
      .orderBy(desc(examSessions.submittedAt))
      .limit(HISTORY_LIMIT);

    const topics = await tx
      .select({
        categoryId: topicMastery.categoryId,
        categoryName: questionCategories.name,
        subjectName: subjects.name,
        masteryScore: topicMastery.masteryScore,
        questionsAttempted: topicMastery.questionsAttempted,
        questionsCorrect: topicMastery.questionsCorrect,
      })
      .from(topicMastery)
      .innerJoin(questionCategories, eq(questionCategories.id, topicMastery.categoryId))
      .innerJoin(subjects, eq(subjects.id, questionCategories.subjectId))
      .where(eq(topicMastery.userId, studentId))
      .orderBy(asc(topicMastery.masteryScore));

    // Every published course, so "not started" is visible too.
    const courseRows = await tx
      .select({
        courseId: courses.id,
        title: courses.title,
        totalLessons: sql<number>`count(${lessons.id})::int`,
        completedLessons: sql<number>`count(${lessonProgress.completedAt})::int`,
        timeSpentSeconds: sql<number>`coalesce(sum(${lessonProgress.timeSpentSeconds}), 0)::int`,
        lastAccessedAt: sql<string | null>`max(${lessonProgress.lastAccessedAt})`,
      })
      .from(courses)
      .innerJoin(lessons, and(eq(lessons.courseId, courses.id), eq(lessons.isPublished, true)))
      .leftJoin(lessonProgress, and(eq(lessonProgress.lessonId, lessons.id), eq(lessonProgress.userId, studentId)))
      .where(eq(courses.isPublished, true))
      .groupBy(courses.id, courses.title, courses.displayOrder)
      .orderBy(asc(courses.displayOrder), asc(courses.title));

    const lastLessonAt = latest(...courseRows.map((c) => c.lastAccessedAt));

    return {
      student,
      summary: {
        examCount: totals?.examCount ?? 0,
        averagePercentage: totals?.averagePercentage == null ? null : Number(totals.averagePercentage),
        examTimeSeconds: totals?.examTimeSeconds ?? 0,
        lessonTimeSeconds: courseRows.reduce((sum, c) => sum + c.timeSpentSeconds, 0),
        completedLessons: courseRows.reduce((sum, c) => sum + c.completedLessons, 0),
        lastActivityAt: latest(totals?.lastExamAt, lastLessonAt),
      },
      exams: examRows,
      topics,
      courses: courseRows.map((c) => ({ ...c, lastAccessedAt: latest(c.lastAccessedAt) })),
    };
  });
}

export type StudentListStats = { averagePercentage: number | null; lastActivityAt: Date | null };

/** Average score and last activity for one page of the Users list. */
export async function getStudentListStats(adminId: string, adminRole: UserRole, userIds: string[]): Promise<Map<string, StudentListStats>> {
  if (userIds.length === 0) return new Map();
  return withRlsContext(adminId, adminRole, async (tx) => {
    const examStats = await tx
      .select({
        userId: examSessions.userId,
        averagePercentage: sql<string | null>`avg(${examResults.percentage})`,
        lastExamAt: sql<string | null>`max(${examSessions.submittedAt})`,
      })
      .from(examResults)
      .innerJoin(examSessions, eq(examSessions.id, examResults.sessionId))
      .where(inArray(examSessions.userId, userIds))
      .groupBy(examSessions.userId);

    const lessonStats = await tx
      .select({ userId: lessonProgress.userId, lastAccessedAt: sql<string | null>`max(${lessonProgress.lastAccessedAt})` })
      .from(lessonProgress)
      .where(inArray(lessonProgress.userId, userIds))
      .groupBy(lessonProgress.userId);

    const byExam = new Map(examStats.map((s) => [s.userId, s]));
    const byLesson = new Map(lessonStats.map((s) => [s.userId, s]));

    return new Map(
      userIds.map((id) => {
        const average = byExam.get(id)?.averagePercentage;
        return [
          id,
          {
            averagePercentage: average == null ? null : Number(average),
            lastActivityAt: latest(byExam.get(id)?.lastExamAt, byLesson.get(id)?.lastAccessedAt),
          },
        ];
      }),
    );
  });
}
