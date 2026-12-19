"use client";

import { useActionState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/liquid-glass/glass-toast";
import { FormActionButton } from "@/components/ui/form-action-button";
import { updateTenantSettings } from "@/app/(dashboard)/settings/actions";
import { useT } from "@/lib/i18n/provider";

// Only what the client should touch. The slug, live site address and deploy
// hook are STEEZ's to set, from /admin.
export function SettingsForm({
  name,
  leadAlertEmails,
  canManage,
}: {
  name: string;
  leadAlertEmails: string;
  canManage: boolean;
}) {
  const [error, formAction, pending] = useActionState(updateTenantSettings, undefined);
  const { dict, locale } = useT();

  return (
    <form action={formAction} className="max-w-xl">
      <Card>
        <CardContent className="grid gap-5 p-6">
          <div className="grid gap-2">
            <Label htmlFor="name">{dict.settings.workspaceName}</Label>
            <Input id="name" name="name" defaultValue={name} disabled={!canManage} required />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="leadAlertEmails">{dict.settings.leadAlertEmails}</Label>
            <Input
              id="leadAlertEmails"
              name="leadAlertEmails"
              type="text"
              inputMode="email"
              placeholder="info@yourcompany.com"
              defaultValue={leadAlertEmails}
              disabled={!canManage}
            />
            <p className="text-xs text-muted-foreground">{dict.settings.leadAlertEmailsHelp}</p>
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          {canManage ? (
            <div>
              <FormActionButton
                pending={pending}
                error={error}
                pendingLabel={dict.settings.saving}
                onSuccess={() =>
                  toast.success(locale === "zh" ? "设置已保存" : "Settings saved")
                }
              >
                {dict.settings.saveChanges}
              </FormActionButton>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              {dict.settings.ownerOnlyNote}
            </p>
          )}
        </CardContent>
      </Card>
    </form>
  );
}
