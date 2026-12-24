import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Rich } from "@/components/rich";
import { Empty } from "@/components/ui";
import { getSettings, requireStudent } from "@/lib/session";
import { db } from "@/lib/supabase";
import type { Guide } from "@/lib/types";

export const metadata: Metadata = { title: "Guides" };
export default async function Page() {
  const [, s] = await Promise.all([requireStudent(), getSettings()]);
  if (!s.show_guides) notFound();
  const { data, error } = await (await db()).from("guides").select("*").eq("published", true).order("position").order("title");
  if (error) throw new Error(error.message);
  const list = data as Guide[];
  return (
    <>
      <h1>Guides</h1>
      {!list.length && <Empty>Les conseils de ton coach apparaîtront ici.</Empty>}
      {[...new Set(list.map((g) => g.category))].map((c) => (
        <section key={c} className="space-y-3">{c && <h2>{c}</h2>}
          {list.filter((g) => g.category === c).map((g) => <details key={g.id} className="card"><summary className="font-semibold">{g.title}</summary><div className="mt-4"><Rich text={g.body} /></div></details>)}
        </section>
      ))}
    </>
  );
}
