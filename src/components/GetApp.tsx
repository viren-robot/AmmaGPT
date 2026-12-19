"use client";
import { useState, useSyncExternalStore } from "react";

const APK = "/download/AmmaGPT.apk";
type Device = "app" | "android" | "iphone" | "other";

function detect(): Device {
  const ua = navigator.userAgent;
  if (ua.includes("AmmaGPTApp")) return "app";
  if (/Android/i.test(ua)) return "android";
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "iphone";
  return "other";
}

/**
 * A big "Get the app" button (sidebar and homepage): downloads the Android app, or explains how to get it.
 * Hidden inside the app. Using the app gives the app price: ₹1 less every month.
 */
export default function GetApp({ className = "mb-2 w-full" }: { className?: string }) {
  const device = useSyncExternalStore(
    () => () => {},
    detect,
    () => "app" as Device, // server render: hidden until the browser says which device it is
  );
  const [open, setOpen] = useState(false);
  if (device === "app") return null;

  return (
    <>
      <a
        href={device === "android" ? APK : undefined}
        download={device === "android" ? "AmmaGPT.apk" : undefined}
        onClick={() => setOpen(true)}
        role="button"
        className={`${className} flex cursor-pointer items-center gap-3 rounded-2xl bg-terracotta px-4 py-3 text-white shadow-sm transition hover:brightness-105 active:scale-[0.98]`}
      >
        <span className="text-2xl">📲</span>
        <span className="min-w-0 text-left">
          <span className="block font-semibold leading-tight">Get the app</span>
          <span className="block text-xs text-white/85">{device === "iphone" ? "Add AmmaGPT to your home screen" : "Pay ₹1 less every month in the app"}</span>
        </span>
      </a>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-4" onClick={() => setOpen(false)}>
          <div className="w-full max-w-md animate-[fadeUp_.2s_ease-out] rounded-t-3xl bg-paper p-6 pb-safe-3 shadow-xl sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="font-serif text-2xl font-semibold">📲 Get the AmmaGPT app</h2>
            {device !== "iphone" && (
              <p className="mt-2 rounded-xl bg-leaf/10 px-3 py-2 text-sm font-semibold text-leaf">
                App price: ₹1 less every month, so ₹28 a month or ₹287 a year, once you sign in through the app.
              </p>
            )}
            {device === "android" && (
              <>
                <p className="mt-2 text-sm text-muted">The download has started. Then:</p>
                <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
                  <li>Open <b>AmmaGPT.apk</b> from your notifications or the Downloads folder.</li>
                  <li>If your phone asks, allow <b>Install unknown apps</b> for your browser.</li>
                  <li>Tap <b>Install</b>, then <b>Open</b>, and sign in with Google.</li>
                </ol>
                <p className="mt-3 text-xs text-muted">If Chrome says the file might be harmful, tap <b>Download anyway</b>. It&apos;s the official AmmaGPT app. It&apos;s coming to Google Play soon.</p>
                <a href={APK} download="AmmaGPT.apk" className="mt-4 block rounded-2xl border border-line px-4 py-3 text-center text-sm font-semibold">Download again</a>
              </>
            )}
            {device === "iphone" && (
              <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
                <li>Open <b>ammagpt.com</b> in <b>Safari</b>.</li>
                <li>Tap the <b>Share</b> button (the square with an arrow).</li>
                <li>Tap <b>Add to Home Screen</b>, then <b>Add</b>.</li>
              </ol>
            )}
            {device === "other" && (
              <>
                <p className="mt-2 text-sm">Open <b>ammagpt.com</b> on your <b>Android phone</b>, sign in, and tap <b>Get the app</b> in the menu (☰).</p>
                <p className="mt-2 text-sm text-muted">On an iPhone, open ammagpt.com in Safari, tap Share, then <b>Add to Home Screen</b>.</p>
              </>
            )}
            <button onClick={() => setOpen(false)} className="mt-4 w-full rounded-2xl bg-cream px-4 py-3 text-sm font-semibold">Close</button>
          </div>
        </div>
      )}
    </>
  );
}
