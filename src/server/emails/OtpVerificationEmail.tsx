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

export interface OtpVerificationEmailProps {
  name: string;
  otp: string;
  expiresMinutes?: number;
  supportEmail?: string;
}

export function OtpVerificationEmail({
  name,
  otp,
  expiresMinutes = 10,
  supportEmail = "support@startify.in",
}: OtpVerificationEmailProps) {
  const spacedOtp = otp.split("").join(" ");

  return (
    <Html>
      <Head />
      <Preview>Your Startify verification code is {otp}</Preview>
      <Body style={mainStyle}>
        <Container style={cardStyle}>
          <Section style={headerStyle}>
            <div style={logoWrapStyle}>
              <Img
                src="cid:startify-logo"
                alt="Startify"
                width="44"
                height="44"
                style={logoImgStyle}
              />
            </div>
            <Heading style={brandTitleStyle}>Startify</Heading>
            <Text style={brandTaglineStyle}>
              All-in-One Business Operating System
            </Text>
          </Section>

          <Section style={contentStyle}>
            <Heading as="h2" style={headingStyle}>
              Verify your email address
            </Heading>
            <Text style={paragraphStyle}>Hi {name},</Text>
            <Text style={paragraphStyle}>
              Enter the one-time verification code below to verify your email address and unlock your Startify business workspace:
            </Text>

            <Section style={otpBoxStyle}>
              <Text style={otpDigitsStyle}>{spacedOtp}</Text>
            </Section>

            <Text style={paragraphStyle}>
              This one-time verification code expires in {expiresMinutes} minutes and can only be used once.
            </Text>

            <Section style={noticeBoxStyle}>
              <Text style={noticeTextStyle}>
                <strong>Security notice:</strong> Never share this code with anyone. Startify staff will never ask for your OTP.
              </Text>
            </Section>

            <Hr style={dividerStyle} />
            <Text style={footerStyle}>
              Startify — First Choice Of Every Business. Need help? Contact{" "}
              <a href={`mailto:${supportEmail}`} style={{ color: "#2563eb" }}>
                {supportEmail}
              </a>
              .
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
  padding: "28px 32px",
  textAlign: "center" as const,
};

const logoWrapStyle = {
  display: "inline-block",
  padding: "6px",
  borderRadius: "14px",
  backgroundColor: "#ffffff",
  boxShadow: "0 4px 12px rgba(15, 23, 42, 0.14)",
  marginBottom: "12px",
};

const logoImgStyle = {
  display: "block",
  borderRadius: "10px",
};

const brandTitleStyle = {
  color: "#ffffff",
  fontSize: "22px",
  fontWeight: "800",
  margin: "0",
};

const brandTaglineStyle = {
  color: "#dbeafe",
  fontSize: "13px",
  margin: "4px 0 0",
};

const contentStyle = {
  padding: "32px",
};

const headingStyle = {
  color: "#0f172a",
  fontSize: "20px",
  fontWeight: "700",
  margin: "0 0 16px",
};

const paragraphStyle = {
  color: "#334155",
  fontSize: "14px",
  lineHeight: "22px",
  margin: "0 0 14px",
};

const otpBoxStyle = {
  backgroundColor: "#eff6ff",
  border: "1.5px dashed #60a5fa",
  borderRadius: "12px",
  padding: "18px",
  textAlign: "center" as const,
  margin: "20px 0",
};

const otpDigitsStyle = {
  color: "#1e40af",
  fontSize: "28px",
  fontWeight: "800",
  letterSpacing: "4px",
  margin: "0",
};

const noticeBoxStyle = {
  backgroundColor: "#fefce8",
  border: "1px solid #fde68a",
  borderRadius: "10px",
  padding: "12px 16px",
  marginTop: "18px",
};

const noticeTextStyle = {
  color: "#854d0e",
  fontSize: "12px",
  lineHeight: "18px",
  margin: "0",
};

const dividerStyle = {
  borderColor: "#e2e8f0",
  margin: "24px 0 16px",
};

const footerStyle = {
  color: "#64748b",
  fontSize: "12px",
  textAlign: "center" as const,
  margin: "0",
};
