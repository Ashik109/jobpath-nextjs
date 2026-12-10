"use client";

import { Suspense, useLayoutEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { mountNiceSelects } from "@/lib/nice-select";

function NiceSelectLifecycle() {
  const pathname = usePathname();
  const params = useSearchParams();
  useLayoutEffect(mountNiceSelects, [pathname, params]);
  return null;
}

export default function NiceSelectController() {
  return <Suspense fallback={null}><NiceSelectLifecycle /></Suspense>;
}
