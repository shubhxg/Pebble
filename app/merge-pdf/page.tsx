import { ToolPage, toolMetadata } from "@/components/tool/ToolPage";
import MergePdf from "@/tools/merge-pdf";

export const metadata = toolMetadata("merge-pdf");

export default function Page() {
  return (
    <ToolPage slug="merge-pdf">
      <MergePdf />
    </ToolPage>
  );
}
