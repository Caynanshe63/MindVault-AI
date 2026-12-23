import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { FieldError, FormAlert, Modal, ModalActions, fieldInputClass } from "../../components/ui/Modal";
import { CollectionSelect, TagPicker } from "../resources/LabelFields";
import { ApiError } from "../../lib/api";
import { useCreateBookmark, useUpdateBookmark, type Bookmark } from "./bookmarks.api";

const schema = z.object({
  url: z
    .string()
    .trim()
    .min(1, "URL is required")
    .refine((v) => {
      try {
        const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`);
        return (u.protocol === "http:" || u.protocol === "https:") && u.hostname.includes(".");
      } catch {
        return false;
      }
    }, "Enter a valid web address"),
  title: z.string().trim().max(200, "Title is too long"),
  description: z.string().trim().max(1000, "Description is too long"),
  collectionId: z.string(),
  tagIds: z.array(z.string()).max(20),
});
type Values = z.infer<typeof schema>;

export function BookmarkFormModal({
  bookmark,
  defaultCollectionId = null,
  onClose,
}: {
  bookmark: Bookmark | null;
  defaultCollectionId?: string | null;
  onClose: () => void;
}) {
  const create = useCreateBookmark();
  const update = useUpdateBookmark();
  const mutation = bookmark ? update : create;

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      url: bookmark?.url ?? "",
      title: bookmark?.title ?? "",
      description: bookmark?.description ?? "",
      collectionId: bookmark ? (bookmark.collection?.id ?? "") : (defaultCollectionId ?? ""),
      tagIds: bookmark?.tags.map((t) => t.id) ?? [],
    },
  });

  const onSubmit = handleSubmit((values) => {
    const input = {
      url: values.url,
      title: values.title || null,
      description: values.description || null,
      collectionId: values.collectionId || null,
      tagIds: values.tagIds,
    };
    const onError = (err: Error) => {
      const msg = err instanceof ApiError ? err.fieldErrors.url?.[0] : undefined;
      if (msg) setError("url", { message: msg });
    };
    if (bookmark) {
      // Title cannot be blank on update; fall back to the existing one.
      update.mutate({ id: bookmark.id, patch: { ...input, title: input.title ?? bookmark.title } }, { onSuccess: onClose, onError });
    } else {
      create.mutate(input, { onSuccess: onClose, onError });
    }
  });

  const apiError = mutation.error instanceof ApiError && mutation.error.fieldErrors.url ? null : mutation.error?.message;

  return (
    <Modal
      title={bookmark ? "Edit Bookmark" : "Save a Link"}
      description="Keep articles, docs and videos you want to come back to."
      onClose={onClose}
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <FormAlert message={apiError} />

        <div>
          <label htmlFor="bm-url" className="mb-2 block text-sm font-medium text-slate-300">
            URL
          </label>
          <input
            id="bm-url"
            type="url"
            inputMode="url"
            autoFocus
            placeholder="https://react.dev/learn"
            aria-invalid={!!errors.url}
            className={fieldInputClass}
            {...register("url")}
          />
          <FieldError message={errors.url?.message} />
        </div>

        <div>
          <label htmlFor="bm-title" className="mb-2 block text-sm font-medium text-slate-300">
            Title <span className="font-normal text-slate-500">(optional, defaults to the website name)</span>
          </label>
          <input id="bm-title" placeholder="e.g. React Hooks guide" aria-invalid={!!errors.title} className={fieldInputClass} {...register("title")} />
          <FieldError message={errors.title?.message} />
        </div>

        <div>
          <label htmlFor="bm-description" className="mb-2 block text-sm font-medium text-slate-300">
            Description <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <textarea
            id="bm-description"
            rows={3}
            placeholder="Why is this worth saving?"
            aria-invalid={!!errors.description}
            className={`${fieldInputClass} resize-none`}
            {...register("description")}
          />
          <FieldError message={errors.description?.message} />
        </div>

        <div>
          <label htmlFor="bm-collection" className="mb-2 block text-sm font-medium text-slate-300">
            Collection
          </label>
          <Controller
            control={control}
            name="collectionId"
            render={({ field }) => <CollectionSelect id="bm-collection" value={field.value} onChange={field.onChange} />}
          />
        </div>

        <Controller control={control} name="tagIds" render={({ field }) => <TagPicker value={field.value} onChange={field.onChange} />} />

        <ModalActions onCancel={onClose} pending={mutation.isPending} submitLabel={bookmark ? "Save Changes" : "Save Link"} />
      </form>
    </Modal>
  );
}
