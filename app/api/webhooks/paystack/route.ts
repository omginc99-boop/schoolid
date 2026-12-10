// Paystack webhook.
//
// This is the authoritative path: it arrives even when the parent closes the
// tab the moment they have paid. The browser return URL is only a nicety.
//
// Two rules:
//   - the signature is checked against the raw body before anything is
//     parsed as meaningful, so an unsigned POST can never move money;
//   - confirmPayment() is idempotent, so Paystack's retries are harmless.
//
// Always answers 200 once the signature is good. A non-200 makes Paystack
// retry, and retrying will not fix a payment that is genuinely mismatched —
// it would just hammer us. Real problems are recorded on the payment row for
// finance to see.
import { NextResponse } from 'next/server';
import { verifyWebhookSignature } from '@/lib/paystack';
import { confirmPayment } from '@/lib/fees';
import { createAdminClient, isAdminConfigured } from '@/lib/supabase/admin';

export async function POST(req: Request) {
  const raw = await req.text();
  const signature = req.headers.get('x-paystack-signature');

  if (!(await verifyWebhookSignature(raw, signature))) {
    return NextResponse.json({ ok: false, error: 'Bad signature.' }, { status: 401 });
  }
  if (!isAdminConfigured()) {
    // 503 so Paystack retries — this one IS worth retrying, since the key
    // may simply not have been deployed yet.
    return NextResponse.json({ ok: false, error: 'Service key missing.' }, { status: 503 });
  }

  let event: { event?: string; data?: { reference?: string; status?: string } };
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: true, ignored: 'unparseable' });
  }

  const reference = event.data?.reference;
  if (!reference) return NextResponse.json({ ok: true, ignored: 'no reference' });

  switch (event.event) {
    case 'charge.success': {
      const result = await confirmPayment(reference);
      if (!result.ok) {
        // Verified with Paystack and still wrong — a mismatch, not a glitch.
        // Already recorded against the payment row by confirmPayment().
        return NextResponse.json({ ok: true, handled: 'rejected', detail: result.error });
      }
      return NextResponse.json({ ok: true, handled: result.state });
    }

    case 'charge.failed': {
      const admin = createAdminClient();
      await admin.from('payments')
        .update({ status: 'failed', failure_reason: 'Paystack reported charge.failed' })
        .eq('provider', 'paystack')
        .eq('provider_reference', reference)
        .eq('status', 'pending');
      return NextResponse.json({ ok: true, handled: 'failed' });
    }

    case 'refund.processed':
    case 'refund.failed': {
      const admin = createAdminClient();
      // Recorded against the original transaction. The apply_payment trigger
      // recomputes the invoice, so a refund reopens the balance by itself.
      if (event.event === 'refund.processed') {
        await admin.from('payments')
          .update({ status: 'refunded' })
          .eq('provider', 'paystack')
          .eq('provider_reference', reference)
          .eq('status', 'confirmed');
      }
      return NextResponse.json({ ok: true, handled: event.event });
    }

    default:
      return NextResponse.json({ ok: true, ignored: event.event ?? 'unknown' });
  }
}
