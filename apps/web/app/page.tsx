"use client";

import dynamic from "next/dynamic";

const ClientHome = dynamic(() => import("./client-home"), { ssr: false });

export default function Page() {
  return <ClientHome />;
}
