import { getSource } from "@/lib/review/handlers";

export const dynamic = "force-dynamic";

export const GET = (req: Request) => getSource(req);
