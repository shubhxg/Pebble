import { ToolPage, toolMetadata } from "@/components/tool/ToolPage";
import QrCodeGenerator from "@/tools/qr-code-generator";

export const metadata = toolMetadata("qr-code-generator");

export default function Page() {
  return (
    <ToolPage slug="qr-code-generator">
      <QrCodeGenerator />
    </ToolPage>
  );
}
