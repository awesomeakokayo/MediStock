import { notFound } from "next/navigation";

/** Any unknown path inside a theme renders that theme's not-found state. */
export default function Page() {
  notFound();
}
