import { ToolPage, toolMetadata } from "@/components/tool/ToolPage";
import ImageResizer from "@/tools/image-resizer";

export const metadata = toolMetadata("image-resizer");

export default function Page() {
  return (
    <ToolPage slug="image-resizer">
      <ImageResizer />
    </ToolPage>
  );
}
