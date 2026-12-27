import { ToolPage, toolMetadata } from "@/components/tool/ToolPage";
import JwtDecoder from "@/tools/jwt-decoder";

export const metadata = toolMetadata("jwt-decoder");

export default function Page() {
  return (
    <ToolPage slug="jwt-decoder">
      <JwtDecoder />
    </ToolPage>
  );
}
