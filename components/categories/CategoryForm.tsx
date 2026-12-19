"use client";

import { useActionState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { FormActionButton } from "@/components/ui/form-action-button";

type CategoryFormValues = { slug: string; label: string; description: string };

export function CategoryForm({
  action,
  defaultValues,
  submitLabel,
}: {
  action: (
    prevState: string | undefined,
    formData: FormData,
  ) => Promise<string | undefined>;
  defaultValues?: Partial<CategoryFormValues>;
  submitLabel: string;
}) {
  const [error, formAction, pending] = useActionState(action, undefined);

  return (
    <form action={formAction} className="max-w-xl">
      <Card>
        <CardContent className="grid gap-5 p-6">
          <div className="grid gap-2">
            <Label htmlFor="label">Name</Label>
            <Input id="label" name="label" defaultValue={defaultValues?.label} required />
            <p className="text-xs text-muted-foreground">
              The group name shown to customers, e.g. &quot;Whole-home systems&quot;.
            </p>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="slug">Short code</Label>
            <Input id="slug" name="slug" defaultValue={defaultValues?.slug} required />
            <p className="text-xs text-muted-foreground">
              Lowercase words separated by dashes, used internally — not shown to customers.
            </p>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              name="description"
              rows={3}
              defaultValue={defaultValues?.description}
            />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div>
            <FormActionButton pending={pending} error={error}>
              {submitLabel}
            </FormActionButton>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
