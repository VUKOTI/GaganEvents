import { forwardRef, useEffect, useId, useRef, useState, type DragEvent, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ImageOff, Loader2, Plus, Trash2, Upload, X } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { IMAGE_KEYS, resolveImage } from "@/lib/images";
import { cn } from "@/lib/utils";
import { inputClass } from "./helpers";
import { ACCEPT_ATTR, formatBytes, prepareAndUpload, useMediaConfig } from "./mediaUpload";

/* ---------------------------------------------------------------- layout */

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground md:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ title, description, actions, children, className }: { title?: string; description?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-2xl border border-border bg-card p-5 shadow-sm md:p-6", className)}>
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title && <h2 className="text-base font-semibold text-foreground">{title}</h2>}
            {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

/* --------------------------------------------------------------- buttons */

const buttonStyles = {
  primary: "bg-charcoal text-cream hover:bg-charcoal-light",
  gold: "bg-gold-gradient text-charcoal hover:shadow-gold",
  outline: "border border-border bg-background text-foreground hover:border-gold hover:bg-muted/50",
  ghost: "text-foreground/80 hover:bg-muted",
  danger: "bg-destructive text-white hover:bg-destructive/90",
  "danger-outline": "border border-destructive/30 bg-background text-destructive hover:bg-destructive/5",
} as const;

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof buttonStyles; size?: "sm" | "md"; loading?: boolean };

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({ variant = "outline", size = "md", loading, className, children, ...props }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      {...props}
      disabled={props.disabled || loading}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" ? "h-8 px-3 text-xs" : "h-10 px-4 text-sm",
        buttonStyles[variant],
        className,
      )}
    >
      {loading && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
});

/* ---------------------------------------------------------------- badges */

const badgeTones = {
  green: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  amber: "bg-amber-50 text-amber-900 ring-amber-200",
  gray: "bg-muted text-muted-foreground ring-border",
  gold: "bg-gold/15 text-gold-deep ring-gold/30",
  red: "bg-destructive/10 text-destructive ring-destructive/20",
} as const;

export function Badge({ tone = "gray", children }: { tone?: keyof typeof badgeTones; children: ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1", badgeTones[tone])}>
      {children}
    </span>
  );
}

/* ---------------------------------------------------------------- confirm */

export function ConfirmButton({
  trigger,
  title,
  description,
  confirmLabel = "Delete",
  onConfirm,
}: {
  trigger: ReactNode;
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  onConfirm: () => void | Promise<unknown>;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <AlertDialog open={open} onOpenChange={(o) => !busy && setOpen(o)}>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description && <AlertDialogDescription>{description}</AlertDialogDescription>}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-white hover:bg-destructive/90"
            disabled={busy}
            onClick={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                await onConfirm();
                setOpen(false);
              } catch {
                /* the caller reports the error */
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy && <Loader2 size={14} className="mr-2 animate-spin" aria-hidden="true" />}
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/* ------------------------------------------------------------- pagination */

export function Pagination({ page, totalPages, total, onChange }: { page: number; totalPages: number; total: number; onChange: (p: number) => void }) {
  if (totalPages <= 1) return <p className="mt-4 text-sm text-muted-foreground">{total} total</p>;
  return (
    <nav className="mt-4 flex items-center justify-between gap-3 text-sm" aria-label="Pagination">
      <p className="text-muted-foreground">
        Page {page} of {totalPages} · {total} total
      </p>
      <div className="flex gap-2">
        <Button size="sm" onClick={() => onChange(page - 1)} disabled={page <= 1} aria-label="Previous page">
          <ChevronLeft size={14} aria-hidden="true" /> Prev
        </Button>
        <Button size="sm" onClick={() => onChange(page + 1)} disabled={page >= totalPages} aria-label="Next page">
          Next <ChevronRight size={14} aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}

/* ----------------------------------------------------------------- forms */

export function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
  className,
  optional,
}: {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
  optional?: boolean;
}) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-foreground">
        {label}
        {optional && <span className="ml-1 font-normal text-muted-foreground">(optional)</span>}
      </label>
      {children}
      {error ? (
        <p className="mt-1 text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}

export function Toggle({ checked, onChange, label, description, disabled, hideLabel }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string; disabled?: boolean; hideLabel?: boolean }) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4">
      <label htmlFor={id} className={cn("cursor-pointer", hideLabel && "sr-only")}>
        <span className="block text-sm font-medium text-foreground">{label}</span>
        {description && <span className="block text-xs text-muted-foreground">{description}</span>}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
          checked ? "bg-emerald-600" : "bg-muted-foreground/30",
        )}
      >
        <span className={cn("inline-block h-5 w-5 rounded-full bg-white shadow transition-transform", checked ? "translate-x-5" : "translate-x-0.5")} />
      </button>
    </div>
  );
}

type UploadState = { stage: "compressing" | "uploading"; progress: number } | null;

/**
 * Image picker: upload (compressed to fit 10 MB, stored on Cloudinary), drag
 * and drop, a bundled image name, or a pasted https:// URL, with a preview.
 */
export function ImageField({ id, value, onChange, error, allowEmpty }: { id: string; value: string; onChange: (v: string) => void; error?: string; allowEmpty?: boolean }) {
  const listId = `${id}-images`;
  const src = resolveImage(value, { width: 320 });
  const queryClient = useQueryClient();
  const mediaConfig = useMediaConfig();
  const canUpload = mediaConfig.data?.enabled === true;
  const fileInput = useRef<HTMLInputElement>(null);
  const abort = useRef<AbortController | null>(null);
  const [upload, setUpload] = useState<UploadState>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => () => abort.current?.abort(), []);

  const start = async (file: File | undefined) => {
    if (!file || upload) return;
    abort.current = new AbortController();
    try {
      const result = await prepareAndUpload(file, (stage, progress) => setUpload({ stage, progress }), abort.current.signal);
      onChange(result.media.url);
      queryClient.invalidateQueries({ queryKey: ["admin", "media"] });
      toast.success("Image uploaded", {
        description: result.compressed
          ? `Compressed from ${formatBytes(result.originalBytes)} to ${formatBytes(result.uploadedBytes)}. Save to publish it.`
          : "Save to publish it.",
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      toast.error("Upload failed", { description: err instanceof Error ? err.message : "Please try again." });
    } finally {
      abort.current = null;
      setUpload(null);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (canUpload) void start(e.dataTransfer.files?.[0]);
  };

  return (
    <div
      className={cn("flex items-start gap-3 rounded-lg transition-colors", dragging && "bg-gold/10 ring-2 ring-gold/60 ring-offset-2 ring-offset-background")}
      onDragOver={(e) => {
        if (!canUpload || !e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
    >
      <div className="relative flex h-16 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted">
        {src ? (
          <img src={src} alt="" className="h-full w-full object-cover" />
        ) : (
          <ImageOff size={18} className="text-muted-foreground" aria-label={value ? "Image not found" : "No image"} />
        )}
        {upload && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/80">
            <Loader2 size={18} className="animate-spin text-gold-deep" aria-hidden="true" />
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <input
          id={id}
          list={listId}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={allowEmpty ? "None" : "theme-garden or https://…"}
          className={inputClass}
          aria-invalid={Boolean(error)}
          autoComplete="off"
          disabled={Boolean(upload)}
        />
        <datalist id={listId}>
          {IMAGE_KEYS.map((k) => (
            <option key={k} value={k} />
          ))}
        </datalist>
        {upload ? (
          <div role="status" aria-live="polite" className="space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{upload.stage === "compressing" ? "Compressing…" : `Uploading… ${Math.round(upload.progress * 100)}%`}</span>
              <button type="button" className="font-medium text-destructive hover:underline" onClick={() => abort.current?.abort()}>
                Cancel
              </button>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className={cn("h-full rounded-full bg-gold transition-[width]", upload.stage === "compressing" && "w-1/4 animate-pulse")}
                style={upload.stage === "uploading" ? { width: `${Math.max(4, upload.progress * 100)}%` } : undefined}
              />
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {canUpload && (
              <>
                <input ref={fileInput} type="file" accept={ACCEPT_ATTR} className="hidden" onChange={(e) => void start(e.target.files?.[0])} tabIndex={-1} aria-hidden="true" />
                <Button size="sm" onClick={() => fileInput.current?.click()}>
                  <Upload size={13} aria-hidden="true" /> {value ? "Replace" : "Upload"}
                </Button>
              </>
            )}
            {allowEmpty && value && (
              <Button size="sm" variant="ghost" onClick={() => onChange("")}>
                <X size={13} aria-hidden="true" /> Remove
              </Button>
            )}
            <span className="text-xs text-muted-foreground">
              {canUpload
                ? "Or drop a file here. Photos over 10 MB are compressed automatically."
                : mediaConfig.data
                  ? "Uploads are off: add the Cloudinary keys to server/.env."
                  : null}
            </span>
          </div>
        )}
        {value && !src && !error && <p className="text-xs text-amber-700">No bundled image has that name.</p>}
      </div>
    </div>
  );
}

/** Editable list of strings (highlights, timeline, gallery, …) with reordering. */
export function StringListField({
  values,
  onChange,
  addLabel,
  placeholder,
  max = 30,
  renderInput,
  errors,
}: {
  values: string[];
  onChange: (v: string[]) => void;
  addLabel: string;
  placeholder?: string;
  max?: number;
  renderInput?: (value: string, set: (v: string) => void, index: number) => ReactNode;
  errors?: (string | undefined)[];
}) {
  const update = (i: number, v: string) => onChange(values.map((x, j) => (j === i ? v : x)));
  const move = (i: number, d: number) => {
    const next = [...values];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };
  return (
    <div className="space-y-2">
      {values.map((value, i) => (
        <div key={i}>
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              {renderInput ? (
                renderInput(value, (v) => update(i, v), i)
              ) : (
                <input
                  value={value}
                  onChange={(e) => update(i, e.target.value)}
                  placeholder={placeholder}
                  className={inputClass}
                  aria-label={`${addLabel.replace(/^Add /, "")} ${i + 1}`}
                  aria-invalid={Boolean(errors?.[i])}
                />
              )}
            </div>
            <div className="flex shrink-0 gap-1">
              <IconButton label="Move up" onClick={() => move(i, -1)} disabled={i === 0}>
                <ArrowUp size={14} />
              </IconButton>
              <IconButton label="Move down" onClick={() => move(i, 1)} disabled={i === values.length - 1}>
                <ArrowDown size={14} />
              </IconButton>
              <IconButton label="Remove" onClick={() => onChange(values.filter((_, j) => j !== i))}>
                <Trash2 size={14} />
              </IconButton>
            </div>
          </div>
          {errors?.[i] && <p className="mt-1 text-xs text-destructive">{errors[i]}</p>}
        </div>
      ))}
      {values.length < max && (
        <Button size="sm" variant="ghost" onClick={() => onChange([...values, ""])} className="text-gold-deep">
          <Plus size={14} aria-hidden="true" /> {addLabel}
        </Button>
      )}
    </div>
  );
}

export const IconButton = forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }>(function IconButton({ label, children, className, ...props }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      {...props}
      className={cn(
        "inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30",
        className,
      )}
    >
      {children}
    </button>
  );
});

/* ---------------------------------------------------------- table states */

export function TableSkeleton({ rows = 5, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="space-y-2" aria-busy="true">
      <span className="sr-only">Loading…</span>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex gap-3">
          {Array.from({ length: cols }, (_, c) => (
            <Skeleton key={c} className={cn("h-10", c === 0 ? "flex-[2]" : "flex-1")} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function TableEmpty({ title, description, action }: { title: string; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-6 py-12 text-center">
      <p className="font-semibold text-foreground">{title}</p>
      {description && <p className="max-w-md text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
