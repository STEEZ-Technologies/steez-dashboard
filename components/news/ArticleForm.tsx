"use client";

import { useActionState, useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { FormActionButton } from "@/components/ui/form-action-button";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ImageUploadField } from "@/components/shared/ImageUploadField";
import { useT } from "@/lib/i18n/provider";
import { Bilingual } from "@/components/shared/language-tabs";

type ArticleTopicValue =
  | "REVERSE_OSMOSIS"
  | "CHOOSING"
  | "MAINTENANCE"
  | "WATER_QUALITY"
  | "SUSTAINABILITY"
  | "COMPANY";

type ArticleFormValues = {
  slug: string;
  titleEn: string;
  titleZh: string;
  standfirstEn: string;
  standfirstZh: string;
  metaTitleEn: string;
  metaTitleZh: string;
  keywordsEnText: string;
  keywordsZhText: string;
  imagePath: string;
  imageAltEn: string;
  imageAltZh: string;
  topic: ArticleTopicValue;
  published: boolean;
};

export function ArticleForm({
  action,
  defaultValues,
  defaultImageUrl,
  submitLabel,
  returnTo,
}: {
  action: (
    prevState: string | undefined,
    formData: FormData,
  ) => Promise<string | undefined>;
  defaultValues?: Partial<ArticleFormValues>;
  defaultImageUrl?: string;
  submitLabel: string;
  returnTo?: string;
}) {
  const [error, formAction, pending] = useActionState(action, undefined);
  const { dict } = useT();
  const t = dict.news;
  const [topic, setTopic] = useState<ArticleTopicValue>(defaultValues?.topic ?? "COMPANY");
  const [published, setPublished] = useState(defaultValues?.published ?? true);

  const topicItems = useMemo(
    () => ({
      REVERSE_OSMOSIS: t.topicReverseOsmosis,
      CHOOSING: t.topicChoosing,
      MAINTENANCE: t.topicMaintenance,
      WATER_QUALITY: t.topicWaterQuality,
      SUSTAINABILITY: t.topicSustainability,
      COMPANY: t.topicCompany,
    }),
    [t],
  );

  return (
    <form action={formAction} className="max-w-2xl">
      {returnTo && <input type="hidden" name="returnTo" value={returnTo} />}
      <input type="hidden" name="topic" value={topic} />
      <input type="hidden" name="published" value={published ? "on" : ""} />

      <Card>
        <CardContent className="grid gap-5 p-6">
          <div className="grid gap-2">
            <Label htmlFor="slug">Web address</Label>
            <Input id="slug" name="slug" defaultValue={defaultValues?.slug} required />
            <p className="text-xs text-muted-foreground">
              The end of the article&apos;s link, e.g. komibright.com/news/
              <span className="font-medium text-foreground">your-web-address</span>. Lowercase
              words separated by dashes, no spaces.
            </p>
          </div>

          <Bilingual
            en={
              <>
                <Label htmlFor="titleEn">Headline (English)</Label>
                <Input
                  id="titleEn"
                  name="titleEn"
                  defaultValue={defaultValues?.titleEn}
                  required
                />
              </>
            }
            zh={
              <>
                <Label htmlFor="titleZh">Headline (Chinese)</Label>
                <Input id="titleZh" name="titleZh" defaultValue={defaultValues?.titleZh} />
              </>
            }
          />

          <Bilingual
            en={
              <>
                <Label htmlFor="standfirstEn">Short summary (English)</Label>
                <Textarea
                  id="standfirstEn"
                  name="standfirstEn"
                  rows={2}
                  placeholder="One or two sentences shown under the headline"
                  defaultValue={defaultValues?.standfirstEn}
                />
              </>
            }
            zh={
              <>
                <Label htmlFor="standfirstZh">Short summary (Chinese)</Label>
                <Textarea
                  id="standfirstZh"
                  name="standfirstZh"
                  rows={2}
                  placeholder="One or two sentences shown under the headline"
                  defaultValue={defaultValues?.standfirstZh}
                />
              </>
            }
          />

          <ImageUploadField
            name="imagePath"
            label="Cover photo"
            defaultValue={defaultValues?.imagePath}
            defaultUrl={defaultImageUrl}
          />

          <Bilingual
            en={
              <>
                <Label htmlFor="imageAltEn">Describe the photo (English)</Label>
                <Input
                  id="imageAltEn"
                  name="imageAltEn"
                  placeholder="E.g. A KomiBright system installed under a kitchen sink"
                  defaultValue={defaultValues?.imageAltEn}
                />
              </>
            }
            zh={
              <>
                <Label htmlFor="imageAltZh">Describe the photo (Chinese)</Label>
                <Input
                  id="imageAltZh"
                  name="imageAltZh"
                  placeholder="E.g. 安装在厨房水槽下的康米佳净水系统"
                  defaultValue={defaultValues?.imageAltZh}
                />
              </>
            }
          />
          <p className="-mt-3 text-xs text-muted-foreground">
            Read aloud by screen readers and used by search engines — say what&apos;s in the
            photo, in a plain sentence.
          </p>

          <div className="grid gap-2">
            <Label>Topic</Label>
            <Select value={topic} onValueChange={(v) => v && setTopic(v as ArticleTopicValue)} items={topicItems}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="REVERSE_OSMOSIS">{t.topicReverseOsmosis}</SelectItem>
                <SelectItem value="CHOOSING">{t.topicChoosing}</SelectItem>
                <SelectItem value="MAINTENANCE">{t.topicMaintenance}</SelectItem>
                <SelectItem value="WATER_QUALITY">{t.topicWaterQuality}</SelectItem>
                <SelectItem value="SUSTAINABILITY">{t.topicSustainability}</SelectItem>
                <SelectItem value="COMPANY">{t.topicCompany}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <details className="group rounded-lg border px-4 py-3">
            <summary className="cursor-pointer text-sm font-medium select-none">
              Google search details{" "}
              <span className="font-normal text-muted-foreground">(optional — safe to skip)</span>
            </summary>
            <div className="mt-4 grid gap-4">
              <Bilingual
                optional
                en={
                  <>
                    <Label htmlFor="keywordsEnText">
                      Search terms (English){" "}
                      <span className="font-normal text-muted-foreground">
                        (separated by commas, most important first)
                      </span>
                    </Label>
                    <Input
                      id="keywordsEnText"
                      name="keywordsEnText"
                      placeholder="E.g. reverse osmosis water filtration, RO water purification"
                      defaultValue={defaultValues?.keywordsEnText}
                    />
                  </>
                }
                zh={
                  <>
                    <Label htmlFor="keywordsZhText">
                      Search terms (Chinese){" "}
                      <span className="font-normal text-muted-foreground">
                        (separated by commas — leave blank to emit none on /zh/)
                      </span>
                    </Label>
                    <Input
                      id="keywordsZhText"
                      name="keywordsZhText"
                      defaultValue={defaultValues?.keywordsZhText}
                    />
                  </>
                }
              />
              <Bilingual
                optional
                en={
                  <>
                    <Label htmlFor="metaTitleEn">Title shown in Google (English)</Label>
                    <Input id="metaTitleEn" name="metaTitleEn" defaultValue={defaultValues?.metaTitleEn} />
                  </>
                }
                zh={
                  <>
                    <Label htmlFor="metaTitleZh">Title shown in Google (Chinese)</Label>
                    <Input id="metaTitleZh" name="metaTitleZh" defaultValue={defaultValues?.metaTitleZh} />
                  </>
                }
              />
              <p className="text-xs text-muted-foreground">
                The short summary above doubles as the description shown in Google — there&apos;s no
                separate field for it.
              </p>
            </div>
          </details>

          <label className="flex items-center gap-2 text-sm">
            <Switch checked={published} onCheckedChange={setPublished} /> Published
          </label>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <div>
            <FormActionButton pending={pending} error={error}>
              {submitLabel}
            </FormActionButton>
            {!defaultValues?.slug && (
              <p className="mt-2 text-xs text-muted-foreground">
                Save this first — you&apos;ll add the article&apos;s body text on the next screen.
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
