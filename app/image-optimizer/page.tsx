import { ToolPage, toolMetadata } from "@/components/tool/ToolPage";
import ImageOptimizer from "@/tools/image-optimizer";

export const metadata = toolMetadata("image-optimizer");

export default function Page() {
  return (
    <ToolPage slug="image-optimizer">
      <ImageOptimizer />
    </ToolPage>
  );
}
