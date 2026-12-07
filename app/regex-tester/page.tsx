import { ToolPage, toolMetadata } from "@/components/tool/ToolPage";
import RegexTester from "@/tools/regex-tester";

export const metadata = toolMetadata("regex-tester");

export default function Page() {
  return (
    <ToolPage slug="regex-tester">
      <RegexTester />
    </ToolPage>
  );
}
