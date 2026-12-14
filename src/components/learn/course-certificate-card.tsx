"use client";

import React, { useState } from "react";
import { Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface CertificateCardProps {
  studentName: string;
  courseTitle: string;
  instructorName: string;
  businessName: string;
  businessLogoUrl?: string;
  primaryColor?: string;
  certificateCode: string;
  issuedAt?: string;
  dark?: boolean;
}

const NAVY_PRIMARY = "#0B4A9E";
const NAVY_DARK = "#083677";

function formatCertificateDate(raw?: string) {
  if (!raw) {
    return new Date().toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  }
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function loadImage(src: string, crossOrigin?: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (crossOrigin) img.crossOrigin = crossOrigin;
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawDiamondBusinessEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  initial: string,
  color: string
) {
  ctx.save();
  ctx.translate(cx, cy);

  const diamonds: Array<[number, number, number, string]> = [
    [0, -15, 9, color],
    [-15, 0, 9, color],
    [15, 0, 9, color],
    [0, 15, 9, color],
    [0, 0, 7, "#38BDF8"],
  ];

  for (const [dx, dy, r, fill] of diamonds) {
    ctx.save();
    ctx.translate(dx, dy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = fill;
    ctx.fillRect(-r / 2, -r / 2, r, r);
    ctx.restore();
  }

  // Subtle initial inside center if no image logo
  if (initial) {
    ctx.fillStyle = "#082F49";
    ctx.font = "700 10px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(initial, 0, 0.5);
  }
  ctx.restore();
}

export function CourseCertificateCard({
  studentName,
  courseTitle,
  instructorName,
  businessName,
  businessLogoUrl,
  primaryColor,
  certificateCode,
  issuedAt,
  dark = false,
}: CertificateCardProps) {
  const [downloading, setDownloading] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const accentColor =
    primaryColor && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(primaryColor.trim())
      ? primaryColor.trim()
      : NAVY_PRIMARY;
  const formattedDate = formatCertificateDate(issuedAt);
  const businessInitial = (businessName || "S").trim().charAt(0).toUpperCase();

  async function handleDownloadPng() {
    setDownloading(true);
    try {
      const width = 1600;
      const height = 1120;
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // White fallback
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, width, height);

      // 1. Draw the crisp base certificate template SVG
      try {
        const baseImg = await loadImage("/certificate-base.svg");
        ctx.drawImage(baseImg, 0, 0, width, height);
      } catch {
        // Fallback minimal top/bottom accent bar if base SVG cannot load
        ctx.fillStyle = NAVY_DARK;
        ctx.fillRect(0, height - 48, width, 48);
      }

      // 2. Top business logo + business name row
      const cleanBizName = (businessName || "Startify Academy").toUpperCase();
      ctx.font = "700 30px Inter, system-ui, -apple-system, sans-serif";
      const textWidth = ctx.measureText(cleanBizName).width;
      const badgeSize = 54;
      const gap = 16;
      const totalHeaderWidth = badgeSize + gap + textWidth;
      const startX = (width - totalHeaderWidth) / 2;
      const headerY = 122;

      let drewCustomLogo = false;
      if (businessLogoUrl) {
        try {
          const isExternal =
            businessLogoUrl.startsWith("http") &&
            typeof window !== "undefined" &&
            !businessLogoUrl.startsWith(window.location.origin);
          const bizImg = await loadImage(
            businessLogoUrl,
            isExternal ? "anonymous" : undefined
          );
          ctx.save();
          ctx.beginPath();
          ctx.arc(startX + badgeSize / 2, headerY, badgeSize / 2, 0, Math.PI * 2);
          ctx.clip();
          ctx.drawImage(
            bizImg,
            startX,
            headerY - badgeSize / 2,
            badgeSize,
            badgeSize
          );
          ctx.restore();

          ctx.beginPath();
          ctx.arc(startX + badgeSize / 2, headerY, badgeSize / 2, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(11, 74, 158, 0.2)";
          ctx.lineWidth = 2;
          ctx.stroke();
          drewCustomLogo = true;
        } catch {
          drewCustomLogo = false;
        }
      }

      if (!drewCustomLogo) {
        drawDiamondBusinessEmblem(
          ctx,
          startX + badgeSize / 2,
          headerY,
          businessInitial,
          NAVY_DARK
        );
      }

      ctx.fillStyle = NAVY_DARK;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.font = "700 30px Inter, system-ui, -apple-system, sans-serif";
      ctx.fillText(cleanBizName, startX + badgeSize + gap, headerY + 1);

      // 3. Certificate Title & Subheading
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = NAVY_PRIMARY;
      ctx.font = "800 94px Inter, system-ui, -apple-system, sans-serif";
      ctx.fillText("CERTIFICATE", width / 2, 294);

      ctx.font = "700 40px Inter, system-ui, -apple-system, sans-serif";
      ctx.fillStyle = NAVY_PRIMARY;
      ctx.fillText("OF COMPLETION", width / 2, 354);

      // 4. Intro line
      ctx.fillStyle = "#1E293B";
      ctx.font = "400 28px Inter, system-ui, -apple-system, sans-serif";
      ctx.fillText("This certificate is proudly presented to", width / 2, 444);

      // 5. Cursive Student Name & horizontal rule
      ctx.fillStyle = NAVY_PRIMARY;
      ctx.font =
        "italic 500 84px 'Brush Script MT', 'Segoe Script', 'Snell Roundhand', Georgia, serif";
      ctx.fillText(studentName || "Learner", width / 2, 560);

      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(356, 586);
      ctx.lineTo(1244, 586);
      ctx.stroke();

      // 6. Course completion sentence & date
      ctx.fillStyle = "#1E293B";
      ctx.font = "400 27px Inter, system-ui, -apple-system, sans-serif";
      const completionLines = wrapCanvasText(
        ctx,
        `for successfully completing ${courseTitle}`,
        1040
      ).slice(0, 2);
      completionLines.forEach((line, idx) => {
        ctx.fillText(line, width / 2, 650 + idx * 38);
      });

      const dateY = 650 + completionLines.length * 38 + 4;
      ctx.fillStyle = "#334155";
      ctx.font = "400 26px Inter, system-ui, -apple-system, sans-serif";
      ctx.fillText(`on ${formattedDate}`, width / 2, dateY);

      // 7. Signatures (left = instructor, center = base SVG medal, right = Startify verified)
      const leftSigX = 480;
      const rightSigX = 1120;
      const sigLineY = 900;

      // Left calligraphic signature curve
      ctx.save();
      ctx.strokeStyle = "#0F172A";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(leftSigX - 90, 864);
      ctx.bezierCurveTo(
        leftSigX - 64,
        796,
        leftSigX - 34,
        858,
        leftSigX - 18,
        844
      );
      ctx.bezierCurveTo(
        leftSigX - 2,
        830,
        leftSigX + 8,
        856,
        leftSigX + 26,
        842
      );
      ctx.bezierCurveTo(
        leftSigX + 44,
        828,
        leftSigX + 68,
        852,
        leftSigX + 94,
        840
      );
      ctx.stroke();
      ctx.restore();

      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(leftSigX - 160, sigLineY);
      ctx.lineTo(leftSigX + 160, sigLineY);
      ctx.stroke();

      ctx.fillStyle = "#0F172A";
      ctx.font = "600 26px Inter, system-ui, -apple-system, sans-serif";
      ctx.fillText(instructorName || "Lead Instructor", leftSigX, sigLineY + 34);
      ctx.fillStyle = "#475569";
      ctx.font = "400 20px Inter, system-ui, -apple-system, sans-serif";
      ctx.fillText("Course Instructor", leftSigX, sigLineY + 62);

      // Right calligraphic Startify verification curve
      ctx.save();
      ctx.strokeStyle = "#0F172A";
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(rightSigX - 72, 874);
      ctx.lineTo(rightSigX - 66, 796);
      ctx.lineTo(rightSigX - 50, 862);
      ctx.bezierCurveTo(
        rightSigX - 38,
        824,
        rightSigX - 24,
        864,
        rightSigX - 12,
        842
      );
      ctx.bezierCurveTo(
        rightSigX + 12,
        808,
        rightSigX + 74,
        828,
        rightSigX + 42,
        862
      );
      ctx.bezierCurveTo(
        rightSigX + 22,
        880,
        rightSigX - 4,
        862,
        rightSigX + 10,
        842
      );
      ctx.stroke();
      ctx.restore();

      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(rightSigX - 160, sigLineY);
      ctx.lineTo(rightSigX + 160, sigLineY);
      ctx.stroke();

      ctx.fillStyle = "#0F172A";
      ctx.font = "600 26px Inter, system-ui, -apple-system, sans-serif";
      ctx.fillText("Startify Learn", rightSigX, sigLineY + 34);
      ctx.fillStyle = "#475569";
      ctx.font = "500 18px ui-monospace, SFMono-Regular, monospace";
      ctx.fillText(`ID: ${certificateCode}`, rightSigX, sigLineY + 62);

      // 8. Lower-left Startify branding & logo.png inside dark wave
      const footerY = 1068;
      try {
        const startifyLogo = await loadImage("/logo.png");
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(42, footerY - 22, 34, 34, 8);
        ctx.clip();
        ctx.drawImage(startifyLogo, 42, footerY - 22, 34, 34);
        ctx.restore();
      } catch {
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.arc(59, footerY - 5, 16, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.textAlign = "left";
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "600 21px Inter, system-ui, -apple-system, sans-serif";
      ctx.fillText("Powered by Startify", 88, footerY + 2);

      ctx.fillStyle = "rgba(226, 232, 240, 0.85)";
      ctx.font = "400 16px Inter, system-ui, -apple-system, sans-serif";
      ctx.fillText("Verified Academic Credential", 296, footerY + 1);

      const url = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.download = `certificate-${certificateCode}.png`;
      link.href = url;
      link.click();
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="space-y-3">
      <div
        className={`relative aspect-[1600/1120] w-full overflow-hidden rounded-2xl border bg-white shadow-xl ${
          dark ? "border-white/15" : "border-slate-200"
        }`}
        style={{ containerType: "inline-size" }}
      >
        {/* Crisp Vector Base Template (waves, mesh ribbon, gold seal) */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/certificate-base.svg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover"
        />

        {/* Business Avatar / Emblem & Name at Top */}
        <div
          className="absolute inset-x-0 flex items-center justify-center gap-[1cqw]"
          style={{ top: "8.2%" }}
        >
          {businessLogoUrl && !logoError ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={businessLogoUrl}
              alt={businessName}
              onError={() => setLogoError(true)}
              className="h-[3.5cqw] w-[3.5cqw] rounded-full border border-[#0B4A9E]/20 object-cover shadow-xs"
            />
          ) : (
            <svg
              viewBox="0 0 44 44"
              className="h-[3.5cqw] w-[3.5cqw] shrink-0"
              aria-hidden="true"
            >
              <g transform="translate(22,22)">
                <rect x="-5" y="-16" width="10" height="10" transform="rotate(45)" fill={NAVY_DARK} />
                <rect x="-16" y="-5" width="10" height="10" transform="rotate(45)" fill={NAVY_DARK} />
                <rect x="6" y="-5" width="10" height="10" transform="rotate(45)" fill={NAVY_DARK} />
                <rect x="-5" y="6" width="10" height="10" transform="rotate(45)" fill={NAVY_DARK} />
                <rect x="-4" y="-4" width="8" height="8" transform="rotate(45)" fill="#38BDF8" />
              </g>
            </svg>
          )}
          <span
            className="font-bold uppercase tracking-[0.06em]"
            style={{ fontSize: "1.95cqw", color: NAVY_DARK }}
          >
            {businessName || "Startify Academy"}
          </span>
        </div>

        {/* CERTIFICATE / OF COMPLETION */}
        <div
          className="absolute inset-x-0 flex flex-col items-center text-center"
          style={{ top: "17.8%" }}
        >
          <h3
            className="font-extrabold uppercase leading-none tracking-[0.05em]"
            style={{ fontSize: "5.85cqw", color: NAVY_PRIMARY }}
          >
            Certificate
          </h3>
          <p
            className="mt-[0.55cqw] font-bold uppercase tracking-[0.16em]"
            style={{ fontSize: "2.5cqw", color: NAVY_PRIMARY }}
          >
            Of Completion
          </p>
        </div>

        {/* Presented To */}
        <p
          className="absolute inset-x-0 text-center font-normal text-slate-800"
          style={{ top: "36.8%", fontSize: "1.8cqw" }}
        >
          This certificate is proudly presented to
        </p>

        {/* Cursive Recipient Name + Underline */}
        <div
          className="absolute inset-x-0 flex flex-col items-center"
          style={{ top: "42%" }}
        >
          <p
            className="max-w-[78%] whitespace-nowrap px-[3cqw] pb-[0.35cqw] text-center italic leading-[1.18]"
            style={{
              fontSize: "5.2cqw",
              color: NAVY_PRIMARY,
              fontFamily:
                "'Brush Script MT', 'Segoe Script', 'Snell Roundhand', Georgia, serif",
            }}
          >
            {studentName || "Learner"}
          </p>
          <div className="h-[0.14cqw] w-[55.5%] bg-slate-600/80" />
        </div>

        {/* Course Completion & Issued Date */}
        <div
          className="absolute inset-x-0 mx-auto flex max-w-[66%] flex-col items-center text-center text-slate-800"
          style={{ top: "55.5%", fontSize: "1.7cqw" }}
        >
          <p className="leading-snug">
            for successfully completing{" "}
            <span className="font-semibold text-slate-900">{courseTitle}</span>
          </p>
          <p className="mt-[0.35cqw] text-slate-700" style={{ fontSize: "1.62cqw" }}>
            on {formattedDate}
          </p>
        </div>

        {/* Left Signature: Course Instructor */}
        <div
          className="absolute flex flex-col items-center text-center"
          style={{ left: "17.5%", top: "68.2%", width: "25%" }}
        >
          <svg
            viewBox="0 0 220 75"
            className="mb-[0.3cqw] h-[4.5cqw] w-[13.5cqw]"
            aria-hidden="true"
          >
            <path
              d="M 22 60 C 42 4, 68 54, 84 42 C 98 30, 112 52, 128 38 C 146 24, 172 48, 198 34"
              fill="none"
              stroke="#0F172A"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <div className="h-[0.13cqw] w-[82%] bg-slate-600/85" />
          <p
            className="mt-[0.45cqw] truncate font-semibold text-slate-900"
            style={{ fontSize: "1.62cqw" }}
          >
            {instructorName || "Lead Instructor"}
          </p>
          <p className="text-slate-600" style={{ fontSize: "1.22cqw" }}>
            Course Instructor
          </p>
        </div>

        {/* Right Signature: Startify Verification */}
        <div
          className="absolute flex flex-col items-center text-center"
          style={{ right: "17.5%", top: "68.2%", width: "25%" }}
        >
          <svg
            viewBox="0 0 220 75"
            className="mb-[0.3cqw] h-[4.5cqw] w-[13.5cqw]"
            aria-hidden="true"
          >
            <path
              d="M 40 64 L 46 8 L 62 56 C 72 28, 86 58, 98 40 C 122 14, 174 30, 146 56 C 126 70, 102 56, 114 40"
              fill="none"
              stroke="#0F172A"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <div className="h-[0.13cqw] w-[82%] bg-slate-600/85" />
          <p
            className="mt-[0.45cqw] font-semibold text-slate-900"
            style={{ fontSize: "1.62cqw" }}
          >
            Startify Learn
          </p>
          <p
            className="font-mono text-slate-600"
            style={{ fontSize: "1.1cqw" }}
          >
            ID: {certificateCode}
          </p>
        </div>

        {/* Lower Side Startify Branding inside bottom wave */}
        <div
          className="absolute flex items-center gap-[0.8cqw]"
          style={{ left: "2.8%", bottom: "2.3%" }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.png"
            alt="Startify"
            className="h-[2.2cqw] w-[2.2cqw] rounded-[0.5cqw] bg-white/10 object-cover ring-1 ring-white/25"
          />
          <div className="flex items-baseline gap-[0.75cqw]">
            <span
              className="font-semibold text-white"
              style={{ fontSize: "1.35cqw" }}
            >
              Powered by Startify
            </span>
            <span
              className="hidden sm:inline text-slate-200/85"
              style={{ fontSize: "1.02cqw" }}
            >
              Verified Academic Credential
            </span>
          </div>
        </div>

        {/* Subtle business accent highlight bar at top-left corner edge (tiny hairline) */}
        <div
          className="pointer-events-none absolute top-0 left-0 h-[0.25cqw] w-[14%]"
          style={{ backgroundColor: accentColor, opacity: 0.7 }}
        />
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          type="button"
          size="sm"
          variant={dark ? "secondary" : "outline"}
          onClick={() => window.print()}
          className="h-8 text-xs"
        >
          <Printer className="mr-1.5 h-3.5 w-3.5" />
          Print
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={handleDownloadPng}
          disabled={downloading}
          style={{ backgroundColor: accentColor }}
          className="h-8 text-xs text-white hover:opacity-90"
        >
          <Download className="mr-1.5 h-3.5 w-3.5" />
          {downloading ? "Exporting PNG..." : "Download Certificate PNG"}
        </Button>
      </div>
    </div>
  );
}
