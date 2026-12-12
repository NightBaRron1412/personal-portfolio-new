import { ImageResponse } from "next/og";
import { caseStudies, getCaseStudy } from "@/lib/work";

export const alt = "Case study by Amir Shetaia";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export function generateStaticParams() {
  return caseStudies.map((c) => ({ slug: c.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = getCaseStudy(slug);
  const [name, subtitle] = (c?.title ?? "Amir Shetaia").split(":");
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "radial-gradient(circle at 88% 8%, #7a0c1c 0%, #2a0409 32%, #050304 62%)",
          color: "#f6eeee",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 26, color: "#c9b4b7" }}>
          <div style={{ width: 34, height: 34, borderRadius: 999, background: "#e3112a", border: "5px solid #070203" }} />
          amir.shetaia · case study
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 112, fontWeight: 800, letterSpacing: -4, lineHeight: 1 }}>{name}</div>
          {subtitle ? (
            <div style={{ marginTop: 18, fontSize: 40, color: "#d8c4c6", lineHeight: 1.15 }}>{subtitle.trim()}</div>
          ) : null}
        </div>
        <div style={{ display: "flex", gap: 56 }}>
          {(c?.metrics ?? []).map((m) => (
            <div key={m.label} style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: 44, fontWeight: 800, color: "#ff4a5c" }}>{m.value}</div>
              <div style={{ fontSize: 22, color: "#a8898d" }}>{m.label}</div>
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
