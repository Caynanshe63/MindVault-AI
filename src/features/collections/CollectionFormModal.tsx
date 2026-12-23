import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { COLORS, swatchStyles, type Color } from "../../lib/colors";
import { ColorPicker, FieldError, FormAlert, Modal, ModalActions, fieldInputClass } from "../../components/ui/Modal";
import {
  COLLECTION_ICONS,
  useCreateCollection,
  useUpdateCollection,
  type Collection,
} from "./collections.api";
import { collectionIconLabels, collectionIcons } from "./collection-icons";


const schema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60, "Name is too long"),
  description: z.string().trim().max(300, "Description is too long"),
  color: z.enum(COLORS),
  icon: z.enum(COLLECTION_ICONS),
});
type Values = z.infer<typeof schema>;

export function CollectionFormModal({ collection, onClose }: { collection: Collection | null; onClose: () => void }) {
  const create = useCreateCollection();
  const update = useUpdateCollection();
  const mutation = collection ? update : create;

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: collection?.name ?? "",
      description: collection?.description ?? "",
      color: collection?.color ?? "violet",
      icon: collection?.icon ?? "book",
    },
  });

  const onSubmit = handleSubmit((values) => {
    const input = { ...values, description: values.description || null };
    const options = {
      onSuccess: onClose,
      onError: (err: Error & { code?: string }) => {
        if (err.code === "CONFLICT") setError("name", { message: err.message });
      },
    };
    if (collection) update.mutate({ id: collection.id, input }, options);
    else create.mutate(input, options);
  });

  const error = mutation.error as (Error & { code?: string }) | null;

  return (
    <Modal
      title={collection ? "Edit Collection" : "Create Collection"}
      description="Give your collection a name and organize your resources."
      onClose={onClose}
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <FormAlert message={error && error.code !== "CONFLICT" ? error.message : null} />

        <div>
          <label htmlFor="collection-name" className="mb-2 block text-sm font-medium text-slate-300">
            Collection Name
          </label>
          <input
            id="collection-name"
            autoFocus
            placeholder="e.g. Development"
            aria-invalid={!!errors.name}
            className={fieldInputClass}
            {...register("name")}
          />
          <FieldError message={errors.name?.message} />
        </div>

        <div>
          <label htmlFor="collection-description" className="mb-2 block text-sm font-medium text-slate-300">
            Description <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <textarea
            id="collection-description"
            rows={3}
            placeholder="What will you keep in this collection?"
            aria-invalid={!!errors.description}
            className={`${fieldInputClass} resize-none`}
            {...register("description")}
          />
          <FieldError message={errors.description?.message} />
        </div>

        <div>
          <p className="mb-2 text-sm font-medium text-slate-300">Icon</p>
          <Controller
            control={control}
            name="icon"
            render={({ field }) => (
              <div role="radiogroup" aria-label="Icon" className="grid grid-cols-4 gap-3">
                {COLLECTION_ICONS.map((icon) => {
                  const Icon = collectionIcons[icon];
                  const selected = field.value === icon;
                  return (
                    <button
                      key={icon}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => field.onChange(icon)}
                      className={`flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-xs transition ${
                        selected
                          ? "border-violet-500 bg-violet-500/10 text-white"
                          : "border-slate-700 text-slate-400 hover:border-slate-600 hover:text-white"
                      }`}
                    >
                      <Icon size={20} />
                      {collectionIconLabels[icon]}
                    </button>
                  );
                })}
              </div>
            )}
          />
        </div>

        <div>
          <p className="mb-2 text-sm font-medium text-slate-300">Color</p>
          <Controller
            control={control}
            name="color"
            render={({ field }) => (
              <ColorPicker
                colors={COLORS}
                value={field.value}
                onChange={field.onChange}
                swatch={(c) => swatchStyles[c as Color]}
              />
            )}
          />
        </div>

        <ModalActions onCancel={onClose} pending={mutation.isPending} submitLabel={collection ? "Save Changes" : "Create Collection"} />
      </form>
    </Modal>
  );
}
