/**
 * İstanbul Üniversitesi EBS müfredat önbellek eşitleme betiği.
 * EBS (ebs.istanbul.edu.tr) yeniden erişilebilir olduğunda çalıştırılır:
 *   node scripts/sync-curriculum.mjs 1129
 */
const ebsId = process.argv[2] ?? "1129";
const url = `https://ebs.istanbul.edu.tr/home/dersprogram/?id=${encodeURIComponent(ebsId)}`;

async function main() {
  console.log(`[sync-curriculum] Kontrol ediliyor: ${url}`);
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, { redirect: "manual", signal: controller.signal });
    clearTimeout(timer);

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location") ?? "(belirtilmedi)";
      console.error(
        `[sync-curriculum] EBS su anda HTTP ${res.status} ile "${loc}" adresine yonlendiriyor. ` +
          `Yerel resmi JSON onbellegi (data/curricula/mbg-2026-2027.json) korunuyor.`
      );
      process.exit(1);
    }

    if (!res.ok) {
      console.error(`[sync-curriculum] EBS HTTP ${res.status} dondu.`);
      process.exit(1);
    }

    const html = await res.text();
    console.log(`[sync-curriculum] Yanit alindi (${html.length} bayt). HTML tablo eslemesi EBS semasi dogrulandiktan sonra uygulanmalidir.`);
  } catch (err) {
    console.error(`[sync-curriculum] Baglanti hatasi: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}

main();
