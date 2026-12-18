// app/routes/app.upgrade.jsx
// PRO upgrade page — initiates Shopify billing subscription
import { Form, useNavigate, useLoaderData } from "react-router";
import { Page, Layout, Card, BlockStack, Text, List, Button, Badge, InlineStack, Box, Divider } from "@shopify/polaris";
import { authenticate, PLAN_PRO } from "../shopify.server";
import db from "../db.server";

export async function loader({ request }) {
  const { session, billing, redirect } = await authenticate.admin(request);

  const { hasActivePayment } = await billing.check({
    plans: [PLAN_PRO],
    isTest: process.env.NODE_ENV !== "production",
  });

  if (hasActivePayment) {
    // Already PRO — sync DB and send back to dashboard
    await db.shop.upsert({
      where: { shopDomain: session.shop },
      update: { plan: "PRO" },
      create: { shopDomain: session.shop, plan: "PRO" },
    });
    throw redirect("/app");
  }

  return { shop: session.shop };
}

export async function action({ request }) {
  const { billing, redirect } = await authenticate.admin(request);
  const { hasActivePayment } = await billing.check({
    plans: [PLAN_PRO], isTest: process.env.NODE_ENV !== "production",
  });
  if (hasActivePayment) throw redirect("/app");

  await billing.request({
    plan: PLAN_PRO,
    isTest: process.env.NODE_ENV !== "production",
  });

  // billing.request() throws a redirect to Shopify's billing confirmation page
  // so nothing below this line runs
  return null;
}

export default function UpgradePage() {
  const { shop } = useLoaderData();
  const navigate = useNavigate();

  return (
    <Page
      title="Upgrade to PRO"
      backAction={{ content: "Back", onAction: () => navigate("/app") }}
    >
      <Layout>
        <Layout.Section>
          <Card>
            <BlockStack gap="500">
              <InlineStack align="space-between" blockAlign="center">
                <BlockStack gap="100">
                  <Text variant="headingXl">Badge Blitz PRO</Text>
                  <Text variant="bodyMd" tone="subdued">{shop}</Text>
                </BlockStack>
                <BlockStack gap="100" inlineAlign="end">
                  <InlineStack gap="100" blockAlign="center">
                    <Text variant="heading2xl">$4.99</Text>
                    <Text variant="bodyMd" tone="subdued">/ 30 days</Text>
                  </InlineStack>
                  <Badge tone="success">Cancel anytime</Badge>
                </BlockStack>
              </InlineStack>

              <Divider />

              <BlockStack gap="300">
                <Text variant="headingMd">Everything in Free, plus:</Text>
                <List type="bullet">
                  <List.Item>
                    <Text as="span"><strong>Unlimited badges</strong> — no 3-badge cap</Text>
                  </List.Item>
                  <List.Item>
                    <Text as="span"><strong>Product Badge Stacks</strong> — assign multiple badges to specific products</Text>
                  </List.Item>
                  <List.Item>
                    <Text as="span"><strong>Priority support</strong> — faster response times</Text>
                  </List.Item>
                </List>
              </BlockStack>

              <Divider />

              <BlockStack gap="200">
                <Form method="post">
                  <Button variant="primary" size="large" submit fullWidth>
                    Start 3-day free trial
                  </Button>
                </Form>
                <Box paddingBlockStart="100">
                  <Text variant="bodySm" tone="subdued" alignment="center">
                    Billed through Shopify. Cancel any time from your Shopify admin.
                    Then $4.99 USD every 30 days until canceled.
                  </Text>
                </Box>
              </BlockStack>
            </BlockStack>
          </Card>
        </Layout.Section>

        <Layout.Section variant="oneThird">
          <Card>
            <BlockStack gap="400">
              <Text variant="headingMd">Free plan</Text>
              <List type="bullet">
                <List.Item>Up to 3 badges</List.Item>
                <List.Item>All badge shapes & styles</List.Item>
                <List.Item>Gradient, hover & scroll effects</List.Item>
                <List.Item>Low-stock auto-sync</List.Item>
              </List>
            </BlockStack>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
