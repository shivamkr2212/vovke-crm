import { adminGet, ApiError } from '@/src/lib/api';
import type { WaitlistList } from '@/src/sections/website/types';

/**
 * The waitlist as a spreadsheet — what launch day needs: every address, the
 * phone they named, and when they joined, to send the "we're live" email
 * from. The same filter as the page, so the file is what the screen showed.
 */

/** A CSV field: quoted always, because a name may hold a comma. A leading =, +, - or @ is defused for Excel. */
function field(value: string | null | undefined): string {
  if (value === null || value === undefined) return '""';
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

const PAGE = 5000;

export async function GET(request: Request) {
  const asked = new URL(request.url);
  const platform = asked.searchParams.get('platform') ?? 'any';
  const q = asked.searchParams.get('q') ?? '';

  const rows: WaitlistList['data'] = [];
  try {
    for (let offset = 0; ; offset += PAGE) {
      const page = await adminGet<WaitlistList>('/admin/site/waitlist', { platform, q, limit: PAGE, offset });
      rows.push(...page.data);
      if (rows.length >= page.total || page.data.length === 0) break;
    }
  } catch (cause) {
    const error = cause instanceof ApiError ? cause : null;
    return new Response(error ? `${error.code}: ${error.message}` : 'The waitlist could not be read.', { status: error?.status ?? 500 });
  }

  const lines = [
    ['email', 'name', 'phone', 'joined_from', 'joined_at', 'member_id'].join(','),
    ...rows.map(row => [field(row.email), field(row.name), field(row.platform), field(row.page), field(row.createdAt), field(row.userId)].join(',')),
  ];
  const day = new Date().toISOString().slice(0, 10);
  // A byte-order mark, so Excel reads the names as UTF-8.
  return new Response(`﻿${lines.join('\r\n')}\r\n`, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="vokve-waitlist-${day}.csv"`,
      'cache-control': 'no-store',
    },
  });
}
