import { type APIRequestContext } from '@playwright/test';
import { expect } from './fixtures';

/**
 * Reads the mail a store sent, from the Mailhog that Warden runs beside it.
 *
 * Warden's PHP images point sendmail_path at mhsendmail, and Magento's default
 * transport (system/smtp/transport = sendmail) is Symfony's native://default,
 * which takes its command from sendmail_path. So a store under Warden delivers
 * every message to Mailhog with no configuration at all -- measured on 4.2.0
 * in CI. What stopped it before was this suite's own fixture profile, which
 * set system/smtp/disable on the assumption that a runner had nowhere to send.
 *
 * The URL is not defaulted. e2e.yaml sets it for the gate; a person running
 * the suite against their own store sets it in .env if that store has a mail
 * catcher, and the specs that read mail record that they did not when it is
 * missing, rather than failing on a store that was never meant to send.
 */
export const mailhogUrl = process.env.E2E_MAILHOG_URL?.replace(/\/+$/, '');

export type Mail = {
    to: string[];
    subject: string;
    /** Every text part, decoded and concatenated: HTML and plain alike. */
    body: string;
};

type MailhogPart = {
    Headers?: Record<string, string[]>;
    Body?: string;
    MIME?: { Parts?: MailhogPart[] } | null;
};

type MailhogMessage = {
    Content: { Headers: Record<string, string[]>; Body: string };
    MIME?: { Parts?: MailhogPart[] } | null;
};

/**
 * Waits for the mail addressed to one recipient, and returns all of it.
 *
 * Addressed by recipient because every spec gives its shopper an address no
 * other spec, run or retry has used. That is what makes "how many" a fair
 * question: an order that sent two confirmations is a bug, and a mailbox
 * shared between attempts could not tell that from a retry.
 */
export async function mailTo(
    request: APIRequestContext,
    recipient: string,
    { atLeast = 1, timeout = 30_000 } = {},
): Promise<Mail[]> {
    let messages: Mail[] = [];

    await expect
        .poll(
            async () => {
                const response = await request.get(`${mailhogUrl}/api/v2/search`, {
                    params: { kind: 'to', query: recipient },
                });
                expect(response.status(), `Mailhog should answer at ${mailhogUrl}`).toBe(200);
                const found = (await response.json()) as { items: MailhogMessage[] };
                messages = found.items.map(readMessage);
                return messages.length;
            },
            {
                message: `mail to ${recipient} should reach Mailhog`,
                timeout,
                intervals: [500, 1_000],
            },
        )
        .toBeGreaterThanOrEqual(atLeast);

    return messages;
}

function readMessage(message: MailhogMessage): Mail {
    const headers = message.Content.Headers;

    return {
        to: (headers.To ?? []).map(decodeHeader),
        subject: decodeHeader(headers.Subject?.[0] ?? ''),
        body: textParts({ Headers: headers, Body: message.Content.Body, MIME: message.MIME }).join('\n'),
    };
}

/** Walks a MIME tree and decodes every text part, nested multiparts included. */
function textParts(part: MailhogPart): string[] {
    const children = part.MIME?.Parts ?? [];
    if (children.length) {
        return children.flatMap(textParts);
    }

    const type = (part.Headers?.['Content-Type']?.[0] ?? 'text/plain').toLowerCase();
    if (!type.startsWith('text/')) {
        return [];
    }

    return [decodeBody(part.Body ?? '', part.Headers?.['Content-Transfer-Encoding']?.[0])];
}

function decodeBody(body: string, encoding = ''): string {
    switch (encoding.trim().toLowerCase()) {
        case 'quoted-printable':
            return decodeQuotedPrintable(body);
        case 'base64':
            return Buffer.from(body.replace(/\s+/g, ''), 'base64').toString('utf8');
        default:
            return body;
    }
}

function decodeQuotedPrintable(text: string): string {
    const joined = text.replace(/=\r?\n/g, '');
    const bytes: number[] = [];
    for (let i = 0; i < joined.length; i++) {
        const hex = joined.slice(i + 1, i + 3);
        if (joined[i] === '=' && /^[0-9A-Fa-f]{2}$/.test(hex)) {
            bytes.push(parseInt(hex, 16));
            i += 2;
        } else {
            bytes.push(...Buffer.from(joined[i], 'utf8'));
        }
    }
    return Buffer.from(bytes).toString('utf8');
}

/** RFC 2047 encoded words, which Symfony uses for any header it cannot send as ASCII. */
function decodeHeader(value: string): string {
    return value
        .replace(/\?=\s+=\?/g, '?==?')
        .replace(/=\?([^?]+)\?([BbQq])\?([^?]*)\?=/g, (_, _charset, kind: string, text: string) =>
            kind.toUpperCase() === 'B'
                ? Buffer.from(text, 'base64').toString('utf8')
                : decodeQuotedPrintable(text.replace(/_/g, ' ')),
        );
}
