import { clientIndex } from '../tools/registry';

export const GET = () => new Response(JSON.stringify(clientIndex()), { headers: { 'Content-Type': 'application/json' } });
