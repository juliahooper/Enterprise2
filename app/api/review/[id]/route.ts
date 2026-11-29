import { deleteThread, patchThread } from "@/lib/review/handlers";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  return patchThread(req, (await params).id);
}

export async function DELETE(req: Request, { params }: Ctx) {
  return deleteThread(req, (await params).id);
}
