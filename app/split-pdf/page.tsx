import { ToolPage, toolMetadata } from "@/components/tool/ToolPage";
import SplitPdf from "@/tools/split-pdf";

export const metadata = toolMetadata("split-pdf");

export default function Page() {
  return (
    <ToolPage slug="split-pdf">
      <SplitPdf />
    </ToolPage>
  );
}
