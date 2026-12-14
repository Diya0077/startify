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

export interface SalesContactEmailProps {
  senderName: string;
  senderEmail: string;
  subject: string;
  message: string;
  sourceLabel?: string;
}

export function SalesContactEmail({
  senderName,
  senderEmail,
  subject,
  message,
  sourceLabel = "Startify Contact Page",
}: SalesContactEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>
        New Sales Inquiry from {senderName}: {subject}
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
            <Heading style={brandTitleStyle}>Startify Sales & Contact</Heading>
            <Text style={brandTaglineStyle}>{sourceLabel}</Text>
          </Section>

          <Section style={contentStyle}>
            <Heading as="h2" style={headingStyle}>
              New Inquiry Received
            </Heading>

            <Section style={metaBoxStyle}>
              <Text style={metaRowStyle}>
                <strong>Name:</strong> {senderName}
              </Text>
              <Text style={metaRowStyle}>
                <strong>Email:</strong> {senderEmail}
              </Text>
              <Text style={metaRowStyle}>
                <strong>Subject:</strong> {subject}
              </Text>
            </Section>

            <Text style={labelStyle}>Message:</Text>
            <Section style={messageBoxStyle}>
              <Text style={messageTextStyle}>{message}</Text>
            </Section>

            <Hr style={dividerStyle} />
            <Text style={footerStyle}>
              Reply directly to {senderEmail} to respond to this lead.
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
  padding: "24px 32px",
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
const brandTitleStyle = { color: "#ffffff", fontSize: "20px", fontWeight: "800", margin: "0" };
const brandTaglineStyle = { color: "#dbeafe", fontSize: "13px", margin: "4px 0 0" };
const contentStyle = { padding: "32px" };
const headingStyle = { color: "#0f172a", fontSize: "18px", fontWeight: "700", margin: "0 0 14px" };
const metaBoxStyle = {
  backgroundColor: "#eff6ff",
  border: "1px solid #bfdbfe",
  borderRadius: "10px",
  padding: "14px 18px",
  marginBottom: "18px",
};
const metaRowStyle = { color: "#1e293b", fontSize: "13px", lineHeight: "20px", margin: "0 0 4px" };
const labelStyle = { color: "#475569", fontSize: "12px", fontWeight: "700", margin: "0 0 6px" };
const messageBoxStyle = {
  backgroundColor: "#f8fafc",
  border: "1px solid #e2e8f0",
  borderRadius: "10px",
  padding: "14px 18px",
};
const messageTextStyle = {
  color: "#0f172a",
  fontSize: "14px",
  lineHeight: "22px",
  whiteSpace: "pre-wrap" as const,
  margin: "0",
};
const dividerStyle = { borderColor: "#e2e8f0", margin: "24px 0 16px" };
const footerStyle = { color: "#64748b", fontSize: "12px", textAlign: "center" as const, margin: "0" };
