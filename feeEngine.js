function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export const DEFAULT_CONFIG = {
  vatRate: 0.23,
  professionalFee: 1750,
  titleSearches: 100,
  miscMatters: 125,
  mortgageRegistration: 175,
  newBuildVatRateForStampExclusive: 0.135,
  landRegistryBands: [
    { upTo: 50_000, fee: 400 },
    { upTo: 200_000, fee: 600 },
    { upTo: 400_000, fee: 700 },
    { upTo: Infinity, fee: 800 }
  ],
  stampDutyTiers: [
    { upTo: 1_000_000, rate: 0.01 },
    { upTo: 1_500_000, rate: 0.02 },
    { upTo: Infinity, rate: 0.06 }
  ]
};

export function calcLandRegistryFee(propertyValue) {
  for (const b of DEFAULT_CONFIG.landRegistryBands) {
    if (propertyValue <= b.upTo) return b.fee;
  }
  return 0;
}

export function calcStampDutyTiered(taxableValue) {
  const tiers = DEFAULT_CONFIG.stampDutyTiers;
  let remaining = Math.max(0, taxableValue);
  let lastCap = 0;
  let duty = 0;

  for (const t of tiers) {
    const cap = t.upTo;
    const slice = Math.max(0, Math.min(remaining, cap - lastCap));
    duty += slice * t.rate;
    remaining -= slice;
    lastCap = cap;
    if (remaining <= 0) break;
  }
  return round2(duty);
}

export function calcQuote({ quoteType, propertyValue, mortgageInvolved }) {
  const cfg = DEFAULT_CONFIG;

  const profFee = cfg.professionalFee;
  const vatOnProf = round2(profFee * cfg.vatRate);

  const lrFee = calcLandRegistryFee(propertyValue);
  const titleSearches = cfg.titleSearches;
  const misc = cfg.miscMatters;

  const stampDutySecondhand = () => calcStampDutyTiered(propertyValue);
  const stampDutyNewBuild = () => {
    const taxable = propertyValue / (1 + cfg.newBuildVatRateForStampExclusive);
    return calcStampDutyTiered(taxable);
  };

  const commonPurchase = (stampDutyValue) => {
    const items = [];
    items.push({ key: "professional_fees", label: "Professional Fees", amount: profFee });
    items.push({ key: "vat", label: `VAT (${Math.round(cfg.vatRate * 100)}%)`, amount: vatOnProf });
    items.push({ key: "title_searches", label: "Title Searches", amount: titleSearches });
    items.push({ key: "misc", label: "Miscellaneous Matters", amount: misc });
    items.push({ key: "land_registry", label: "Property Registration Fees", amount: lrFee });
    if (mortgageInvolved) {
      items.push({ key: "mortgage_reg", label: "Mortgage Registration", amount: cfg.mortgageRegistration });
    }
    items.push({ key: "stamp_duty", label: "Stamp Duty", amount: stampDutyValue });

    const total = round2(items.reduce((sum, i) => sum + i.amount, 0));
    return { items, total };
  };

  if (quoteType === "BUY_NEW") return commonPurchase(stampDutyNewBuild());
  if (quoteType === "BUY_SECONDHAND") return commonPurchase(stampDutySecondhand());

  if (quoteType === "SELL") {
    const items = [
      { key: "professional_fees", label: "Professional Fees", amount: profFee },
      { key: "vat", label: `VAT (${Math.round(cfg.vatRate * 100)}%)`, amount: vatOnProf },
      { key: "commissioner_outlays", label: "Commissioner Fees and Outlays", amount: misc }
    ];
    const total = round2(items.reduce((sum, i) => sum + i.amount, 0));
    return { items, total };
  }

  if (quoteType === "REMORTGAGE") {
  const items = [
    { key: "professional_fees", label: "Professional fee", amount: 950 },
    { key: "vat", label: `Vat on professional fee`, amount: 218.5 },
    { key: "land_registry", label: "Land Registry fees", amount: 175 },
    { key: "commissioners", label: "Commissioners' fees and outlays", amount: 20 },
    { key: "bank_fees", label: "Bank fees to take up title deeds", amount: 68 },
    { key: "searches", label: "Property and Judgment searches", amount: 80 },
    { key: "copy_folio", label: "Copy folio", amount: 10 }
  ];

  const total = round2(items.reduce((sum, i) => sum + i.amount, 0));
 // = 1521.5
  return { items, total };
}


  throw new Error(`Unknown quoteType: ${quoteType}`);
}
