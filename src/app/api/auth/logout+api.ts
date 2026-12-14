import { jsonResponse, optionsResponse } from '../../../lib/http';

export function OPTIONS() {
  return optionsResponse();
}

export async function POST() {
  return jsonResponse({ ok: true });
}
