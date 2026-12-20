import { ToolPage, toolMetadata } from "@/components/tool/ToolPage";
import MockDataGenerator from "@/tools/mock-data-generator";

export const metadata = toolMetadata("mock-data-generator");

export default function Page() {
  return (
    <ToolPage slug="mock-data-generator">
      <MockDataGenerator />
    </ToolPage>
  );
}
