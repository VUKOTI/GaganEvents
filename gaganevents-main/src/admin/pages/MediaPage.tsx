import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Copy, ImageIcon, Loader2, Search, Trash2, Upload } from "lucide-react";
import { ErrorState } from "@/components/QueryStates";
import { optimizeImageUrl } from "@/lib/images";
import { adminApi, type AdminMedia } from "../adminApi";
import { formatDate, inputClass, toastError, useDebounced } from "../helpers";
import { ACCEPT_ATTR, formatBytes, prepareAndUpload, useMediaConfig } from "../mediaUpload";
import { Badge, Button, ConfirmButton, IconButton, PageHeader, Pagination, TableEmpty } from "../ui";

const usageLink = (u: NonNullable<AdminMedia["usedBy"]>[number]) =>
  u.type === "event" ? `/admin/events/${u.id}` : u.type === "category" ? "/admin/categories" : "/admin/homepage";

function MediaCard({ item, onDelete }: { item: AdminMedia; onDelete: (m: AdminMedia) => Promise<unknown> }) {
  const used = item.usedBy ?? [];
  return (
    <li className="flex flex-col overflow-hidden rounded-xl border border-border bg-card">
      <a href={item.url} target="_blank" rel="noreferrer" className="block aspect-[4/3] bg-muted">
        <img src={optimizeImageUrl(item.url, 480)} alt={item.filename || "Uploaded image"} loading="lazy" className="h-full w-full object-cover" />
      </a>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <p className="truncate text-sm font-medium text-foreground" title={item.filename}>
          {item.filename || "Untitled"}
        </p>
        <p className="text-xs text-muted-foreground">
          {item.width}×{item.height} · {item.format.toUpperCase()} · {formatBytes(item.bytes)} · {formatDate(item.createdAt)}
        </p>
        <div className="flex min-h-6 flex-wrap gap-1">
          {used.length ? (
            used.map((u) => (
              <Link key={`${u.type}-${u.id}`} to={usageLink(u)} className="max-w-full">
                <Badge tone="green">{u.label}</Badge>
              </Link>
            ))
          ) : (
            <Badge tone="amber">Not used</Badge>
          )}
        </div>
        <div className="mt-auto flex items-center justify-end gap-1 pt-1">
          <IconButton
            label="Copy image URL"
            onClick={() =>
              navigator.clipboard.writeText(item.url).then(
                () => toast.success("Image URL copied"),
                () => toast.error("Couldn't copy the URL"),
              )
            }
          >
            <Copy size={15} />
          </IconButton>
          {used.length ? (
            <IconButton label="In use: remove it from the content first" disabled>
              <Trash2 size={15} />
            </IconButton>
          ) : (
            <ConfirmButton
              trigger={
                <IconButton label={`Delete ${item.filename || "image"}`} className="text-destructive">
                  <Trash2 size={15} />
                </IconButton>
              }
              title="Delete this image?"
              description="It will be permanently deleted from Cloudinary."
              onConfirm={() => onDelete(item)}
            />
          )}
        </div>
      </div>
    </li>
  );
}

export default function MediaPage() {
  const queryClient = useQueryClient();
  const config = useMediaConfig();
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const search = useDebounced(q.trim());
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState<{ done: number; total: number } | null>(null);

  const media = useQuery({
    queryKey: ["admin", "media", { q: search, page }],
    queryFn: ({ signal }) => adminApi.listMedia({ q: search || undefined, page, limit: 24 }, signal),
    placeholderData: keepPreviousData,
  });

  const remove = useMutation({
    mutationFn: (m: AdminMedia) => adminApi.deleteMedia(m.id),
    onSuccess: () => {
      toast.success("Image deleted from Cloudinary");
      queryClient.invalidateQueries({ queryKey: ["admin", "media"] });
    },
    onError: (e) => toastError(e, "Couldn't delete the image"),
  });

  const uploadFiles = async (files: FileList | null) => {
    const list = [...(files ?? [])];
    if (!list.length) return;
    setUploading({ done: 0, total: list.length });
    let ok = 0;
    for (const [i, file] of list.entries()) {
      try {
        await prepareAndUpload(file);
        ok++;
      } catch (err) {
        toast.error(`${file.name}: upload failed`, { description: err instanceof Error ? err.message : undefined });
      }
      setUploading({ done: i + 1, total: list.length });
    }
    setUploading(null);
    if (fileInput.current) fileInput.current.value = "";
    if (ok) {
      toast.success(ok === 1 ? "Image uploaded" : `${ok} images uploaded`, {
        description: "Copy a URL into any image field, or use Upload there directly. Unused uploads are removed after 24 hours.",
      });
      setPage(1);
      queryClient.invalidateQueries({ queryKey: ["admin", "media"] });
    }
  };

  const enabled = config.data?.enabled;

  return (
    <>
      <PageHeader
        title="Media"
        description="Images uploaded to Cloudinary. Deleting or replacing an image on the site deletes it from Cloudinary too, once nothing else uses it."
        actions={
          enabled && (
            <>
              <input ref={fileInput} type="file" multiple accept={ACCEPT_ATTR} className="hidden" onChange={(e) => void uploadFiles(e.target.files)} tabIndex={-1} aria-hidden="true" />
              <Button variant="primary" loading={Boolean(uploading)} onClick={() => fileInput.current?.click()}>
                {!uploading && <Upload size={15} aria-hidden="true" />}
                {uploading ? `Uploading ${Math.min(uploading.done + 1, uploading.total)} of ${uploading.total}…` : "Upload images"}
              </Button>
            </>
          )
        }
      />

      {config.data && !enabled && (
        <div role="alert" className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-medium">Image uploads are turned off.</p>
          <p className="mt-1">
            Add <code>CLOUDINARY_CLOUD_NAME</code>, <code>CLOUDINARY_API_KEY</code> and <code>CLOUDINARY_API_SECRET</code> to <code>server/.env</code>, then restart the API. See the README section “Image uploads (Cloudinary)”.
          </p>
        </div>
      )}

      <div className="mb-4 flex items-center gap-3">
        <div className="relative max-w-sm flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Search by file name"
            aria-label="Search images"
            className={`${inputClass} pl-9`}
          />
        </div>
        {media.isFetching && !media.isPending && <Loader2 size={16} className="animate-spin text-muted-foreground" aria-label="Refreshing" />}
      </div>

      <div className="rounded-2xl border border-border bg-card p-4" aria-busy={media.isPending}>
        {media.isPending ? (
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }, (_, i) => (
              <li key={i} className="aspect-[4/5] animate-pulse rounded-xl bg-muted" />
            ))}
          </ul>
        ) : media.isError ? (
          <ErrorState title="Couldn't load images" error={media.error} onRetry={() => media.refetch()} />
        ) : media.data.data.length === 0 ? (
          <TableEmpty
            title={search ? "No images match" : "No uploads yet"}
            description={search ? "Try a different name." : enabled ? "Upload images here or from any image field in the editors." : undefined}
            action={!search && <ImageIcon size={28} className="mx-auto text-muted-foreground" aria-hidden="true" />}
          />
        ) : (
          <>
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
              {media.data.data.map((m) => (
                <MediaCard key={m.id} item={m} onDelete={(item) => remove.mutateAsync(item)} />
              ))}
            </ul>
            <Pagination page={page} totalPages={media.data.meta.totalPages} total={media.data.meta.total} onChange={setPage} />
          </>
        )}
      </div>
    </>
  );
}
