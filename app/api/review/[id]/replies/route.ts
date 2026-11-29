import { addReply } from "@/lib/review/handlers";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return addReply(req, (await params).id);
}
