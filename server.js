import "dotenv/config";
import express from "express";
import helmet from "helmet";
import { z } from "zod";
import crypto from "crypto";

import { calcQuote } from "./feeEngine.js";
import { sendQuoteEmail, smtpReady } from "./emailer.js";

const app = express();
app.use(helmet());
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static("public"));

app.set("view engine", "ejs");
app.set("views", "./views");

const QUOTES = new Map();

function labelForType(t) {
  return ({
    BUY_NEW: "Purchase – New Property",
    BUY_SECONDHAND: "Purchase – Secondhand Property",
    SELL: "Sale – Residential Property",
    REMORTGAGE: "Remortgage"
  })[t] ?? t;
}

app.get("/", (req, res) => res.redirect("/quick-property-quote/start"));

app.get("/quick-property-quote/start", (req, res) => {
  res.render("start", { error: null, values: {} });
});

app.get("/quick-property-quote/result/:id", (req, res) => {
  const q = QUOTES.get(req.params.id);
  if (!q) return res.status(404).send("Quote not found (demo memory store resets when server restarts).");
  res.render("result", q);
});

app.get("/quick-property-quote/thanks/:id", (req, res) => {
  const q = QUOTES.get(req.params.id);
  if (!q) return res.status(404).send("Quote not found.");
  res.render("thanks", { quoteId: q.quoteId, email: q.email, emailSent: q.emailSent });
});

const QuoteSchema = z.object({
  quoteType: z.enum(["BUY_NEW", "BUY_SECONDHAND", "SELL", "REMORTGAGE"]),
  propertyValue: z.coerce.number().positive().max(100_000_000),
  mortgageInvolved: z.coerce.boolean().default(false),
  fullName: z.string().min(2).max(120),
  email: z.string().email()
});

app.post("/quick-property-quote/submit", async (req, res) => {
  const parsed = QuoteSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).render("start", { error: "Please check the form fields.", values: req.body });
  }

  const { quoteType, propertyValue, mortgageInvolved, fullName, email } = parsed.data;
  const quoteId = crypto.randomUUID().slice(0, 8).toUpperCase();
  const breakdown = calcQuote({ quoteType, propertyValue, mortgageInvolved });

  let emailSent = false;
  if (smtpReady()) {
    try {
      await sendQuoteEmail({ to: email, fullName, quoteId, quoteTypeLabel: labelForType(quoteType), breakdown });
      emailSent = true;
    } catch (e) {
      console.error("Email send failed:", e);
    }
  } else {
    console.log("SMTP not configured; skipping email send (demo mode).");
  }

  const viewModel = {
    quoteId,
    quoteTypeLabel: labelForType(quoteType),
    fullName,
    email,
    propertyValue: Number(propertyValue).toFixed(2),
    mortgageInvolved: !!mortgageInvolved,
    breakdown,
    emailSent
  };

  QUOTES.set(quoteId, viewModel);
  return res.redirect(`/quick-property-quote/thanks/${quoteId}`);
});

const port = Number(process.env.PORT ?? 3000);
app.listen(port, () => console.log(`Quote app running on http://localhost:${port}`));
