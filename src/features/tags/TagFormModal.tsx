import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { COLORS, swatchStyles, type Color } from "../../lib/colors";
import { ColorPicker, FieldError, FormAlert, Modal, ModalActions, fieldInputClass } from "../../components/ui/Modal";
import { useCreateTag, useUpdateTag, type Tag } from "./tags.api";

const schema = z.object({
  name: z
    .string()
    .trim()
    .transform((v) => v.replace(/^#+/, "").trim())
    .pipe(z.string().min(1, "Name is required").max(40, "Name is too long")),
  color: z.enum(COLORS),
});
type FormInput = z.input<typeof schema>;
type Values = z.output<typeof schema>;

export function TagFormModal({ tag, onClose }: { tag: Tag | null; onClose: () => void }) {
  const create = useCreateTag();
  const update = useUpdateTag();
  const mutation = tag ? update : create;

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormInput, unknown, Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: tag?.name ?? "", color: tag?.color ?? "violet" },
  });

  const onSubmit = handleSubmit((values) => {
    const options = {
      onSuccess: onClose,
      onError: (err: Error & { code?: string }) => {
        if (err.code === "CONFLICT") setError("name", { message: err.message });
      },
    };
    if (tag) update.mutate({ id: tag.id, input: values }, options);
    else create.mutate(values, options);
  });

  const error = mutation.error as (Error & { code?: string }) | null;

  return (
    <Modal
      title={tag ? "Edit Tag" : "Create Tag"}
      description="Tags help you find related resources quickly."
      onClose={onClose}
      size="md"
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <FormAlert message={error && error.code !== "CONFLICT" ? error.message : null} />

        <div>
          <label htmlFor="tag-name" className="mb-2 block text-sm font-medium text-slate-300">
            Tag Name
          </label>
          <input
            id="tag-name"
            autoFocus
            placeholder="e.g. React"
            aria-invalid={!!errors.name}
            className={fieldInputClass}
            {...register("name")}
          />
          <FieldError message={errors.name?.message} />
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

        <ModalActions onCancel={onClose} pending={mutation.isPending} submitLabel={tag ? "Save Changes" : "Create Tag"} />
      </form>
    </Modal>
  );
}
