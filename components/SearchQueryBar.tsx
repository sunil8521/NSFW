"use client";

import { useSearchParams } from "next/navigation";
import SearchBar from "./SearchBar";

export default function SearchQueryBar() {
  const searchParams = useSearchParams();
  const q = searchParams.get("q") ?? "";

  return <SearchBar key={q} defaultValue={q} size="lg" />;
}
