// A real PDF receipt for a confirmed payment.
//
// Ownership is enforced by reading through the CALLER's client: the payments
// RLS policy already limits a guardian to their own children's invoices, so a
// copied link to another family's receipt returns nothing to render.
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const INK = rgb(0.055, 0.075, 0.188);
const MUTED = rgb(0.353, 0.384, 0.522);
const BRAND = rgb(0.31, 0.275, 0.898);
const LINE = rgb(0.89, 0.906, 0.941);

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ paymentId: string }> },
) {
  const { paymentId } = await params;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response('Not signed in.', { status: 401 });

  const { data: payment } = await supabase
    .from('payments')
    .select(`
      id, amount, currency, method, status, paid_at, confirmed_at,
      receipt_number, reference, provider_reference,
      invoices (
        number, total, due_on, currency,
        profiles ( schoolid_number, people ( full_name ) )
      ),
      schools ( name, address, city, country, email, phone )
    `)
    .eq('id', paymentId)
    .maybeSingle();

  if (!payment) return new Response('Receipt not found.', { status: 404 });
  if (payment.status !== 'confirmed') {
    return new Response(
      'A receipt is only issued once the payment has been confirmed.',
      { status: 409 },
    );
  }

  const invoice = payment.invoices as unknown as {
    number?: string; total?: number; due_on?: string; currency?: string;
    profiles?: { schoolid_number?: string; people?: { full_name?: string } };
  } | null;
  const school = payment.schools as unknown as {
    name?: string; address?: string; city?: string; country?: string;
    email?: string; phone?: string;
  } | null;

  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595.28, 841.89]); // A4
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const body = await pdf.embedFont(StandardFonts.Helvetica);

  const M = 56;
  const right = 595.28 - M;
  let y = 841.89 - M;

  const text = (
    s: string, x: number, yy: number,
    opts: { size?: number; font?: typeof body; color?: typeof INK } = {},
  ) => page.drawText(s, {
    x, y: yy, size: opts.size ?? 10.5, font: opts.font ?? body, color: opts.color ?? INK,
  });

  const textRight = (
    s: string, yy: number,
    opts: { size?: number; font?: typeof body; color?: typeof INK } = {},
  ) => {
    const f = opts.font ?? body; const size = opts.size ?? 10.5;
    page.drawText(s, {
      x: right - f.widthOfTextAtSize(s, size), y: yy, size, font: f,
      color: opts.color ?? INK,
    });
  };

  // Header
  page.drawRectangle({ x: 0, y: 841.89 - 6, width: 595.28, height: 6, color: BRAND });
  text(school?.name ?? 'School', M, y, { size: 19, font: bold });
  textRight('RECEIPT', y, { size: 19, font: bold, color: BRAND });
  y -= 17;

  const addr = [school?.address, school?.city, school?.country].filter(Boolean).join(', ');
  if (addr) { text(addr, M, y, { size: 9.5, color: MUTED }); y -= 12; }
  const contact = [school?.email, school?.phone].filter(Boolean).join('  ·  ');
  if (contact) { text(contact, M, y, { size: 9.5, color: MUTED }); y -= 12; }

  y -= 14;
  page.drawLine({ start: { x: M, y }, end: { x: right, y }, thickness: 1, color: LINE });
  y -= 26;

  // Who and what
  const rows: [string, string][] = [
    ['Receipt number', payment.receipt_number ?? '—'],
    ['Date', (payment.confirmed_at ?? payment.paid_at ?? '').slice(0, 10)],
    ['Student', invoice?.profiles?.people?.full_name ?? '—'],
    ['SchoolID', invoice?.profiles?.schoolid_number ?? '—'],
    ['Invoice', invoice?.number ?? '—'],
    ['Payment method', String(payment.method).replace('_', ' ')],
    ['Payment reference', payment.provider_reference ?? payment.reference ?? '—'],
  ];

  for (const [label, value] of rows) {
    text(label, M, y, { size: 10, color: MUTED });
    text(value, M + 150, y, { size: 10.5, font: bold });
    y -= 19;
  }

  y -= 10;
  page.drawLine({ start: { x: M, y }, end: { x: right, y }, thickness: 1, color: LINE });
  y -= 30;

  // Amount
  const currency = payment.currency ?? invoice?.currency ?? '';
  const amount = Number(payment.amount).toLocaleString(undefined, {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  });

  text('Amount received', M, y, { size: 11.5, font: bold });
  textRight(`${currency} ${amount}`, y - 4, { size: 20, font: bold, color: BRAND });
  y -= 30;

  text(`Allocated to invoice ${invoice?.number ?? ''}`, M, y, { size: 10, color: MUTED });
  y -= 16;
  if (invoice?.total !== undefined) {
    text(
      `Invoice total ${currency} ${Number(invoice.total).toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
      M, y, { size: 10, color: MUTED },
    );
    y -= 16;
  }

  // Footer
  const footY = M + 24;
  page.drawLine({
    start: { x: M, y: footY + 26 }, end: { x: right, y: footY + 26 },
    thickness: 1, color: LINE,
  });
  text(
    'This receipt was issued electronically by SchoolID and is valid without a signature.',
    M, footY + 12, { size: 8.5, color: MUTED },
  );
  text('SchoolID — an Agodi Technologies product · schools-id.com', M, footY, {
    size: 8.5, color: MUTED,
  });

  const bytes = await pdf.save();
  const filename = `receipt-${payment.receipt_number ?? payment.id}.pdf`;

  return new Response(bytes as unknown as BodyInit, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
