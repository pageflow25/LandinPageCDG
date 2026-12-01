/**
 * Template de e-mail — Alerta de sistema
 *
 * Enviado para ALERT_EMAILS quando algo falha (ex.: Supabase fora do ar
 * e a indicação não pôde ser salva no CRM).
 */

function escapeHtml(value: string): string {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

interface AlertaSistemaParams {
    titulo: string;
    descricao: string;
    detalhes: Array<{ label: string; valor: string | null | undefined }>;
    erro?: string;
}

export function gerarEmailAlertaSistema({
    titulo,
    descricao,
    detalhes,
    erro,
}: AlertaSistemaParams): string {
    const linhas = detalhes
        .map(
            ({ label, valor }) => `
                <tr>
                    <td style="padding: 8px 12px; border-bottom: 1px solid #eee; color: #555; width: 40%;"><strong>${escapeHtml(label)}</strong></td>
                    <td style="padding: 8px 12px; border-bottom: 1px solid #eee; color: #222;">${escapeHtml(valor || "—")}</td>
                </tr>`,
        )
        .join("");

    const blocoErro = erro
        ? `<p style="margin: 24px 0 8px; color: #555;"><strong>Erro técnico:</strong></p>
           <pre style="margin: 0; padding: 12px; background: #f6f6f6; border-radius: 6px; white-space: pre-wrap; font-size: 12px; color: #a40000;">${escapeHtml(erro)}</pre>`
        : "";

    return `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <title>${escapeHtml(titulo)}</title>
</head>
<body style="margin: 0; padding: 24px; background-color: #f4f6f8; font-family: 'Segoe UI', Arial, sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr>
            <td align="center">
                <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 12px; overflow: hidden;">
                    <tr>
                        <td style="background: #b42318; padding: 24px 32px;">
                            <h1 style="color: #ffffff; font-size: 20px; margin: 0;">⚠️ ${escapeHtml(titulo)}</h1>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding: 24px 32px;">
                            <p style="margin: 0 0 16px; color: #333; line-height: 1.5;">${escapeHtml(descricao)}</p>
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse; font-size: 14px;">
                                ${linhas}
                            </table>
                            ${blocoErro}
                            <p style="margin: 24px 0 0; color: #888; font-size: 12px;">Enviado automaticamente pela landing page de indicações em ${escapeHtml(new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }))}.</p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>`;
}
