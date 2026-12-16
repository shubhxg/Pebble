import { ToolPage, toolMetadata } from "@/components/tool/ToolPage";
import PngToWebp from "@/tools/png-to-webp";

export const metadata = toolMetadata("png-to-webp");

export default function Page() {
  return (
    <ToolPage slug="png-to-webp">
      <PngToWebp />
    </ToolPage>
  );
}
