import { ToolPage, toolMetadata } from "@/components/tool/ToolPage";
import DiffChecker from "@/tools/diff-checker";

export const metadata = toolMetadata("diff-checker");

export default function Page() {
  return (
    <ToolPage slug="diff-checker">
      <DiffChecker />
    </ToolPage>
  );
}
