import { ToolPage, toolMetadata } from "@/components/tool/ToolPage";
import ImageConverter from "@/tools/image-converter";

export const metadata = toolMetadata("image-converter");

export default function Page() {
  return (
    <ToolPage slug="image-converter">
      <ImageConverter />
    </ToolPage>
  );
}
