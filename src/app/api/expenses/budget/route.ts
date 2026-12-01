import { parseBody, withAuth } from "@/lib/api";
import { getBudget, setBudget } from "@/lib/trackers/server";
import { budgetSchema } from "@/lib/validators";

/** The monthly budget in paise, or null. */
export const GET = withAuth(async () =>
  Response.json({ monthly: await getBudget() }),
);

export const PUT = withAuth(async (req) => {
  const parsed = await parseBody(req, budgetSchema);
  if (!parsed.ok) return parsed.response;
  await setBudget(parsed.data.monthly);
  return Response.json({ monthly: parsed.data.monthly });
});
