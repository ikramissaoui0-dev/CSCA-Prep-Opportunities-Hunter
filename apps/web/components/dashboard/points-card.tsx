import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { LevelInfo } from "@/lib/gamification/levels";

// Points and level only: the leaderboard and the badges are deliberately not
// shown to students (no rank here, no link to a badges page).
export function PointsCard({ totalPoints, level }: { totalPoints: number; level: LevelInfo }) {
  return (
    <Card>
      <CardHeader>
        <CardDescription>
          Level {level.level} — {level.title}
        </CardDescription>
        <CardTitle className="text-2xl">{totalPoints.toLocaleString()} pts</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">
          {level.pointsToNextLevel === null ? "You've reached the top level." : `${level.pointsToNextLevel} points to level ${level.level + 1}.`}
        </p>
      </CardContent>
    </Card>
  );
}
