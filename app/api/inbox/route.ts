import { getInbox } from "@/lib/review/handlers";

export const dynamic = "force-dynamic";

export const GET = (req: Request) => getInbox(req);
