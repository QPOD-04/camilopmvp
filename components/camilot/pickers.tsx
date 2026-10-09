"use client"

import { useEffect, useId, useMemo, useRef, useState } from "react"
import { CheckIcon, ChevronDownIcon, SearchIcon, XIcon } from "lucide-react"
import { COUNTRIES, PINNED_COUNTRIES } from "@/lib/onboarding/options"
import { cn } from "@/lib/utils"

/**
 * Native country dropdown with every country. Pinned countries come first, and a saved
 * value that is no longer in the list (for example the old "Other") is kept as an
 * option so editing a profile never silently clears it.
 */
export function CountrySelect({
  value,
  onChange,
  id,
}: {
  value: string
  onChange: (value: string) => void
  id?: string
}) {
  const known = (COUNTRIES as readonly string[]).includes(value)
  return (
    <select id={id} className="field" value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">Select</option>
      {value && !known ? <option value={value}>{value}</option> : null}
      {PINNED_COUNTRIES.map((item) => (
        <option key={`pinned-${item}`} value={item}>
          {item}
        </option>
      ))}
      <option disabled>──────────</option>
      {COUNTRIES.filter((item) => !(PINNED_COUNTRIES as readonly string[]).includes(item)).map((item) => (
        <option key={item} value={item}>
          {item}
        </option>
      ))}
    </select>
  )
}

/**
 * Searchable multi-select dropdown. Selected items show as removable tags on the
 * trigger; the panel lists every option with a search box at the top.
 */
export function MultiSelect({
  label,
  options,
  value,
  onChange,
  placeholder = "Select",
  searchPlaceholder = "Search",
}: {
  label: string
  options: readonly string[]
  value: string[]
  onChange: (value: string[]) => void
  placeholder?: string
  searchPlaceholder?: string
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const root = useRef<HTMLDivElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const listId = useId()

  useEffect(() => {
    if (!open) return
    // On a phone the list would open behind the sticky step buttons at the bottom of
    // the screen, so bring the picker near the top before focusing the search box.
    root.current?.scrollIntoView({ block: "start", behavior: "smooth" })
    search.current?.focus({ preventScroll: true })
    function onPointer(event: PointerEvent) {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false)
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false)
    }
    document.addEventListener("pointerdown", onPointer)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("pointerdown", onPointer)
      document.removeEventListener("keydown", onKey)
    }
  }, [open])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return needle ? options.filter((item) => item.toLowerCase().includes(needle)) : options
  }, [options, query])

  function toggle(item: string) {
    onChange(value.includes(item) ? value.filter((entry) => entry !== item) : [...value, item])
  }

  return (
    <div ref={root} className="relative grid scroll-mt-24 gap-2">
      <span className="text-[0.8125rem] leading-5 font-medium">{label}</span>
      <button
        type="button"
        className="field flex min-h-11 w-full items-center gap-2 text-left"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((current) => !current)}
      >
        <span className="flex min-w-0 flex-1 flex-wrap gap-1.5">
          {value.length === 0 ? <span className="text-muted-foreground">{placeholder}</span> : null}
          {value.map((item) => (
            <span
              key={item}
              className="inline-flex items-center gap-1 rounded-full bg-surface-sunken px-2.5 py-0.5 text-xs font-medium text-foreground"
            >
              {item}
              <span
                role="button"
                tabIndex={0}
                aria-label={`Remove ${item}`}
                className="-mr-1 rounded-full p-0.5 text-muted-foreground hover:text-foreground"
                onClick={(event) => {
                  event.stopPropagation()
                  toggle(item)
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault()
                    event.stopPropagation()
                    toggle(item)
                  }
                }}
              >
                <XIcon className="size-3" />
              </span>
            </span>
          ))}
        </span>
        <ChevronDownIcon className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>

      {open ? (
        <div className="absolute top-full right-0 left-0 z-50 mt-1 overflow-hidden rounded-xl border border-border bg-card shadow-lg">
          <div className="flex items-center gap-2 border-b border-border px-3">
            <SearchIcon className="size-4 shrink-0 text-muted-foreground" />
            <input
              ref={search}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={searchPlaceholder}
              className="h-11 w-full bg-transparent text-sm outline-none"
              aria-label={searchPlaceholder}
            />
          </div>
          <ul id={listId} role="listbox" aria-multiselectable="true" aria-label={label} className="max-h-72 overflow-y-auto py-1">
            {filtered.length === 0 ? <li className="px-3 py-2.5 text-sm text-muted-foreground">No matches</li> : null}
            {filtered.map((item) => {
              const selected = value.includes(item)
              return (
                <li key={item} role="option" aria-selected={selected}>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm hover:bg-surface-sunken"
                    onClick={() => toggle(item)}
                  >
                    <span className={cn(selected && "font-medium")}>{item}</span>
                    {selected ? <CheckIcon className="size-4 text-cobalt" /> : null}
                  </button>
                </li>
              )
            })}
          </ul>
          <div className="flex items-center justify-between border-t border-border px-3 py-2 text-xs text-muted-foreground">
            <span>{value.length} selected</span>
            <button type="button" className="font-medium text-foreground" onClick={() => setOpen(false)}>
              Done
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
