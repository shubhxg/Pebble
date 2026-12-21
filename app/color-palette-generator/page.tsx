import { ToolPage, toolMetadata } from "@/components/tool/ToolPage";
import ColorPaletteGenerator from "@/tools/color-palette-generator";

export const metadata = toolMetadata("color-palette-generator");

export default function Page() {
  return (
    <ToolPage slug="color-palette-generator">
      <ColorPaletteGenerator />
    </ToolPage>
  );
}
