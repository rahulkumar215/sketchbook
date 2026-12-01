import { notFound } from "next/navigation";
import { JournalPage } from "@/components/journal/journal-page";
import { isAlias, parsePeriod } from "@/lib/journal/period";

export const metadata = { title: "Journal · Sketchbook" };

export default async function Page({ params }: PageProps<"/journal/[period]">) {
  const { period } = await params;
  if (!isAlias(period) && !parsePeriod(period)) notFound();
  return <JournalPage periodKey={period} />;
}
