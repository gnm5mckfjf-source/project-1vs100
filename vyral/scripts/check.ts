import { inspect, printReport, projectIds } from "./lib/inspect";
import { main } from "./lib/paths";

// 使い方: npm run check [プロジェクト名...]
main(async () => {
  const ids = process.argv.slice(2);
  const reports = await Promise.all((ids.length ? ids : projectIds()).map(inspect));
  reports.forEach(printReport);
  if (reports.some((r) => r.errors.length || r.missing.length)) process.exitCode = 1;
});
