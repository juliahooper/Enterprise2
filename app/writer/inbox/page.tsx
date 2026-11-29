import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumb } from "@/components/PageParts";
import { InboxView } from "@/components/writer/WriterShell";
import { WRITER_MODE } from "@/lib/flags";

export const metadata: Metadata = { title: "Inbox · Enterprise2" };

export default function InboxPage() {
  if (!WRITER_MODE) notFound();
  return (
    <div className="page page-single">
      <article className="page-main">
        <Breadcrumb items={[{ href: "/", label: "Home" }, { label: "Inbox" }]} />
        <h1>Your inbox</h1>
        {InboxView && <InboxView />}
      </article>
    </div>
  );
}
