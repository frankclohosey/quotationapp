import nodemailer from "nodemailer";
import path from "path";
import fs from "fs";

export function smtpReady() {
  return !!process.env.SMTP_HOST && !!process.env.SMTP_USER && !!process.env.SMTP_PASS && !!process.env.MAIL_FROM;
}

export function makeTransport() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: String(process.env.SMTP_SECURE ?? "false") === "true",
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });
}

export async function sendQuoteEmail({ to, fullName, quoteId, quoteTypeLabel, breakdown }) {
  const transport = makeTransport();
  const subject = `Your MyConveyance Quote (${quoteId})`;

  const lines = breakdown.items
    .map(i => `- ${i.label}: €${Number(i.amount).toFixed(2)}`)
    .join("\n");

  const bodyText =
`Dear ${fullName},

Please find your quote summary below.

Quote reference: ${quoteId}
Quote type: ${quoteTypeLabel}

Breakdown:
${lines}

Total: €${Number(breakdown.total).toFixed(2)}

We have attached an official quotation PDF for your records.

Kind regards,
MyConveyance
`;

  const pdfPath = path.join(process.cwd(), "public", "assets", "Letter of Quotation - Purchase New Build.pdf");

  if (!fs.existsSync(pdfPath)) throw new Error(`PDF not found at ${pdfPath}`);

  await transport.sendMail({
    from: process.env.MAIL_FROM,
    to,
    subject,
    text: bodyText,
    attachments: [
      {
        filename: "Letter of Quotation - Purchase New Build.pdf",
        path: pdfPath,
        contentType: "application/pdf"
      }
    ]
  });
}
