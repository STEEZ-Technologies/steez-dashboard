"use client";

import { useActionState, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/liquid-glass/glass-toast";
import { FormActionButton } from "@/components/ui/form-action-button";
import { changePassword } from "@/app/(dashboard)/settings/actions";
import { useT } from "@/lib/i18n/provider";

export function ChangePasswordForm() {
  const [error, formAction, pending] = useActionState(changePassword, undefined);
  const { dict, locale } = useT();
  const formRef = useRef<HTMLFormElement>(null);

  return (
    <Card className="max-w-xl">
      <CardHeader>
        <CardTitle>{dict.settings.changePassword}</CardTitle>
      </CardHeader>
      <CardContent>
        <form ref={formRef} action={formAction} className="grid gap-5">
          <div className="grid gap-2">
            <Label htmlFor="currentPassword">{dict.settings.currentPassword}</Label>
            <Input id="currentPassword" name="currentPassword" type="password" required autoComplete="current-password" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="newPassword">{dict.settings.newPassword}</Label>
            <Input id="newPassword" name="newPassword" type="password" minLength={8} required autoComplete="new-password" />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div>
            <FormActionButton
              pending={pending}
              error={error}
              pendingLabel={dict.settings.saving}
              onSuccess={() => {
                formRef.current?.reset();
                toast.success(locale === "zh" ? "密码已更新" : "Password changed");
              }}
            >
              {dict.settings.updatePassword}
            </FormActionButton>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
