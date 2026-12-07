import { ToolPage, toolMetadata } from "@/components/tool/ToolPage";
import PasswordGenerator from "@/tools/password-generator";

export const metadata = toolMetadata("password-generator");

export default function Page() {
  return (
    <ToolPage slug="password-generator">
      <PasswordGenerator />
    </ToolPage>
  );
}
