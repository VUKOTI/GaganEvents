import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ErrorState } from "@/components/QueryStates";
import { getImage } from "@/lib/images";
import { ApiError, getErrorMessage } from "@/lib/api";
import { adminApi, type AdminCategory } from "../adminApi";
import { inputClass, slugify, toastError } from "../helpers";
import { Button, ConfirmButton, Field, IconButton, ImageField, PageHeader, TableEmpty, TableSkeleton } from "../ui";

type Draft = { name: string; slug: string; description: string; image: string; sortOrder: number };
const EMPTY: Draft = { name: "", slug: "", description: "", image: "", sortOrder: 0 };

function CategoryDialog({ open, onOpenChange, category }: { open: boolean; onOpenChange: (o: boolean) => void; category: AdminCategory | null }) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [slugTouched, setSlugTouched] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setSlugTouched(Boolean(category));
    setDraft(category ? { name: category.name, slug: category.slug, description: category.description, image: category.image, sortOrder: category.sortOrder } : EMPTY);
  }, [open, category]);

  const save = useMutation({
    mutationFn: () =>
      category
        ? adminApi.updateCategory(category.id, { name: draft.name, description: draft.description, image: draft.image, sortOrder: draft.sortOrder })
        : adminApi.createCategory({ ...draft, slug: draft.slug || undefined }),
    onSuccess: (c) => {
      toast.success(category ? "Category updated" : `Category “${c.name}” created`);
      queryClient.invalidateQueries({ queryKey: ["admin", "categories"] });
      queryClient.invalidateQueries({ queryKey: ["categories"] });
      queryClient.invalidateQueries({ queryKey: ["events"] });
      onOpenChange(false);
    },
    onError: (err) => {
      if (err instanceof ApiError && err.details.length) setErrors(Object.fromEntries(err.details.map((d) => [d.field, d.message])));
      else toastError(err, "Couldn't save the category");
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!draft.name.trim()) next.name = "Name is required";
    if (!category && draft.slug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(draft.slug)) next.slug = "Use lowercase letters, numbers and hyphens";
    setErrors(next);
    if (Object.keys(next).length === 0) save.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !save.isPending && onOpenChange(o)}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{category ? "Edit category" : "New category"}</DialogTitle>
          <DialogDescription>Categories group events and power the filters on the website.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-4">
          <Field label="Name" htmlFor="cat-name" error={errors.name}>
            <input
              id="cat-name"
              value={draft.name}
              autoFocus
              onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value, slug: slugTouched ? d.slug : slugify(e.target.value) }))}
              className={inputClass}
              aria-invalid={Boolean(errors.name)}
            />
          </Field>
          <Field label="Slug" htmlFor="cat-slug" error={errors.slug} hint={category ? "Slugs can't change once created, so links keep working." : `Used in links: /events?category=${draft.slug || "…"}`}>
            <input
              id="cat-slug"
              value={draft.slug}
              disabled={Boolean(category)}
              onChange={(e) => {
                setSlugTouched(true);
                setDraft((d) => ({ ...d, slug: e.target.value }));
              }}
              className={inputClass}
              aria-invalid={Boolean(errors.slug)}
            />
          </Field>
          <Field label="Description" htmlFor="cat-desc" optional error={errors.description}>
            <textarea id="cat-desc" rows={2} value={draft.description} onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))} className={inputClass} />
          </Field>
          <Field label="Cover image" htmlFor="cat-image" optional error={errors.image} hint="Leave empty to use the top event's photo.">
            <ImageField id="cat-image" value={draft.image} onChange={(v) => setDraft((d) => ({ ...d, image: v }))} error={errors.image} allowEmpty />
          </Field>
          <Field label="Display order" htmlFor="cat-order" error={errors.sortOrder} hint="Lower numbers appear first.">
            <input id="cat-order" type="number" value={draft.sortOrder} onChange={(e) => setDraft((d) => ({ ...d, sortOrder: Number(e.target.value) || 0 }))} className={`${inputClass} w-32`} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button onClick={() => onOpenChange(false)} disabled={save.isPending}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={save.isPending}>
              {category ? "Save changes" : "Create category"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function CategoriesPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<AdminCategory | null>(null);
  const [open, setOpen] = useState(false);
  const categories = useQuery({ queryKey: ["admin", "categories"], queryFn: ({ signal }) => adminApi.listCategories(signal) });

  const remove = useMutation({
    mutationFn: (id: string) => adminApi.deleteCategory(id),
    onSuccess: () => {
      toast.success("Category deleted");
      queryClient.invalidateQueries({ queryKey: ["admin", "categories"] });
      queryClient.invalidateQueries({ queryKey: ["categories"] });
    },
    onError: (e) => toast.error("Couldn't delete the category", { description: getErrorMessage(e) }),
  });

  const openDialog = (c: AdminCategory | null) => {
    setEditing(c);
    setOpen(true);
  };

  return (
    <>
      <PageHeader
        title="Categories"
        description="Group events (e.g. Wedding, Corporate). Categories with published events appear on the homepage."
        actions={
          <Button variant="primary" onClick={() => openDialog(null)}>
            <Plus size={15} aria-hidden="true" /> New category
          </Button>
        }
      />
      <div className="rounded-2xl border border-border bg-card p-4">
        {categories.isPending ? (
          <TableSkeleton rows={3} cols={4} />
        ) : categories.isError ? (
          <ErrorState title="Couldn't load categories" error={categories.error} onRetry={() => categories.refetch()} />
        ) : categories.data.length === 0 ? (
          <TableEmpty
            title="No categories yet"
            description="Create a category before adding events."
            action={
              <Button variant="primary" onClick={() => openDialog(null)}>
                <Plus size={15} aria-hidden="true" /> New category
              </Button>
            }
          />
        ) : (
          <ul className="divide-y divide-border">
            {categories.data.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-4 py-3">
                <img src={getImage(c.image || undefined)} alt="" className="h-12 w-16 rounded-md object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-foreground">{c.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    /{c.slug}
                    {c.description && ` · ${c.description}`}
                  </p>
                </div>
                <p className="text-sm text-muted-foreground">
                  {c.publishedCount} published · {c.eventCount} total
                </p>
                <p className="w-20 text-sm text-muted-foreground">Order {c.sortOrder}</p>
                <div className="flex gap-1">
                  <IconButton label={`Edit ${c.name}`} onClick={() => openDialog(c)}>
                    <Pencil size={16} />
                  </IconButton>
                  {c.eventCount > 0 ? (
                    <IconButton label={`${c.name} is used by ${c.eventCount} events and can't be deleted`} disabled>
                      <Trash2 size={16} />
                    </IconButton>
                  ) : (
                    <ConfirmButton
                      trigger={
                        <IconButton label={`Delete ${c.name}`} className="hover:text-destructive">
                          <Trash2 size={16} />
                        </IconButton>
                      }
                      title={`Delete “${c.name}”?`}
                      description="No events use this category, so nothing else is affected."
                      confirmLabel="Delete category"
                      onConfirm={() => remove.mutateAsync(c.id)}
                    />
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <CategoryDialog open={open} onOpenChange={setOpen} category={editing} />
    </>
  );
}
