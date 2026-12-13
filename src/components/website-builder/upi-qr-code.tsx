"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download, QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";

export function UpiQrCode({
  uri,
  fallbackImageUrl,
  size = 160,
  label = "UPI QR Code",
  showDownload = true,
}: {
  uri: string;
  fallbackImageUrl?: string;
  size?: number;
  label?: string;
  showDownload?: boolean;
}) {
  const [generatedDataUrl, setGeneratedDataUrl] = useState<string>("");

  useEffect(() => {
    let active = true;
    if (!uri) {
      Promise.resolve().then(() => {
        if (active) setGeneratedDataUrl("");
      });
      return () => {
        active = false;
      };
    }

    QRCode.toDataURL(uri, {
      width: size * 2,
      margin: 2,
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then((url) => {
        if (active) setGeneratedDataUrl(url);
      })
      .catch(() => {
        if (active) setGeneratedDataUrl("");
      });

    return () => {
      active = false;
    };
  }, [uri, size]);

  const src = fallbackImageUrl?.trim() ? fallbackImageUrl.trim() : generatedDataUrl;

  if (!src) {
    return (
      <div
        style={{ width: size, height: size }}
        className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background p-3 text-center text-[11px] text-muted-foreground"
      >
        <QrCode className="mb-1.5 h-7 w-7 opacity-60" />
        <span>Enter a valid UPI ID to generate QR</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={label}
        width={size}
        height={size}
        className="rounded-xl border border-border bg-white object-contain p-1.5 shadow-xs"
      />
      {showDownload && (
        <a href={src} download="startify-upi-qr.png">
          <Button type="button" size="xs" variant="outline" className="h-7 text-[11px]">
            <Download className="mr-1 h-3 w-3" /> Download QR
          </Button>
        </a>
      )}
    </div>
  );
}
