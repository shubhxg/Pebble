import { ToolPage, toolMetadata } from "@/components/tool/ToolPage";
import JsonFormatter from "@/tools/json-formatter";

export const metadata = toolMetadata("json-formatter");

export default function Page() {
  return (
    <ToolPage slug="json-formatter">
      <JsonFormatter />
    </ToolPage>
  );
}
