import { analysisRequest } from '../../../../../lib/room-server';

export const dynamic = 'force-dynamic';

export async function POST(req:Request, context:{params:Promise<{code:string}>}) {
  return analysisRequest(req,(await context.params).code);
}
