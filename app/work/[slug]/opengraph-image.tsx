import { readFile } from "node:fs/promises";
import { join } from "node:path";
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
  const sky = await readFile(join(process.cwd(), "public/og/case-study.png"), "base64");
  return new ImageResponse(
    (
      <div
        style={{
          ...size,
          display: "flex",
          flexDirection: "column",
          padding: "184px 72px 60px",
          backgroundImage: `url(data:image/png;base64,${sky})`,
          color: "#fff8f6",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ fontSize: 108, fontWeight: 700, letterSpacing: -5, lineHeight: 1 }}>{name}</div>
        <div style={{ marginTop: 16, maxWidth: 720, fontSize: 36, color: "#e2d1d6", lineHeight: 1.12 }}>
          {subtitle?.trim()}
        </div>
        <div style={{ display: "flex", marginTop: "auto", paddingTop: 20, borderTop: "1px solid #78303d" }}>
          {(c?.metrics ?? []).map((m) => (
            <div key={m.label} style={{ display: "flex", width: 352, flexDirection: "column" }}>
              <div style={{ fontSize: 42, fontWeight: 700, color: "#ff4057" }}>{m.value}</div>
              <div style={{ fontSize: 22, color: "#e2d1d6" }}>{m.label}</div>
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
