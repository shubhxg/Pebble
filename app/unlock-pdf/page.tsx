import { ToolPage, toolMetadata } from "@/components/tool/ToolPage";
import UnlockPdf from "@/tools/unlock-pdf";

export const metadata = toolMetadata("unlock-pdf");

export default function Page() {
  return (
    <ToolPage slug="unlock-pdf">
      <UnlockPdf />
    </ToolPage>
  );
}
