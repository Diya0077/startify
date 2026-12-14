import {
  Body,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Img,
  Preview,
  Section,
  Text,
} from "@react-email/components";

export interface PurchaseInvoiceEmailProps {
  customerName: string;
  businessName: string;
  invoiceNumber: string;
  statusLabel: string;
  items: Array<{ name: string; quantity: number; totalFormatted: string }>;
  subtotalFormatted: string;
  taxFormatted: string;
  totalFormatted: string;
  paidFormatted?: string;
  balanceFormatted?: string;
  supportEmail?: string;
  actionLabel?: string;
  actionUrl?: string;
  noteText?: string;
}

export function PurchaseInvoiceEmail({
  customerName,
  businessName,
  invoiceNumber,
  statusLabel,
  items,
  subtotalFormatted,
  taxFormatted,
  totalFormatted,
  paidFormatted,
  balanceFormatted,
  supportEmail = "support@startify.in",
  actionLabel,
  actionUrl,
  noteText,
}: PurchaseInvoiceEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>
        Invoice {invoiceNumber} from {businessName} ({totalFormatted})
      </Preview>
      <Body style={mainStyle}>
        <Container style={cardStyle}>
          <Section style={headerStyle}>
            <div style={logoWrapStyle}>
              <Img
                src="cid:startify-logo"
                alt="Startify"
                width="40"
                height="40"
                style={logoImgStyle}
              />
            </div>
            <Heading style={brandTitleStyle}>{businessName}</Heading>
            <Text style={brandTaglineStyle}>
              Invoice #{invoiceNumber} · {statusLabel}
            </Text>
          </Section>

          <Section style={contentStyle}>
            <Heading as="h2" style={headingStyle}>
              Purchase & Invoice Receipt
            </Heading>
            <Text style={paragraphStyle}>Hi {customerName},</Text>
            <Text style={paragraphStyle}>
              Thank you for your business. Here is your invoice summary from <strong>{businessName}</strong>:
            </Text>

            <Section style={summaryBoxStyle}>
              {items.map((item, idx) => (
                <Text key={idx} style={rowStyle}>
                  <strong>{item.name}</strong> (x{item.quantity}) — {item.totalFormatted}
                </Text>
              ))}
              <Hr style={{ borderColor: "#dbeafe", margin: "12px 0" }} />
              <Text style={rowStyle}>Subtotal: {subtotalFormatted}</Text>
              <Text style={rowStyle}>Taxes / GST: {taxFormatted}</Text>
              <Text style={{ ...rowStyle, fontSize: "16px", fontWeight: "700", color: "#1e40af" }}>
                Total: {totalFormatted}
              </Text>
              {paidFormatted && <Text style={rowStyle}>Paid: {paidFormatted}</Text>}
              {balanceFormatted && <Text style={rowStyle}>Balance Due: {balanceFormatted}</Text>}
            </Section>

            {noteText && (
              <Text style={paragraphStyle}>{noteText}</Text>
            )}

            {actionLabel && actionUrl && (
              <Section style={{ textAlign: "center", margin: "16px 0" }}>
                <a
                  href={actionUrl}
                  style={{
                    backgroundColor: "#2563eb",
                    color: "#ffffff",
                    padding: "11px 22px",
                    borderRadius: "10px",
                    textDecoration: "none",
                    fontWeight: "700",
                    fontSize: "13px",
                    display: "inline-block",
                  }}
                >
                  {actionLabel}
                </a>
              </Section>
            )}

            <Hr style={dividerStyle} />
            <Text style={footerStyle}>
              Powered by Startify Business OS · Need help? Contact{" "}
              <a href={`mailto:${supportEmail}`} style={{ color: "#2563eb" }}>
                {supportEmail}
              </a>
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

const mainStyle = {
  backgroundColor: "#f1f5f9",
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  padding: "32px 16px",
};

const cardStyle = {
  backgroundColor: "#ffffff",
  borderRadius: "16px",
  maxWidth: "560px",
  margin: "0 auto",
  overflow: "hidden",
  border: "1px solid #e2e8f0",
};

const headerStyle = {
  background: "linear-gradient(135deg, #1d4ed8 0%, #2563eb 52%, #06b6d4 100%)",
  padding: "26px 32px",
  textAlign: "center" as const,
};

const logoWrapStyle = {
  display: "inline-block",
  padding: "6px",
  borderRadius: "14px",
  backgroundColor: "#ffffff",
  marginBottom: "10px",
};
const logoImgStyle = { display: "block", borderRadius: "8px" };
const brandTitleStyle = { color: "#ffffff", fontSize: "21px", fontWeight: "800", margin: "0" };
const brandTaglineStyle = { color: "#dbeafe", fontSize: "13px", margin: "6px 0 0" };
const contentStyle = { padding: "32px" };
const headingStyle = { color: "#0f172a", fontSize: "19px", fontWeight: "700", margin: "0 0 14px" };
const paragraphStyle = { color: "#334155", fontSize: "14px", lineHeight: "22px", margin: "0 0 12px" };
const summaryBoxStyle = {
  backgroundColor: "#f8fafc",
  border: "1px solid #cbd5e1",
  borderRadius: "12px",
  padding: "16px 20px",
  margin: "18px 0",
};
const rowStyle = { color: "#1e293b", fontSize: "13px", lineHeight: "20px", margin: "0 0 6px" };
const dividerStyle = { borderColor: "#e2e8f0", margin: "24px 0 16px" };
const footerStyle = { color: "#64748b", fontSize: "12px", textAlign: "center" as const, margin: "0" };
