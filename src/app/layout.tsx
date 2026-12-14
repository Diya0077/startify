import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import { ThemeProvider } from "@/components/theme-provider";
import { AppToaster } from "@/components/toaster";
import { ScrollToTop } from "@/components/scroll-to-top";

const geistSans = Geist({
	variable: "--font-geist-sans",
	subsets: ["latin"],
});

const geistMono = Geist_Mono({
	variable: "--font-geist-mono",
	subsets: ["latin"],
});

const siteTitle = "Startify — All-in-One Business OS, CRM & Website Builder";
const siteDescription =
	"Build your website, manage CRM, bookings, invoices, and analytics in one place with Startify.";
const ogImageUrl = "https://ogcdn.net/9796680b-fa7c-4aad-a41c-65ed59f3f915/v1/og.png";

export const viewport: Viewport = {
	width: "device-width",
	initialScale: 1,
};

export const metadata: Metadata = {
	title: {
		default: siteTitle,
		template: "%s | Startify",
	},
	metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
	description: siteDescription,
	applicationName: "Startify",
	keywords: [
		"Startify",
		"Business OS",
		"SaaS",
		"CRM",
		"bookings",
		"invoices",
		"analytics",
		"website builder",
		"small business software",
	],
	creator: "Startify",
	authors: [{ name: "Startify" }],
	robots: {
		index: true,
		follow: true,
		googleBot: {
			index: true,
			follow: true,
			"max-video-preview": -1,
			"max-image-preview": "large",
			"max-snippet": -1,
		},
	},
	openGraph: {
		type: "website",
		siteName: "Startify",
		title: siteTitle,
		description: siteDescription,
		images: [
			{
				url: ogImageUrl,
				width: 1200,
				height: 630,
				alt: siteTitle,
			},
		],
	},
	twitter: {
		card: "summary_large_image",
		title: siteTitle,
		description: siteDescription,
		images: [ogImageUrl],
	},
	icons: {
		icon: "/favicon/startify_logo_192x192.png",
		apple: "/favicon/startify_logo_192x192.png",
	},
};

export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		<html
			lang="en"
			className={cn("h-full", "antialiased", geistSans.variable, geistMono.variable, "font-sans")}
			suppressHydrationWarning
		>
			<body className="min-h-screen flex flex-col bg-background text-foreground">
				<ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
					{children}
					<AppToaster />
					<ScrollToTop />
				</ThemeProvider>
			</body>
		</html>
	);
}
