import { unstable_rethrow } from "next/navigation";
import type { FormState } from "@/app/admin/actions";

// A server action that throws (connection lost, new deployment) would replace
// the page with the error screen and the typed text with it. The failure is
// returned as form state instead; Next.js redirects still pass through.
export async function settle<State extends FormState>(
  run: () => Promise<State>,
): Promise<State | FormState> {
  try {
    return await run();
  } catch (error) {
    unstable_rethrow(error);
    console.error("Admin işlemi başarısız:", error);
    return {
      error:
        "Sunucudan yanıt alınamadı. Bağlantınızı kontrol edin. İşlem yine de yapılmış olabilir; yeni bir kayıt ekliyorsanız tekrar denemeden önce yeni sekmede listeyi kontrol edin. Sorun sürerse yazdıklarınızı kopyalayıp sayfayı yenileyin.",
    };
  }
}
