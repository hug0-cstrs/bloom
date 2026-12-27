"use client";

import { SearchIcon, XIcon } from "lucide-react";
import { useRef } from "react";
import { Input } from "@/components/ui/input";

/** Champ de recherche qui filtre pendant la frappe. */
export function SearchField({
  label,
  placeholder,
  maxLength,
  value,
  onChange,
  className = "mt-4",
}: {
  label: string;
  placeholder: string;
  maxLength: number;
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  const field = useRef<HTMLInputElement>(null);
  return (
    <search>
      <form
        className={`relative ${className}`}
        onSubmit={(event) => {
          event.preventDefault();
          // Range le clavier : les résultats sont déjà là.
          field.current?.blur();
        }}
      >
        <SearchIcon
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          ref={field}
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          aria-label={label}
          placeholder={placeholder}
          maxLength={maxLength}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="px-12 [&::-webkit-search-cancel-button]:hidden"
        />
        {value && (
          <button
            type="button"
            aria-label="Effacer la recherche"
            onClick={() => {
              onChange("");
              field.current?.focus();
            }}
            className="absolute top-0.5 right-0.5 grid size-11 place-items-center rounded-full text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <XIcon aria-hidden="true" className="size-5" />
          </button>
        )}
      </form>
    </search>
  );
}
