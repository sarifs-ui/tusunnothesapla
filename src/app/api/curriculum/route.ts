import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import type { CurriculumData, CurriculumIndexEntry } from "@/types/curriculum";

const CURRICULA_DIR = path.join(process.cwd(), "data", "curricula");

function readIndex(): CurriculumIndexEntry[] {
  const indexPath = path.join(CURRICULA_DIR, "index.json");
  if (!fs.existsSync(indexPath)) return [];
  return JSON.parse(fs.readFileSync(indexPath, "utf-8")) as CurriculumIndexEntry[];
}

function readCachedCurriculum(fileName: string): CurriculumData | null {
  const safeName = path.basename(fileName);
  const fullPath = path.join(CURRICULA_DIR, safeName);
  if (!fs.existsSync(fullPath)) return null;
  return JSON.parse(fs.readFileSync(fullPath, "utf-8")) as CurriculumData;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const programId = searchParams.get("program") ?? "iu-mbg-2026-2027";
  const ebsId = searchParams.get("ebsId");
  const live = searchParams.get("live") === "1";

  const index = readIndex();

  if (searchParams.get("list") === "1") {
    return NextResponse.json({ programs: index });
  }

  // Only allow demo curriculum when explicitly requested
  if (programId === "demo-mbg") {
    const demo = readCachedCurriculum("demo-mbg.json");
    if (!demo) {
      return NextResponse.json({ error: "Demo müfredat bulunamadı." }, { status: 404 });
    }
    return NextResponse.json({ curriculum: demo, programs: index });
  }

  if (live && ebsId && /^\d+$/.test(ebsId)) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(`https://ebs.istanbul.edu.tr/home/dersprogram/?id=${ebsId}`, {
        redirect: "manual",
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.status >= 300 && res.status < 400) {
        return NextResponse.json(
          {
            source: "unavailable",
            reason: `EBS şu anda yönlendirme döndürüyor (HTTP ${res.status} -> ${res.headers.get("location") ?? "bilinmiyor"}). Yerel önbellek veya CSV/JSON içe aktarma kullanın.`,
          },
          { status: 502 },
        );
      }
      if (!res.ok) {
        return NextResponse.json(
          { source: "unavailable", reason: `EBS erişim hatası (HTTP ${res.status}).` },
          { status: 502 },
        );
      }
      return NextResponse.json(
        {
          source: "unavailable",
          reason: "EBS yanıtı alındı ancak otomatik HTML ayrıştırma için scripts/sync-curriculum.mjs kullanılmalıdır.",
        },
        { status: 501 },
      );
    } catch {
      return NextResponse.json(
        { source: "unavailable", reason: "EBS sunucusuna bağlanılamadı (zaman aşımı veya ağ hatası)." },
        { status: 502 },
      );
    }
  }

  const entry = index.find((p) => p.id === programId) ?? index.find((p) => p.isDefault) ?? index[0];
  if (!entry) {
    return NextResponse.json({ error: "Önbellekte müfredat bulunamadı." }, { status: 404 });
  }

  const cached = readCachedCurriculum(entry.file);
  if (!cached) {
    return NextResponse.json({ error: `Müfredat dosyası okunamadı: ${entry.file}` }, { status: 404 });
  }

  return NextResponse.json({ curriculum: cached, programs: index });
}
