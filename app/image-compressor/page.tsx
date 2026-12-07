import { ToolPage, toolMetadata } from "@/components/tool/ToolPage";
import ImageCompressor from "@/tools/image-compressor";

export const metadata = toolMetadata("image-compressor");

export default function Page() {
  return (
    <ToolPage slug="image-compressor">
      <ImageCompressor />
    </ToolPage>
  );
}
