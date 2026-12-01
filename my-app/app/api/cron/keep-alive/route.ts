import { NextRequest, NextResponse } from "next/server";
import { env, isSupabaseConfigured } from "@/lib/env";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { enviarAlertaBancoIndisponivel } from "@/services/email.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Cron — Keep-alive do Supabase
 *
 * GET /api/cron/keep-alive
 *
 * Chamado 1x por dia pela Vercel (ver vercel.json). Faz uma consulta leve
 * no banco para que o projeto do Supabase não seja pausado por inatividade.
 * Se a consulta falhar, avisa ALERT_EMAILS.
 *
 * A Vercel envia `Authorization: Bearer <CRON_SECRET>` automaticamente.
 */
export async function GET(request: NextRequest) {
    if (
        !env.cronSecret ||
        request.headers.get("authorization") !== `Bearer ${env.cronSecret}`
    ) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!isSupabaseConfigured()) {
        return NextResponse.json(
            { ok: false, error: "Supabase não configurado" },
            { status: 500 },
        );
    }

    let motivo: string | null = null;

    try {
        const { error } = await createAdminSupabaseClient()
            .from("referrals")
            .select("id", { head: true, count: "exact" })
            .limit(1);

        if (error) {
            motivo = error.message || JSON.stringify(error);
        }
    } catch (error) {
        motivo = error instanceof Error ? error.message : String(error);
    }

    if (motivo) {
        console.error("[KEEP-ALIVE] Supabase falhou:", motivo);

        try {
            await enviarAlertaBancoIndisponivel(motivo);
        } catch (error) {
            console.error("[KEEP-ALIVE] Erro ao enviar alerta:", error);
        }

        return NextResponse.json({ ok: false, error: motivo }, { status: 503 });
    }

    return NextResponse.json({ ok: true, at: new Date().toISOString() });
}
