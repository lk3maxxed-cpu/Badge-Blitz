import { readPlan } from "../lib/subscription.server.js";
// app/routes/app.upgrade.jsx
// PRO upgrade page — initiates Shopify billing subscription
import {
  useActionData,
  useNavigation,
  Form,
  useNavigate,
  useLoaderData,
} from "react-router";
import {
  Page,
  Layout,
  Card,
  BlockStack,
  Text,
  List,
  Button,
  Badge,
  InlineStack,
  Box,
  Divider,
} from "@shopify/polaris";
import { authenticate, PLAN_PRO } from "../shopify.server";

export async function loader({ request }) {
  const { session, billing, redirect } = await authenticate.admin(request);

  const { plan, isTest, testId, paidId } = await readPlan(
    billing,
    session.shop,
    PLAN_PRO,
  );
  if (plan === "PRO" && !testId && !paidId) throw redirect("/app");
  return { shop: session.shop, isTest, testId, paidId };
}

export async function action({ request }) {
  const { billing, redirect, session } = await authenticate.admin(request);
  if (request.method !== "POST") throw new Response(null, { status: 405 });
  const form = await request.formData();
  const intent = form.get("intent");
  try {
    const { plan, isTest, testId, paidId } = await readPlan(
      billing,
      session.shop,
      PLAN_PRO,
    );
    if (intent === "cancel-test" || intent === "downgrade") {
      const subscriptionId = intent === "cancel-test" ? testId : paidId;
      if (!subscriptionId || subscriptionId !== form.get("subscription")) {
        throw new Response(null, { status: 403 });
      }
      const result = await billing.cancel({
        subscriptionId,
        isTest,
        prorate: false,
      });
      if (result?.status !== "CANCELLED")
        throw new Error("Cancellation unconfirmed");
      throw redirect("/app");
    }
    if (intent !== "subscribe") throw new Response(null, { status: 400 });
    if (plan === "PRO") throw redirect("/app");
    try {
      await billing.request({ plan: PLAN_PRO, isTest });
    } catch (response) {
      // In an embedded fetch the SDK throws a 401 carrying the confirmation
      // URL. Preserve actual authentication failures and ordinary redirects.
      if (!(response instanceof Response) || response.status !== 401)
        throw response;
      const location = response.headers.get(
        "X-Shopify-API-Request-Failure-Reauthorize-Url",
      );
      if (!location) throw response;
      const url = new URL(location);
      if (
        !["https://admin.shopify.com", `https://${session.shop}`].includes(
          url.origin,
        ) ||
        url.username ||
        url.password ||
        !url.pathname.includes("/charges/")
      )
        throw response;
      return { confirmationUrl: url.href };
    }
  } catch (error) {
    if (error instanceof Response) throw error;
    return {
      error:
        "Shopify could not confirm the billing change. Refresh to check your plan before retrying.",
    };
  }
  return null;
}

export default function UpgradePage() {
  const { shop, isTest, testId, paidId } = useLoaderData();
  const result = useActionData();
  const busy = useNavigation().state !== "idle";
  const navigate = useNavigate();

  const notice = result?.error && <Text tone="critical">{result.error}</Text>;
  if (testId || paidId)
    return (
      <Page
        title={testId ? "PRO test subscription" : "Manage PRO subscription"}
        backAction={{ content: "Back", onAction: () => navigate("/app") }}
      >
        <Card>
          <BlockStack gap="300">
            <Text>
              {testId ? "Return this development store to Free. Your saved badges will be kept."
                : "Cancel PRO and return to Free immediately. Billing stops without a prorated refund. Saved designs stay in your account. Free displays up to three badges and does not include Product Badge Stacks."}
            </Text>
            {notice}
            <Form method="post">
              <input type="hidden" name="intent" value={testId ? "cancel-test" : "downgrade"} />
              <input type="hidden" name="subscription" value={testId || paidId} />
              <Button submit loading={busy}>
                {testId ? "Cancel test subscription" : "Cancel PRO and switch to Free"}
              </Button>
            </Form>
          </BlockStack>
        </Card>
      </Page>
    );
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
                  <Text variant="bodyMd" tone="subdued">
                    {shop}
                  </Text>
                </BlockStack>
                <BlockStack gap="100" inlineAlign="end">
                  <InlineStack gap="100" blockAlign="center">
                    <Text variant="heading2xl">$4.99</Text>
                    <Text variant="bodyMd" tone="subdued">
                      / 30 days
                    </Text>
                  </InlineStack>
                  <Badge tone="success">Cancel anytime</Badge>
                </BlockStack>
              </InlineStack>

              <Divider />

              <BlockStack gap="300">
                <Text variant="headingMd">Everything in Free, plus:</Text>
                <List type="bullet">
                  <List.Item>
                    <Text as="span">
                      <strong>Unlimited badges</strong> — no 3-badge cap
                    </Text>
                  </List.Item>
                  <List.Item>
                    <Text as="span">
                      <strong>Product Badge Stacks</strong> — assign multiple
                      badges to specific products
                    </Text>
                  </List.Item>
                  <List.Item>
                    <Text as="span">
                      <strong>Priority support</strong> — faster response times
                    </Text>
                  </List.Item>
                </List>
              </BlockStack>

              <Divider />

              <BlockStack gap="200">
                {isTest && <Badge>Shopify test billing</Badge>}
                {notice}
                {result?.confirmationUrl ? (
                  <Button
                    url={result.confirmationUrl}
                    target="_top"
                    variant="primary"
                    size="large"
                    fullWidth
                  >
                    Review subscription in Shopify
                  </Button>
                ) : (
                  <Form method="post">
                    <input type="hidden" name="intent" value="subscribe" />
                    <Button
                      loading={busy}
                      variant="primary"
                      size="large"
                      submit
                      fullWidth
                    >
                      Start 3-day free trial
                    </Button>
                  </Form>
                )}
                <Box paddingBlockStart="100">
                  <Text variant="bodySm" tone="subdued" alignment="center">
                    After the trial, Shopify bills $4.99 USD every 30 days. Cancel any time under My Badges → Manage subscription.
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
                <List.Item>Promotion scheduling</List.Item>
              </List>
            </BlockStack>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
