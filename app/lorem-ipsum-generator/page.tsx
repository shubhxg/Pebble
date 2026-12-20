import { ToolPage, toolMetadata } from "@/components/tool/ToolPage";
import LoremIpsumGenerator from "@/tools/lorem-ipsum-generator";

export const metadata = toolMetadata("lorem-ipsum-generator");

export default function Page() {
  return (
    <ToolPage slug="lorem-ipsum-generator">
      <LoremIpsumGenerator />
    </ToolPage>
  );
}
