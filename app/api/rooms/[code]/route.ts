import { roomRequest } from '../../../../lib/room-server';
export const dynamic='force-dynamic';
export async function GET(req:Request, ctx:{params:Promise<{code:string}>}) { return roomRequest(req,(await ctx.params).code); }
export async function POST(req:Request, ctx:{params:Promise<{code:string}>}) { return roomRequest(req,(await ctx.params).code); }
