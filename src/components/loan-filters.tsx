"use client";

import Form from "next/form";
import { useRef } from "react";
import { SearchIcon } from "./icons";
import { inputClass } from "./form";

export const SORTS = {
  due_asc: "Due date: soonest first",
  due_desc: "Due date: latest first",
  amount_desc: "Amount lent: highest first",
  amount_asc: "Amount lent: lowest first",
  balance_desc: "Balance: highest first",
} as const;
export type SortKey = keyof typeof SORTS;

/** Search and sort. Submits as a GET form so the URL holds the filters. */
export function LoanFilters({ status, q, sort }: { status: string; q: string; sort: SortKey }) {
  const formRef = useRef<HTMLFormElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  return (
    <Form ref={formRef} action="/loans" replace className="flex flex-col gap-2 sm:flex-row" role="search">
      {status !== "all" && <input type="hidden" name="status" value={status} />}
      <div className="relative min-w-0 flex-1">
        <label htmlFor="q" className="sr-only">Search by borrower name</label>
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={q}
          placeholder="Search borrower name"
          className={`${inputClass} pl-10`}
          onChange={() => {
            clearTimeout(timer.current);
            timer.current = setTimeout(() => formRef.current?.requestSubmit(), 350);
          }}
        />
      </div>
      <div className="sm:w-64">
        <label htmlFor="sort" className="sr-only">Sort</label>
        <select
          id="sort"
          name="sort"
          defaultValue={sort}
          className={inputClass}
          onChange={() => formRef.current?.requestSubmit()}
        >
          {Object.entries(SORTS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </div>
      <noscript>
        <button type="submit" className="min-h-11 rounded-lg border border-line bg-white px-4">Apply</button>
      </noscript>
    </Form>
  );
}
