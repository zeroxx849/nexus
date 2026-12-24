import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ValidationError } from "@/data/repository";

export interface Option {
  value: string;
  label: string;
}
export type FormValues = Record<string, string | string[]>;

interface FieldBase {
  name: string;
  label: string;
  required?: boolean;
  help?: string;
  placeholder?: string;
}
export type Field =
  | (FieldBase & { type: "text" | "textarea" | "date" | "time" | "number" })
  | (FieldBase & {
      type: "select";
      options: Option[] | ((values: FormValues) => Option[]);
      /** Label for the "no selection" choice. Omit to force a choice. */
      noneLabel?: string;
    })
  | (FieldBase & { type: "checks"; options: Option[]; emptyText?: string });

const NONE = "__none__";

/** Converted values: text → string, date/time/select → string | null, number → number | null. */
export type SubmittedValues = Record<string, string | number | null | string[]>;

export interface FormDialogProps {
  title: string;
  description?: string;
  fields: Field[];
  initial: FormValues;
  submitLabel: string;
  onSubmit: (values: SubmittedValues) => Promise<unknown>;
  onClose: () => void;
}

/** Mount to open; unmount (via onClose) to close. */
export function FormDialog({
  title,
  description,
  fields,
  initial,
  submitLabel,
  onSubmit,
  onClose,
}: FormDialogProps) {
  const formId = useId();
  const [values, setValues] = useState<FormValues>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (name: string, value: string | string[]) =>
    setValues((prev) => ({ ...prev, [name]: value }));
  const str = (name: string) => {
    const v = values[name];
    return typeof v === "string" ? v : "";
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const out: SubmittedValues = {};
    const found: Record<string, string> = {};
    for (const field of fields) {
      if (field.type === "checks") {
        const v = values[field.name];
        out[field.name] = Array.isArray(v) ? v : [];
        continue;
      }
      const raw = str(field.name);
      const trimmed = raw.trim();
      if (field.required && trimmed === "") {
        found[field.name] = `${field.label} is required`;
        continue;
      }
      if (field.type === "number") {
        if (trimmed === "") out[field.name] = null;
        else if (Number.isFinite(Number(trimmed))) out[field.name] = Number(trimmed);
        else found[field.name] = "Enter a number";
      } else if (field.type === "text" || field.type === "textarea") {
        out[field.name] = field.type === "text" ? trimmed : raw;
      } else {
        out[field.name] = trimmed === "" ? null : trimmed;
      }
    }
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) return;

    setBusy(true);
    try {
      await onSubmit(out);
      onClose();
    } catch (err) {
      if (err instanceof ValidationError) {
        setErrors(err.fieldErrors);
        const known = new Set(fields.map((f) => f.name));
        const hasFieldError = Object.keys(err.fieldErrors).some((k) => known.has(k));
        setFormError(hasFieldError ? null : err.message);
      } else {
        setFormError(
          err instanceof Error
            ? `Could not save: ${err.message}`
            : "Could not save. Please try again.",
        );
      }
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className={description ? undefined : "sr-only"}>
            {description ?? title}
          </DialogDescription>
        </DialogHeader>
        <form id={formId} onSubmit={(e) => void submit(e)} noValidate className="space-y-4">
          {fields.map((field, index) => {
            const id = `${formId}-${field.name}`;
            const error = errors[field.name];
            const describedBy = error ? `${id}-error` : field.help ? `${id}-help` : undefined;
            const aria = {
              "aria-invalid": error ? true : undefined,
              ...(describedBy ? { "aria-describedby": describedBy } : {}),
            };
            const placeholder = field.placeholder ? { placeholder: field.placeholder } : {};
            return (
              <div key={field.name} className="space-y-1.5">
                {field.type === "checks" ? (
                  <p id={`${id}-label`} className="text-sm font-medium leading-none">
                    {field.label}
                  </p>
                ) : (
                  <Label htmlFor={id}>
                    {field.label}
                    {field.required && (
                      <span className="text-muted-foreground" aria-hidden>
                        {" "}
                        *
                      </span>
                    )}
                  </Label>
                )}

                {field.type === "textarea" && (
                  <Textarea
                    id={id}
                    lang="mul"
                    rows={4}
                    value={str(field.name)}
                    onChange={(e) => set(field.name, e.target.value)}
                    {...placeholder}
                    {...aria}
                  />
                )}
                {(field.type === "text" ||
                  field.type === "date" ||
                  field.type === "time" ||
                  field.type === "number") && (
                  <Input
                    id={id}
                    type={field.type === "number" ? "text" : field.type}
                    inputMode={field.type === "number" ? "decimal" : undefined}
                    autoFocus={index === 0}
                    value={str(field.name)}
                    onChange={(e) => set(field.name, e.target.value)}
                    {...placeholder}
                    {...aria}
                  />
                )}
                {field.type === "select" &&
                  (() => {
                    const options =
                      typeof field.options === "function" ? field.options(values) : field.options;
                    const current = str(field.name);
                    const valid = options.some((o) => o.value === current);
                    return (
                      <Select
                        value={valid ? current : field.noneLabel !== undefined ? NONE : ""}
                        onValueChange={(v) => set(field.name, v === NONE ? "" : v)}
                      >
                        <SelectTrigger id={id} className="w-full" {...aria}>
                          <SelectValue placeholder="Select…" />
                        </SelectTrigger>
                        <SelectContent>
                          {field.noneLabel !== undefined && (
                            <SelectItem value={NONE}>{field.noneLabel}</SelectItem>
                          )}
                          {options.map((o) => (
                            <SelectItem key={o.value} value={o.value}>
                              {o.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    );
                  })()}
                {field.type === "checks" &&
                  (() => {
                    const v = values[field.name];
                    const selected = Array.isArray(v) ? v : [];
                    if (field.options.length === 0) {
                      return (
                        <p className="text-sm text-muted-foreground">
                          {field.emptyText ?? "Nothing to choose from yet."}
                        </p>
                      );
                    }
                    return (
                      <div
                        role="group"
                        aria-labelledby={`${id}-label`}
                        className="max-h-44 space-y-2 overflow-y-auto rounded-md border border-input p-3"
                      >
                        {field.options.map((o) => (
                          <label key={o.value} className="flex items-center gap-2 text-sm">
                            <Checkbox
                              checked={selected.includes(o.value)}
                              onCheckedChange={(checked) =>
                                set(
                                  field.name,
                                  checked === true
                                    ? [...selected, o.value]
                                    : selected.filter((s) => s !== o.value),
                                )
                              }
                            />
                            <span className="min-w-0 [overflow-wrap:anywhere]">{o.label}</span>
                          </label>
                        ))}
                      </div>
                    );
                  })()}

                {error ? (
                  <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
                    {error}
                  </p>
                ) : (
                  field.help && (
                    <p id={`${id}-help`} className="text-xs text-muted-foreground">
                      {field.help}
                    </p>
                  )
                )}
              </div>
            );
          })}
          {formError && (
            <p role="alert" className="text-sm text-destructive">
              {formError}
            </p>
          )}
        </form>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" form={formId} disabled={busy}>
            {busy ? "Saving…" : submitLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}