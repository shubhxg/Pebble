import { ToolPage, toolMetadata } from "@/components/tool/ToolPage";
import ImagesToPdf from "@/tools/images-to-pdf";

export const metadata = toolMetadata("images-to-pdf");

export default function Page() {
  return (
    <ToolPage slug="images-to-pdf">
      <ImagesToPdf />
    </ToolPage>
  );
}
