import { ToolPage, toolMetadata } from "@/components/tool/ToolPage";
import PhotoEditor from "@/tools/photo-editor";

export const metadata = toolMetadata("photo-editor");

export default function Page() {
  return (
    <ToolPage slug="photo-editor">
      <PhotoEditor />
    </ToolPage>
  );
}
