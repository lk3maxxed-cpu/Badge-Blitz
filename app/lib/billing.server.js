import { BillingInterval } from "@shopify/shopify-app-react-router/server";

export const PLAN_PRO = "Badge Blitz PRO";
export const billing = {
  [PLAN_PRO]: {
    trialDays: 3,
    lineItems: [
      {
        amount: 4.99,
        currencyCode: "USD",
        interval: BillingInterval.Every30Days,
      },
    ],
  },
};
