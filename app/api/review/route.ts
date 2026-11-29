import { createThread, listThreads } from "@/lib/review/handlers";

export const dynamic = "force-dynamic";

export const GET = (req: Request) => listThreads(req);
export const POST = (req: Request) => createThread(req);
