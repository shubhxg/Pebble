import { ToolPage, toolMetadata } from "@/components/tool/ToolPage";
import PdfEditor from "@/tools/pdf-editor";

export const metadata = toolMetadata("pdf-editor");

export default function Page() {
  return (
    <ToolPage slug="pdf-editor">
      <PdfEditor />
    </ToolPage>
  );
}
