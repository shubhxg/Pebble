import { ToolPage, toolMetadata } from "@/components/tool/ToolPage";
import PdfPageReorder from "@/tools/pdf-page-reorder";

export const metadata = toolMetadata("pdf-page-reorder");

export default function Page() {
  return (
    <ToolPage slug="pdf-page-reorder">
      <PdfPageReorder />
    </ToolPage>
  );
}
