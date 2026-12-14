import { CorbelLand } from "@/components/corbel-dashboard";
import { GuideForm } from "@/components/resources/GuideForm";
import { PageHeader } from "@/components/shell/page-header";
import { LanguageScope, LanguageTabs } from "@/components/shared/language-tabs";
import { createGuide } from "../actions";

export default function NewGuidePage() {
  return (
    <div className="corbel-stagger">
      <PageHeader eyebrow="Catalog" title="New guide" backHref="/resources" backLabel="Resources" />
      <CorbelLand i={0} as="div">
        <LanguageScope>
          <LanguageTabs />
          <GuideForm action={createGuide} submitLabel="Create guide" />
        </LanguageScope>
      </CorbelLand>
    </div>
  );
}
