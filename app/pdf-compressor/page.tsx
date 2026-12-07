import { ToolPage, toolMetadata } from "@/components/tool/ToolPage";
import PdfCompressor from "@/tools/pdf-compressor";

export const metadata = toolMetadata("pdf-compressor");

export default function Page() {
  return (
    <ToolPage slug="pdf-compressor">
      <PdfCompressor />
    </ToolPage>
  );
}
