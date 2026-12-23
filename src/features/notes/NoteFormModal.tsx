import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { noteFormSchema, type NoteFormValues } from "./notes.schemas";
import { useCreateNote, useUpdateNote, type Note } from "./notes.api";
import { CollectionSelect, TagPicker } from "../resources/LabelFields";
import { FieldError, FormAlert, Modal, ModalActions, fieldInputClass } from "../../components/ui/Modal";
import { AiSummaryPanel } from "../ai/AiSummaryPanel";

type NoteFormModalProps = {
  /** The note being edited, or null to create a new one. */
  note: Note | null;
  /** Pre-selected collection for a new note (e.g. when filtering by a collection). */
  defaultCollectionId?: string | null;
  onClose: () => void;
};

export function NoteFormModal({ note, defaultCollectionId = null, onClose }: NoteFormModalProps) {
  const createNote = useCreateNote();
  const updateNote = useUpdateNote();
  const mutation = note ? updateNote : createNote;

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<NoteFormValues>({
    resolver: zodResolver(noteFormSchema),
    defaultValues: {
      title: note?.title ?? "",
      category: note?.category ?? "",
      content: note?.content ?? "",
      collectionId: note ? (note.collection?.id ?? "") : (defaultCollectionId ?? ""),
      tagIds: note?.tags.map((t) => t.id) ?? [],
    },
  });

  const onSubmit = handleSubmit((values) => {
    const input = {
      title: values.title,
      content: values.content,
      category: values.category || null,
      collectionId: values.collectionId || null,
      tagIds: values.tagIds,
    };

    if (note) {
      if (!isDirty) return onClose();
      updateNote.mutate({ id: note.id, patch: input }, { onSuccess: onClose });
    } else {
      createNote.mutate(input, { onSuccess: onClose });
    }
  });

  return (
    <Modal
      title={note ? "Edit Note" : "Create New Note"}
      description="Save your ideas and knowledge in one place."
      onClose={onClose}
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {note && <AiSummaryPanel resourceId={note.id} />}
        <FormAlert message={mutation.error?.message} />

        <div>
          <label htmlFor="note-title" className="mb-2 block text-sm font-medium text-slate-300">
            Note Title
          </label>
          <input
            id="note-title"
            type="text"
            autoFocus
            placeholder="Enter note title..."
            aria-invalid={!!errors.title}
            className={fieldInputClass}
            {...register("title")}
          />
          <FieldError message={errors.title?.message} />
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="note-collection" className="mb-2 block text-sm font-medium text-slate-300">
              Collection
            </label>
            <Controller
              control={control}
              name="collectionId"
              render={({ field }) => <CollectionSelect id="note-collection" value={field.value} onChange={field.onChange} />}
            />
          </div>

          <div>
            <label htmlFor="note-category" className="mb-2 block text-sm font-medium text-slate-300">
              Category <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <input
              id="note-category"
              type="text"
              placeholder="e.g. Learning"
              aria-invalid={!!errors.category}
              className={fieldInputClass}
              {...register("category")}
            />
            <FieldError message={errors.category?.message} />
          </div>
        </div>

        <div>
          <Controller control={control} name="tagIds" render={({ field }) => <TagPicker value={field.value} onChange={field.onChange} />} />
          <FieldError message={errors.tagIds?.message} />
        </div>

        <div>
          <label htmlFor="note-content" className="mb-2 block text-sm font-medium text-slate-300">
            Note Content
          </label>
          <textarea
            id="note-content"
            placeholder="Write your thoughts here..."
            rows={8}
            aria-invalid={!!errors.content}
            className={`${fieldInputClass} resize-y leading-6`}
            {...register("content")}
          />
          <FieldError message={errors.content?.message} />
        </div>

        <ModalActions onCancel={onClose} pending={mutation.isPending} submitLabel={note ? "Save Changes" : "Create Note"} />
      </form>
    </Modal>
  );
}
