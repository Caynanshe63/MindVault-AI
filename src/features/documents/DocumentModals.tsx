import { useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertTriangle, Download, FileText, FileUp, X } from "lucide-react";
import { FieldError, FormAlert, Modal, ModalActions, fieldInputClass } from "../../components/ui/Modal";
import { CollectionSelect, TagPicker, TagChips } from "../resources/LabelFields";
import { formatBytes, formatDate } from "../../lib/format";
import { AiSummaryPanel } from "../ai/AiSummaryPanel";
import {
  ACCEPTED_FILES,
  downloadUrl,
  useDocument,
  useUpdateDocument,
  useUploadDocument,
  type DocumentItem,
} from "./documents.api";

const ACCEPTED_EXT = /\.(pdf|txt|md)$/i;

export function UploadDocumentModal({
  maxFileBytes,
  defaultCollectionId = null,
  onClose,
}: {
  maxFileBytes: number | undefined;
  defaultCollectionId?: string | null;
  onClose: () => void;
}) {
  const upload = useUploadDocument();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [title, setTitle] = useState("");
  const [collectionId, setCollectionId] = useState(defaultCollectionId ?? "");
  const [tagIds, setTagIds] = useState<string[]>([]);

  const choose = (f: File | undefined) => {
    if (!f) return;
    if (!ACCEPTED_EXT.test(f.name)) return setFileError("Only PDF, TXT and Markdown (.md) files are supported.");
    if (maxFileBytes && f.size > maxFileBytes) return setFileError(`This file is larger than ${formatBytes(maxFileBytes)}.`);
    setFileError(null);
    setFile(f);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return setFileError("Choose a file to upload.");
    upload.mutate({ file, title: title.trim(), collectionId, tagIds }, { onSuccess: onClose });
  };

  return (
    <Modal title="Upload Document" description="PDF, TXT or Markdown. Text is extracted so you can search it." onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-5">
        <FormAlert message={upload.error?.message} />

        {file ? (
          <div className="flex items-center gap-3 rounded-xl border border-slate-700 bg-slate-950 p-4">
            <div className="rounded-lg bg-violet-500/10 p-2 text-violet-400">
              <FileText size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-white">{file.name}</p>
              <p className="text-xs text-slate-500">{formatBytes(file.size)}</p>
            </div>
            <button type="button" onClick={() => setFile(null)} aria-label="Remove file" className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white">
              <X size={16} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              choose(e.dataTransfer.files[0]);
            }}
            className={`flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-10 text-center transition ${
              dragging ? "border-violet-500 bg-violet-500/10" : "border-slate-700 hover:border-slate-500"
            }`}
          >
            <FileUp size={28} className="text-violet-400" />
            <span className="text-sm font-medium text-white">Drop a file here or click to browse</span>
            <span className="text-xs text-slate-500">
              PDF, TXT, MD{maxFileBytes ? ` · up to ${formatBytes(maxFileBytes)}` : ""}
            </span>
          </button>
        )}
        <input ref={inputRef} type="file" accept={ACCEPTED_FILES} className="hidden" onChange={(e) => choose(e.target.files?.[0])} />
        <FieldError message={fileError ?? undefined} />

        <div>
          <label htmlFor="doc-title" className="mb-2 block text-sm font-medium text-slate-300">
            Title <span className="font-normal text-slate-500">(optional, defaults to the file name)</span>
          </label>
          <input id="doc-title" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} className={fieldInputClass} />
        </div>

        <div>
          <label htmlFor="doc-collection" className="mb-2 block text-sm font-medium text-slate-300">
            Collection
          </label>
          <CollectionSelect id="doc-collection" value={collectionId} onChange={setCollectionId} />
        </div>

        <TagPicker value={tagIds} onChange={setTagIds} />

        <ModalActions onCancel={onClose} pending={upload.isPending} submitLabel="Upload" />
      </form>
    </Modal>
  );
}

const editSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200, "Title is too long"),
  description: z.string().trim().max(1000, "Description is too long"),
  collectionId: z.string(),
  tagIds: z.array(z.string()).max(20),
});
type EditValues = z.infer<typeof editSchema>;

export function EditDocumentModal({ document: doc, onClose }: { document: DocumentItem; onClose: () => void }) {
  const update = useUpdateDocument();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<EditValues>({
    resolver: zodResolver(editSchema),
    defaultValues: {
      title: doc.title,
      description: doc.description ?? "",
      collectionId: doc.collection?.id ?? "",
      tagIds: doc.tags.map((t) => t.id),
    },
  });

  const onSubmit = handleSubmit((v) =>
    update.mutate(
      { id: doc.id, patch: { title: v.title, description: v.description || null, collectionId: v.collectionId || null, tagIds: v.tagIds } },
      { onSuccess: onClose },
    ),
  );

  return (
    <Modal title="Edit Document" description={doc.fileName} onClose={onClose}>
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <FormAlert message={update.error?.message} />
        <div>
          <label htmlFor="doc-edit-title" className="mb-2 block text-sm font-medium text-slate-300">
            Title
          </label>
          <input id="doc-edit-title" autoFocus aria-invalid={!!errors.title} className={fieldInputClass} {...register("title")} />
          <FieldError message={errors.title?.message} />
        </div>
        <div>
          <label htmlFor="doc-edit-desc" className="mb-2 block text-sm font-medium text-slate-300">
            Description <span className="font-normal text-slate-500">(optional)</span>
          </label>
          <textarea id="doc-edit-desc" rows={3} className={`${fieldInputClass} resize-none`} {...register("description")} />
          <FieldError message={errors.description?.message} />
        </div>
        <div>
          <label htmlFor="doc-edit-collection" className="mb-2 block text-sm font-medium text-slate-300">
            Collection
          </label>
          <Controller
            control={control}
            name="collectionId"
            render={({ field }) => <CollectionSelect id="doc-edit-collection" value={field.value} onChange={field.onChange} />}
          />
        </div>
        <Controller control={control} name="tagIds" render={({ field }) => <TagPicker value={field.value} onChange={field.onChange} />} />
        <ModalActions onCancel={onClose} pending={update.isPending} submitLabel="Save Changes" />
      </form>
    </Modal>
  );
}

/** Shows document details and the extracted text. */
export function DocumentViewerModal({ id, onClose }: { id: string; onClose: () => void }) {
  const { data: doc, isPending, error } = useDocument(id);

  return (
    <Modal title={doc?.title ?? "Document"} description={doc ? doc.fileName : undefined} onClose={onClose}>
      {isPending ? (
        <div className="h-64 animate-pulse rounded-xl bg-slate-800" />
      ) : error || !doc ? (
        <FormAlert message={error?.message ?? "Document not found"} />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
            <span>{formatBytes(doc.sizeBytes)}</span>
            {doc.pageCount !== null && <span>{doc.pageCount} pages</span>}
            <span>Uploaded {formatDate(doc.createdAt)}</span>
            {doc.collection && <span>In {doc.collection.name}</span>}
          </div>
          <TagChips tags={doc.tags} max={10} />
          {doc.description && <p className="text-sm text-slate-300">{doc.description}</p>}
          {doc.status === "READY" && <AiSummaryPanel resourceId={doc.id} />}

          {doc.status === "FAILED" ? (
            <div className="flex gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
              <AlertTriangle size={18} className="shrink-0" />
              {doc.errorMessage ?? "Text could not be extracted from this file."}
            </div>
          ) : (
            <div>
              <p className="mb-2 text-sm font-medium text-slate-300">Extracted text</p>
              <pre className="max-h-80 overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-800 bg-slate-950 p-4 font-sans text-sm leading-6 text-slate-300">
                {doc.textPreview || "No text"}
                {doc.textLength > doc.textPreview.length && <span className="block pt-3 text-xs text-slate-500">Preview truncated.</span>}
              </pre>
            </div>
          )}

          <div className="flex justify-end border-t border-slate-800 pt-5">
            <a
              href={downloadUrl(doc.id)}
              download
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-violet-500"
            >
              <Download size={16} />
              Download
            </a>
          </div>
        </div>
      )}
    </Modal>
  );
}
